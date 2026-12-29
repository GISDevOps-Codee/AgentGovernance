import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { entries, exportReviewed } from '../scripts/review-external.mjs';

test('export includes only the exact approved entry and refuses stale approvals', t => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(),'reviewed-'));
  t.after(() => fs.rmSync(parent,{recursive:true,force:true}));
  const output = path.join(parent,'bundle');
  const rows = entries();
  const graph = rows.find(r => r.file.includes('/graphify/'));
  assert.match(graph.file,/\/governed\/graphify\/SKILL\.md$/);
  assert.doesNotMatch(fs.readFileSync(graph.file,'utf8'),/pip install|break-system-packages/);
  assert.ok(rows.some(r => r.file.endsWith('/grilling/SKILL.md')));
  assert.ok(!rows.some(r => r.file.endsWith('/grill-me/SKILL.md')));
  const ok = {...graph,scope:'read-only',reviewer:'Test'};
  for (const override of [{revision:'wrong'},{sha256:'wrong'},{reviewer:''},{scope:'run'},{file:'hooks.json'}]) {
    assert.throws(() => exportReviewed([{...ok,...override}],output));
    assert.equal(fs.existsSync(output),false);
  }
  assert.throws(() => exportReviewed([ok,ok],output));
  exportReviewed([ok],output);
  assert.deepEqual(fs.readFileSync(path.join(output,ok.file)),fs.readFileSync(ok.file));
  assert.throws(() => exportReviewed([ok],output));
  const files = fs.readdirSync(output,{recursive:true,withFileTypes:true}).filter(f=>f.isFile());
  assert.deepEqual(files.map(f=>f.name),['SKILL.md']);
});

test('Enterprise sync cannot apply a floating reference', () => {
  for (const args of [[],['--ref','main']]) {
    const result = spawnSync(process.execPath,['scripts/sync.mjs',...args],{encoding:'utf8',env:{...process.env,AGENT_GOVERNANCE_MODE:'enterprise'}});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/reviewed commit SHA/);
  }
});

test('pipeline checkout does not retain Git authorization', () => {
  const {steps} = YAML.parse(fs.readFileSync('azure-pipelines/sync-shared-foundation-docs.yml','utf8'));
  assert.equal(steps.filter(s=>s.checkout && s.persistCredentials===false).length,2);
  assert.ok(steps.slice(0,-1).every(s=>!JSON.stringify(s).includes('System.AccessToken')));
  assert.ok(steps.at(-1).env.GIT_CONFIG_KEY_0.includes('Build.Repository.Uri'));
  const cloud = YAML.parse(fs.readFileSync('examples/copilot-setup-steps.yml','utf8'));
  assert.ok(cloud.jobs['copilot-setup-steps'].steps.filter(s=>s.uses).every(s=>s.with['persist-credentials']===false));
});

test('installer policy and download pin contract in source', () => {
  const setup = fs.readFileSync('tools/Setup-DotNetEnvironment.ps1','utf8');
  assert.doesNotMatch(setup,/Set-ExecutionPolicy|-ExecutionPolicy\s+Bypass/i);
  assert.match(setup,/\[string\]\$Scope = 'User'/);
  assert.match(setup,/if \(\$PersistEnvironment\) \{\s+Ensure-PersistentDotNetEnvironment/);
  assert.match(setup,/-not \$UpdateProfiles.IsPresent/);
  const downloads = setup.match(/^\s*Save-RemoteFile -Uri .+$/gm);
  assert.equal(downloads.length,3);
  for (const call of downloads) assert.match(call,/-ExpectedSha256 \$(Credential|Sdk)InstallerSha256/);
  assert.match(setup,/Get-FileHash -LiteralPath \$DestinationPath -Algorithm SHA256[\s\S]+if \(\$actual -ne \$ExpectedSha256\) \{\s+throw/);
});
