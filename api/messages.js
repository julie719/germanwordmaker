// The private side of /messages. Sign in through /api/approvals.
//   GET             every message, newest first
//   POST { id }     delete a message
import { configured, signedIn } from './_lib/admin.js';
import { deleteMessage, listMessages } from './_lib/messages.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Set SOCIAL_PASSWORD in Vercel, then redeploy.' });
  if (!signedIn(req)) return res.status(401).json({ error: 'Sign in first.' });

  try {
    if (req.method === 'GET') return res.status(200).json({ messages: await listMessages() });
    if (req.method === 'POST') {
      const id = req.body?.id;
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
