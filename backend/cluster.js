/**
 * Symbiosis AI Gateway - Cluster Mode
 * 集群模式启动，支持多核CPU
 *
 * 使用方式:
 *   node cluster.js                    # 自动根据CPU核心数启动
 *   node cluster.js 4                  # 启动4个工作进程
 *   NODE_PORT=3000 node cluster.js    # 指定基础端口
 */

const cluster = require('cluster');
const os = require('os');
const { createLogger } = require('./utils/logger');

const logger = createLogger('CLUSTER');

const PORT_BASE = parseInt(process.env.NODE_PORT_BASE) || 9000;
const numCPUs = process.argv[2] ? parseInt(process.argv[2]) : os.cpus().length;

function forkWorker(workerId, env) {
  const worker = cluster.fork(env);

  worker.on('message', (msg) => {
    if (msg.type === 'heartbeat') {
      logger.debug(`Worker ${workerId} heartbeat received`);
    }
  });

  return worker;
}

if (cluster.isMaster) {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                                                              ║');
  console.log('║     Symbiosis AI Gateway - Cluster Mode                    ║');
  console.log('║     心灵农场多模态AI心理监测网关 - 集群模式                 ║');
  console.log('║                                                              ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Master PID: ${process.pid}                                    ║`);
  console.log(`║  CPU Cores: ${numCPUs}                                          ║`);
  console.log(`║  Workers: ${numCPUs}                                            ║`);
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');

  let activeWorkers = 0;
  const workerPorts = [];

  for (let i = 0; i < numCPUs; i++) {
    const basePort = PORT_BASE + (i * 10);
    const env = {
      WORKER_ID: i + 1,
      PORT_VOICE: basePort + 1,
      PORT_TEXT: basePort + 2,
      PORT_CHAT: basePort + 3,
      PORT_BEHAVIOR: basePort + 4,
      PORT_RISK: basePort + 5,
      PORT_MONITOR: basePort,
      isWorker: 'true'
    };

    const worker = forkWorker(i + 1, env);
    workerPorts.push({
      id: i + 1,
      ports: [basePort, basePort + 1, basePort + 2, basePort + 3, basePort + 4, basePort + 5]
    });
  }

  cluster.on('online', (worker) => {
    activeWorkers++;
    logger.info(`Worker ${worker.process.pid} is online (${activeWorkers}/${numCPUs})`);
  });

  cluster.on('exit', (worker, code, signal) => {
    activeWorkers--;
    logger.warn(`Worker ${worker.process.pid} died (${activeWorkers}/${numCPUs} remaining)`);

    setTimeout(() => {
      const newWorker = forkWorker(worker.id, worker.env);
      logger.info(`Restarted worker ${worker.id}`);
    }, 1000);
  });

  cluster.on('disconnect', (worker) => {
    logger.warn(`Worker ${worker.process.pid} disconnected`);
  });

  process.on('SIGINT', () => {
    logger.info('Master received SIGINT, killing all workers...');
    for (const id in cluster.workers) {
      cluster.workers[id].kill('SIGINT');
    }
    setTimeout(() => process.exit(0), 1000);
  });

  process.on('SIGTERM', () => {
    logger.info('Master received SIGTERM, killing all workers...');
    for (const id in cluster.workers) {
      cluster.workers[id].kill('SIGTERM');
    }
    setTimeout(() => process.exit(0), 1000);
  });

  console.log(`[${new Date().toISOString()}] Master started. Waiting for workers...`);
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    Worker Port Distribution                 ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');

  workerPorts.forEach(w => {
    console.log(`║  Worker ${w.id}: ${w.ports.join(', ')}                            ║`);
  });

  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('Monitor: http://localhost:9000/api/monitor/stats');
  console.log('');

} else {
  require('./server');
}
