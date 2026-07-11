/**
 * Symbiosis AI Gateway v2.1
 * 心灵农场多模态AI心理监测网关
 * 高并发优化版本
 *
 * 架构改进：
 * 1. 模块化拆分 - 各服务独立模块
 * 2. JWT身份认证 - 请求级别安全
 * 3. 请求限流 - 防止滥用
 * 4. 输入验证 - 数据安全
 * 5. 统一错误处理 - 结构化响应
 * 6. 数据持久化 - JSON文件存储
 * 7. 结构化日志 - 可追溯性
 * 8. 内存缓存 - 减少重复计算
 * 9. 性能监控 - 实时系统指标
 * 10. 安全响应头 - 防护常见攻击
 * 11. 响应压缩 - 减少网络传输
 * 12. 健康检查 - 服务状态监控
 */

const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const compression = require('compression');

const { corsOptions } = require('./config/cors');
const {
  rateLimitOptions,
  stricterRateLimitOptions,
  chatRateLimitOptions
} = require('./config/rateLimit');
const { authMiddleware, optionalAuth } = require('./middleware/auth');
const {
  textAnalyzeSchema,
  chatMessageSchema,
  voiceAnalyzeSchema,
  behaviorAnalyzeSchema,
  riskAssessSchema
} = require('./middleware/validator');
const { createValidator } = require('./middleware/validator');
const {
  errorHandler,
  notFoundHandler,
  requestLogger
} = require('./middleware/errorHandler');
const { createLogger } = require('./utils/logger');
const { PORTS } = require('./utils/constants');
const { storage } = require('./utils/storage');
const { cacheMiddleware, getCacheStats, clearCache } = require('./middleware/cache');
const { performanceMonitor, getMetrics, getQuickStats, healthCheck } = require('./middleware/performance');
const { securityHeaders, requestId } = require('./middleware/security');
const { setupMonitorRoutes } = require('./services/monitorService');

const {
  upload,
  processVoiceAnalyze,
  getVoiceLogs
} = require('./services/voiceService');

const {
  processTextAnalyze,
  getTextLogs
} = require('./services/textService');

const {
  processChatMessage,
  getChatHistory,
  clearChatHistory
} = require('./services/chatService');

const {
  processBehaviorAnalyze,
  getBehaviorLogs,
  getBehaviorSummary
} = require('./services/behaviorService');

const {
  processRiskAssess,
  getClassForest,
  getRiskAlerts,
  updateStudentStatus,
  initializeClassForest
} = require('./services/riskService');

const {
  createReferral,
  getStudentReferrals,
  handleConsent,
  getDoctorDashboard,
  getPatientDetail,
  createPrescription,
  getPrescription,
  getAllWeatherReports,
  getBottles,
  createBottle,
  hugBottle
} = require('./services/doctorService');

const logger = createLogger('MAIN');

function createApp(name, port) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));

  app.use(cors(corsOptions));

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use(compression());

  app.use(requestId);

  app.use(performanceMonitor({
    slowRequestThreshold: 2000,
    logSlowRequests: true,
    sampleRate: 0.1
  }));

  const limiter = rateLimit(rateLimitOptions);
  app.use(limiter);

  app.use(requestLogger);

  app.use(securityHeaders);

  app.use((req, res, next) => {
    req.serviceName = name;
    req.servicePort = port;
    req.startTime = Date.now();
    next();
  });

  return app;
}

function setupVoiceService() {
  const app = createApp('VOICE', PORTS.VOICE);

  app.use(cacheMiddleware({
    ttl: 30000,
    cacheKeyGenerator: (req) => `voice:${req.path}:${JSON.stringify(req.query)}`,
    shouldCache: (req) => req.method === 'GET' && req.path.includes('/logs')
  }));

  app.post('/api/voice/analyze',
    rateLimit(stricterRateLimitOptions),
    optionalAuth,
    upload.single('audio'),
    createValidator(voiceAnalyzeSchema),
    processVoiceAnalyze
  );

  app.get('/api/voice/logs', optionalAuth, getVoiceLogs);

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'voice',
      port: PORTS.VOICE,
      timestamp: new Date().toISOString(),
      uptime: process.uptime().toFixed(0) + 's'
    });
  });

  app.get('/api/health/ping', (req, res) => {
    res.json({ status: 'ok', service: 'voice', port: PORTS.VOICE });
  });

  return app;
}

function setupTextService() {
  const app = createApp('TEXT', PORTS.TEXT);

  app.post('/api/text/analyze',
    rateLimit(stricterRateLimitOptions),
    authMiddleware,
    createValidator(textAnalyzeSchema),
    processTextAnalyze
  );

  app.get('/api/text/logs',
    optionalAuth,
    cacheMiddleware({
      ttl: 10000,
      cacheKeyGenerator: (req) => `text:${req.path}:${JSON.stringify(req.query)}`
    }),
    getTextLogs
  );

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'text',
      port: PORTS.TEXT,
      timestamp: new Date().toISOString()
    });
  });

  return app;
}

function setupChatService() {
  const app = createApp('CHAT', PORTS.CHAT);

  app.post('/api/chat/message',
    rateLimit(chatRateLimitOptions),
    optionalAuth,
    createValidator(chatMessageSchema),
    processChatMessage
  );

  app.get('/api/chat/history',
    optionalAuth,
    cacheMiddleware({
      ttl: 5000,
      cacheKeyGenerator: (req) => `chat:${req.path}:${req.query.user_id || 'all'}:${JSON.stringify(req.query)}`
    }),
    getChatHistory
  );

  app.delete('/api/chat/history',
    authMiddleware,
    (req, res, next) => {
      clearCache();
      next();
    },
    clearChatHistory
  );

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'chat',
      port: PORTS.CHAT,
      timestamp: new Date().toISOString()
    });
  });

  return app;
}

function setupBehaviorService() {
  const app = createApp('BEHAVIOR', PORTS.BEHAVIOR);

  app.post('/api/behavior/analyze',
    rateLimit(stricterRateLimitOptions),
    optionalAuth,
    createValidator(behaviorAnalyzeSchema),
    processBehaviorAnalyze
  );

  app.get('/api/behavior/logs',
    optionalAuth,
    cacheMiddleware({
      ttl: 15000,
      cacheKeyGenerator: (req) => `behavior:${req.path}:${req.query.user_id || 'all'}`
    }),
    getBehaviorLogs
  );

  app.get('/api/behavior/summary/:userId',
    optionalAuth,
    cacheMiddleware({
      ttl: 30000
    }),
    getBehaviorSummary
  );

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'behavior',
      port: PORTS.BEHAVIOR,
      timestamp: new Date().toISOString()
    });
  });

  return app;
}

function setupRiskService() {
  const app = createApp('RISK', PORTS.RISK);

  app.post('/api/risk/assess',
    rateLimit(stricterRateLimitOptions),
    authMiddleware,
    createValidator(riskAssessSchema),
    processRiskAssess
  );

  app.get('/api/risk/class-forest',
    optionalAuth,
    cacheMiddleware({
      ttl: 60000,
      cacheKeyGenerator: () => 'risk:class-forest'
    }),
    getClassForest
  );

  app.get('/api/risk/alerts',
    optionalAuth,
    cacheMiddleware({
      ttl: 30000
    }),
    getRiskAlerts
  );

  app.put('/api/risk/student',
    authMiddleware,
    (req, res, next) => {
      const pattern = 'risk:';
      const { invalidateCache: invalidate } = require('./middleware/cache');
      invalidate(pattern);
      next();
    },
    updateStudentStatus
  );

  // 医生端与转诊流程
  app.post('/api/referrals', optionalAuth, createReferral);
  app.get('/api/referrals/student/:student_id', optionalAuth, getStudentReferrals);
  app.post('/api/referrals/:referral_id/consent', optionalAuth, handleConsent);
  app.get('/api/doctor/dashboard', optionalAuth, getDoctorDashboard);
  app.get('/api/doctor/patients/:student_id', optionalAuth, getPatientDetail);
  app.post('/api/doctor/prescriptions', optionalAuth, createPrescription);
  app.get('/api/doctor/prescriptions/:student_id', optionalAuth, getPrescription);
  app.get('/api/doctor/weather-reports', optionalAuth, getAllWeatherReports);

  // 群岛与漂流瓶社区
  app.get('/api/community/bottles', optionalAuth, getBottles);
  app.post('/api/community/bottles', optionalAuth, createBottle);
  app.post('/api/community/bottles/:bottle_id/hug', optionalAuth, hugBottle);

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'risk',
      port: PORTS.RISK,
      timestamp: new Date().toISOString()
    });
  });

  return app;
}

function setupMonitorService() {
  const app = express();

  app.use(express.json());
  app.use(cors(corsOptions));

  app.get('/api/monitor/metrics', (req, res) => {
    res.json({ success: true, ...getMetrics() });
  });

  app.get('/api/monitor/stats', (req, res) => {
    res.json({ success: true, ...getQuickStats() });
  });

  app.get('/api/monitor/health', (req, res) => {
    const health = healthCheck();
    const storageStats = storage.getMemoryUsage();
    const cache = getCacheStats();

    res.json({
      success: true,
      ...health,
      storage: storageStats,
      cache
    });
  });

  app.get('/api/monitor/health/deep', (req, res) => {
    const health = healthCheck();
    const memoryUsage = process.memoryUsage();

    res.json({
      success: true,
      status: health.status,
      timestamp: new Date().toISOString(),
      memory: {
        heapUsed: `${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`,
        heapTotal: `${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`,
        rss: `${(memoryUsage.rss / 1024 / 1024).toFixed(2)} MB`
      },
      cache: getCacheStats(),
      storage: storage.getMemoryUsage()
    });
  });

  return app;
}

function startServer() {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                                                              ║');
  console.log('║     Symbiosis AI Gateway v2.1                              ║');
  console.log('║     心灵农场多模态AI心理监测网关                             ║');
  console.log('║     高并发优化版本                                          ║');
  console.log('║                                                              ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  安全特性:                                                   ║');
  console.log('║  • JWT身份认证     • 请求限流保护                           ║');
  console.log('║  • 输入验证        • CORS跨域控制                           ║');
  console.log('║  • Helmet安全头    • 安全响应头                           ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  性能优化:                                                    ║');
  console.log('║  • 内存缓存       • 响应压缩(gzip)                         ║');
  console.log('║  • 性能监控       • 健康检查                              ║');
  console.log('║  • 批量写入       • LRU缓存                              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');

  initializeClassForest();

  const services = [
    { name: '语音情绪', app: setupVoiceService(), port: PORTS.VOICE },
    { name: '文本分析', app: setupTextService(), port: PORTS.TEXT },
    { name: 'AI聊天', app: setupChatService(), port: PORTS.CHAT },
    { name: '行为分析', app: setupBehaviorService(), port: PORTS.BEHAVIOR },
    { name: '风险评估', app: setupRiskService(), port: PORTS.RISK },
    { name: '系统监控', app: setupMonitorService(), port: 9000 }
  ];

  const servers = [];

  services.forEach(({ name, app, port }) => {
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`[✓] ${name} 服务启动成功 | 端口: ${port} | http://localhost:${port}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[✗] ${name} 端口 ${port} 已被占用`);
      } else {
        console.error(`[✗] ${name} 服务错误:`, err.message);
      }
    });

    server.on('connection', (socket) => {
      socket.setTimeout(120000);
    });

    servers.push(server);
  });

  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    服务健康检查端点                          ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');

  services.forEach(({ name, port }) => {
    console.log(`║  ${name}: http://localhost:${port}/api/health            ║`);
  });

  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║  系统监控: http://localhost:9000/api/monitor/metrics        ║');
  console.log('║  健康检查: http://localhost:9000/api/monitor/health        ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`[${new Date().toISOString()}] 所有服务已启动. 按 Ctrl+C 停止.`);
  console.log('');

  const gracefulShutdown = (signal) => {
    console.log(`\n[${new Date().toISOString()}] [关闭] 收到 ${signal} 信号，正在停止所有服务...`);

    storage.flush();

    let closed = 0;
    servers.forEach(server => {
      server.close(() => {
        closed++;
        if (closed === servers.length) {
          console.log('[关闭] 所有服务已停止');
          process.exit(0);
        }
      });
    });

    setTimeout(() => {
      console.error('[关闭] 服务关闭超时，强制退出');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    console.error('[ERROR] Uncaught exception:', err.message);
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
    console.error('[ERROR] Unhandled rejection:', String(reason));
  });
}

startServer();
