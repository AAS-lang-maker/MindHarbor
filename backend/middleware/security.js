/**
 * 安全响应头中间件
 * 添加HTTP安全头部防止常见攻击
 */

const { createLogger } = require('../utils/logger');

const logger = createLogger('SECURITY');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'X-Download-Options': 'noopen',
  'X-DNS-Prefetch-Control': 'on',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https:; frame-ancestors 'none'"
};

const REFERRER_POLICY = 'strict-origin-when-cross-origin';

function securityHeaders(req, res, next) {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    res.setHeader(key, value);
  });

  res.removeHeader('X-Powered-By');
  res.setHeader('Server', 'Symbiosis-Gateway');

  next();
}

function requestId(req, res, next) {
  const requestId = req.headers['x-request-id'] ||
                    generateUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function hidePoweredBy(req, res, next) {
  res.removeHeader('X-Powered-By');
  res.setHeader('Server', 'Symbiosis-AI-Gateway');
  next();
}

function preventCrawl(req, res, next) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
}

module.exports = {
  securityHeaders,
  requestId,
  hidePoweredBy,
  preventCrawl,
  SECURITY_HEADERS
};
