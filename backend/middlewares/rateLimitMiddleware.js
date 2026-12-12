const buckets = new Map();

// Periodically prune expired rate-limit entries so memory never grows unbounded
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}, 5 * 60 * 1000);

if (typeof cleanupInterval.unref === 'function') {
  cleanupInterval.unref();
}

const getClientKey = (req, prefix) => {
  const ip =
    req.ip ||
    req.headers['x-forwarded-for']?.toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  return `${prefix}:${ip}`;
};

/**
 * In-memory fixed-window rate limiter returning standardized 429 JSON responses.
 */
const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 120,
  prefix = 'api',
  message = 'Too many requests. Please slow down and try again shortly.',
} = {}) => {
  return (req, res, next) => {
    const now = Date.now();
    const key = getClientKey(req, prefix);
    let record = buckets.get(key);

    if (!record || record.resetAt <= now) {
      record = { count: 0, resetAt: now + windowMs };
      buckets.set(key, record);
    }

    record.count += 1;

    const remaining = Math.max(0, max - record.count);
    const retryAfterSec = Math.max(1, Math.ceil((record.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(record.resetAt / 1000)));

    if (record.count > max) {
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        statusCode: 429,
        code: 'RATE_LIMITED',
        message,
        retryAfter: retryAfterSec,
      });
    }

    next();
  };
};

module.exports = { createRateLimiter };
