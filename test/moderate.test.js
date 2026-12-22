import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readVerdict } from '../api/_lib/moderate.js';
import generate from '../api/generate.js';

test('readVerdict takes only a clear answer', () => {
  assert.equal(readVerdict(' ALLOW\n'), 'ALLOW');
  assert.equal(readVerdict('BLOCK.'), 'BLOCK');
  for (const text of ['', 'allow', 'ALLOWED', 'ALLOW or BLOCK', 'I would ALLOW this']) assert.throws(() => readVerdict(text), text);
});

// Runs the generate endpoint with a fake Claude and records what else it called.
async function run(t, verdict, isRefusal = false) {
  const calls = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const reply = data => ({ ok: true, json: async () => data, headers: new Headers() });
    if (String(url).includes('/v1/messages')) {
      const text = JSON.parse(body).system.includes('You are the moderator')
        ? verdict : JSON.stringify({ word: 'Testwort', parts: [], isRefusal });
      return reply({ content: [{ type: 'text', text }] });
    }
    if (String(url).includes('text-to-speech')) { calls.push('audio'); return reply({}); }
    if (String(url).endsWith('/pipeline')) { calls.push('save'); return reply(JSON.parse(body).map(() => ({ result: 1 }))); }
    return reply({ result: 1 });
  });
  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; }, setHeader() {}, end() {} };
  await generate({ method: 'POST', headers: {}, body: { concept: 'x' } }, res);
  return { code: res.code, word: res.body.word, calls };
}

test('only allowed words are voiced and saved', async t => {
  assert.deepEqual(await run(t, 'ALLOW'), { code: 200, word: 'Testwort', calls: ['audio', 'save'] });
});
for (const verdict of ['BLOCK', 'CARE']) {
  test(`${verdict} shows and saves nothing`, async t => {
    assert.deepEqual(await run(t, verdict), { code: 422, word: undefined, calls: [] });
  });
}
test('an unclear verdict shows and saves nothing', async t => {
  assert.deepEqual(await run(t, 'Hmm'), { code: 502, word: undefined, calls: [] });
});
test('a refusal is shown but not saved, unless someone may need help', async t => {
  assert.deepEqual(await run(t, 'BLOCK', true), { code: 200, word: 'Testwort', calls: ['audio'] });
  t.mock.restoreAll();
  assert.equal((await run(t, 'CARE', true)).code, 422);
});
