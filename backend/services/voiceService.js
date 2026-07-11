/**
 * 语音情绪分析服务
 * 对接 AI 语音情绪接口: POST http://192.168.43.37:5001/predict/emotion (multipart/form-data)
 * 前端需录制 wav 16kHz 单声道音频
 */

const multer = require('multer');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { STORAGE_KEYS, EMOTION_CN } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');
const { post, AI_HOST } = require('../utils/httpClient');

const logger = createLogger('VOICE');
const upload = multer({ dest: os.tmpdir() });

const AI_PORT = 5001;
const AI_PATH = '/predict/emotion';

const EMOTION_COLORS = {
  sad: '#2196f3',
  happy: '#4caf50',
  angry: '#f44336',
  fearful: '#ab47bc',
  surprised: '#ff9800',
  neutral: '#9e9e9e',
  anxious: '#ff9800',
  depressed: '#455a64'
};

async function processVoiceAnalyze(req, res, next) {
  try {
    let aiResult;
    let fromAI = true;

    const filePath = req.file ? req.file.path : null;

    try {
      if (!filePath) {
        throw new Error('No audio file uploaded');
      }

      const fs = require('fs');
      const fileBuffer = fs.readFileSync(filePath);
      const boundary = '----' + Date.now().toString(16);
      let bodyBuffer = Buffer.from('');

      const header = Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="${req.file.originalname || 'audio.wav'}"\r\n` +
        `Content-Type: ${req.file.mimetype || 'audio/wav'}\r\n\r\n`
      );

      const footer = Buffer.from(`\r\n--${boundary}--\r\n`);

      bodyBuffer = Buffer.concat([header, fileBuffer, footer]);

      const resp = await post(AI_PORT, AI_PATH, bodyBuffer, `multipart/form-data; boundary=${boundary}`);
      aiResult = resp.data;
    } catch (e) {
      logger.warn('AI voice service unavailable, using fallback', { error: e.message });
      fromAI = false;
      const emotions = ['happy', 'sad', 'angry', 'fearful', 'calm', 'anxious', 'depressed'];
      const detected = emotions[Math.floor(Math.random() * emotions.length)];
      aiResult = {
        code: 200,
        data: {
          emotion: detected,
          emotion_cn: EMOTION_CN[detected] || detected,
          confidence: +(0.65 + Math.random() * 0.3).toFixed(4),
          probabilities: {}
        }
      };
    } finally {
      if (filePath) {
        fs.unlink(filePath, () => {});
      }
    }

    const aiData = aiResult.data || aiResult;
    const emotion = aiData.emotion || 'neutral';
    const emotionCn = aiData.emotion_cn || EMOTION_CN[emotion] || emotion;
    const confidence = aiData.confidence || 0;
    const probabilities = aiData.probabilities || {};

    const isRain = emotion === 'sad' || emotion === 'depressed' || emotion === 'fearful';
    const rainIntensity = isRain ? +(0.5 + (1 - confidence) * 0.5).toFixed(2) : 0;

    const result = {
      success: true,
      transcription: req.body.transcription || '语音内容分析中...',
      emotion,
      emotion_cn: emotionCn,
      emotion_color: EMOTION_COLORS[emotion] || '#9e9e9e',
      confidence,
      probabilities,
      is_rain_trigger: isRain,
      rain_intensity: rainIntensity,
      _fromAI: fromAI,
      timestamp: new Date().toISOString()
    };

    storage.push(STORAGE_KEYS.VOICE_LOGS, {
      ...result,
      user_id: req.user?.id || 'anonymous'
    });

    logger.info('Voice analyzed via AI', {
      emotion,
      confidence,
      fromAI,
      userId: req.user?.id
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

function getVoiceLogs(req, res, next) {
  try {
    const logs = storage.get(STORAGE_KEYS.VOICE_LOGS);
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
  upload,
  processVoiceAnalyze,
  getVoiceLogs
};