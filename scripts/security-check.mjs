// Unified automated security readiness verification for AgentGovernance.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const asJson = process.argv.includes('--json');
const checks = [];

function record(name, status, detail) {
  checks.push({ name, status, detail });
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

// 1. GitHub CI workflow presence and credential hygiene
try {
  const ciPath = '.github/workflows/ci.yml';
  if (!fs.existsSync(path.join(root, ciPath))) {
    record('github-ci-workflow', 'FAIL', `Missing ${ciPath}`);
  } else {
    const ci = YAML.parse(read(ciPath));
    const checkouts = Object.values(ci.jobs ?? {})
      .flatMap(job => job.steps ?? [])
      .filter(step => typeof step.uses === 'string' && step.uses.startsWith('actions/checkout@'));
    const allSafe = checkouts.length > 0 && checkouts.every(step => step.with?.['persist-credentials'] === false);
    const readOnly = ci.permissions?.contents === 'read';
    if (allSafe && readOnly) {
      record('github-ci-workflow', 'PASS', `${checkouts.length} checkout step(s) with persist-credentials: false and contents: read`);
    } else {
      record('github-ci-workflow', 'FAIL', `Least-privilege check failed (allSafe=${allSafe}, readOnly=${readOnly})`);
    }
  }
} catch (err) {
  record('github-ci-workflow', 'FAIL', err.message);
}

// 2. Azure DevOps pipeline credential hygiene
try {
  const az = YAML.parse(read('azure-pipelines/sync-shared-foundation-docs.yml'));
  const checkouts = (az.steps ?? []).filter(s => s.checkout);
  const noPersist = checkouts.length === 2 && checkouts.every(s => s.persistCredentials === false);
  const tokenOnlyLast = (az.steps ?? []).slice(0, -1).every(s => !JSON.stringify(s).includes('System.AccessToken'));
  const hasFoundationRepo = (az.resources?.repositories ?? []).some(r => r.repository === 'foundation' && r.name === 'TAPS/TAPS.BuildingBlocks');
  if (noPersist && tokenOnlyLast && hasFoundationRepo) {
    record('azure-pipeline-hygiene', 'PASS', 'Scoped token, persistCredentials: false, and foundation resource configured');
  } else {
    record('azure-pipeline-hygiene', 'FAIL', `Checks failed (noPersist=${noPersist}, tokenOnlyLast=${tokenOnlyLast}, hasFoundationRepo=${hasFoundationRepo})`);
  }
} catch (err) {
  record('azure-pipeline-hygiene', 'FAIL', err.message);
}

// 3. Installer script execution-policy & SHA-256 contract
try {
  const setup = read('tools/Setup-DotNetEnvironment.ps1');
  const noBypass = !/Set-ExecutionPolicy|-ExecutionPolicy\s+Bypass/i.test(setup);
  const downloads = setup.match(/^\s*Save-RemoteFile -Uri .+$/gm) ?? [];
  const allPinned = downloads.length === 3 && downloads.every(line => /-ExpectedSha256 \$(Credential|Sdk)InstallerSha256/.test(line));
  if (noBypass && allPinned) {
    record('installer-policy-contract', 'PASS', `No execution-policy bypass; ${downloads.length} downloads SHA-256 pinned`);
  } else {
    record('installer-policy-contract', 'FAIL', `noBypass=${noBypass}, allPinned=${allPinned}`);
  }
} catch (err) {
  record('installer-policy-contract', 'FAIL', err.message);
}

// 4. Shell script syntax checks
try {
  const shFiles = ['scripts/publish-shared-foundation-docs.sh', 'scripts/sync-upstream-skills.sh', 'scripts/update-skills.sh'];
  const bad = [];
  for (const file of shFiles) {
    const res = spawnSync('bash', ['-n', file], { cwd: root, encoding: 'utf8' });
    if (res.status !== 0) bad.push(`${file}: ${res.stderr.trim()}`);
  }
  record('shell-syntax', bad.length ? 'FAIL' : 'PASS', bad.length ? bad.join('; ') : `${shFiles.length} shell scripts passed bash -n`);
} catch (err) {
  record('shell-syntax', 'FAIL', err.message);
}

// 5. PowerShell runtime AST validation
const psExecutable = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
const probe = spawnSync(psExecutable, ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' });
if (probe.error) {
  record('powershell-runtime', 'SKIP', `${psExecutable} not installed in this environment`);
} else {
  const res = spawnSync(psExecutable, ['-NoProfile', '-NonInteractive', '-File', path.join(root, 'scripts/validate-powershell.ps1')], { cwd: root, encoding: 'utf8' });
  record('powershell-runtime', res.status === 0 ? 'PASS' : 'FAIL', res.status === 0 ? res.stdout.trim().split('\n').at(-1) : (res.stderr || res.stdout).trim());
}

// 6. Publication guard presence
try {
  const guardPath = path.join(root, 'scripts/publication-guard.mjs');
  const exists = fs.existsSync(guardPath);
  record('publication-guard-script', exists ? 'PASS' : 'FAIL', exists ? 'scripts/publication-guard.mjs present' : 'Missing publication guard');
} catch (err) {
  record('publication-guard-script', 'FAIL', err.message);
}

// 7. Dependency lockfile check
try {
  const hasLock = fs.existsSync(path.join(root, 'package-lock.json'));
  const pkg = JSON.parse(read('package.json'));
  const depCount = Object.keys(pkg.dependencies ?? {}).length;
  record('dependency-lockfile', hasLock ? 'PASS' : 'FAIL', hasLock ? `package-lock.json present (${depCount} runtime dependency)` : 'Missing package-lock.json');
} catch (err) {
  record('dependency-lockfile', 'FAIL', err.message);
}

const failed = checks.filter(c => c.status === 'FAIL').length;
const skipped = checks.filter(c => c.status === 'SKIP').length;
const passed = checks.filter(c => c.status === 'PASS').length;

if (asJson) {
  console.log(JSON.stringify({ summary: { passed, failed, skipped }, checks }, null, 2));
} else {
  for (const c of checks) {
    console.log(`[${c.status}] ${c.name}: ${c.detail}`);
  }
  console.log(`\nSecurity check summary: ${passed} passed, ${failed} failed, ${skipped} skipped.`);
}

process.exit(failed > 0 ? 1 : 0);
