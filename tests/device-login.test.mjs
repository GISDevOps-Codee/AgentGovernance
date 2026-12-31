import { randomUUID } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../external-skills/understand-anything/understand-anything-plugin/skills/understand-publish/publish.mjs', import.meta.url));
const origin = 'https://login.example';

// Replace fetch before the real CLI loads. No account or network is required.
const mock = `
  const scenario = JSON.parse(process.env.SCENARIO);
  globalThis.fetch = async (url, options) => {
    if (options.method !== 'POST') throw new Error('Unexpected HTTP method');
    const { origin, pathname } = new URL(url);
    if (origin !== process.env.UA_CLOUD_URL) throw new Error('Unexpected server');
    if (pathname === '/api/v1/device/code') {
      return Response.json({
        device_code: crypto.randomUUID(), user_code: 'ABCD',
        verification_uri: '/verify', interval: 0.001, expires_in: 30,
        ...scenario.device
      });
    }
    if (pathname === '/api/v1/device/token') {
      console.log('Polling for approval');
      return Response.json({
        login: 'demo', access_token: process.env.MOCK_SESSION, unrelated: true,
        ...scenario.session
      });
    }
    throw new Error('Unexpected request');
  };
`;

function login(t, scenario, server = origin) {
  const home = mkdtempSync(join(tmpdir(), 'device-login-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const expected = randomUUID();
  const result = spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(mock), cli, '--login'
  ], {
    cwd: home, encoding: 'utf8', timeout: 10000,
    env: {
      HOME: home, USERPROFILE: home, PATH: process.env.PATH,
      UA_CLOUD_URL: server, MOCK_SESSION: expected, SCENARIO: JSON.stringify(scenario)
    }
  });
  assert.ifError(result.error);
  return { ...result, expected, file: join(home, '.understand-anything', 'cloud.json') };
}

for (const server of [origin, 'http://127.0.0.1:3000']) {
  test('device login stores only the session for ' + server, t => {
    const device = server === origin ? { verification_uri_complete: '/verify?step=1' } : {};
    const { status, stdout, stderr, file, expected } = login(t, { device }, server);
    assert.equal(status, 0, stderr);
    assert.ok(stdout.includes(server + (device.verification_uri_complete ?? '/verify')));
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(Object.keys(saved), [server]);
    assert.deepEqual(Object.keys(saved[server]).sort(), ['login', 'token']);
    assert.equal(saved[server].login, 'demo');
    assert.equal(saved[server].token, expected);
    assert.ok(!stdout.includes(expected) && !stderr.includes(expected));
    if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600);
  });
}

for (const [name, device, expected] of [
  ['different origin', { verification_uri: 'https://other.example/' }, /Unexpected verification origin/],
  ['different completion origin', { verification_uri_complete: '//other.example/' }, /Unexpected verification origin/],
  ['embedded username', { verification_uri: 'https://demo@login.example/' }, /Unexpected verification origin/],
  ['control character', { verification_uri_complete: '/verify\n' }, /Invalid verification link/],
  ['invalid code', { user_code: 'A\nB' }, /Invalid device code/]
]) {
  test('device login rejects ' + name + ' before polling', t => {
    const { status, stdout, stderr, file } = login(t, { device });
    assert.equal(status, 1);
    assert.match(stderr, expected);
    assert.doesNotMatch(stdout, /Polling for approval|To connect this device/);
    assert.equal(existsSync(file), false);
  });
}

test('malformed login names never reach the credential file', t => {
  const { status, stderr, file } = login(t, { session: { login: 'demo\n' } });
  assert.equal(status, 1);
  assert.match(stderr, /Invalid login name/);
  assert.equal(existsSync(file), false);
});
