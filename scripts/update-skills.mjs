import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = path.join(root, 'governance/external-skills-manifest.json');
const git = (cwd, ...args) => execFileSync('git', ['--no-optional-locks', ...args], {
  cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
}).trim();

function validate(skill) {
  const { name, local_path: relative, branch, repo_url: url, last_synced_commit: old } = skill;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || relative !== `external-skills/${name}` ||
      !/^[a-f0-9]{40}$/.test(old) || skill.never_auto_activate !== true) throw Error(`Invalid registration: ${name}`);
  const dir = path.join(root, relative);
  if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\.git$/.test(url) && !path.isAbsolute(url)) throw Error(`${name}: invalid origin`);
  git(root, 'check-ref-format', `refs/heads/${branch}`);
  if (fs.realpathSync(dir) !== path.join(fs.realpathSync(root), relative) || fs.existsSync(path.join(dir, '.git')) ||
      git(root, 'diff', '--name-only', '--', relative) || git(root, 'ls-files', '--others', '--exclude-standard', '--', relative)) {
    throw Error(`${name}: unexpected path or local edits`);
  }
}

function remoteTip(skill) {
  return git(root, 'ls-remote', '--exit-code', '--refs', '--', skill.repo_url, `refs/heads/${skill.branch}`).split(/\s+/)[0];
}

function review(skill, tip, publish) {
  validate(skill);
  const { branch, repo_url: url, last_synced_commit: old } = skill;
  const base = fs.realpathSync(os.tmpdir());
  const relative = path.relative(fs.realpathSync(root), base);
  if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..') throw Error('Temporary storage must be outside the workspace');
  const temp = fs.mkdtempSync(path.join(base, 'skill-review-'));
  try {
    git(temp, 'init', '--quiet', '--bare');
    const fetch = depth => {
      git(temp, 'fetch', depth, '--no-tags', '--no-recurse-submodules', '--', url, `refs/heads/${branch}`);
      if (git(temp, 'rev-parse', 'FETCH_HEAD') !== tip) throw Error('Upstream moved; check again');
    };
    fetch('--depth=32');
    try {
      git(temp, 'merge-base', '--is-ancestor', old, tip);
    } catch (error) {
      if (git(temp, 'rev-parse', '--is-shallow-repository') !== 'true') throw error;
      fetch('--unshallow');
      git(temp, 'merge-base', '--is-ancestor', old, tip);
    }
    if (git(temp, 'ls-tree', '-r', tip).split('\n').some(line => line.startsWith('160000 '))) throw Error('Nested gitlink in upstream');
    const indexed = new Set(git(root, 'ls-files', '-s', '-z', '--', skill.local_path).split('\0'));
    for (const entry of git(temp, 'ls-tree', '-rz', old).split('\0').filter(Boolean)) {
      const [header, ...parts] = entry.split('\t');
      const [mode, , hash] = header.split(' ');
      if (!indexed.has(`${mode} ${hash} 0\t${skill.local_path}/${parts.join('\t')}`)) throw Error(`${skill.name}: index differs from recorded revision`);
    }
    const patch = path.join(temp, 'changes.patch');
    git(temp, 'diff', '--binary', '--no-renames', '--no-ext-diff', '--no-textconv', `--output=${patch}`, old, tip);
    const apply = (...flags) => {
      if (fs.statSync(patch).size) git(root, 'apply', '--whitespace=nowarn', `--directory=${skill.local_path}`, ...flags, patch);
    };
    apply('--check');
    if (publish) {
      apply();
      try { publish(); } catch (error) {
        apply('--reverse');
        throw error;
      }
      return;
    }
    const log = git(temp, 'log', '--oneline', '--no-color', '-10', `${old}..${tip}`);
    console.log(`${skill.title}: ${old}..${tip} (latest 10)\n${log.replace(/[\x00-\x09\x0b-\x1f\x7f]/g, '')}`);
    console.log(git(temp, 'diff', '--shortstat', old, tip));
    // Escape terminal controls for display only. Never rewrite the Git patch.
    const display = text => text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,
      ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4,'0'));
    const bytes = fs.readFileSync(patch);
    console.log('Patch SHA-256:', createHash('sha256').update(bytes).digest('hex'));
    console.log('File totals (binary files use - counts):');
    console.log(display(git(temp,'diff','--no-ext-diff','--no-textconv','--no-renames','--numstat',old,tip)));
    console.log(display(bytes.toString('utf8')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function main(args) {
  const check = args.includes('--check') || args.includes('--dry-run');
  args = args.filter(arg => !['--check', '--dry-run'].includes(arg));
  const single = args.length === 2 && ['--skill', '--repo'].includes(args[0]);
  if (!single && args.length && !(args.length === 1 && args[0] === '--all')) {
    throw Error('Usage: update-skills [--skill <name> | --repo <name> | --all] [--check | --dry-run]');
  }
  let original = fs.readFileSync(manifest, 'utf8');
  const skills = JSON.parse(original);
  if (!skills.length || new Set(skills.map(skill => skill.name)).size !== skills.length) throw Error('Empty or duplicate registry');
  const selected = single ? skills.filter(skill => skill.name === args[1]) : skills;
  if (!selected.length) throw Error(`Unknown external skill: ${args[1]}`);
  const pending = [];
  for (const skill of selected) {
    try {
      validate(skill);
      const tip = remoteTip(skill);
      if (tip === skill.last_synced_commit) {
        console.log(`${skill.title}: current ${tip.slice(0, 10)}`);
        continue;
      }
      review(skill, tip);
      pending.push({ skill, tip });
    } catch (error) {
      console.error(`${skill.title}: blocked: ${error.message}`);
      process.exitCode = 1;
    }
  }
  if (check || process.exitCode || !pending.length) return;
  const digest = createHash('sha256').update(JSON.stringify(pending)).digest('hex').slice(0, 12);
  const approval = `approve ${single ? args[1] : 'all'} ${digest}`;
  const input = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await input.question(`Type "${approval}" to merge the reviewed changes: `);
    if (answer !== approval) throw Error('Cancelled; nothing merged');
  } finally {
    input.close();
  }
  const lock = `${manifest}.lock`;
  fs.closeSync(fs.openSync(lock, 'wx'));
  try {
    for (const { skill, tip } of pending) {
      if (remoteTip(skill) !== tip) throw Error(`${skill.title}: upstream moved; review again`);
    }
    for (const { skill, tip } of pending) {
      if (fs.readFileSync(manifest, 'utf8') !== original) throw Error('Manifest changed; review again');
      review(skill, tip, () => {
        if (fs.readFileSync(manifest, 'utf8') !== original) throw Error('Manifest changed; review again');
        skill.last_synced_commit = tip;
        skill.last_synced_at = new Date().toISOString();
        original = JSON.stringify(skills, null, 2) + '\n';
        fs.writeFileSync(`${lock}.tmp`, original, { flag: 'wx' });
        fs.renameSync(`${lock}.tmp`, manifest);
      });
      console.log(`${skill.title}: updated to ${tip}`);
    }
  } finally {
    fs.unlinkSync(lock);
  }
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});