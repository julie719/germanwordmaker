import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLimit, limitsFor } from '../api/_lib/limit.js';

const visitor = ip => ({ headers: { 'x-forwarded-for': ip } });
const memoryCounter = () => {
  const counts = new Map();
  return async key => {
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts.get(key);
  };
};
const env = { WORDS_PER_VISITOR_HOUR: '2', WORDS_PER_DAY: '3' };
const now = Date.UTC(2026, 0, 1, 12, 30);

test('a visitor is stopped after the hourly limit and allowed again next hour', async () => {
  const options = { counter: memoryCounter(), env, now };
  assert.equal(await checkLimit('word', visitor('1.1.1.1'), options), null);
  assert.equal(await checkLimit('word', visitor('1.1.1.1'), options), null);
  const blocked = await checkLimit('word', visitor('1.1.1.1'), options);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.retryAfter, 1800);
  assert.equal(await checkLimit('word', visitor('1.1.1.1'), { ...options, now: now + 3600_000 }), null);
});

test('blocked visitors do not use up the site limit, which applies to everyone', async () => {
  const options = { counter: memoryCounter(), env, now };
  for (let i = 0; i < 10; i++) await checkLimit('word', visitor('1.1.1.1'), options);
  assert.equal(await checkLimit('word', visitor('2.2.2.2'), options), null);
  assert.match((await checkLimit('word', visitor('3.3.3.3'), options)).error, /today/);
});

test('words and audio are counted separately', async () => {
  const options = { counter: memoryCounter(), env, now };
  for (let i = 0; i < 3; i++) await checkLimit('word', visitor('1.1.1.1'), options);
  assert.equal(await checkLimit('audio', visitor('1.1.1.1'), options), null);
});

test('requests are refused when the counter is down', async () => {
  const counter = async () => { throw new Error('down'); };
  assert.equal((await checkLimit('word', visitor('1.1.1.1'), { counter })).status, 503);
});

test('bad settings fall back to the defaults', () => {
  assert.deepEqual(limitsFor('word', { WORDS_PER_DAY: 'lots', WORDS_PER_VISITOR_HOUR: '-1' }), { perVisitor: 10, perSite: 200 });
});
