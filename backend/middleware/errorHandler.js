/**
 * 统一错误处理中间件
 * 提供结构化的错误响应和错误日志
 */

const { createLogger } = require('../utils/logger');
const { ERROR_CODES } = require('../utils/constants');

const logger = createLogger('ERROR');

class AppError extends Error {
  constructor(code, message, statusCode = 500, detail = null) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.detail = detail;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(detail) {
    super(ERROR_CODES.VALIDATION_ERROR.code, ERROR_CODES.VALIDATION_ERROR.message, 400, detail);
  }
}

class AuthError extends AppError {
  constructor(detail = '认证失败') {
    super(ERROR_CODES.AUTH_ERROR.code, ERROR_CODES.AUTH_ERROR.message, 401, detail);
  }
}

class RateLimitError extends AppError {
  constructor() {
    super(ERROR_CODES.RATE_LIMIT_ERROR.code, ERROR_CODES.RATE_LIMIT_ERROR.message, 429);
  }
}

class NotFoundError extends AppError {
  constructor(resource = '资源') {
    super(ERROR_CODES.NOT_FOUND.code, `${resource}未找到`, 404);
  }
}

function errorHandler(err, req, res, next) {
  const startTime = req.startTime || Date.now();
  const duration = Date.now() - startTime;

  if (err.isOperational) {
    logger.warn('Operational error', {
      code: err.code,
      message: err.message,
      detail: err.detail,
      statusCode: err.statusCode,
      path: req.path,
      method: req.method,
      duration: `${duration}ms`
    });

    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        detail: err.detail
      }
    });
  }

  logger.error('Unexpected error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    duration: `${duration}ms`
  });

  res.status(500).json({
    success: false,
    error: {
      code: ERROR_CODES.INTERNAL_ERROR.code,
      message: ERROR_CODES.INTERNAL_ERROR.message,
      detail: process.env.NODE_ENV === 'development' ? err.message : '服务器内部错误'
    }
  });
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: ERROR_CODES.NOT_FOUND.code,
      message: '接口不存在',
      detail: `Cannot ${req.method} ${req.path}`
    }
  });
}

function requestLogger(req, res, next) {
  req.startTime = Date.now();

  const originalEnd = res.end;
  res.end = function (...args) {
    const duration = Date.now() - req.startTime;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userId: req.user?.id || 'anonymous'
    });
    originalEnd.apply(res, args);
  };

  next();
}

module.exports = {
  AppError,
  ValidationError,
  AuthError,
  RateLimitError,
  NotFoundError,
  errorHandler,
  asyncHandler,
  notFoundHandler,
  requestLogger
};
