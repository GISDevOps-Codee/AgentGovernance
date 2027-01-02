import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { syncSharedFoundationDocs } from '../scripts/sync-shared-foundation-docs.mjs';

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
const psExecutable = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
const hasPowerShell = spawnSync(psExecutable, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { stdio: 'ignore' }).error == null;
const skill = 'local-skills/shared-foundation-governance';
const references = `${skill}/references`;
const write = (root, file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
function workspace(context) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'foundation-docs-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  return root;
}
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function runSyncContractAssertions(context, invokeSync) {
  const root = workspace(context);
  const project = version => write(root, 'package.xml', `<Project><PropertyGroup><PackageVersion>${version}</PackageVersion></PropertyGroup></Project>`);
  project('4.0.1');
  write(root, 'guide.md', 'User guide\r\n');
  write(root, 'overview.md', 'Overview\n');
  write(root, `${skill}/SKILL.md`, '---\nmetadata:\n  foundation_version: "4.0.0"\n---\n');
  const sync = (...args) => invokeSync(root, ...args);
  assert.match(sync('-Check'), /4\.0\.0/);
  assert.ok(!fs.existsSync(path.join(root, references)));
  sync('-ReleaseTag', 'refs/tags/v4.0.1');
  const guide = path.join(root, references, 'USAGE_GUIDE.md');
  assert.equal(fs.readFileSync(guide, 'utf8'), 'User guide\n');
  const modified = fs.statSync(guide).mtimeMs;
  sync();
  assert.equal(fs.statSync(guide).mtimeMs, modified);
  project('4.0.2');
  sync();
  assert.equal(fs.readFileSync(path.join(root, references, 'version.yml'), 'utf8'), 'shared-foundation-version: 4.0.2\n');
  assert.equal(fs.statSync(guide).mtimeMs, modified);
  write(root, 'guide.md', 'Revised\n');
  sync();
  assert.equal(fs.readFileSync(guide, 'utf8'), 'Revised\n');
  write(root, 'package.xml', '<Project><PropertyGroup><TargetFramework>net11.0</TargetFramework></PropertyGroup></Project>');
  write(root, 'Directory.Build.props', '<Project><PropertyGroup><Version>4.0.3</Version></PropertyGroup></Project>');
  sync();
  assert.equal(fs.readFileSync(path.join(root, references, 'version.yml'), 'utf8'), 'shared-foundation-version: 4.0.3\n');
  write(root, 'guide.md', 'Not validated yet\n');
  assert.throws(() => sync('-ReleaseTag', 'v9.0.0'));
  project('$(Unknown)');
  assert.throws(() => sync());
  project('4.0.3');
  fs.unlinkSync(path.join(root, 'overview.md'));
  assert.throws(() => sync());
  assert.equal(fs.readFileSync(guide, 'utf8'), 'Revised\n');
}

test('node sync previews, copies deterministically, supports Directory.Build.props and validates inputs before writing', context => {
  runSyncContractAssertions(context, (root, ...args) => {
    const check = args.includes('-Check');
    const tagIdx = args.indexOf('-ReleaseTag');
    const releaseTag = tagIdx >= 0 ? args[tagIdx + 1] : '';
    return JSON.stringify(syncSharedFoundationDocs({
      sourceRoot: root,
      governanceRoot: root,
      projectFile: 'package.xml',
      userGuide: 'guide.md',
      overview: 'overview.md',
      releaseTag,
      check
    }));
  });
});

test('node sync validates XML comments before reading project or fallback versions', context => {
  const root = workspace(context);
  const project = body => `<Project><PropertyGroup>${body}</PropertyGroup></Project>`;
  const version = '<Version>4.0.1</Version>';
  const sync = () => syncSharedFoundationDocs({
    sourceRoot: root, governanceRoot: root, projectFile: 'package.xml',
    userGuide: 'guide.md', overview: 'overview.md'
  });
  write(root, 'guide.md', 'Original guide');
  write(root, 'overview.md', 'Overview');
  write(root, `${skill}/SKILL.md`, '---\nmetadata:\n  foundation_version: "4.0.1"\n---\n');
  write(root, 'package.xml', project(`<!----><!--\n<PackageVersion>9.0.0</PackageVersion>\n-->${version}`));
  assert.equal(sync().Version, '4.0.1');
  write(root, 'package.xml', project('<Version>4.<!-- patch -->0.1</Version>'));
  assert.equal(sync().Version, '4.0.1');
  write(root, 'guide.md', 'Pending change');
  const guide = path.join(root, references, 'USAGE_GUIDE.md');
  for (const invalid of ['<!-- unfinished', '<!-- outer <!-- nested --> -->', '<!-- a -- b -->', '<!-- trailing --->']) {
    write(root, 'package.xml', project(version + invalid));
    assert.throws(sync, /Invalid XML comment in package\.xml/);
    assert.equal(fs.readFileSync(guide, 'utf8'), 'Original guide');
  }
  write(root, 'package.xml', project('<Ver<!-- split -->sion>4.0.1</Version>'));
  assert.throws(sync, /Invalid XML comment in package\.xml/);
  assert.equal(fs.readFileSync(guide, 'utf8'), 'Original guide');
  write(root, 'package.xml', project('<!-- version comes from props -->'));
  write(root, 'Directory.Build.props', project(version + '<!-- unfinished'));
  assert.throws(sync, /Invalid XML comment in Directory\.Build\.props/);
  assert.equal(fs.readFileSync(guide, 'utf8'), 'Original guide');
  write(root, 'Directory.Build.props', project(`<!-- valid -->${version}`));
  assert.equal(sync().Version, '4.0.1');
  assert.equal(fs.readFileSync(guide, 'utf8'), 'Pending change');
});

test('powershell sync previews, copies deterministically and validates inputs before writing', { skip: !hasPowerShell }, context => {
  runSyncContractAssertions(context, (root, ...args) =>
    execFileSync(psExecutable, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(scripts, 'sync-shared-foundation-docs.ps1'), '-SourceRoot', root, '-GovernanceRoot', root, '-ProjectFile', 'package.xml', '-UserGuide', 'guide.md', '-Overview', 'overview.md', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  );
});

test('publisher retries a missing PR, reuses the branch and skips identical target contents', context => {
  const root = workspace(context);
  const remote = path.join(root, 'remote.git');
  git(root, 'init', '--bare', remote);
  const base = path.join(root, 'base');
  git(root, 'init', '-b', 'dev', base);
  write(base, 'initial', 'initial');
  git(base, 'add', '.'); git(base, 'commit', '-m', 'base'); git(base, 'push', remote, 'dev');
  const branch = 'docs/sync-shared-foundation-v3.0.2';
  const bash = process.platform === 'win32' ? path.join(process.env.ProgramFiles, 'Git/bin/bash.exe') : 'bash';
  const publisher = path.join(scripts, 'publish-shared-foundation-docs.sh').replaceAll('\\', '/');
  let runs = 0;
  function publish(fail = false) {
    const clone = path.join(root, `run${++runs}`);
    git(root, 'clone', '-b', 'dev', remote, clone);
    git(clone, 'switch', '--detach');
    for (const name of ['USAGE_GUIDE.md', 'PROJECT_OVERVIEW.md', 'version.yml']) write(clone, `${references}/${name}`, `${name}\n`);
    return execFileSync(bash, ['-c', `
      az() {
        case "$3" in
          list) if test -f "$PR_STATE"; then echo 123; fi;;
          create) test "$FAIL" = no || return 1; test ! -f "$PR_STATE" || return 1; touch "$PR_STATE";;
          update) test -f "$PR_STATE";;
          *) return 1;;
        esac
      }
      export -f az
      bash "$1"`, 'test', publisher], { cwd: clone, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FOUNDATION_ROOT: base, DOCS_VERSION: '3.0.2', REVIEWED_VERSION: '3.0.1', SYSTEM_COLLECTIONURI: 'https://example.test/', SYSTEM_TEAMPROJECT: 'test', PR_STATE: path.join(root, 'pr').replaceAll('\\', '/'), FAIL: fail ? 'yes' : 'no' } });
  }
  assert.throws(() => publish(true));
  const tip = git(remote, 'rev-parse', branch);
  publish(); publish();
  assert.ok(fs.existsSync(path.join(root, 'pr')));
  assert.equal(git(remote, 'rev-parse', branch), tip);
  git(remote, 'update-ref', 'refs/heads/dev', tip);
  assert.match(publish(), /no PR needed/);
});