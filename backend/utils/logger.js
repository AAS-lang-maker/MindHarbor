/**
 * 结构化日志系统
 */

const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};

const currentLevel = process.env.LOG_LEVEL ? LOG_LEVELS[process.env.LOG_LEVEL.toUpperCase()] : LOG_LEVELS.INFO;

function formatLog(level, service, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    service,
    message,
    ...meta
  };
  return JSON.stringify(logEntry);
}

function createLogger(service) {
  return {
    error(message, meta = {}) {
      if (currentLevel >= LOG_LEVELS.ERROR) {
        console.error(formatLog('ERROR', service, message, meta));
      }
    },

    warn(message, meta = {}) {
      if (currentLevel >= LOG_LEVELS.WARN) {
        console.warn(formatLog('WARN', service, message, meta));
      }
    },

    info(message, meta = {}) {
      if (currentLevel >= LOG_LEVELS.INFO) {
        console.log(formatLog('INFO', service, message, meta));
      }
    },

    debug(message, meta = {}) {
      if (currentLevel >= LOG_LEVELS.DEBUG) {
        console.log(formatLog('DEBUG', service, message, meta));
      }
    },

    logRequest(method, path, statusCode, duration, userId = null) {
      this.info('HTTP Request', {
        method,
        path,
        statusCode,
        duration: `${duration}ms`,
        userId
      });
    }
  };
}

module.exports = { createLogger, LOG_LEVELS };
