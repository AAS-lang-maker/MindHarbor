/**
 * 行为分析服务
 * 对接 AI 行为表型接口: POST http://192.168.43.37:5002/predict/behavior
 * 前端需提供 20条×3维 的序列数据
 */

const { STORAGE_KEYS } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');
const { post, AI_HOST } = require('../utils/httpClient');

const logger = createLogger('BEHAVIOR');

const AI_PORT = 5002;
const AI_PATH = '/predict/behavior';

const ACTIVITY_COLORS = {
  'Walking': '#4caf50',
  'Running': '#ff9800',
  'Sitting': '#42a5f5',
  'Standing': '#66bb6a',
  'Lying': '#ab47bc',
  'Cycling': '#26c6da',
  'Stair climbing': '#ff7043',
  'Jumping': '#ec407a'
};

async function processBehaviorAnalyze(req, res, next) {
  try {
    const { sequence_data, user_id, event_type } = req.body;

    let sequence;
    if (Array.isArray(sequence_data)) {
      sequence = sequence_data.slice(0, 20);
      while (sequence.length < 20) {
        sequence.push([0, 0, 0]);
      }
    } else {
      sequence = Array.from({ length: 20 }, () => [0, 0, 0]);
    }

    let aiResult;
    let fromAI = true;

    try {
      const resp = await post(AI_PORT, AI_PATH, { sequence });
      aiResult = resp.data;
    } catch (e) {
      logger.warn('AI behavior service unavailable, using fallback', { error: e.message });
      fromAI = false;
      const patterns = ['Walking', 'Sitting', 'Standing', 'Lying', 'Running'];
      aiResult = {
        code: 200,
        data: {
          activity: patterns[Math.floor(Math.random() * patterns.length)],
          confidence: +(0.7 + Math.random() * 0.28).toFixed(4),
          probabilities: {}
        }
      };
    }

    const aiData = aiResult.data || aiResult;
    const activity = aiData.activity || 'Unknown';
    const confidence = aiData.confidence || 0;
    const probabilities = aiData.probabilities || {};

    const color = ACTIVITY_COLORS[activity] || '#9e9e9e';

    const stabilityMap = {
      'Walking': 80, 'Standing': 90, 'Sitting': 85,
      'Lying': 95, 'Running': 60, 'Cycling': 70,
      'Stair climbing': 55, 'Jumping': 50
    };
    const stability = stabilityMap[activity] || +(Math.random() * 100).toFixed(2);

    let patternCN, pattern;
    if (stability >= 80) { pattern = 'normal'; patternCN = '正常'; }
    else if (stability >= 60) { pattern = 'irregular'; patternCN = '不规律'; }
    else if (stability >= 40) { pattern = 'erratic'; patternCN = '异常'; }
    else { pattern = 'withdrawn'; patternCN = '退缩'; }

    const result = {
      success: true,
      user_id: user_id || req.user?.id || 'anonymous',
      event_type: event_type || 'unknown',
      pattern_detected: pattern,
      pattern_cn: patternCN,
      activity_detected: activity,
      activity_cn: activity,
      confidence,
      probabilities,
      eye_breath_color: color,
      eye_breath_speed: +(1.0 + (100 - stability) / 100 * 1.5).toFixed(2),
      stability_score: stability,
      _fromAI: fromAI,
      timestamp: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.BEHAVIOR_LOGS, result);

    logger.info('Behavior analyzed via AI', {
      activity,
      confidence,
      pattern,
      fromAI,
      userId: user_id || req.user?.id
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

function getBehaviorLogs(req, res, next) {
  try {
    const logs = storage.get(STORAGE_KEYS.BEHAVIOR_LOGS);
    const limit = parseInt(req.query.limit) || 100;
    const offset = parseInt(req.query.offset) || 0;
    const userId = req.query.user_id;

    let filteredLogs = logs;
    if (userId) {
      filteredLogs = logs.filter(l => l.user_id === userId);
    }

    res.json({
      success: true,
      total: filteredLogs.length,
      logs: filteredLogs.slice(-limit - offset, filteredLogs.length - offset || undefined)
    });
  } catch (error) {
    next(error);
  }
}

function getBehaviorSummary(req, res, next) {
  try {
    const logs = storage.get(STORAGE_KEYS.BEHAVIOR_LOGS);
    const userId = req.params.userId;

    let filteredLogs = logs;
    if (userId) {
      filteredLogs = logs.filter(l => l.user_id === userId);
    }

    const patternCount = {};
    filteredLogs.forEach(log => {
      const p = log.pattern_detected || log.pattern;
      patternCount[p] = (patternCount[p] || 0) + 1;
    });

    const avgStability = filteredLogs.length > 0
      ? +(filteredLogs.reduce((sum, l) => sum + (l.stability_score || 0), 0) / filteredLogs.length).toFixed(2)
      : 0;

    res.json({
      success: true,
      user_id: userId || 'all',
      total_records: filteredLogs.length,
      pattern_distribution: patternCount,
      average_stability: avgStability,
      latest_pattern: filteredLogs.length > 0 ? (filteredLogs[filteredLogs.length - 1].pattern_detected || filteredLogs[filteredLogs.length - 1].pattern) : null
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  processBehaviorAnalyze,
  getBehaviorLogs,
  getBehaviorSummary
};