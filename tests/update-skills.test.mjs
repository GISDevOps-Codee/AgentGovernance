import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateSkillTitle } from '../scripts/catalog.mjs';

const registry = 'governance/external-skills-manifest.json';
const skills = JSON.parse(fs.readFileSync(registry));

test('external discovery requires two trigger dimensions and explicit approval', () => {
  assert.equal(skills.length, 12);
  assert.equal(new Set(skills.map(skill => skill.name)).size, 12);
  const policy = fs.readFileSync('governance/external-skills.md', 'utf8');
  assert.match(policy, /prompt intent AND project type/);
  assert.match(policy, /Wait for fresh explicit consent/);
  for (const skill of skills) {
    validateSkillTitle(skill.title, skill.name);
    assert.equal(skill.never_auto_activate, true);
    assert.ok(skill.activation_triggers.prompt_intents.length && skill.activation_triggers.project_types.length);
    assert.equal(skill.local_path, `external-skills/${skill.name}`);
    assert.match(skill.last_synced_commit, /^[a-f0-9]{40}$/);
    assert.equal(new Date(skill.last_synced_at).toISOString(), skill.last_synced_at);
    assert.ok(skill.entries.every(entry => !entry.includes('..') && !path.isAbsolute(entry)));
  }
});

test('preview, cancellation, changed approval, scoped and bulk fast-forwards', context => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'external-test-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'protocol.file.allow=always', '-c', 'user.name=Fixture', '-c', 'user.email=test@example.org', ...args], { cwd, input: '', encoding: 'utf8' }).trim();
  git(root, 'init', '-q');
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'governance'));
  fs.copyFileSync('scripts/update-skills.mjs', path.join(root, 'scripts/update-skills.mjs'));
  const file = path.join(root, registry);
  const read = () => JSON.parse(fs.readFileSync(file));
  const run = (args, input = '') => spawnSync(process.execPath, ['scripts/update-skills.mjs', ...args], { cwd: root, input, encoding: 'utf8' });
  const advance = (skill, message) => {
    const ref = `refs/heads/${skill.branch}`;
    const parent = message === 'initial' ? [] : ['-p', git(skill.repo_url, 'rev-parse', ref)];
    fs.writeFileSync(path.join(skill.repo_url, 'skill.txt'), message);
    if (message === 'initial') fs.writeFileSync(path.join(skill.repo_url, 'old.txt'), 'old');
    else {
      fs.rmSync(path.join(skill.repo_url, 'old.txt'), { force: true });
      fs.writeFileSync(path.join(skill.repo_url, 'new.bin'), Buffer.from([0, 255]));
    }
    git(skill.repo_url, 'add', '-A');
    const tip = git(skill.repo_url, 'commit-tree', git(skill.repo_url, 'write-tree'), ...parent, '-m', message);
    git(skill.repo_url, 'update-ref', ref, tip);
    return tip;
  };
  const records = [skills[0], skills.find(skill => skill.name === 'graphify')].map(source => {
    const skill = { ...source, repo_url: path.join(root, source.name) };
    git(root, 'init', '-q', '-b', skill.branch, skill.repo_url);
    skill.last_synced_commit = advance(skill, 'initial');
    const dir = path.join(root, skill.local_path);
    fs.mkdirSync(dir, { recursive: true });
    for (const name of ['skill.txt', 'old.txt']) fs.copyFileSync(path.join(skill.repo_url, name), path.join(dir, name));
    fs.writeFileSync(path.join(dir, 'wrapper.txt'), 'local');
    git(root, 'add', skill.local_path);
    return skill;
  });
  const original = JSON.stringify(records, null, 2) + '\n';
  fs.writeFileSync(file, original);
  const [first, second] = records;
  const one = ['--skill', first.name];
  const approve = (scope, pending) => `approve ${scope} ${createHash('sha256').update(JSON.stringify(pending)).digest('hex').slice(0, 12)}\n`;
  const tip = advance(first, 'first change');
  const next = advance(second, 'second change');
  const preview = run(['--check']);
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /first change/);
  assert.match(preview.stdout, /Patch SHA-256: [a-f0-9]{64}/);
  assert.match(preview.stdout, /GIT binary patch/);
  assert.match(preview.stdout, /\+first change/);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  const dir = path.join(root, first.local_path);
  const dry = run(['--repo', first.name, '--dry-run']);
  assert.equal(dry.status, 0, dry.stderr);
  assert.doesNotMatch(dry.stdout, /second change/);
  assert.equal(fs.readFileSync(path.join(dir, 'skill.txt'), 'utf8'), 'initial');
  assert.equal(fs.existsSync(path.join(dir, '.git')), false);
  assert.notEqual(run(one, 'no\n').status, 0);
  assert.notEqual(run(['--skill', 'unknown']).status, 0);
  const latest = advance(first, 'newer change');
  assert.notEqual(run(one, approve(first.name, [{ skill: first, tip }])).status, 0);
  assert.deepEqual(read(), records);
  const approval = approve(first.name, [{ skill: first, tip: latest }]);
  fs.writeFileSync(`${file}.lock.tmp`, 'occupied');
  assert.notEqual(run(one, approval).status, 0);
  assert.equal(git(root, 'diff', '--name-only'), '');
  assert.equal(fs.existsSync(path.join(dir, 'new.bin')), false);
  fs.unlinkSync(`${file}.lock.tmp`);
  const result = run(['--repo', first.name], approval);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(read(), [{ ...first, last_synced_commit: latest, last_synced_at: read()[0].last_synced_at }, second]);
  assert.equal(fs.readFileSync(path.join(dir, 'skill.txt'), 'utf8'), 'newer change');
  assert.equal(fs.readFileSync(path.join(dir, 'wrapper.txt'), 'utf8'), 'local');
  assert.equal(fs.existsSync(path.join(dir, 'old.txt')), false);
  assert.deepEqual(fs.readFileSync(path.join(dir, 'new.bin')), Buffer.from([0, 255]));
  git(root, 'add', first.local_path);
  const dirty = path.join(root, second.local_path, 'local.txt');
  fs.writeFileSync(dirty, 'local');
  const all = approve('all', [{ skill: second, tip: next }]);
  assert.notEqual(run(['--all'], all).status, 0);
  fs.unlinkSync(dirty);
  const bulk = run(['--all'], all);
  assert.equal(bulk.status, 0, bulk.stderr);
  assert.equal(read()[1].last_synced_commit, next);
});