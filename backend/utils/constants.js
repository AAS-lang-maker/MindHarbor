/**
 * 常量定义
 */

const PORTS = {
  VOICE: 5001,
  TEXT: 8000,
  CHAT: 8001,
  BEHAVIOR: 5002,
  RISK: 5003
};

const SERVICE_NAMES = {
  [PORTS.VOICE]: 'VOICE',
  [PORTS.TEXT]: 'TEXT',
  [PORTS.CHAT]: 'CHAT',
  [PORTS.BEHAVIOR]: 'BEHAVIOR',
  [PORTS.RISK]: 'RISK'
};

const EMOTIONS = {
  VOICE: ['happy', 'sad', 'angry', 'fearful', 'calm', 'anxious', 'depressed'],
  TEXT: {
    POSITIVE: ['开心', '快乐', '幸福', '喜欢', '棒', '好', '积极', '阳光', '希望', '加油', '感恩', '美好', '轻松', '满足', '欣慰', '喜悦'],
    NEGATIVE: ['难过', '悲伤', '焦虑', '压力', '崩溃', '痛苦', '孤独', '害怕', '担心', '绝望', '累', '烦', '失望', '愤怒', '抑郁'],
    SIGH: ['唉', '叹气', '唉声叹气', '累了', '好累', '疲惫', '心累'],
    COMPLAIN: ['吐槽', '抱怨', '烦', '郁闷', '无奈', '烦躁', '糟心']
  },
  CHAT: ['anxious', 'sad', 'tired', 'happy', 'lonely', 'neutral']
};

const EMOTION_CN = {
  happy: '快乐', sad: '悲伤', angry: '愤怒', fearful: '恐惧',
  calm: '平静', anxious: '焦虑', depressed: '抑郁', tired: '疲惫',
  lonely: '孤独', neutral: '中性'
};

const RISK_LEVELS = {
  HIGH: { threshold: 80, level: 'high', levelCN: '高风险', treeState: 'withered', alertColor: '#f44336' },
  MEDIUM: { threshold: 50, level: 'medium', levelCN: '中风险', treeState: 'weakened', alertColor: '#ff9800' },
  LOW: { threshold: 0, level: 'low', levelCN: '低风险', treeState: 'healthy', alertColor: '#4caf50' }
};

const BEHAVIOR_PATTERNS = ['normal', 'irregular', 'erratic', 'withdrawn'];
const BEHAVIOR_COLORS = ['#4caf50', '#ff9800', '#f44336', '#9e9e9e'];

const ERROR_CODES = {
  VALIDATION_ERROR: { code: 1001, message: '输入验证失败' },
  AUTH_ERROR: { code: 1002, message: '认证失败' },
  RATE_LIMIT_ERROR: { code: 1003, message: '请求过于频繁' },
  INTERNAL_ERROR: { code: 2001, message: '服务器内部错误' },
  NOT_FOUND: { code: 2002, message: '资源未找到' }
};

const STORAGE_KEYS = {
  VOICE_LOGS: 'voiceLogs',
  DIARY_ENTRIES: 'diaryEntries',
  CHAT_HISTORY: 'chatHistory',
  BEHAVIOR_LOGS: 'behaviorLogs',
  RISK_ASSESSMENTS: 'riskAssessments',
  CLASS_FOREST: 'classForest',
  REFERRALS: 'referrals',
  DOCTOR_PRESCRIPTIONS: 'doctorPrescriptions',
  PATIENT_AUTHORIZATIONS: 'patientAuthorizations',
  EMOTION_TIMELINE: 'emotionTimeline',
  BOTTLE_MESSAGES: 'bottleMessages'
};

const MAX_LOG_SIZE = 1000;
const CHAT_HISTORY_LIMIT = 100;

module.exports = {
  PORTS,
  SERVICE_NAMES,
  EMOTIONS,
  EMOTION_CN,
  RISK_LEVELS,
  BEHAVIOR_PATTERNS,
  BEHAVIOR_COLORS,
  ERROR_CODES,
  STORAGE_KEYS,
  MAX_LOG_SIZE,
  CHAT_HISTORY_LIMIT
};
