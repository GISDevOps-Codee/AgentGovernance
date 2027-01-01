import test from 'node:test';
import assert from 'node:assert/strict';
import { qaHandoff } from '../local-skills/feature-qa/handoff.mjs';

const documentUrl = 'https://docs.example/123/qa.md';
function setup(options = {}, overrides = {}) {
  const calls = [];
  let saved;
  const tracker = {
    verify() { calls.push('verify'); return true; },
    find() { calls.push('find'); return null; },
    create(item) {
      calls.push('create');
      saved = { ...item, id: 9, url: 'https://tracker.example/9',
        description: '[QA document](' + item.documentUrl + ')' };
      return saved.id;
    },
    read() {
      calls.push('read');
      return { ...saved, documentUrl: saved.description.match(/\[QA document\]\(([^)]+)\)/)?.[1] };
    },
    ...overrides,
  };
  const flow = qaHandoff({ feature: 'Export', type: 'ticket', destination: 'Orders', documentUrl, tracker, ...options });
  return { flow, calls, saved: () => saved };
}

test('only the dedicated QA answer can start a tracker call', async () => {
  for (const reply of ['Document only', 'No', 'Cancel', '', undefined, 'continue', 'all skills', 'not yes']) {
    const { flow, calls } = setup();
    assert.match(flow.question, /Yes or All/);
    assert.equal((await flow.answer(reply)).status, 'document only');
    assert.deepEqual(calls, []);
  }
});

test('each affirmative choice submits one linked item and verifies the saved link', async () => {
  for (const [reply, type] of [['yes', 'ticket'], [' ALL ', 'user story'], ['Document + Ticket/User Story', 'ticket']]) {
    const { flow, calls, saved } = setup({ type });
    const [result, repeat] = await Promise.all([flow.answer(reply), flow.answer(reply)]);
    assert.deepEqual(result, { status: 'created', id: 9, url: 'https://tracker.example/9', documentUrl });
    assert.deepEqual(result, repeat);
    assert.equal(saved().type, type);
    assert.equal(saved().description, '[QA document](' + documentUrl + ')');
    assert.deepEqual(calls, ['verify', 'find', 'create', 'read']);
  }
});

test('missing details, local links, inaccessible plans and existing items block submission', async () => {
  for (const [options, adapter] of [[{ type: '' }], [{ documentUrl: 'docs/test.md' }], [{ documentUrl: 'file:///test.md' }],
    [{}, { verify: () => false }], [{}, { find: () => ({ id: 8 }) }], [{}, { find: () => undefined }]]) {
    const { flow, calls } = setup(options, adapter);
    await flow.answer('Yes');
    assert.ok(!calls.includes('create'));
  }
});

test('lost link and uncertain writes never trigger automatic resubmission', async () => {
  for (const [status, read] of [['check link', () => ({ id: 9, destination: 'Orders', type: 'ticket', url: 'https://tracker.example/9' })],
    ['creation unconfirmed', () => { throw Error('timeout'); }]]) {
    const { flow, calls } = setup({}, { read });
    assert.equal((await flow.answer('All')).status, status);
    await flow.answer('Yes');
    assert.equal(calls.filter(c => c === 'create').length, 1);
  }
});

test('cancel while checking a duplicate prevents a tracker write', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const { flow, calls } = setup({}, { find: () => pending });
  const result = flow.answer('yes');
  const cancel = flow.answer('Cancel');
  finish(null);
  await Promise.all([result, cancel]);
  assert.ok(!calls.includes('create'));
});
