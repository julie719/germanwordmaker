// The private side of /social.
//   GET                     every word, by status
//   GET ?feed=1             approved words for the Google Drive script (its own key)
//   GET ?drive=1            that key, to put in the script
//   POST { password }       sign in
//   POST { id, decision }   approved | skipped | posted, or null for back to review
//   POST { id, remove }     delete the word from the site for good
import { configured, feedKey, feedKeyMatches, passwordMatches, signedIn, signInCookie } from './_lib/admin.js';
import { DECISIONS, readDecisions, saveDecision, sortWords } from './_lib/approvals.js';
import { kv } from './_lib/kv.js';
import { SITE_URL } from './_lib/site.js';
import { listNewest, removeWord, voterId, wordExists } from './_lib/store.js';
import { socialCaption } from '../assets/caption.js';

const MAX_TRIES = 10;
const TRY_WINDOW = 15 * 60;
const COUNT_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

const forPage = ({ id, word, article, parts, definition, example, concept, createdAt }) =>
  ({ id, word, article, parts, definition, example, concept, createdAt });

// Decisions are re-read each time, so a word taken back to review drops out.
const forDrive = word => ({
  id: word.id,
  // Two words can be spelled the same, so the file name carries the id too.
  name: `${word.word} ${word.id.slice(-5)}`,
  caption: socialCaption(word),
  post: `${SITE_URL}/api/social?id=${word.id}&format=post`,
  story: `${SITE_URL}/api/social?id=${word.id}&format=story`
});

async function signIn(req, res) {
  const tries = await kv('eval', COUNT_SCRIPT, 1, `social-tries:${voterId(req)}`, String(TRY_WINDOW));
  if (Number(tries) > MAX_TRIES) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
  if (!passwordMatches(req.body.password)) return res.status(401).json({ error: 'That password didn’t work.' });
  res.setHeader('Set-Cookie', signInCookie());
  res.status(200).json({ ok: true });
}

// The word is already gone from the site by now, so a failure is only logged.
async function removeAudio(historyId) {
  if (!historyId || !process.env.ELEVENLABS_API_KEY) return;
  const base = process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io';
  try {
    const res = await fetch(`${base}/v1/history/${encodeURIComponent(historyId)}`, {
      method: 'DELETE',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) console.error('Audio removal error:', res.status);
  } catch (e) {
    console.error('Audio removal error:', e.message);
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Set SOCIAL_PASSWORD in Vercel, then redeploy.' });

  try {
    if (req.method === 'POST' && req.body?.password !== undefined) return await signIn(req, res);
    if (req.method === 'GET' && req.query.feed) {
      if (!feedKeyMatches(req)) return res.status(401).json({ error: 'Wrong key.' });
      const [{ words }, decisions] = await Promise.all([listNewest(0, 100000), readDecisions()]);
      return res.status(200).json({ words: sortWords(words, decisions).approved.map(forDrive) });
    }
    if (!signedIn(req)) return res.status(401).json({ error: 'Sign in first.' });

    if (req.method === 'GET' && req.query.drive) return res.status(200).json({ site: SITE_URL, key: feedKey() });

    if (req.method === 'GET') {
      const [{ words }, decisions] = await Promise.all([listNewest(0, 100000), readDecisions()]);
      const lists = sortWords(words, decisions);
      return res.status(200).json(Object.fromEntries(
        Object.entries({ ...lists, all: words }).map(([status, list]) => [status, list.map(forPage)])
      ));
    }

    if (req.method === 'POST') {
      const { id, decision, remove } = req.body || {};
      if (!/^\d{1,20}$/.test(String(id)) || (remove !== true && decision !== null && !DECISIONS.includes(decision))) {
        return res.status(400).json({ error: 'Bad request' });
      }
      if (!(await wordExists(id))) return res.status(404).json({ error: 'Word not found' });
      if (remove === true) {
        const word = await removeWord(String(id));
        await removeAudio(word?.elevenLabsHistoryId);
        return res.status(200).json({ ok: true });
      }
      await saveDecision(String(id), decision);
      return res.status(200).json({ ok: true });
    }

    res.status(405).end();
  } catch (e) {
    console.error('Approvals error:', e.message);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  }
}
