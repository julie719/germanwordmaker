// Usage limits, so nobody can run up the Anthropic and ElevenLabs bills.
// Counters live in Redis and expire on their own.
import { kv } from './kv.js';
import { voterId } from './store.js';

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

const positiveInt = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

// perVisitor is per hour, perSite is per UTC day. Override with env variables.
export const limitsFor = (action, env = process.env) => ({
  word: {
    perVisitor: positiveInt(env.WORDS_PER_VISITOR_HOUR, 10),
    perSite: positiveInt(env.WORDS_PER_DAY, 200)
  },
  audio: {
    perVisitor: positiveInt(env.AUDIO_PER_VISITOR_HOUR, 30),
    perSite: positiveInt(env.AUDIO_PER_DAY, 300)
  },
  contact: { perVisitor: 5, perSite: 50 }
})[action];

// Counting and setting the expiry must happen together, or a crash in between
// would leave a counter that never resets.
const COUNT_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n`;

const count = async (key, seconds) => Number(await kv('eval', COUNT_SCRIPT, 1, key, String(seconds)));

// Returns null if the request may go ahead, otherwise { status, error, retryAfter }.
// The visitor is checked first so a blocked visitor can't use up the site's day.
export async function checkLimit(action, req, { counter = count, now = Date.now(), env } = {}) {
  const { perVisitor, perSite } = limitsFor(action, env);
  const seconds = Math.floor(now / 1000);
  const hour = Math.floor(seconds / HOUR);
  const day = Math.floor(seconds / DAY);

  try {
    if (await counter(`limit:${action}:${hour}:${voterId(req)}`, HOUR) > perVisitor) {
      return {
        status: 429,
        error: 'You’ve reached the hourly limit. Take a break and try again in a bit.',
        retryAfter: HOUR - (seconds % HOUR)
      };
    }
    if (await counter(`limit:${action}:${day}`, DAY) > perSite) {
      return {
        status: 429,
        error: action === 'contact'
          ? 'We’ve had too many messages today. Try again tomorrow.'
          : 'The word maker has hit its limit for today. Come back tomorrow.',
        retryAfter: DAY - (seconds % DAY)
      };
    }
  } catch (e) {
    // Without working counters there is no cap on spending, so stop here.
    console.error('Limit error:', e.message);
    return { status: 503, error: 'This is unavailable right now. Try again in a moment.', retryAfter: 60 };
  }
  return null;
}

// Sends the refusal and returns true if the request is over a limit.
export async function overLimit(action, req, res) {
  const blocked = await checkLimit(action, req);
  if (!blocked) return false;
  res.setHeader('Retry-After', String(blocked.retryAfter));
  res.status(blocked.status).json({ error: blocked.error });
  return true;
}
