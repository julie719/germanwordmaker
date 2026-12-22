// POST { message, email? } from the contact form.
import { overLimit } from './_lib/limit.js';
import { readForm, saveMessage, sendAlert } from './_lib/messages.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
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
