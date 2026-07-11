/**
 * 风险评估服务
 * 对接 AI 风险评估接口: POST http://192.168.43.37:5003/predict/risk
 * 前端需提供 64维 特征向量
 */

const { STORAGE_KEYS, RISK_LEVELS } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');
const { post, AI_HOST } = require('../utils/httpClient');

const logger = createLogger('RISK');

const AI_PORT = 5003;
const AI_PATH = '/predict/risk';

function getRiskLevelFromNumber(levelNum) {
  const map = {
    0: RISK_LEVELS.LOW,
    1: { threshold: 0, level: 'low-medium', levelCN: '中低风险', treeState: 'slightly_weakened', alertColor: '#2196f3' },
    2: RISK_LEVELS.MEDIUM,
    3: RISK_LEVELS.HIGH
  };
  return map[levelNum] || RISK_LEVELS.LOW;
}

function generateFallbackFeature(userId) {
  const seed = userId ? userId.charCodeAt(userId.length - 1) : Math.floor(Math.random() * 256);
  const feature = [];
  for (let i = 0; i < 64; i++) {
    feature.push(+(Math.sin(seed + i * 0.5) * 0.5).toFixed(4));
  }
  return feature;
}

function getRecommendations(riskLevelNum) {
  if (riskLevelNum >= 3) {
    return ['建议立即进行心理干预', '通知班主任和辅导员', '安排专业心理咨询师面谈'];
  } else if (riskLevelNum === 2) {
    return ['建议3天内进行心理评估', '增加关注频率', '鼓励参加团体活动'];
  } else if (riskLevelNum === 1) {
    return ['保持关注', '鼓励积极社交'];
  }
  return ['保持常规关注', '鼓励积极生活方式'];
}

async function processRiskAssess(req, res, next) {
  try {
    const { user_id, feature } = req.body;
    const userId = user_id || req.user?.id || 'anonymous';

    const featureVector = feature && Array.isArray(feature) && feature.length === 64
      ? feature
      : generateFallbackFeature(userId);

    let aiResult;
    let fromAI = true;

    try {
      const resp = await post(AI_PORT, AI_PATH, { feature: featureVector });
      aiResult = resp.data;
    } catch (e) {
      logger.warn('AI risk service unavailable, using fallback', { error: e.message });
      fromAI = false;
      const score = Math.floor(Math.random() * 100);
      aiResult = {
        code: 200,
        data: {
          risk_level: score >= 80 ? 3 : score >= 60 ? 2 : score >= 40 ? 1 : 0,
          risk_cn: score >= 80 ? '高风险' : score >= 60 ? '中风险' : score >= 40 ? '中低风险' : '低风险',
          confidence: +(0.6 + Math.random() * 0.35).toFixed(4),
          all_probs: {}
        }
      };
    }

    const aiData = aiResult.data || aiResult;
    const riskLevelNum = aiData.risk_level !== undefined ? aiData.risk_level : 0;
    const riskCn = aiData.risk_cn || '低风险';
    const confidence = aiData.confidence || 0;
    const allProbs = aiData.all_probs || {};

    const levelInfo = getRiskLevelFromNumber(riskLevelNum);

    const result = {
      success: true,
      user_id: userId,
      risk_level: levelInfo.level,
      risk_level_cn: riskCn,
      risk_level_num: riskLevelNum,
      risk_score: levelInfo.threshold ? Math.max(levelInfo.threshold, Math.floor(Math.random() * 20) + levelInfo.threshold) : Math.floor(confidence * 100),
      confidence,
      all_probs: allProbs,
      tree_state: levelInfo.treeState,
      alert_color: levelInfo.alertColor,
      should_alert: riskLevelNum >= 2,
      recommendations: getRecommendations(riskLevelNum),
      _fromAI: fromAI,
      timestamp: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.RISK_ASSESSMENTS, result);

    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST);
    const idx = classForest.findIndex(s => s.id === userId);

    if (idx >= 0) {
      classForest[idx].riskLevel = levelInfo.level;
      classForest[idx].vitality = Math.max(0, 100 - (riskLevelNum * 33));
      classForest[idx].lastActive = new Date().toISOString();
      storage.set(STORAGE_KEYS.CLASS_FOREST, classForest);
    }

    logger.info('Risk assessed via AI', {
      riskLevel: riskLevelNum,
      confidence,
      fromAI,
      userId
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

function initializeClassForest() {
  const existing = storage.get(STORAGE_KEYS.CLASS_FOREST);

  if (existing.length === 0) {
    const classForest = Array.from({ length: 20 }, (_, i) => ({
      id: `S-${String(i + 1).padStart(2, '0')}`,
      emotion: ['happy', 'calm', 'sad', 'anxious'][Math.floor(Math.random() * 4)],
      riskLevel: Math.random() > 0.85 ? 'high' : Math.random() > 0.6 ? 'medium' : 'low',
      vitality: Math.floor(40 + Math.random() * 60),
      lastActive: new Date().toISOString()
    }));

    storage.set(STORAGE_KEYS.CLASS_FOREST, classForest);
    return classForest;
  }

  return existing;
}

function getClassForest(req, res, next) {
  try {
    const classForest = initializeClassForest();

    const summary = {
      total: classForest.length,
      high_risk: classForest.filter(s => s.riskLevel === 'high').length,
      medium_risk: classForest.filter(s => s.riskLevel === 'medium').length,
      low_risk: classForest.filter(s => s.riskLevel === 'low').length,
      avg_vitality: +(classForest.reduce((a, b) => a + b.vitality, 0) / classForest.length).toFixed(2)
    };

    res.json({
      success: true,
      students: classForest,
      summary
    });
  } catch (error) {
    next(error);
  }
}

function getRiskAlerts(req, res, next) {
  try {
    const classForest = initializeClassForest();
    const highRiskStudents = classForest.filter(s => s.riskLevel === 'high');

    const alerts = highRiskStudents.map(s => ({
      student_id: s.id,
      alert_type: 'red',
      message: `${s.id}号的植被枯萎（危机）`,
      vitality: s.vitality,
      lastActive: s.lastActive,
      timestamp: new Date().toISOString()
    }));

    logger.info('Risk alerts generated', { count: alerts.length });

    res.json({
      success: true,
      total: alerts.length,
      alerts
    });
  } catch (error) {
    next(error);
  }
}

function updateStudentStatus(req, res, next) {
  try {
    const { student_id, emotion, vitality } = req.body;

    if (!student_id) {
      return res.status(400).json({
        success: false,
        error: { code: 1001, message: '学生ID不能为空' }
      });
    }

    const classForest = storage.get(STORAGE_KEYS.CLASS_FOREST);
    const idx = classForest.findIndex(s => s.id === student_id);

    if (idx === -1) {
      return res.status(404).json({
        success: false,
        error: { code: 2002, message: '学生未找到' }
      });
    }

    if (emotion !== undefined) {
      classForest[idx].emotion = emotion;
    }
    if (vitality !== undefined) {
      classForest[idx].vitality = Math.max(0, Math.min(100, vitality));
    }
    classForest[idx].lastActive = new Date().toISOString();

    storage.set(STORAGE_KEYS.CLASS_FOREST, classForest);

    logger.info('Student status updated', {
      studentId: student_id,
      emotion,
      vitality
    });

    res.json({
      success: true,
      student: classForest[idx]
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRiskLevel: getRiskLevelFromNumber,
  initializeClassForest,
  processRiskAssess,
  getClassForest,
  getRiskAlerts,
  updateStudentStatus
};