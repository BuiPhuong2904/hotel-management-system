
const createLimiter = ({ windowMs, max }) => {
  const hits = new Map();
  const recent = (key) => (hits.get(key) || []).filter((time) => Date.now() - time < windowMs);

  const cleanup = setInterval(() => {
    for (const key of hits.keys()) {
      const list = recent(key);
      if (list.length) hits.set(key, list);
      else hits.delete(key);
    }
  }, windowMs);
  cleanup.unref();

  return {
    isLimited: (key) => recent(key).length >= max,
    hit: (key) => hits.set(key, [...recent(key), Date.now()]),
    reset: (key) => hits.delete(key),
  };
};

module.exports = { createLimiter };
