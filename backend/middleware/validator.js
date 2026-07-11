/**
 * 输入验证中间件
 * 提供请求参数验证和清洗
 */

const { createLogger } = require('../utils/logger');
const { ERROR_CODES } = require('../utils/constants');

const logger = createLogger('VALIDATOR');

const MAX_TEXT_LENGTH = 5000;
const MAX_MESSAGE_LENGTH = 2000;
const MIN_TEXT_LENGTH = 1;

function validateText(text, fieldName = 'text', options = {}) {
  const {
    minLength = MIN_TEXT_LENGTH,
    maxLength = MAX_TEXT_LENGTH,
    required = true
  } = options;

  if (!text || typeof text !== 'string') {
    if (required) {
      return { valid: false, error: `${fieldName}不能为空` };
    }
    return { valid: true, value: '' };
  }

  const trimmed = text.trim();

  if (trimmed.length < minLength) {
    return { valid: false, error: `${fieldName}长度不能少于${minLength}个字符` };
  }

  if (trimmed.length > maxLength) {
    return { valid: false, error: `${fieldName}长度不能超过${maxLength}个字符` };
  }

  const sanitized = sanitizeText(trimmed);

  return { valid: true, value: sanitized };
}

function sanitizeText(text) {
  return text
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim();
}

function validateUserId(userId) {
  if (!userId || typeof userId !== 'string') {
    return { valid: false, error: '用户ID无效' };
  }

  if (!/^[a-zA-Z0-9_-]{1,50}$/.test(userId)) {
    return { valid: false, error: '用户ID格式不正确' };
  }

  return { valid: true, value: userId };
}

function validateSessionId(sessionId) {
  if (!sessionId || typeof sessionId !== 'string') {
    return { valid: true, value: `s_${Date.now()}` };
  }

  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
    return { valid: true, value: `s_${Date.now()}` };
  }

  return { valid: true, value: sessionId };
}

function createValidator(schema) {
  return (req, res, next) => {
    const errors = [];

    for (const [field, rules] of Object.entries(schema)) {
      const value = req.body[field] || req.query[field] || req.params[field];

      if (rules.required && (value === undefined || value === null || value === '')) {
        errors.push(`${field}是必需的`);
        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        if (field.includes('text') || field === 'message' || field === 'content') {
          const result = validateText(value, field, rules);
          if (!result.valid) {
            errors.push(result.error);
          } else {
            req.body[field] = result.value;
          }
        } else if (field === 'user_id') {
          const result = validateUserId(value);
          if (!result.valid) {
            errors.push(result.error);
          }
        } else if (field === 'session_id') {
          const result = validateSessionId(value);
          if (result.value !== value) {
            req.body[field] = result.value;
          }
        }
      }
    }

    if (errors.length > 0) {
      logger.warn('Validation failed', { errors, path: req.path });
      return res.status(400).json({
        success: false,
        error: { ...ERROR_CODES.VALIDATION_ERROR, detail: errors.join('; ') }
      });
    }

    next();
  };
}

const textAnalyzeSchema = {
  text: { required: true, minLength: 1, maxLength: MAX_TEXT_LENGTH },
  user_id: { required: false }
};

const chatMessageSchema = {
  message: { required: true, minLength: 1, maxLength: MAX_MESSAGE_LENGTH },
  user_id: { required: false },
  session_id: { required: false },
  history: { required: false }
};

const voiceAnalyzeSchema = {
  transcription: { required: false, maxLength: MAX_MESSAGE_LENGTH }
};

const behaviorAnalyzeSchema = {
  sequence_data: { required: false },
  user_id: { required: false },
  event_type: { required: false, maxLength: 100 }
};

const riskAssessSchema = {
  user_id: { required: false }
};

module.exports = {
  createValidator,
  validateText,
  validateUserId,
  validateSessionId,
  sanitizeText,
  textAnalyzeSchema,
  chatMessageSchema,
  voiceAnalyzeSchema,
  behaviorAnalyzeSchema,
  riskAssessSchema,
  MAX_TEXT_LENGTH,
  MAX_MESSAGE_LENGTH
};
