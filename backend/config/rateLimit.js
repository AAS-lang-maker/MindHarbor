/**
 * 请求限流配置
 * 使用内存存储限流计数器，支持分布式环境时可切换到Redis
 */

const rateLimitOptions = {
  windowMs: 60 * 1000,

  max: process.env.RATE_LIMIT_MAX || 100,

  message: {
    success: false,
    error: {
      code: 1003,
      message: '请求过于频繁，请稍后再试'
    }
  },

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) => {
    return req.headers['x-user-id'] ||
           req.headers['x-forwarded-for']?.split(',')[0] ||
           req.ip ||
           'anonymous';
  },

  skip: (req) => {
    const skipPaths = ['/api/health', '/api/health/'];
    return skipPaths.includes(req.path);
  },

  handler: (req, res, next, options) => {
    res.status(429).json(options.message);
  }
};

const stricterRateLimitOptions = {
  ...rateLimitOptions,
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => {
    return req.headers['x-user-id'] || req.ip;
  }
};

const chatRateLimitOptions = {
  ...rateLimitOptions,
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: (req) => {
    return req.headers['x-user-id'] || req.ip;
  }
};

module.exports = {
  rateLimitOptions,
  stricterRateLimitOptions,
  chatRateLimitOptions
};
