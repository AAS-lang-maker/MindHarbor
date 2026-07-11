/**
 * AI聊天服务
 * 对接 AI 对话接口: POST http://192.168.43.37:8001/chat
 * 前端必须维护 history，每次请求带上完整历史
 */

const { STORAGE_KEYS, CHAT_HISTORY_LIMIT } = require('../utils/constants');
const { createLogger } = require('../utils/logger');
const { storage } = require('../utils/storage');
const { post, AI_HOST } = require('../utils/httpClient');

const logger = createLogger('CHAT');

const AI_PORT = 8001;
const AI_PATH = '/chat';

function mapEmotionToGlow(emotion) {
  const map = {
    anxious: { glow: '#ff9800', intensity: 0.7, comfort: 0.8 },
    sad: { glow: '#42a5f5', intensity: 0.8, comfort: 0.9 },
    angry: { glow: '#f44336', intensity: 0.85, comfort: 0.7 },
    happy: { glow: '#66bb6a', intensity: 0.9, comfort: 0.6 },
    fearful: { glow: '#ab47bc', intensity: 0.75, comfort: 0.85 },
    neutral: { glow: '#4fc3f7', intensity: 0.5, comfort: 0.5 }
  };
  return map[emotion] || map.neutral;
}

async function processChatMessage(req, res, next) {
  try {
    const { message, user_id, session_id, history } = req.body;
    const historyMessages = history || [];

    let aiResult;
    let fromAI = true;

    try {
      const resp = await post(AI_PORT, AI_PATH, {
        message,
        history: historyMessages
      });
      aiResult = resp.data;
    } catch (e) {
      logger.warn('AI chat service unavailable, using fallback', { error: e.message });
      fromAI = false;
      const fallbackResponses = [
        '我理解你的感受，有时候生活中的压力确实会让人感到疲惫。你愿意和我多分享一些吗？',
        '谢谢你的信任，能够倾听你的心声是我的荣幸。',
        '听起来你遇到了一些挑战，记住你不是一个人，我们一起面对。',
        '深呼吸，一切都会好起来的。你已经做得很棒了！'
      ];
      aiResult = {
        response: fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)],
        history: [
          ...historyMessages,
          { role: 'user', content: message },
          { role: 'assistant', content: fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)] }
        ]
      };
    }

    const updatedHistory = aiResult.history || [];
    const aiReply = aiResult.response || '';

    const detectedEmotion = (() => {
      const lower = message.toLowerCase();
      if (/焦虑|紧张|担心/.test(message)) return 'anxious';
      if (/难过|伤心|哭|悲伤/.test(message)) return 'sad';
      if (/累|疲惫|压力/.test(message)) return 'tired';
      if (/开心|高兴|谢谢/.test(message)) return 'happy';
      if (/孤独|寂寞/.test(message)) return 'lonely';
      if (/害怕|恐惧/.test(message)) return 'fearful';
      return 'neutral';
    })();

    const glowConfig = mapEmotionToGlow(detectedEmotion);

    const result = {
      success: true,
      user_message: message,
      ai_response: aiReply,
      history: updatedHistory,
      emotion_detected: detectedEmotion,
      emotion_detected_cn: detectedEmotion === 'anxious' ? '焦虑' : detectedEmotion === 'sad' ? '悲伤' : detectedEmotion === 'tired' ? '疲惫' : detectedEmotion === 'happy' ? '快乐' : detectedEmotion === 'lonely' ? '孤独' : detectedEmotion === 'fearful' ? '恐惧' : '中性',
      session_id: session_id || `s_${Date.now()}`,
      glow_color: glowConfig.glow,
      glow_intensity: glowConfig.intensity,
      _fromAI: fromAI,
      timestamp: new Date().toISOString()
    };

    const chatEntry = {
      user_id: user_id || req.user?.id || 'anonymous',
      message: message.slice(0, 200),
      response: aiReply.slice(0, 300),
      emotion: detectedEmotion,
      timestamp: result.timestamp
    };

    const chatHistory = storage.get(STORAGE_KEYS.CHAT_HISTORY);
    chatHistory.push(chatEntry);

    if (chatHistory.length > CHAT_HISTORY_LIMIT) {
      storage.set(STORAGE_KEYS.CHAT_HISTORY, chatHistory.slice(-CHAT_HISTORY_LIMIT));
    } else {
      storage.set(STORAGE_KEYS.CHAT_HISTORY, chatHistory);
    }

    logger.info('Chat response from AI', {
      emotion: detectedEmotion,
      fromAI,
      historyLen: updatedHistory.length,
      userId: user_id || req.user?.id
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
}

function getChatHistory(req, res, next) {
  try {
    const history = storage.get(STORAGE_KEYS.CHAT_HISTORY);
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const userId = req.query.user_id;

    let filteredHistory = history;
    if (userId) {
      filteredHistory = history.filter(h => h.user_id === userId);
    }

    res.json({
      success: true,
      total: filteredHistory.length,
      history: filteredHistory.slice(-limit - offset, filteredHistory.length - offset || undefined)
    });
  } catch (error) {
    next(error);
  }
}

function clearChatHistory(req, res, next) {
  try {
    const userId = req.query.user_id;

    if (userId) {
      const history = storage.get(STORAGE_KEYS.CHAT_HISTORY);
      const filtered = history.filter(h => h.user_id !== userId);
      storage.set(STORAGE_KEYS.CHAT_HISTORY, filtered);
    } else {
      storage.set(STORAGE_KEYS.CHAT_HISTORY, []);
    }

    logger.info('Chat history cleared', { userId: userId || 'all' });

    res.json({ success: true, message: '聊天记录已清除' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  processChatMessage,
  getChatHistory,
  clearChatHistory
};