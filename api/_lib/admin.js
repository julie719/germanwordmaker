// Password check for the private /social and /messages pages. The password lives in
// SOCIAL_PASSWORD; the browser only keeps a signed cookie, never the password.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'social';
const DAYS = 90;

const digest = text => createHash('sha256').update(String(text)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

export const configured = () => Boolean(process.env.SOCIAL_PASSWORD);

// Changing the password changes the token, which signs every browser out.
const token = () => createHmac('sha256', process.env.SOCIAL_PASSWORD).update('social-page-v1').digest('hex');

export const passwordMatches = password =>
  configured() && typeof password === 'string' && same(password, process.env.SOCIAL_PASSWORD);

export function signedIn(req) {
  if (!configured()) return false;
  const cookie = String(req.headers.cookie || '').split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${COOKIE}=`));
  return Boolean(cookie) && same(cookie.slice(COOKIE.length + 1), token());
}

export const signInCookie = () =>
  `${COOKIE}=${token()}; Path=/api; Max-Age=${DAYS * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Strict`;
