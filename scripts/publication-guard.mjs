// Local Git pre-push guard. No third-party packages or raw matches in reports.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';

const self = fileURLToPath(import.meta.url);
const sha = b => createHash('sha256').update(b).digest('hex');
const lifetime = 10 * 60 * 1000;
const maxSize = 8 * 1024 * 1024;
const git = (args, input = '', optional = false) => {
  const r = spawnSync('git', ['--no-replace-objects', ...args], {
    input, maxBuffer: 96 * 1024 * 1024, windowsHide: true
  });
  if (optional && r.status === 1 && !r.error) return '';
  if (r.status !== 0 || r.error) throw Error('Git inspection failed');
  return r.stdout;
};
const str = (...args) => git(args).toString().trim();
const oid = s => /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(s);
const zero = s => /^0+$/.test(s);
const tests = [
  ['key setting', /^\s*key\s*[:=]\s*[A-Za-z0-9_+.\/-]{6,}/im],
  ['literal key', /(?:^|[{\s,])[\x22']?key[\x22']?\s*[:=]\s*[\x22'][^\x22'\r\n]{6,}[\x22']/im],
  ['private key', /-----BEGIN (?:[A-Z0-9 -]+ )?PRIVATE KEY(?: BLOCK)?-----/],
  ['provider credential', /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[\w]{20,}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{30,}|sk-(?:live_|proj-|ant-)?[\w-]{16,}|sk_live_[\w]{12,}|xox[baprs]-[\w-]{12,}|npm_[A-Za-z0-9]{24,}|glpat-[\w-]{12,})/],
  ['authentication header', /\b(?:bearer|basic)\s+[A-Za-z0-9._~+\/=-]{12,}/i],
  ['embedded credentials', /[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@/i],
  ['signed URL', /[?&](?:sig|x-amz-signature|access_token)=[a-z0-9%+_.-]{8,}/i],
  ['token', /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/],
  ['sensitive assignment', /(?:^|[^\w])(?:[\w.-]{1,80}[_-])?(?:api[_.-]?key|access[_.-]?key(?:id)?|secret(?:[_.-]?key)?|client[_.-]?secret|accountkey|password|passwd|pwd|token|auth[_.-]?token|access[_.-]?token|refresh[_.-]?token|connectionstrings?)[\x22']?\s*[:=](?![=>])\s*[\x22']?(?![\x22'\s$<{]|process\.env\b|os\.getenv\b)[^\s\x22',;\x60}]+/i],
  ['private publication marker', /^\s*(?:[#/*-]+\s*)?(?:do[-_ ]not[-_ ]publish|confidential|internal use only)\b/im]
];
const privateFile = /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.pypirc|\.netrc|\.git-credentials|id_(?:rsa|ed25519|ecdsa|dsa)(?:\.pub)?|credentials(?:\..*)?|secrets?(?:\..*)?|appsettings\.(?:development|production|local)\.json|[^/]+\.(?:pem|pfx|key|p12|jks|kdbx|sqlite3?|db|bak|dump|sql|tfstate|ppk|ovpn|kubeconfig))$/i;

export function inspect(name, data, privatePaths = []) {
  const reasons = new Set();
  if (privateFile.test(name) || privatePaths.some(p => name === p || name.startsWith(p + '/')))
    reasons.add('sensitive path');
  if (!data || data.includes(0) || data.length > maxSize) reasons.add('binary or oversized content');
  else {
    const text = data.toString('utf8');
    if (text.includes('\ufffd')) reasons.add('unknown encoding');
    if (text.startsWith('version https://git-lfs.github.com/spec/v1')) reasons.add('LFS pointer');
    for (const [label,pattern] of tests) if (pattern.test(text)) reasons.add(label);
  }
  return [...reasons];
}

function inspectObjects(ids, visit) {
  // Batch Git objects but cap each request. Oversized files always require review.
  if (!ids.length) return;
  const sizes = git(['cat-file','--batch-check=%(objectsize)'],ids.join('\n')+'\n').toString().trim().split('\n');
  if (sizes.length !== ids.length) throw Error('Incomplete sizes');
  let batch = [], total = 0;
  function flush() {
    if (!batch.length) return;
    const raw = git(['cat-file','--batch'],batch.join('\n')+'\n');
    let at = 0;
    for (const id of batch) {
      const end = raw.indexOf(10,at);
      const [actual,type,size] = raw.toString('ascii',at,end).split(' ');
      if (end < 0 || actual !== id || !['blob','commit','tag'].includes(type) ||
          !/^\d+$/.test(size) || raw[end+1+Number(size)] !== 10) throw Error('Invalid object');
      visit(id,raw.subarray(end+1,end+1+Number(size)));
      at = end+2+Number(size);
    }
    batch = []; total = 0;
  }
  ids.forEach((id,i) => {
    if (!/^\d+$/.test(sizes[i])) throw Error('Missing object');
    const n = Number(sizes[i]);
    if (n > maxSize) return visit(id,null);
    if (total+n > 24*1024*1024 || batch.length >= 500) flush();
    total += n; batch.push(id);
  });
  flush();
}

// New branches have a zero remote OID. Only exclude commits advertised by
// the same destination and available locally. Never trust stale tracking refs.
function advertisedHeads(url) {
  const refs = git(['ls-remote','--heads','--refs','--',url]).toString().trim();
  if (!refs) return [];
  const ids = [...new Set(refs.split('\n').map(line=>line.split('\t')[0]))];
  if (!ids.every(oid)) throw Error('Invalid remote refs');
  const types=git(['cat-file','--batch-check=%(objecttype)'],ids.join('\n')+'\n').toString().split('\n');
  return ids.filter((id,i)=>types[i]==='commit');
}

// Reviewed matches for exact file versions. Only range
// scans honor this list. A different path, blob or reason needs fresh review.
const accountSource = 'external-skills/impeccable/crates/account/src/';
const reviewedFindings = new Map([
  // Existing proxy syntax example, comments and runtime credential references.
  ['external-skills/anthropic-skills/skills/claude-api/shared/latency-optimization/latency_probe.py',
    ['55301282307891415795342eec4135c71f2e48a5', 'embedded credentials', 'sensitive assignment']],
  // Existing dry-run placeholder, signing variable, sort callback and report parameter.
  ['external-skills/anthropic-skills/skills/claude-api/shared/user-profiles/profile_check.py',
    ['bba3a939bc9078e815124e61a58182b366b83b56', 'key setting', 'literal key', 'provider credential']],
  // Graphify lookup keys, sort callbacks and lexical tokens.
  ['external-skills/graphify/graphify/extract.py', ['d4286d73966a52b46c8c3671b16db0fa255fdb5b', 'key setting', 'sensitive assignment']],
  ['external-skills/graphify/graphify/extractors/resolution.py', ['8e8681c96cd09e71b5af0c8b82cc331aaa79bd43', 'key setting', 'sensitive assignment']],
  [accountSource+'lib.rs',   ['a91c1dae08c43f94d52c36b3b8c939acd579a7ce', 'sensitive assignment']],
  [accountSource+'store.rs', ['c0e04bcb9c41c9d502eb97ba3b75654825ac5147', 'sensitive assignment']],
  [accountSource+'repo.rs',  ['e2e01acae16b594bc23d7ae0e41e95c1893402d4', 'embedded credentials', 'key setting']],
]);

export function isReviewedFinding(name, id, reason) {
  const entry = reviewedFindings.get(name);
  return entry !== undefined && entry[0] === id && entry.includes(reason, 1);
}

function review(updates, staged = false, destination = '', range = false) {
  const paths = String(git(['config','--local','--get-all','agentgovernance.privatePath'],'',true))
    .split('\n').filter(Boolean).map(p => p.replace(/\/+$/,''));
  const objects = new Map(), issues = new Set();
  const add = (id,name) => {
    if (!oid(id)) throw Error('Bad object');
    if (!objects.has(id)) objects.set(id,new Set());
    objects.get(id).add(name);
  };
  const note = (id,name,reason) => {
    const hidden = tests.some(([,pattern])=>pattern.test(name)) || /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name);
    const label = hidden ? '[redacted path]' : JSON.stringify(name);
    issues.add(id.slice(0,12)+' '+label+' — '+reason);
  };
  const diff = raw => {
    const fields = raw.toString().split('\0');
    for (let i=0; i<fields.length-1; i+=2) {
      const [,mode,,id,status] = fields[i].split(' '), name=fields[i+1];
      if (!name || !oid(id)) throw Error('Invalid diff');
      if (status === 'D') continue;
      if (mode === '160000') note(id,name,'submodule');
      else add(id,name);
    }
  };
  const flags=['-r','--raw','--no-abbrev','--no-renames','-z'];
  if (staged) diff(git(['diff','--cached','--no-ext-diff',...flags]));
  else {
    if (str('rev-parse','--is-shallow-repository') !== 'false') throw Error('History incomplete');
    const commits = new Set();
    let published;
    for (const {head,base,ref} of updates) {
      if (!oid(head) || !oid(base)) throw Error('Invalid ref');
      if (zero(head)) continue;
      if (tests.some(([,pattern]) => pattern.test(ref))) note(head,'[ref]','sensitive reference');
      if (str('cat-file','-t',head)==='tag') add(head,'[tag]');
      const range = [head+'^{commit}'];
      if (!zero(base)) range.push('^'+base+'^{commit}');
      else if (destination) {
        published ??= advertisedHeads(destination);
        range.push(...published.map(id=>'^'+id));
      }
      const log = git(['rev-list','--stdin'],range.join('\n')+'\n').toString().trim();
      if (log) for (const commit of log.split('\n')) { add(commit,'[commit]'); commits.add(commit); }
    }
    if (commits.size) diff(git(['diff-tree','--stdin','--root','-m','--no-commit-id',...flags],
      [...commits].join('\n')+'\n'));
  }
  inspectObjects([...objects.keys()],(id,data)=>{
    for (const name of objects.get(id)) {
      for (const reason of inspect(name,data,paths)) {
        if (range && isReviewedFinding(name,id,reason)) continue;
        note(id,name,reason);
      }
      if (tests.some(([,pattern])=>pattern.test(name))) note(id,name,'sensitive filename');
    }
  });
  return [...issues].sort();
}

function hookDir() { return path.resolve(str('rev-parse','--git-common-dir'),'hooks'); }
function install() {
  if (git(['config','--get','core.hooksPath'],'',true).length) throw Error('Custom hooks path');
  const dir=hookDir(), hook=path.join(dir,'pre-push');
  fs.mkdirSync(dir,{recursive:true});
  const launcher='#!/bin/sh\nexec node "$(dirname "$0")/agent-publication-guard.mjs" pre-push "$@"\n';
  if (fs.existsSync(hook) && fs.readFileSync(hook,'utf8') !== launcher) {
    console.error('Existing pre-push hook preserved. Integrate the guard manually.');
    process.exitCode=1; return;
  }
  const installed = path.join(dir,'agent-publication-guard.mjs');
  if (fs.existsSync(installed) && !fs.existsSync(hook)) throw Error('Existing hook component');
  const tmp=path.join(dir,'guard-'+process.pid);
  fs.copyFileSync(self,tmp,fs.constants.COPYFILE_EXCL);
  fs.renameSync(tmp,installed);
  if (!fs.existsSync(hook)) fs.writeFileSync(hook,launcher,{flag:'wx',mode:0o755});
  console.log('Local pre-push guard installed. Reinstall after guard updates.');
}

async function run() {
  const [command,...args]=process.argv.slice(2);
  if (command==='install') return install();
  const folder=path.resolve(str('rev-parse','--git-dir'),'publication-review');
  const state=(id,kind)=>path.join(folder,id+'.'+kind);
  if (command==='approve') {
    const id=args[0];
    if (!/^[a-f0-9]{64}$/.test(id) || !process.stdin.isTTY || !process.stdout.isTTY || process.env.CI)
      throw Error('Interactive review required');
    const pending=state(id,'pending');
    const record=JSON.parse(fs.readFileSync(pending,'utf8'));
    if (record.id!==id || Date.now()>=record.expires) throw Error('Expired review');
    console.error(record.issues.join('\n'));
    console.error('Review these objects privately. Remove and rotate real credentials. Approve only material safe to publish.');
    const phrase='OK TO PUBLISH '+id.slice(0,12);
    const rl=createInterface({input:process.stdin,output:process.stdout});
    let answer;
    try { answer=await rl.question('Type '+phrase+' to approve this exact push once: '); }
    finally { rl.close(); }
    if (answer!==phrase) throw Error('Not approved');
    fs.renameSync(pending,state(id,'approved'));
    console.log('Approved once. Retry the same push before expiry.');
    return;
  }
  const staged=command==='staged';
  let updates=[],destination='';
  if (command==='pre-push') {
    destination=args[1];
    if (!destination) throw Error('Missing destination');
    updates=fs.readFileSync(0,'utf8').split('\n').filter(Boolean).map(line=>{
      const fields=line.split(' ');
      if (fields.length!==4) throw Error('Bad push input');
      return {head:fields[1],ref:fields[2],base:fields[3]};
    });
  } else if (command==='range') updates=[{base:args[0],head:args[1],ref:'review'}];
  else if (!staged) throw Error('Unknown command');
  const issues=review(updates,staged,destination,command==='range');
  if (!issues.length) return;
  const id=sha(JSON.stringify({updates,destination,issues,scanner:sha(fs.readFileSync(self))}));
  if (command==='pre-push' && !process.env.CI) {
    fs.mkdirSync(folder,{recursive:true,mode:0o700});
    const approved=state(id,'approved');
    if (fs.existsSync(approved)) {
      const record=JSON.parse(fs.readFileSync(approved,'utf8'));
      fs.unlinkSync(approved);
      if (record.id===id && Date.now()<record.expires) return;
    }
    fs.writeFileSync(state(id,'pending'),JSON.stringify({id,issues,expires:Date.now()+lifetime}),{mode:0o600});
    console.error('Push blocked. For a reviewed false positive only, run node "$(git rev-parse --git-common-dir)/hooks/agent-publication-guard.mjs" approve '+id);
  }
  console.error('Publication blocked. Inspect locally. Matches are redacted.');
  console.error(issues.slice(0,40).join('\n'));
  if (issues.length>40) console.error('Additional findings: '+(issues.length-40));
  process.exitCode=1;
}
if (process.argv[1] && path.resolve(process.argv[1])===self) run().catch(()=>{
  console.error('Guard stopped. Check history, review expiry, terminal access and existing Git hooks. No approval granted.');
  process.exitCode=1;
});
