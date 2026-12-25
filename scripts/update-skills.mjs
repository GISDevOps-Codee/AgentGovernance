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
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
}).trim();

function validate(skill) {
  const { name, local_path: relative, branch, repo_url: url, last_synced_commit: old } = skill;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || relative !== `external-skills/${name}` ||
      !/^[a-f0-9]{40}$/.test(old) || skill.never_auto_activate !== true) throw Error(`Invalid registration: ${name}`);
  const dir = path.join(root, relative);
  const config = key => git(root, 'config', '-f', '.gitmodules', '--get', `submodule.${relative}.${key}`);
  if (config('path') !== relative || config('url') !== url || config('branch') !== branch ||
      !git(root, 'ls-files', '-s', '--', relative).startsWith('160000 ')) throw Error(`${name}: registration mismatch`);
  git(root, 'check-ref-format', `refs/heads/${branch}`);
  if (!fs.existsSync(path.join(dir, '.git'))) throw Error(`Run git submodule update --init -- ${relative}`);
  if (fs.realpathSync(dir) !== path.join(fs.realpathSync(root), relative) || git(dir, 'remote', 'get-url', 'origin') !== url ||
      git(dir, 'rev-parse', 'HEAD') !== old || git(dir, 'status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none')) {
    throw Error(`${name}: unexpected path, origin, revision or uncommitted changes`);
  }
  return dir;
}

function preview(skill) {
  const dir = validate(skill);
  const { branch, repo_url: url, last_synced_commit: old } = skill;
  const ref = `refs/heads/${branch}`;
  const [tip] = git(dir, 'ls-remote', '--exit-code', '--refs', 'origin', ref).split(/\s+/);
  if (tip === old) {
    console.log(`${skill.title}: current ${old.slice(0, 10)}`);
    return;
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-review-'));
  try {
    git(temp, 'clone', '--quiet', '--bare', '--shared', '--', dir, '.');
    git(temp, 'fetch', '--no-tags', '--no-recurse-submodules', '--', url, ref);
    if (git(temp, 'rev-parse', 'FETCH_HEAD') !== tip) throw Error('Upstream moved; check again');
    git(temp, 'merge-base', '--is-ancestor', old, tip);
    const log = git(temp, 'log', '--oneline', '--no-color', '-10', `${old}..${tip}`);
    console.log(`${skill.title}: ${old}..${tip} (latest 10)\n${log.replace(/[\x00-\x09\x0b-\x1f\x7f]/g, '')}`);
    return { skill, tip };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

async function main(args) {
  const check = args.length === 1 && args[0] === '--check';
  const single = args.length === 2 && args[0] === '--skill';
  if (!check && !single && args.length && !(args.length === 1 && args[0] === '--all')) {
    throw Error('Usage: update-skills [--check | --skill <name> | --all]');
  }
  let original = fs.readFileSync(manifest, 'utf8');
  const skills = JSON.parse(original);
  if (!skills.length || new Set(skills.map(skill => skill.name)).size !== skills.length) throw Error('Empty or duplicate registry');
  const selected = single ? skills.filter(skill => skill.name === args[1]) : skills;
  if (!selected.length) throw Error(`Unknown external skill: ${args[1]}`);
  const pending = [];
  for (const skill of selected) {
    try {
      const change = preview(skill);
      if (change) pending.push(change);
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
      const dir = validate(skill);
      git(dir, 'fetch', '--no-tags', '--no-recurse-submodules', 'origin', `refs/heads/${skill.branch}:refs/remotes/origin/${skill.branch}`);
      if (git(dir, 'rev-parse', 'FETCH_HEAD') !== tip) throw Error(`${skill.title}: upstream moved; review again`);
    }
    for (const { skill, tip } of pending) {
      if (fs.readFileSync(manifest, 'utf8') !== original) throw Error('Manifest changed; review again');
      const dir = validate(skill);
      git(dir, '-c', 'submodule.recurse=false', 'merge', '--ff-only', tip);
      if (git(dir, 'rev-parse', 'HEAD') !== tip) throw Error(`${skill.title}: unexpected merge result`);
      skill.last_synced_commit = tip;
      original = JSON.stringify(skills, null, 2) + '\n';
      fs.writeFileSync(`${lock}.tmp`, original, { flag: 'wx' });
      fs.renameSync(`${lock}.tmp`, manifest);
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