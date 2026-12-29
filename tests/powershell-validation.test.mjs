import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const psExecutable = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
const hasPowerShell = spawnSync(psExecutable, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { stdio: 'ignore' }).error == null;

test('all PowerShell scripts satisfy static execution-policy and safety checks', () => {
  const files = [];
  for (const dir of ['scripts', 'tools']) {
    const full = path.join(root, dir);
    for (const entry of fs.readdirSync(full)) {
      if (entry.endsWith('.ps1')) files.push(path.join(full, entry));
    }
  }
  assert.ok(files.length >= 4, 'Expected at least 4 PowerShell scripts');
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file).replaceAll('\\', '/');
    assert.doesNotMatch(content, /\bSet-ExecutionPolicy\b/i, `${rel} must not call Set-ExecutionPolicy`);
    assert.doesNotMatch(content, /-ExecutionPolicy\s+Bypass\b/i, `${rel} must not use -ExecutionPolicy Bypass`);
  }
});

test('PowerShell AST validator passes all scripts with live pwsh', { skip: !hasPowerShell }, () => {
  const res = spawnSync(psExecutable, [
    '-NoProfile',
    '-NonInteractive',
    '-File',
    path.join(root, 'scripts/validate-powershell.ps1')
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  assert.match(res.stdout, /Validated \d+ PowerShell script\(s\) successfully\./);
});
