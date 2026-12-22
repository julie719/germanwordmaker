// The contact form, and the private side of /messages.
//   POST { message, email? }   send a message (public)
//   GET                        every message, newest first (signed in)
//   DELETE ?id=                delete a message (signed in)
// Sign in through /api/approvals.
import { configured, signedIn } from './_lib/admin.js';
import { overLimit } from './_lib/limit.js';
import { deleteMessage, listMessages, readForm, saveMessage, sendAlert } from './_lib/messages.js';

async function send(req, res) {
  // "website" is hidden from people. Bots fill it in; let them think it worked.
  if (req.body?.website) return res.status(200).json({ ok: true });

  const form = readForm(req.body);
  if (form.error) return res.status(400).json({ error: form.error });
  if (await overLimit('contact', req, res)) return;

  try {
    await saveMessage(form);
  } catch (e) {
    console.error('Contact error:', e.message);
    return res.status(500).json({ error: 'Your message wasn’t sent. Try again in a moment.' });
  }
  await sendAlert(form);
  res.status(200).json({ ok: true });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST') return send(req, res);

  if (!configured()) return res.status(503).json({ error: 'Set SOCIAL_PASSWORD in Vercel, then redeploy.' });
  if (!signedIn(req)) return res.status(401).json({ error: 'Sign in first.' });

  try {
    if (req.method === 'GET') return res.status(200).json({ messages: await listMessages() });
    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (typeof id !== 'string' || !/^\d+-[0-9a-f]{8}$/.test(id)) return res.status(400).json({ error: 'Bad request' });
      await deleteMessage(id);
      return res.status(200).json({ ok: true });
    }
    res.status(405).end();
  } catch (e) {
    console.error('Messages error:', e.message);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  }
}
