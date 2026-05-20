/**
 * JWT认证中间件
 * 用于验证请求头中的JWT令牌
 */

const jwt = require('jsonwebtoken');
const { createLogger } = require('../utils/logger');
const { ERROR_CODES } = require('../utils/constants');

const logger = createLogger('AUTH');
const JWT_SECRET = process.env.JWT_SECRET || 'symbiosis-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const publicPaths = [
    '/api/health',
    '/api/health/',
    '/api/voice/health',
    '/api/text/health',
    '/api/chat/health',
    '/api/behavior/health',
    '/api/risk/health'
  ];

  if (publicPaths.includes(req.path)) {
    return next();
  }

  const authHeader = req.headers.authorization;

  if (!authHeader) {
    const userId = req.headers['x-user-id'];
    if (userId) {
      req.user = { id: userId };
      return next();
    }

    logger.warn('Missing authorization header', { path: req.path });
    return res.status(401).json({
      success: false,
      error: { ...ERROR_CODES.AUTH_ERROR, detail: '缺少认证信息' }
    });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    logger.warn('Invalid authorization format', { path: req.path });
    return res.status(401).json({
      success: false,
      error: { ...ERROR_CODES.AUTH_ERROR, detail: '认证格式无效' }
    });
  }

  const token = parts[1];
  const decoded = verifyToken(token);

  if (!decoded) {
    logger.warn('Invalid or expired token', { path: req.path });
    return res.status(401).json({
      success: false,
      error: { ...ERROR_CODES.AUTH_ERROR, detail: '令牌无效或已过期' }
    });
  }

  req.user = decoded;
  next();
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    req.user = { id: req.headers['x-user-id'] || 'anonymous' };
    return next();
  }

  const parts = authHeader.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') {
    const decoded = verifyToken(parts[1]);
    if (decoded) {
      req.user = decoded;
      return next();
    }
  }

  req.user = { id: 'anonymous' };
  next();
}

module.exports = {
  authMiddleware,
  optionalAuth,
  generateToken,
  verifyToken,
  JWT_SECRET
};
