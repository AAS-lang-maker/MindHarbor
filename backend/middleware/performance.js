/**
 * 性能监控中间件
 * 实时监控系统性能指标
 */

const { createLogger } = require('../utils/logger');

const logger = createLogger('MONITOR');

const metrics = {
  requests: {
    total: 0,
    success: 0,
    errors: 0,
    byStatus: {}
  },
  responseTime: {
    sum: 0,
    count: 0,
    min: Infinity,
    max: 0
  },
  memory: {
    heapUsed: 0,
    heapTotal: 0,
    external: 0,
    rss: 0
  },
  uptime: process.uptime()
};

const PERCENTILES = [50, 90, 95, 99];

function calculatePercentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.ceil(sorted.length * p / 100) - 1;
  return sorted[Math.max(0, idx)];
}

function updateMetrics(req, res, duration) {
  metrics.requests.total++;
  metrics.requests.byStatus[res.statusCode] = (metrics.requests.byStatus[res.statusCode] || 0) + 1;

  if (res.statusCode >= 200 && res.statusCode < 400) {
    metrics.requests.success++;
  } else if (res.statusCode >= 400) {
    metrics.requests.errors++;
  }

  metrics.responseTime.sum += duration;
  metrics.responseTime.count++;
  metrics.responseTime.min = Math.min(metrics.responseTime.min, duration);
  metrics.responseTime.max = Math.max(metrics.responseTime.max, duration);

  const mem = process.memoryUsage();
  metrics.memory.heapUsed = mem.heapUsed;
  metrics.memory.heapTotal = mem.heapTotal;
  metrics.memory.external = mem.external;
  metrics.memory.rss = mem.rss;
}

function performanceMonitor(options = {}) {
  const {
    slowRequestThreshold = 1000,
    logSlowRequests = true,
    sampleRate = 1
  } = options;

  const responseTimes = [];

  return (req, res, next) => {
    const startTime = process.hrtime.bigint();

    res.on('finish', () => {
      const endTime = process.hrtime.bigint();
      const durationMs = Number(endTime - startTime) / 1000000;

      if (responseTimes.length < 1000) {
        responseTimes.push(durationMs);
      }

      updateMetrics(req, res, durationMs);

      if (durationMs > slowRequestThreshold && logSlowRequests) {
        logger.warn('Slow request detected', {
          method: req.method,
          path: req.path,
          duration: `${durationMs.toFixed(2)}ms`,
          statusCode: res.statusCode
        });
      }

      if (Math.random() < sampleRate) {
        logger.debug('Request processed', {
          method: req.method,
          path: req.path,
          duration: `${durationMs.toFixed(2)}ms`,
          statusCode: res.statusCode
        });
      }
    });

    next();
  };
}

function getMetrics() {
  const avgResponseTime = metrics.responseTime.count > 0
    ? (metrics.responseTime.sum / metrics.responseTime.count).toFixed(2)
    : 0;

  const percentiles = {};
  PERCENTILES.forEach(p => {
    percentiles[`p${p}`] = calculatePercentile(responseTimes, p).toFixed(2);
  });

  return {
    requests: {
      ...metrics.requests,
      successRate: metrics.requests.total > 0
        ? (metrics.requests.success / metrics.requests.total * 100).toFixed(2) + '%'
        : '0%'
    },
    responseTime: {
      ...metrics.responseTime,
      avg: avgResponseTime,
      percentiles
    },
    memory: {
      heapUsed: (metrics.memory.heapUsed / 1024 / 1024).toFixed(2) + 'MB',
      heapTotal: (metrics.memory.heapTotal / 1024 / 1024).toFixed(2) + 'MB',
      heapUsage: metrics.memory.heapTotal > 0
        ? (metrics.memory.heapUsed / metrics.memory.heapTotal * 100).toFixed(2) + '%'
        : '0%',
      rss: (metrics.memory.rss / 1024 / 1024).toFixed(2) + 'MB'
    },
    uptime: formatUptime(metrics.uptime),
    timestamp: new Date().toISOString()
  };
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

function getQuickStats() {
  return {
    requests: metrics.requests.total,
    errors: metrics.requests.errors,
    avgResponseTime: metrics.responseTime.count > 0
      ? (metrics.responseTime.sum / metrics.responseTime.count).toFixed(0) + 'ms'
      : '0ms',
    memory: (metrics.memory.heapUsed / 1024 / 1024).toFixed(0) + 'MB'
  };
}

function resetMetrics() {
  metrics.requests.total = 0;
  metrics.requests.success = 0;
  metrics.requests.errors = 0;
  metrics.requests.byStatus = {};
  metrics.responseTime.sum = 0;
  metrics.responseTime.count = 0;
  metrics.responseTime.min = Infinity;
  metrics.responseTime.max = 0;
  logger.info('Metrics reset');
}

function healthCheck() {
  const memUsage = process.memoryUsage();
  const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal * 100).toFixed(2);

  const isHealthy = {
    status: 'healthy',
    checks: {
      memory: {
        status: parseFloat(heapUsedPercent) < 90 ? 'ok' : 'warning',
        heapUsedPercent: heapUsedPercent + '%'
      },
      uptime: {
        status: 'ok',
        value: formatUptime(process.uptime())
      }
    }
  };

  const hasWarnings = parseFloat(heapUsedPercent) >= 80;
  if (hasWarnings) {
    isHealthy.status = 'degraded';
  }

  return isHealthy;
}

module.exports = {
  performanceMonitor,
  getMetrics,
  getQuickStats,
  resetMetrics,
  healthCheck,
  formatUptime
};
