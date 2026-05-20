/**
 * CORS配置
 * 支持白名单配置和生产环境安全设置
 */

const corsOptions = {
  origin: function (origin, callback) {
    const whitelist = process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',')
      : [
          'http://localhost',
          'http://127.0.0.1',
          'http://localhost:8080',
          'http://localhost:3000'
        ];

    if (!origin || whitelist.some(o => origin.startsWith(o))) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },

  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],

  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-User-ID',
    'X-Session-ID'
  ],

  exposedHeaders: [
    'X-Total-Count',
    'X-Page-Count',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset'
  ],

  credentials: true,

  maxAge: 86400,

  preflightContinue: false,

  optionsSuccessStatus: 204
};

module.exports = { corsOptions };
