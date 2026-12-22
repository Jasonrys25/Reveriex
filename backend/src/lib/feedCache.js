const cache = new Map();
const TTL = 10 * 60 * 1000; // 10 minutes

function get(userId) {
  const item = cache.get(userId);
  if (item && item.expires > Date.now()) return item.value;
  if (item) cache.delete(userId);
  return null;
}

function set(userId, value) {
  cache.set(userId, { value, expires: Date.now() + TTL });
  if (cache.size > 200) {
    const first = cache.keys().next().value;
    cache.delete(first);
  }
}

function remove(userId) {
  cache.delete(userId);
}

module.exports = { get, set, remove };