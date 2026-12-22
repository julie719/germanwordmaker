import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readForm, sendAlert } from '../api/_lib/messages.js';

test('readForm needs a message, and an email only if one is given', () => {
  assert.deepEqual(readForm({ message: ' Hallo ' }), { email: '', message: 'Hallo' });
  assert.deepEqual(readForm({ message: 'Hi', email: 'a@b.de' }), { email: 'a@b.de', message: 'Hi' });
  for (const body of [undefined, {}, { message: '  ' }, { message: ['x'] }, { message: 'x'.repeat(2001) },
    { message: 'x', email: 'nope' }, { message: 'x', email: 'a@b.de, c@d.de' }, { message: 'x', email: 'a@b.de\nBcc: c@d.de' }]) {
    assert.ok(readForm(body).error, JSON.stringify(body));
  }
});

test('no alert is sent until both settings are there', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: true }));
  await sendAlert({ message: 'x' }, { RESEND_API_KEY: 'k' });
  assert.equal(fetch.mock.callCount(), 0);
  await sendAlert({ message: 'x', email: 'a@b.de' }, { RESEND_API_KEY: 'k', CONTACT_EMAIL: 'me@x.de' });
  const sent = JSON.parse(fetch.mock.calls[0].arguments[1].body);
  assert.equal(sent.to, 'me@x.de');
  assert.equal(sent.reply_to, 'a@b.de');
});
