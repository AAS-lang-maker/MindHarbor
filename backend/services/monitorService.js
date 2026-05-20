/**
 * 监控服务
 * 提供系统监控、性能指标、健康检查等端点
 */

const { getMetrics, getQuickStats, healthCheck, resetMetrics } = require('../middleware/performance');
const { getCacheStats, getCacheStats: cacheStats } = require('../middleware/cache');
const { storage } = require('../utils/storage');
const { createLogger } = require('../utils/logger');

const logger = createLogger('MONITOR');

function setupMonitorRoutes(app) {
  app.get('/api/monitor/metrics', (req, res) => {
    res.json({
      success: true,
      ...getMetrics()
    });
  });

  app.get('/api/monitor/stats', (req, res) => {
    res.json({
      success: true,
      ...getQuickStats()
    });
  });

  app.get('/api/monitor/health', (req, res) => {
    const health = healthCheck();
    const storageStats = storage.getMemoryUsage();
    const cacheStats = getCacheStats();

    res.json({
      success: true,
      ...health,
      storage: storageStats,
      cache: cacheStats
    });
  });

  app.get('/api/monitor/health/deep', async (req, res) => {
    const health = healthCheck();
    const storageStats = storage.getMemoryUsage();
    const cacheStats = getCacheStats();
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    res.json({
      success: true,
      status: health.status,
      timestamp: new Date().toISOString(),
      process: {
        pid: process.pid,
        uptime: formatUptime(process.uptime()),
        memory: {
          heapUsed: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`,
          heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
          external: `${(memoryUsage.external / 1024 / 1024).toFixed(2)} MB`,
          rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)} MB`
        },
        cpu: {
          user: `${cpuUsage.user}μs`,
          system: `${cpuUsage.system}μs`
        }
      },
      storage: storageStats,
      cache: cacheStats
    });
  });

  app.post('/api/monitor/reset', (req, res) => {
    resetMetrics();
    res.json({ success: true, message: 'Metrics reset' });
  });

  app.get('/api/monitor/services', (req, res) => {
    res.json({
      success: true,
      services: [
        { name: 'voice', port: 5001, status: 'active' },
        { name: 'text', port: 8000, status: 'active' },
        { name: 'chat', port: 8001, status: 'active' },
        { name: 'behavior', port: 5002, status: 'active' },
        { name: 'risk', port: 5003, status: 'active' }
      ]
    });
  });
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

module.exports = { setupMonitorRoutes };
