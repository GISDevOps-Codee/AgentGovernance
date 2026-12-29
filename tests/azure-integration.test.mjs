import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts = path.join(root, 'scripts');

test('azure pipeline YAML defines required repository resource, isolated checkouts, and scoped token', () => {
  const raw = fs.readFileSync(path.join(root, 'azure-pipelines/sync-shared-foundation-docs.yml'), 'utf8');
  const pipeline = YAML.parse(raw);

  assert.equal(pipeline.trigger, 'none');
  assert.equal(pipeline.pr, 'none');

  const repos = pipeline.resources?.repositories ?? [];
  const foundation = repos.find(r => r.repository === 'foundation');
  assert.ok(foundation, 'Expected foundation repository resource');
  assert.equal(foundation.type, 'git');
  assert.equal(foundation.name, 'TAPS/TAPS.BuildingBlocks');
  assert.ok(foundation.trigger?.paths?.include?.includes('Shared.Foundation/USAGE_GUIDE.md'));
  assert.ok(foundation.trigger?.paths?.include?.includes('Shared.Foundation/PROJECT_OVERVIEW.md'));
  assert.ok(foundation.trigger?.paths?.include?.includes('Shared.Foundation/Shared.Foundation.csproj'));

  const steps = pipeline.steps ?? [];
  const checkouts = steps.filter(s => s.checkout);
  assert.equal(checkouts.length, 2);
  for (const checkout of checkouts) {
    assert.equal(checkout.persistCredentials, false);
    assert.equal(checkout.clean, true);
  }
  assert.ok(steps.slice(0, -1).every(s => !JSON.stringify(s).includes('System.AccessToken')));
  assert.equal(steps.at(-1).env?.AZURE_DEVOPS_EXT_PAT, '$(System.AccessToken)');
  assert.equal(steps.at(-1).env?.GIT_CONFIG_KEY_0, 'http.$(Build.Repository.Uri).extraheader');
});

test('publish-shared-foundation-docs.sh passes valid az repos pr flags without stray positional arguments', t => {
  const bash = process.platform === 'win32' ? path.join(process.env.ProgramFiles, 'Git/bin/bash.exe') : 'bash';
  const syntax = spawnSync(bash, ['-n', path.join(scripts, 'publish-shared-foundation-docs.sh')], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);

  const scriptText = fs.readFileSync(path.join(scripts, 'publish-shared-foundation-docs.sh'), 'utf8');
  assert.doesNotMatch(scriptText, /--description\s+"\$description"\s+"\$changed_files"/, 'Changed files must not be passed as a bare positional argument');
  assert.match(scriptText, /Changed files: \$changed_summary/);

  // Verify with a strict fake `az` binary that rejects unexpected positional args
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'az-contract-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const remote = path.join(tmp, 'remote.git');
  const base = path.join(tmp, 'base');
  const clone = path.join(tmp, 'clone');
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  git(tmp, 'init', '--bare', remote);
  git(tmp, 'init', '-b', 'dev', base);
  fs.writeFileSync(path.join(base, 'README.md'), 'init\n');
  git(base, 'add', '.');
  git(base, 'commit', '-m', 'init');
  git(base, 'push', remote, 'dev');

  git(tmp, 'clone', '-b', 'dev', remote, clone);
  git(clone, 'switch', '--detach');
  const refs = path.join(clone, 'local-skills/shared-foundation-governance/references');
  fs.mkdirSync(refs, { recursive: true });
  for (const name of ['USAGE_GUIDE.md', 'PROJECT_OVERVIEW.md', 'version.yml']) {
    fs.writeFileSync(path.join(refs, name), `${name}\n`);
  }

  const azLog = path.join(tmp, 'az-args.log');
  const publisher = path.join(scripts, 'publish-shared-foundation-docs.sh').replaceAll('\\', '/');
  const out = execFileSync(bash, ['-c', `
    az() {
      printf '%s\n' "$*" >> "$AZ_LOG"
      case "$3" in
        list) echo "";;
        create)
          shift 3
          while [ "$#" -gt 0 ]; do
            case "$1" in
              --organization|--project|--repository|--source-branch|--target-branch|--title|--description|--query|-o)
                shift 2;;
              *)
                echo "UNEXPECTED_POSITIONAL:$1" >&2
                return 2;;
            esac
          done
          echo "42"
          ;;
        *) echo "UNEXPECTED_CMD:$3" >&2; return 2;;
      esac
    }
    export -f az
    bash "$1"
  `, 'test', publisher], {
    cwd: clone,
    encoding: 'utf8',
    env: {
      ...process.env,
      FOUNDATION_ROOT: base,
      DOCS_VERSION: '3.1.0',
      REVIEWED_VERSION: '3.0.0',
      SYSTEM_COLLECTIONURI: 'https://dev.azure.com/example/',
      SYSTEM_TEAMPROJECT: 'TAPS',
      AZ_LOG: azLog.replaceAll('\\', '/')
    }
  });

  assert.match(out.trim(), /42/);
  const logged = fs.readFileSync(azLog, 'utf8');
  assert.match(logged, /Changed files:/);
  assert.match(logged, /USAGE_GUIDE\.md/);
});
