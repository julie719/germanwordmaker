// Which words may be posted. Decisions live in one Redis hash, `social`:
// word id -> approved | skipped | posted. A word without one still needs review.
// Decisions are tied to the id, not the spelling, so a visitor making the same
// word again can't change what was approved.
import { kv } from './kv.js';
import { slugOf } from './store.js';
import { UNLISTED } from './unlisted.js';

export const DECISIONS = ['approved', 'skipped', 'posted'];

export async function readDecisions() {
  const flat = await kv('hgetall', 'social');
  const decisions = {};
  for (let i = 0; i < (flat || []).length; i += 2) decisions[flat[i]] = flat[i + 1];
  return decisions;
}

// decision null puts the word back in review.
export const saveDecision = (id, decision) =>
  decision ? kv('hset', 'social', id, decision) : kv('hdel', 'social', id);

// words are newest first. Review leaves out words in unlisted.js, and shows a
// word made twice once, unless either copy already has a decision.
export function sortWords(words, decisions) {
  const lists = { review: [], approved: [], skipped: [], posted: [] };
  const seen = new Set(UNLISTED);
  for (const word of words) {
    if (!decisions[word.id]) continue;
    lists[decisions[word.id]]?.push(word);
    seen.add(slugOf(word.word));
  }
  for (const word of words) {
    const slug = slugOf(word.word);
    if (decisions[word.id] || word.isRefusal || seen.has(slug)) continue;
    seen.add(slug);
    lists.review.push(word);
  }
  return lists;
}
