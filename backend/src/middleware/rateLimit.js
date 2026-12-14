/*
 * Small in-memory rate limiter for authentication routes (brute-force protection).
 * Supabase Auth has its own limits too; this stops abuse before it reaches Supabase.
 * For several server instances, use a shared store (e.g. Redis) instead.
 */
const { HttpError } = require('../errors');

function rateLimit({ windowMs, max, key }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    const entry = hits.get(k) || { count: 0, reset: now + windowMs };
    if (entry.reset < now) { entry.count = 0; entry.reset = now + windowMs; }
    entry.count += 1;
    hits.set(k, entry);
    if (entry.count > max) {
      const mins = Math.ceil((entry.reset - now) / 60000);
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return next(new HttpError(429, `Too many attempts. Please wait ${mins} minute${mins === 1 ? '' : 's'} and try again.`));
    }
    next();
  };
}

const email = (req) => String((req.body && req.body.email) || '').trim().toLowerCase();

module.exports = {
  // 10 login attempts per email + IP every 15 minutes
  loginLimiter: rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: (req) => `login:${req.ip}:${email(req)}` }),
  // 5 sign-ups / reset emails per IP per hour
  signupLimiter: rateLimit({ windowMs: 60 * 60 * 1000, max: 5, key: (req) => `signup:${req.ip}` }),
  resetLimiter: rateLimit({ windowMs: 60 * 60 * 1000, max: 5, key: (req) => `reset:${req.ip}` }),
  rateLimit,
};
