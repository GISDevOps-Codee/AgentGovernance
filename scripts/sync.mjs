import fs from 'node:fs';
import { governanceMode } from './governance-mode.mjs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { baseline, collect, git, hash, json, localSkills, markets, requireThat, url } from './collection.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ledger = 'upstream-skills.lock.json';
const transaction = '.sync-transaction';
const legacyDescriptors = {
  '.agents/plugin.json':'98add7ed002e636f43243313e15ec1d886592bfe16e315cc58fe0fe57a612210',
  '.agents/.claude-plugin/plugin.json':'1b67f50601d54f912fa0ea0841b3aa1ed3e026a9831588fa4ffe02b4a907a4bf',
  '.agents/.codex-plugin/plugin.json':'639d21a8d73bb66cb2ee2231ade477b09431e2c57349583f5758587444bae1cb'
};
const remove = target => fs.rmSync(target, {recursive:true, force:true, maxRetries:3});

export function pruneEmptyDirs(rootDir, startDir) {
  const stop = path.resolve(rootDir);
  let current = path.resolve(startDir);
  while (current.startsWith(stop) && current !== stop) {
    if (!fs.existsSync(current)) {
      current = path.dirname(current);
      continue;
    }
    const stat = fs.lstatSync(current, {throwIfNoEntry:false});
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) break;
    if (fs.readdirSync(current).length > 0) break;
    fs.rmdirSync(current);
    current = path.dirname(current);
  }
}

export function cleanEmptySubdirs(rootDir, relativeSubdir) {
  const targetDir = path.join(rootDir, relativeSubdir);
  if (!fs.existsSync(targetDir)) return;
  const stat = fs.lstatSync(targetDir, {throwIfNoEntry:false});
  if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) return;
  for (const entry of fs.readdirSync(targetDir, {withFileTypes:true})) {
    if (entry.isDirectory()) {
      cleanEmptySubdirs(rootDir, path.posix.join(relativeSubdir, entry.name));
    }
  }
  pruneEmptyDirs(rootDir, targetDir);
}

function safe(rootDir, key) {
  const [,category,...tail] = key.split('/');
  const pluginFile = key.startsWith('plugins/') && baseline.includes(category) && /^(skills\/.+|LICENSE|README\.md|version\.json|(?:\.(?:claude|codex|cursor)-plugin\/)?plugin\.json)$/.test(tail.join('/'));
  requireThat(pluginFile || Object.hasOwn(legacyDescriptors,key) || markets.some(dir => key === `${dir}/marketplace.json`) || key === ledger || key === 'SKILL-INDEX.md' || key === '.agents/LICENSE' || /^(\.agents\/skills|licenses\/upstream)\/.+/.test(key), `Foreign managed path: ${key}`);
  let current = rootDir;
  for (const part of key.split('/')) {
    requireThat(part && !/[\\:\x00-\x1f]/.test(part) && !/[ .]$/.test(part) && part.toLowerCase() !== '.git', `Unsafe path: ${key}`);
    current = path.join(current,part);
    requireThat(!fs.lstatSync(current,{throwIfNoEntry:false})?.isSymbolicLink(), `Linked managed path: ${current}`);
  }
  return current;
}

function state(file) {
  const stat = fs.lstatSync(file,{throwIfNoEntry:false});
  if (!stat) return null;
  requireThat(stat.isFile(), `Expected regular file: ${file}`);
  return {sha256:hash(fs.readFileSync(file)),mode:stat.mode & 0o111 ? '100755' : '100644'};
}
const equal = (left,right) => left?.sha256 === right?.sha256 && (process.platform === 'win32' || left?.mode === right?.mode);

function restore(rootDir, work) {
  const plan = JSON.parse(fs.readFileSync(path.join(work,'journal.json')));
  for (const entry of [...plan].reverse()) {
    const target = safe(rootDir,entry.key), actual = state(target);
    if (equal(actual,entry.before)) continue;
    requireThat(equal(actual,entry.after), `Recovery conflict at ${entry.key}; keep ${work} and reconcile manually`);
    if (!entry.before) {
      fs.unlinkSync(target);
      pruneEmptyDirs(rootDir, path.dirname(target));
    } else {
      const backup = safe(path.join(work,'backup'),entry.key);
      requireThat(equal(state(backup),entry.before), `Damaged backup: ${backup}`);
      fs.mkdirSync(path.dirname(target),{recursive:true}); fs.renameSync(backup,target);
    }
  }
  remove(work);
}

export function publish(rootDir, staged, lock, mode, beforeMove = () => {}) {
  const work = path.join(rootDir,transaction);
  requireThat(!fs.existsSync(work), `Unfinished transaction: run sync --recover or inspect ${work}`);
  const oldBytes = state(safe(rootDir,ledger)) && fs.readFileSync(path.join(rootDir,ledger));
  const old = oldBytes ? JSON.parse(oldBytes) : {files:{}};
  if (oldBytes) {
    const { integrity, ...payload } = old;
    requireThat([1,2].includes(old.schemaVersion) && hash(json(payload)) === integrity && oldBytes.equals(Buffer.from(json(old))), 'Edited or unsupported lockfile; restore the reviewed lock first');
  }
  lock = {...lock, integrity:hash(json(lock))};
  fs.writeFileSync(path.join(staged,ledger),json(lock));
  const plan = [];
  if (old.schemaVersion === 2) verifyAdapters(rootDir);
  else {
    for (const [key,expected] of Object.entries(legacyDescriptors)) {
      const before = state(safe(rootDir,key));
      if (!before) continue;
      requireThat(old.schemaVersion === 1 && before.sha256 === expected, `Legacy descriptor conflict: ${key}`);
      plan.push({key,before,after:null});
    }
    for (const location of markets) {
      const key = `${location}/marketplace.json`, target = safe(rootDir,key), before = state(target);
      const market = before ? JSON.parse(fs.readFileSync(target)) : {name:'dotnet-governance',owner:{name:'Governance maintainers'},plugins:[]};
      requireThat(market.name === 'dotnet-governance' && Array.isArray(market.plugins), `Foreign catalog: ${key}`);
      const legacy = market.plugins.filter(entry => entry.name === 'governed-dotnet');
      requireThat(!legacy.length || (old.schemaVersion === 1 && legacy.length === 1 && legacy[0].source === './.agents'), `Conflicting legacy registration: ${key}`);
      requireThat(!market.plugins.some(entry => baseline.includes(entry.name)), `Unmanaged plugin registration: ${key}`);
      market.plugins = market.plugins.filter(entry => entry !== legacy[0]);
      for (const name of baseline) market.plugins.push({...legacy[0],name,description:`Governed skills: ${name}`,source:`./plugins/${name}`});
      const dest = safe(staged,key);
      fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,json(market));
      plan.push({key,before,after:state(dest)});
    }
    verifyAdapters(staged);
  }
  for (const key of [...new Set([...Object.keys(old.files),...Object.keys(lock.files)])].sort().concat(ledger)) {
    const actual = state(safe(rootDir,key));
    const before = key === ledger ? actual : old.files[key];
    requireThat(equal(actual,before), `${before ? 'Local modification or deletion' : 'Unmanaged collision'}: ${key}`);
    const after = key === ledger ? state(path.join(staged,ledger)) : lock.files[key];
    if (!equal(actual,after)) plan.push({key,before:before || null,after:after || null});
  }
  console.log(`${lock.commit}: ${Object.keys(lock.skills).length} skills; ${plan.length} file changes; additional: ${lock.additional.join(', ') || 'none'}; missing/empty: ${lock.missingOrEmpty.join(', ') || 'none'}`);
  if (mode === 'dry') {
    for (const {key,before,after} of plan) console.log(JSON.stringify({path:key, before, after}));
  }
  if (!plan.length || mode !== 'apply') {
    if (mode === 'apply') {
      for (const legacyDir of ['.agents/skills', '.agents/.claude-plugin', '.agents/.codex-plugin', 'plugins']) {
        cleanEmptySubdirs(rootDir, legacyDir);
      }
    }
    return mode === 'check' && plan.length ? 2 : 0;
  }
  fs.mkdirSync(work);
  try {
    for (const {key,before,after} of plan) {
      for (const [needed,folder,source] of [[before,'backup',rootDir],[after,'new',staged]]) if (needed) {
        const destination = safe(path.join(work,folder),key);
        fs.mkdirSync(path.dirname(destination),{recursive:true}); fs.copyFileSync(safe(source,key),destination);
        if (process.platform !== 'win32') fs.chmodSync(destination,needed.mode === '100755' ? 0o755 : 0o644);
        requireThat(equal(state(destination),needed),`Staging conflict: ${key}`);
      }
    }
    fs.writeFileSync(path.join(work,'journal.tmp'),json(plan)); fs.renameSync(path.join(work,'journal.tmp'),path.join(work,'journal.json'));
    for (const [index,{key,before,after}] of plan.entries()) {
      beforeMove(index);
      const target = safe(rootDir,key);
      requireThat(equal(state(target),before),`Concurrent local edit: ${key}`);
      if (!after) {
        fs.unlinkSync(target);
        pruneEmptyDirs(rootDir, path.dirname(target));
      } else { fs.mkdirSync(path.dirname(target),{recursive:true}); fs.renameSync(safe(path.join(work,'new'),key),target); }
    }
    fs.renameSync(path.join(work,'journal.json'),path.join(work,'complete'));
  } catch (error) {
    if (fs.existsSync(path.join(work,'journal.json'))) restore(rootDir,work); else remove(work);
    throw error;
  }
  remove(work);
  for (const legacyDir of ['.agents/skills', '.agents/.claude-plugin', '.agents/.codex-plugin', 'plugins']) {
    cleanEmptySubdirs(rootDir, legacyDir);
  }
  return 0;
}

export async function locked(rootDir, action) {
  const resolved = fs.realpathSync.native(rootDir);
  const id = hash(process.platform === 'win32' ? resolved.toLowerCase() : resolved);
  const server = net.createServer(socket => socket.destroy());
  await new Promise((resolve,reject) => { server.once('error', () => reject(new Error('Sync lock unavailable: another sync or local port conflict'))); server.listen(20000 + parseInt(id.slice(0,4),16) % 40000,'127.0.0.1',resolve); });
  try { return await action(); } finally { server.close(); }
}

export function verifyAdapters(rootDir) {
  const hasLocalPlugin = fs.existsSync(path.join(rootDir,'local-skills','plugin.json'));
  for (const location of markets) {
    const market = JSON.parse(fs.readFileSync(path.join(rootDir,location,'marketplace.json')));
    requireThat(market.name === 'dotnet-governance' && !market.plugins.some(entry => entry.name === 'governed-dotnet'), `Invalid adapter: ${location}`);
    const descriptor = location === '.agents/plugins' ? '.codex-plugin/plugin.json' : location === '.github/plugin' ? 'plugin.json' : `${location}/plugin.json`;
    for (const name of baseline) {
      const matching = market.plugins.filter(entry => entry.name === name);
      requireThat(matching.length === 1 && matching[0].source === `./plugins/${name}`, `Invalid registration: ${location}: ${name}`);
      const manifest = JSON.parse(fs.readFileSync(path.join(rootDir,'plugins',name,descriptor)));
      requireThat(manifest.name === name && manifest.skills?.length === 1 && manifest.skills[0] === './skills/', `Invalid descriptor: ${name}/${descriptor}`);
    }
    if (hasLocalPlugin) {
      const localEntry = market.plugins.filter(entry => entry.name === 'dotnet-enterprise-governance');
      requireThat(localEntry.length === 1 && localEntry[0].source === './local-skills', `Invalid local governance registration: ${location}`);
      const localManifest = JSON.parse(fs.readFileSync(path.join(rootDir,'local-skills',descriptor)));
      const expectedPaths = localSkills.map(item => `./${item.name}/`);
      requireThat(localManifest.name === 'dotnet-enterprise-governance' && JSON.stringify(localManifest.skills) === JSON.stringify(expectedPaths), `Invalid local governance descriptor: local-skills/${descriptor}`);
    }
  }
}

async function main() {
  const {values} = parseArgs({options:{ref:{type:'string'},'dry-run':{type:'boolean'},check:{type:'boolean'},recover:{type:'boolean'}}});
  requireThat([values.check,values['dry-run'],values.recover].filter(Boolean).length <= 1,'Choose one mode');
  const mode = governanceMode();
  const ref = values.ref ?? 'HEAD';
  if (!values.check && !values.recover && !values['dry-run'] && (mode === 'enterprise' || values.ref !== undefined)) {
    requireThat(/^[a-f0-9]{40}$/.test(ref), 'Preview with --dry-run and apply with --ref <reviewed commit SHA>');
  }
  requireThat(ref && !ref.startsWith('-') && !/[\s:~^*?\[\\]/.test(ref),'Expected upstream branch, tag or commit');
  return locked(root,() => {
    if (values.recover) {
      const work = path.join(root,transaction);
      if (!fs.existsSync(work)) return 0;
      requireThat(fs.lstatSync(work).isDirectory(),`Unexpected transaction path ${work}`);
      if (fs.existsSync(path.join(work,'journal.json'))) restore(root,work);
      else if (fs.existsSync(path.join(work,'complete'))) remove(work);
      else throw new Error(`No published journal: inspect ${work} before manual cleanup; replacement had not started`);
      return 0;
    }
    const temp = fs.mkdtempSync(path.join(os.tmpdir(),'dotnet governance '));
    const cleanup = () => remove(temp);
    process.once('exit',cleanup);
    try {
      const clone = path.join(temp,'checkout'), staged = path.join(temp,'stage');
      fs.mkdirSync(staged); fs.mkdirSync(clone);
      git(clone,'init','--quiet'); git(clone,'config','core.autocrlf','false');
      git(clone,'remote','add','origin',url); git(clone,'config','remote.origin.promisor','true'); git(clone,'config','remote.origin.partialclonefilter','blob:none');
      git(clone,'fetch','--quiet','--depth=1','--filter=blob:none','--no-tags','origin',ref);
      const commit = git(clone,'rev-parse','--verify','FETCH_HEAD^{commit}').trim();
      if (/^[a-f0-9]{40}$/.test(ref)) requireThat(commit === ref, 'Fetched commit differs from reviewed revision');
      console.log('Upstream commit:', commit);
      git(clone,'sparse-checkout','set','--cone','plugins',...markets);
      git(clone,'-c','advice.detachedHead=false','checkout','--quiet','--detach',commit);
      const lock = collect(clone,staged,commit);
      return publish(root,staged,lock,values.check ? 'check' : values['dry-run'] ? 'dry' : 'apply');
    } finally { cleanup(); process.removeListener('exit',cleanup); }
  });
}
if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal,() => process.exit(130));
  try { process.exitCode = await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}