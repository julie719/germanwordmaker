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
  return { code: res.code, word: res.body.word, calls, body: res.body };
}

test('only allowed words are voiced and saved', async t => {
  const { code, word, calls } = await run(t, 'ALLOW');
  assert.deepEqual({ code, word, calls }, { code: 200, word: 'Testwort', calls: ['audio', 'save'] });
});
test('BLOCK answers with a ready-made refusal word, not the blocked one', async t => {
  const { code, word, calls, body } = await run(t, 'BLOCK');
  assert.equal(code, 200);
  assert.notEqual(word, 'Testwort');
  assert.equal(body.isRefusal, true);
  assert.equal(body.id, undefined);
  assert.deepEqual(calls, []);
});
test('CARE shows and saves nothing, and is not a joke', async t => {
  const { code, word, calls, body } = await run(t, 'CARE');
  assert.deepEqual({ code, word, calls }, { code: 422, word: undefined, calls: [] });
  assert.match(body.error, /988/);
});
test('an unclear verdict shows and saves nothing', async t => {
  const { code, word, calls } = await run(t, 'Hmm');
  assert.deepEqual({ code, word, calls }, { code: 502, word: undefined, calls: [] });
});
test('the generator’s own refusal is shown but not saved', async t => {
  const { word, calls } = await run(t, 'ALLOW', true);
  assert.equal(word, 'Testwort');
  assert.ok(!calls.includes('save'));
});
