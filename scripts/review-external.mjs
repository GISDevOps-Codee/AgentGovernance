// Inventory is read-only. Export copies reviewed Markdown only to a new directory.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fs.realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const digest = data => createHash('sha256').update(data).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function entryFile(file) {
  const dest = path.resolve(root, file);
  if (!dest.startsWith(root + path.sep) || fs.realpathSync(dest) !== dest ||
      !fs.lstatSync(dest).isFile()) throw Error('Expected a regular file within the checkout');
  return fs.readFileSync(dest);
}

export function entries() {
  const registry = read(path.join(root, 'governance/external-skills-manifest.json'));
  return registry.flatMap(skill => {
    if (!/^[a-z0-9-]+$/.test(skill.name) || !/^[a-f0-9]{40}$/.test(skill.last_synced_commit) ||
        skill.local_path !== 'external-skills/' + skill.name || skill.never_auto_activate !== true)
      throw Error('Invalid registry metadata');
    return skill.entries.map(entry => {
      if (!/^(?:[.a-zA-Z0-9_-]+\/)+SKILL\.md$/.test(entry) ||
          entry.split('/').some(p => p === '..' || p === '.')) throw Error('Invalid entry path');
      const file = skill.local_path + '/' + entry;
      return { file, revision: skill.last_synced_commit, sha256: digest(entryFile(file)) };
    });
  });
}

export function exportReviewed(records, output) {
  const known = new Map(entries().map(row => [row.file, row]));
  if (!Array.isArray(records) || !records.length) throw Error('No approvals supplied');
  const seen = new Set();
  const plan = records.map(({file,revision,sha256,reviewer,scope}) => {
    const row = known.get(file);
    if (!row || row.revision !== revision || row.sha256 !== sha256 ||
        typeof reviewer !== 'string' || !reviewer.trim() || scope !== 'read-only' || seen.has(file))
      throw Error('Missing, duplicate or stale approval');
    seen.add(file);
    const bytes = entryFile(file);
    if (digest(bytes) !== sha256) throw Error('Entry changed during export');
    return {file,bytes};
  });
  const target = path.join(fs.realpathSync(path.dirname(output)),path.basename(output));
  if (target === root || target.startsWith(root + path.sep)) throw Error('Choose a new directory outside the checkout');
  fs.mkdirSync(target,{mode:0o700});
  try {
    for (const {file,bytes} of plan) {
      const dest = path.join(target,file);
      fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});
      fs.writeFileSync(dest,bytes,{flag:'wx',mode:0o400});
    }
  } catch (error) {
    fs.rmSync(target,{recursive:true,force:true});
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (!args.length) console.log(JSON.stringify(entries(),null,2));
  else if (args.length === 3 && args[0] === '--export') exportReviewed(read(args[1]),args[2]);
  else throw Error('Usage: node scripts/review-external.mjs [--export approval.json new-directory]');
}
