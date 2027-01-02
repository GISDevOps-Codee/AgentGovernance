import assert from 'node:assert/strict';
import test from 'node:test';
import { preserveOpenClawProviderCompat } from '../dist/openclaw-provider-compat.js';

const check = baseUrl => preserveOpenClawProviderCompat({
  api: 'openai-responses', provider: 'relay', id: 'model', baseUrl,
});

test('OpenClaw keeps native Responses endpoints direct', () => {
  for (const url of [
    'https://API.OPENAI.COM:8443/v1',
    'https://api.openai.com./v1',
    'https://chatgpt.com/v1',
    'https://example.openai.azure.com/v1',
  ]) {
    assert.equal(check(url).ok, false, url);
  }
  assert.equal(check('invalid').ok, false);
});

test('OpenClaw uses only the hostname to recognize native Responses routes', () => {
  for (const url of [
    'https://api.openai.com.example.org/v1',
    'https://relay.example.org/api.openai.com',
    'https://relay.example.org/v1?name=api.openai.com',
    'https://relay.example.org/v1#api.openai.com',
  ]) {
    assert.deepEqual(check(url), { ok: true, compat: {
      supportsStore: true, supportsPromptCacheKey: false, supportsInstructions: false,
    } }, url);
  }
});
