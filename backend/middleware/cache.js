/**
 * 内存缓存中间件
 * 高并发场景下的请求缓存
 */

const { createLogger } = require('../utils/logger');

const logger = createLogger('CACHE');

const DEFAULT_TTL = 60000;
const MAX_CACHE_SIZE = 1000;

class MemoryCache {
  constructor() {
    this.cache = new Map();
    this.timers = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  set(key, value, ttl = DEFAULT_TTL) {
    if (this.cache.size >= MAX_CACHE_SIZE && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      this.delete(firstKey);
    }

    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
    }

    this.cache.set(key, {
      value,
      timestamp: Date.now(),
      ttl
    });

    const timer = setTimeout(() => {
      this.delete(key);
    }, ttl);

    this.timers.set(key, timer);
  }

  get(key) {
    const item = this.cache.get(key);

    if (!item) {
      this.misses++;
      return null;
    }

    const age = Date.now() - item.timestamp;
    if (age > item.ttl) {
      this.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;
    return item.value;
  }

  has(key) {
    return this.cache.has(key);
  }

  delete(key) {
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
      this.timers.delete(key);
    }
    return this.cache.delete(key);
  }

  clear() {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats() {
    const size = this.cache.size;
    const hitRate = this.hits + this.misses > 0
      ? (this.hits / (this.hits + this.misses) * 100).toFixed(2) + '%'
      : '0%';

    return {
      size,
      maxSize: MAX_CACHE_SIZE,
      hits: this.hits,
      misses: this.misses,
      hitRate
    };
  }
}

const memoryCache = new MemoryCache();

function cacheMiddleware(options = {}) {
  const {
    ttl = DEFAULT_TTL,
    cacheKeyGenerator = null,
    shouldCache = null,
    cacheCondition = null
  } = options;

  return (req, res, next) => {
    if (shouldCache && !shouldCache(req)) {
      return next();
    }

    const cacheKey = cacheKeyGenerator
      ? cacheKeyGenerator(req)
      : `${req.path}:${JSON.stringify(req.query)}`;

    if (req.method !== 'GET') {
      return next();
    }

    if (cacheCondition && !cacheCondition(req)) {
      return next();
    }

    const cached = memoryCache.get(cacheKey);

    if (cached) {
      res.set('X-Cache', 'HIT');
      logger.debug(`Cache hit: ${cacheKey}`);
      return res.json(cached);
    }

    res.set('X-Cache', 'MISS');

    const originalJson = res.json.bind(res);
    res.json = (data) => {
      if (data && data.success !== false) {
        memoryCache.set(cacheKey, data, ttl);
        logger.debug(`Cache set: ${cacheKey}`);
      }
      return originalJson(data);
    };

    next();
  };
}

function invalidateCache(pattern) {
  let count = 0;
  for (const key of memoryCache.cache.keys()) {
    if (typeof pattern === 'string' && key.includes(pattern)) {
      memoryCache.delete(key);
      count++;
    } else if (pattern instanceof RegExp && pattern.test(key)) {
      memoryCache.delete(key);
      count++;
    }
  }
  logger.info(`Invalidated ${count} cache entries matching: ${pattern}`);
  return count;
}

function clearCache() {
  memoryCache.clear();
  logger.info('Cache cleared');
}

function getCacheStats() {
  return memoryCache.getStats();
}

module.exports = {
  cacheMiddleware,
  invalidateCache,
  clearCache,
  getCacheStats,
  memoryCache
};
