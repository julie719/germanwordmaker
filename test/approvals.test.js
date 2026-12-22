import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortWords } from '../api/_lib/approvals.js';
import { configured, passwordMatches, signedIn, signInCookie } from '../api/_lib/admin.js';

const names = list => list.map(w => w.id);

test('sortWords splits words by decision and keeps the rest in review', () => {
  const words = [{ id: '5', word: 'Neu' }, { id: '4', word: 'Gut' }, { id: '3', word: 'Schlecht' }, { id: '2', word: 'Fertig' }];
  const lists = sortWords(words, { 4: 'approved', 3: 'skipped', 2: 'posted' });
  assert.deepEqual(Object.values(lists).map(names), [['5'], ['4'], ['3'], ['2']]);
});

test('sortWords hides unlisted words, refusals and repeats from review', () => {
  const words = [
    { id: '9', word: 'gut' }, // made again after id 1 was approved
    { id: '8', word: 'Doppelt' }, { id: '7', word: 'doppelt' },
    { id: '6', word: 'Mittelzeittriumphgebrüll' }, { id: '5', word: 'Nein', isRefusal: true },
    { id: '1', word: 'Gut' }
  ];
  const lists = sortWords(words, { 1: 'approved' });
  assert.deepEqual(names(lists.review), ['8']);
  assert.deepEqual(names(lists.approved), ['1']);
});

test('the page stays locked without a password set, and opens only with it', () => {
  delete process.env.SOCIAL_PASSWORD;
  assert.equal(configured(), false);
  assert.equal(passwordMatches(''), false);
  assert.equal(passwordMatches(undefined), false);
  assert.equal(signedIn({ headers: { cookie: 'social=' } }), false);

  process.env.SOCIAL_PASSWORD = 'richtig';
  assert.equal(passwordMatches('falsch'), false);
  assert.equal(passwordMatches('richtig'), true);
  const cookie = signInCookie().split(';')[0];
  assert.ok(!cookie.includes('richtig'));
  assert.equal(signedIn({ headers: { cookie: `a=b; ${cookie}` } }), true);
  assert.equal(signedIn({ headers: { cookie: 'social=x' } }), false);
  assert.equal(signedIn({ headers: {} }), false);

  process.env.SOCIAL_PASSWORD = 'anders';
  assert.equal(signedIn({ headers: { cookie } }), false);
  delete process.env.SOCIAL_PASSWORD;
});
