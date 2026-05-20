/**
 * 文本情绪分析服务
 * 对接 AI 文本情感接口: POST http://192.168.43.37:8000/api/v1/predict
 */

const { STORAGE_KEYS } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');
const { post, AI_HOST } = require('../utils/httpClient');

const logger = createLogger('TEXT');

const AI_PORT = 8000;
const AI_PATH = '/api/v1/predict';

function mapSentiment(aiSentiment) {
  const mapping = {
    'Happy': { sentiment: 'positive', sentiment_cn: '开心', color: '#4caf50' },
    'Angry': { sentiment: 'negative', sentiment_cn: '愤怒', color: '#f44336' },
    'Sad+Fear': { sentiment: 'negative', sentiment_cn: '悲伤+恐惧', color: '#2196f3' }
  };
  return mapping[aiSentiment] || { sentiment: 'neutral', sentiment_cn: '中性', color: '#9e9e9e' };
}

function calculateNaturalEnergy(sentiment, probs) {
  const sadFearProb = probs?.Sad_Fear || 0;
  const angryProb = probs?.Angry || 0;
  const happyProb = probs?.Happy || 0;

  const rainfall = Math.min(1, +(sadFearProb * 0.6 + angryProb * 0.4).toFixed(3));
  const fertilizer = Math.min(1, +(happyProb * 0.8).toFixed(3));

  return {
    rainfall,
    fertilizer,
    sunlight: sentiment === 'positive'
      ? +(0.1 + fertilizer * 0.2).toFixed(3)
      : sentiment === 'negative'
        ? +(-0.1 - rainfall * 0.15).toFixed(3)
        : 0,
    shadow: sentiment === 'negative'
      ? +(0.3 + rainfall * 0.3).toFixed(3)
      : 0.1
  };
}

function generateEnergyDescription(sr) {
  return {
    rainfall: sr.rainfall > 0.3
      ? '你的倾诉化作滋润心灵的雨露...'
      : sr.rainfall > 0.1
        ? '轻微的雨滴落下...'
        : '',
    fertilizer: sr.fertilizer > 0.3
      ? '积极的能量化作滋养树木的肥料！'
      : sr.fertilizer > 0.1
        ? '温暖的阳光给予树木养分...'
        : '',
    overall: sr.sentiment === 'positive'
      ? '正能量充沛，树木茁壮成长！'
      : sr.sentiment === 'negative'
        ? '释放负面情绪，让心灵得到净化...'
        : '保持平衡，心灵稳步成长...'
  };
}

async function processTextAnalyze(req, res, next) {
  try {
    const { text, user_id } = req.body;

    let aiResult;
    let fromAI = true;

    try {
      const resp = await post(AI_PORT, AI_PATH, { content: text });
      aiResult = resp.data;
    } catch (e) {
      logger.warn('AI text service unavailable, using fallback', { error: e.message });
      fromAI = false;
      aiResult = {
        sentiment: (() => {
          const negWords = ['焦虑', '压力', '崩溃', '难过', '伤心', '害怕', '孤独', '绝望', '累', '烦', '痛苦', '担心', '愤怒', '生气', '悲伤', '恐惧'];
          const posWords = ['开心', '快乐', '幸福', '喜欢', '棒', '好', '积极', '阳光', '希望', '加油', '感恩', '轻松'];
          const hasNeg = negWords.some(w => text.includes(w));
          const hasPos = posWords.some(w => text.includes(w));
          if (hasNeg && !hasPos) return { sentiment: 'Sad+Fear', confidence: 0.7, probs: { Happy: 0.1, Angry: 0.2, Sad_Fear: 0.7 } };
          if (hasPos && !hasNeg) return { sentiment: 'Happy', confidence: 0.8, probs: { Happy: 0.8, Angry: 0.1, Sad_Fear: 0.1 } };
          return { sentiment: 'Happy', confidence: 0.5, probs: { Happy: 0.5, Angry: 0.2, Sad_Fear: 0.3 } };
        })()
      };
    }

    const mapped = mapSentiment(aiResult.sentiment);
    const probs = aiResult.probs || {};
    const confidence = aiResult.confidence || 0;

    const sr = {
      sentiment: mapped.sentiment,
      sentiment_cn: mapped.sentiment_cn,
      score: probs.Happy !== undefined ? +(probs.Happy - (probs.Sad_Fear || 0) - (probs.Angry || 0)).toFixed(4) : 0,
      rainfall: 0,
      fertilizer: 0
    };

    const naturalEnergy = calculateNaturalEnergy(sr.sentiment, probs);

    sr.rainfall = naturalEnergy.rainfall;
    sr.fertilizer = naturalEnergy.fertilizer;

    const result = {
      success: true,
      text,
      sentiment: sr.sentiment,
      sentiment_cn: sr.sentiment_cn,
      sentiment_raw: aiResult.sentiment,
      confidence,
      probs,
      score: sr.score,
      sunlight_delta: naturalEnergy.sunlight,
      shadow_intensity: naturalEnergy.shadow,
      natural_energy: naturalEnergy,
      rainfall: sr.rainfall,
      fertilizer: sr.fertilizer,
      energy_description: generateEnergyDescription(sr),
      _fromAI: fromAI,
      timestamp: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.DIARY_ENTRIES, {
      user_id: user_id || req.user?.id || 'anonymous',
      text: text.slice(0, 200),
      ...result
    });

    logger.info('Text analyzed via AI', {
      sentiment: aiResult.sentiment,
      confidence,
      fromAI,
      userId: user_id || req.user?.id
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

function getTextLogs(req, res, next) {
  try {
    const logs = storage.get(STORAGE_KEYS.DIARY_ENTRIES);
    const limit = parseInt(req.query.limit) || 100;
    const offset = parseInt(req.query.offset) || 0;

    res.json({
      success: true,
      total: logs.length,
      logs: logs.slice(-limit - offset, logs.length - offset || undefined)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  processTextAnalyze,
  getTextLogs
};
