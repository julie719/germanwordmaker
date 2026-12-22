// Messages from the contact form, in one Redis hash: id -> JSON.
import { randomBytes } from 'node:crypto';
import { kv } from './kv.js';

export const MAX_MESSAGE = 2000;
const MAX_EMAIL = 200;

// Returns { error } or { email, message }. Email is optional.
export function readForm(body) {
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!message) return { error: 'Write a message first.' };
  if (message.length > MAX_MESSAGE) return { error: `Keep it under ${MAX_MESSAGE} characters.` };
  if (email && (email.length > MAX_EMAIL || !/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(email))) {
    return { error: 'That email address doesn’t look right.' };
  }
  return { email, message };
}

export async function saveMessage({ email, message }) {
  const id = `${Date.now()}-${randomBytes(4).toString('hex')}`;
  await kv('hset', 'messages', id, JSON.stringify({ email, message, createdAt: new Date().toISOString() }));
}

export async function listMessages() {
  const flat = (await kv('hgetall', 'messages')) || [];
  const messages = [];
  for (let i = 0; i < flat.length; i += 2) messages.push({ id: flat[i], ...JSON.parse(flat[i + 1]) });
  return messages.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const deleteMessage = id => kv('hdel', 'messages', id);

// Optional email alert through Resend. The message is already saved, so a
// failure here is only logged.
export async function sendAlert({ email, message }, env = process.env) {
  if (!env.RESEND_API_KEY || !env.CONTACT_EMAIL) return;
  try {
    const res = await fetch(`${env.RESEND_BASE_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM || 'German Word Maker <onboarding@resend.dev>',
        to: env.CONTACT_EMAIL,
        subject: 'New message from German Word Maker',
        text: `From: ${email || 'no email given'}\n\n${message}`,
        ...(email ? { reply_to: email } : {})
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) console.error('Contact alert error:', res.status);
  } catch (e) {
    console.error('Contact alert error:', e.message);
  }
}
