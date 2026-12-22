import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shorten, socialCaption } from '../assets/caption.js';

test('shorten keeps short text, then whole sentences, then whole words', () => {
  assert.equal(shorten('Short.', 20), 'Short.');
  assert.equal(shorten('One sentence here. Another one that runs on.', 30), 'One sentence here.');
  assert.equal(shorten('one long run of words, without any stop', 24), 'one long run of words…');
  assert.equal(shorten(undefined, 10), '');
});

test('socialCaption lists the word, meaning, parts and example', () => {
  const caption = socialCaption({
    word: 'Kaffeekipppunkt', article: 'der', definition: 'The sip where coffee turns lukewarm.',
    parts: [{ german: 'Kaffee', meaning: 'coffee' }, { german: 'Kipppunkt', meaning: 'tipping point' }],
    example: 'Verpasst. (Missed.)'
  });
  assert.ok(caption.startsWith('der Kaffeekipppunkt\n\nThe sip where coffee turns lukewarm.\n\nKaffee (coffee) + Kipppunkt (tipping point)\n\nVerpasst.\nMissed.\n\n'));
});

test('socialCaption copes with missing fields', () => {
  assert.ok(socialCaption({ word: 'Kaffee' }).startsWith('Kaffee\n\nWhat feeling'));
});
