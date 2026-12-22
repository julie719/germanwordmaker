import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removeWord } from '../api/_lib/store.js';

// Stands in for Redis: answers the two GETs and records the pipeline.
function fakeStore(t, slugTarget) {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    const data = JSON.parse(body);
    if (String(url).endsWith('/pipeline')) {
      sent.push(...data);
      return { ok: true, json: async () => data.map(() => ({ result: 1 })) };
    }
    const result = data[1] === 'word:7' ? JSON.stringify({ word: 'Kaffee' }) : slugTarget;
    return { ok: true, json: async () => ({ result }) };
  });
  return sent;
}

test('removeWord clears everything stored with the word', async t => {
  const sent = fakeStore(t, 'word:7');
  assert.equal((await removeWord('7')).word, 'Kaffee');
  assert.deepEqual(sent, [
    ['lrem', 'words', 0, 'word:7'], ['zrem', 'top', '7'], ['hdel', 'social', '7'],
    ['del', 'word:7', 'rating:7', 'votes:7', 'slug:kaffee']
  ]);
});

test('removeWord leaves the page of a newer copy of the same word', async t => {
  const sent = fakeStore(t, 'word:9');
  await removeWord('7');
  assert.deepEqual(sent.at(-1), ['del', 'word:7', 'rating:7', 'votes:7']);
});
