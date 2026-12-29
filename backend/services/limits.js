// Stops one visitor from asking too much. A whole class behind one school address still fits.
const counts = new Map(); // key -> { n, until }

setInterval(() => {
  const now = Date.now();
  for (const [key, count] of counts) if (count.until < now) counts.delete(key);
}, 60000).unref();

// On Render every request passes Cloudflare, which writes down who it came from.
const visitor = (req) => req.get('cf-connecting-ip') ?? req.get('x-forwarded-for')?.split(',')[0].trim() ?? req.socket.remoteAddress;

/** Counts one more for `key` and says how many there were in this stretch of `minutes`. */
function countUp(key, minutes) {
  const now = Date.now();
  let count = counts.get(key);
  if (!count || count.until < now) {
    count = { n: 0, until: now + minutes * 60000 };
    counts.set(key, count);
  }
  count.n += 1;
  return count.n;
}

const countOf = (key) => (counts.get(key)?.until > Date.now() ? counts.get(key).n : 0);

/** Lets a visitor through `max` times in `minutes`. `name` keeps the counts of different limits apart. */
function limit(name, max, minutes) {
  return (req, res, next) => {
    if (countUp(`${name} ${visitor(req)}`, minutes) <= max) return next();
    res.status(429).json({ error: 'Too many tries. Wait a few minutes and try again.' });
  };
}

module.exports = { limit, countUp, countOf };
