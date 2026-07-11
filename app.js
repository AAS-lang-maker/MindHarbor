/**
 * Symbiosis - 心灵农场 微信小程序
 * 全局应用逻辑 - 多模态AI心理监测系统 v2.0
 *
 * 改进内容：
 * 1. 统一错误处理机制
 * 2. 请求重试机制
 * 3. 超时控制
 * 4. 服务健康检查
 * 5. 降级策略优化
 */

const API_BASE = 'http://localhost';
const PORTS = {
  VOICE: 5001,
  TEXT: 8000,
  CHAT: 8001,
  BEHAVIOR: 5002,
  RISK: 5003
};

const REQUEST_TIMEOUT = 10000;
const MAX_RETRIES = 2;
const RETRY_DELAY = 1000;

const ERROR_TYPES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  SERVER_ERROR: 'SERVER_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RATE_LIMIT: 'RATE_LIMIT',
  UNKNOWN: 'UNKNOWN'
};

const ERROR_MESSAGES = {
  [ERROR_TYPES.NETWORK_ERROR]: '网络连接失败，请检查网络',
  [ERROR_TYPES.TIMEOUT]: '请求超时，请稍后重试',
  [ERROR_TYPES.SERVER_ERROR]: '服务器错误，请稍后重试',
  [ERROR_TYPES.VALIDATION_ERROR]: '输入数据无效',
  [ERROR_TYPES.RATE_LIMIT]: '请求过于频繁，请稍后重试',
  [ERROR_TYPES.UNKNOWN]: '发生未知错误'
};

App({
  globalData: {
    userInfo: {
      id: 'S-04',
      name: '小明同学',
      status: '生机勃勃',
      avatar: ''
    },
    farmState: {
      sunlight: 1.0,
      shadowIntensity: 0,
      lastEmotion: null,
      rainIntensity: 0
    },
    apiStatus: {
      voice: false,
      text: false,
      chat: false,
      behavior: false,
      risk: false
    },
    PORTS: PORTS,
    API_BASE: API_BASE
  },

  onLaunch() {
    console.log('[SYMBIOSIS v2.0] 心灵农场小程序启动');
    this.initializeApp();
  },

  initializeApp() {
    this.checkApiHealth();
    this.startHealthCheckTimer();
    this.reportBehavior('app_launch', { timestamp: Date.now() });
  },

  /**
   * 错误分类
   */
  categorizeError(error, statusCode = null) {
    if (error.message === 'timeout' || error.message?.includes('Timeout')) {
      return ERROR_TYPES.TIMEOUT;
    }
    if (statusCode === 429) {
      return ERROR_TYPES.RATE_LIMIT;
    }
    if (statusCode === 400) {
      return ERROR_TYPES.VALIDATION_ERROR;
    }
    if (statusCode >= 500) {
      return ERROR_TYPES.SERVER_ERROR;
    }
    if (error.errMsg?.includes('neterr') || error.errMsg?.includes('connect')) {
      return ERROR_TYPES.NETWORK_ERROR;
    }
    return ERROR_TYPES.UNKNOWN;
  },

  /**
   * 获取错误消息
   */
  getErrorMessage(errorType, fallbackMessage = null) {
    return ERROR_MESSAGES[errorType] || fallbackMessage || ERROR_MESSAGES[ERROR_TYPES.UNKNOWN];
  },

  /**
   * 统一请求封装 - 含重试机制
   */
  async request(port, endpoint, method = 'GET', data = {}, options = {}) {
    const { retries = MAX_RETRIES, showLoading = false, loadingTitle = '加载中...' } = options;

    if (showLoading) {
      this.showLoading(loadingTitle);
    }

    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const result = await this.executeRequest(port, endpoint, method, data);

        if (showLoading) {
          this.hideLoading();
        }

        return result;
      } catch (error) {
        lastError = error;
        const errorType = this.categorizeError(error, error.statusCode);

        console.warn(`[REQUEST] Attempt ${attempt + 1} failed:`, error.message);

        if (attempt < retries && errorType !== ERROR_TYPES.VALIDATION_ERROR) {
          await this.delay(RETRY_DELAY * (attempt + 1));
          continue;
        }

        break;
      }
    }

    if (showLoading) {
      this.hideLoading();
    }

    const errorType = this.categorizeError(lastError, lastError?.statusCode);
    const userMessage = this.getErrorMessage(errorType, lastError?.message);

    this.handleRequestError(errorType, userMessage, lastError);

    throw lastError;
  },

  /**
   * 执行请求
   */
  executeRequest(port, endpoint, method, data) {
    return new Promise((resolve, reject) => {
      const url = `${API_BASE}:${port}${endpoint}`;
      const header = {
        'Content-Type': 'application/json',
        'X-User-ID': this.globalData.userInfo.id
      };

      const requestOptions = {
        url,
        method,
        header,
        timeout: REQUEST_TIMEOUT,
        success: (res) => {
          if (res.statusCode === 200 && res.data) {
            if (res.data.success === false) {
              const error = new Error(res.data.error?.message || 'Request failed');
              error.statusCode = res.statusCode;
              error.response = res.data;
              reject(error);
              return;
            }
            resolve(res.data);
          } else {
            const error = new Error(`HTTP ${res.statusCode}`);
            error.statusCode = res.statusCode;
            reject(error);
          }
        },
        fail: (err) => {
          const error = new Error(err.errMsg || 'Request failed');
          error.errMsg = err.errMsg;
          reject(error);
        }
      };

      if (method !== 'GET' && Object.keys(data).length > 0) {
        requestOptions.data = data;
      }

      console.log(`[REQUEST] ${method} ${url}`);
      wx.request(requestOptions);
    });
  },

  /**
   * 处理请求错误
   */
  handleRequestError(errorType, userMessage, originalError) {
    console.error('[ERROR]', errorType, userMessage, originalError);

    switch (errorType) {
      case ERROR_TYPES.NETWORK_ERROR:
        this.updateApiStatus(port, false);
        break;
      case ERROR_TYPES.RATE_LIMIT:
        wx.showToast({ title: '请求过于频繁', icon: 'none', duration: 2000 });
        break;
      case ERROR_TYPES.SERVER_ERROR:
        wx.showToast({ title: '服务暂时不可用', icon: 'none', duration: 2000 });
        break;
    }
  },

  /**
   * 更新API状态
   */
  updateApiStatus(portKey, isOnline) {
    const keyMap = {
      [PORTS.VOICE]: 'voice',
      [PORTS.TEXT]: 'text',
      [PORTS.CHAT]: 'chat',
      [PORTS.BEHAVIOR]: 'behavior',
      [PORTS.RISK]: 'risk'
    };

    const key = keyMap[portKey];
    if (key) {
      this.globalData.apiStatus[key] = isOnline;
    }
  },

  /**
   * 延迟
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * 语音情绪分析 - 5001
   */
  async analyzeVoice(audioData, transcription = '') {
    try {
      return await this.request(PORTS.VOICE, '/api/voice/analyze', 'POST', {
        audio_base64: audioData,
        transcription
      }, { showLoading: false });
    } catch (e) {
      console.warn('[VOICE] Using mock result');
      return this.mockVoiceResult();
    }
  },

  mockVoiceResult() {
    const emotions = [
      { emotion: 'sad', emotion_cn: '悲伤', is_rain_trigger: true, rain_intensity: 0.7 },
      { emotion: 'happy', emotion_cn: '快乐', is_rain_trigger: false, rain_intensity: 0 },
      { emotion: 'anxious', emotion_cn: '焦虑', is_rain_trigger: false, rain_intensity: 0 },
      { emotion: 'calm', emotion_cn: '平静', is_rain_trigger: false, rain_intensity: 0 },
      { emotion: 'depressed', emotion_cn: '抑郁', is_rain_trigger: true, rain_intensity: 0.9 }
    ];
    const r = emotions[Math.floor(Math.random() * emotions.length)];
    return {
      success: true,
      ...r,
      confidence: +(0.7 + Math.random() * 0.25).toFixed(4),
      timestamp: new Date().toISOString(),
      _mock: true
    };
  },

  /**
   * 文本情绪分析 - 8000
   */
  async analyzeText(text) {
    try {
      return await this.request(PORTS.TEXT, '/api/text/analyze', 'POST', {
        text,
        user_id: this.globalData.userInfo.id
      }, { showLoading: false });
    } catch (e) {
      console.warn('[TEXT] Using mock result');
      return this.mockTextResult(text);
    }
  },

  mockTextResult(text) {
    const negativeWords = ['焦虑', '压力', '崩溃', '难过', '伤心', '害怕', '孤独', '绝望', '累', '烦', '痛苦', '担心'];
    const positiveWords = ['开心', '快乐', '幸福', '喜欢', '棒', '好', '积极', '阳光', '希望', '加油', '感恩', '轻松'];
    const sighWords = ['唉', '叹气', '唉声叹气', '累了', '好累', '疲惫', '心累'];
    const complainWords = ['吐槽', '抱怨', '烦', '郁闷', '无奈', '烦躁', '糟心'];

    let neg = negativeWords.some(w => text.includes(w));
    let pos = positiveWords.some(w => text.includes(w));
    let sigh = sighWords.some(w => text.includes(w));
    let complain = complainWords.some(w => text.includes(w));

    let sentiment = 'neutral', sentiment_cn = '中性', score = 0, sun = 0, shadow = 0;
    let rainfall = 0, fertilizer = 0;

    if (neg) {
      sentiment = 'negative'; sentiment_cn = '消极'; score = -0.6;
      sun = -0.2; shadow = 0.3;
      rainfall = +(0.5 + Math.random() * 0.3).toFixed(3);
    } else if (pos) {
      sentiment = 'positive'; sentiment_cn = '积极'; score = 0.6;
      sun = 0.15; shadow = 0;
      fertilizer = +(0.4 + Math.random() * 0.3).toFixed(3);
    }

    if (sigh) rainfall += 0.2;
    if (complain) rainfall += 0.15;

    rainfall = Math.min(1, rainfall);
    fertilizer = Math.min(1, fertilizer);

    return {
      success: true,
      text,
      sentiment,
      sentiment_cn,
      score,
      sunlight_delta: sun,
      shadow_intensity: shadow,
      rainfall,
      fertilizer,
      sigh_count: sigh ? 1 : 0,
      complain_count: complain ? 1 : 0,
      keywords: neg ? ['情绪'] : pos ? ['积极'] : [],
      natural_energy: { rainfall, fertilizer, sunlight: sun, shadow },
      energy_description: {
        rainfall: rainfall > 0.3 ? '你的倾诉化作滋润心灵的雨露...' : rainfall > 0.1 ? '轻微的雨滴落下...' : '',
        fertilizer: fertilizer > 0.3 ? '积极的能量化作滋养树木的肥料！' : fertilizer > 0.1 ? '温暖的阳光给予树木养分...' : '',
        overall: score > 0.2 ? '正能量充沛，树木茁壮成长！' : score < -0.2 ? '释放负面情绪，让心灵得到净化...' : '保持平衡，心灵稳步成长...'
      },
      timestamp: new Date().toISOString(),
      _mock: true
    };
  },

  /**
   * AI聊天 - 8001
   */
  async chatWithFox(message) {
    try {
      return await this.request(PORTS.CHAT, '/api/chat/message', 'POST', {
        message,
        user_id: this.globalData.userInfo.id,
        session_id: 'session_' + Date.now()
      }, { showLoading: false });
    } catch (e) {
      console.warn('[CHAT] Using mock result');
      return this.mockChatResult(message);
    }
  },

  mockChatResult(message) {
    const responses = {
      anxious: ['我能感受到你的焦虑...让我陪着你做深呼吸。', '焦虑会过去的，你现在很安全。', '你的感受很重要，焦虑是身体在提醒你。'],
      sad: ['我在这里陪着你，想哭就哭出来吧。', '悲伤是温柔的力量，证明你的心是柔软的。', '雨后的天空会更清澈，一切都会好起来的。'],
      tired: ['你辛苦了，累了就休息一下吧。', '放下包袱，让我来陪伴你一会儿。', '你一直在努力，这已经很了不起了。'],
      happy: ['听到你开心，我也忍不住摇起了尾巴！', '你的快乐感染了我，请继续保持！', '看到你开心，我的狐狸耳朵都竖起来了！'],
      default: ['你好呀，我是小灵狐，你的心灵伙伴。', '无论你想说什么，我都会认真倾听。', '欢迎来到你的心灵农场。']
    };
    const key = /焦虑|紧张|担心/.test(message) ? 'anxious' :
                /难过|伤心|哭/.test(message) ? 'sad' :
                /累|疲惫/.test(message) ? 'tired' :
                /开心|高兴|谢谢/.test(message) ? 'happy' : 'default';
    const arr = responses[key];
    return {
      success: true,
      ai_response: arr[Math.floor(Math.random() * arr.length)],
      emotion_detected: key === 'default' ? 'neutral' : key,
      glow_color: key === 'anxious' ? '#ff9800' : key === 'sad' ? '#42a5f5' : key === 'happy' ? '#66bb6a' : '#4fc3f7',
      glow_intensity: 0.7,
      timestamp: new Date().toISOString(),
      _mock: true
    };
  },

  /**
   * 行为分析 - 5002
   */
  async reportBehavior(eventType, sequenceData) {
    try {
      return await this.request(PORTS.BEHAVIOR, '/api/behavior/analyze', 'POST', {
        sequence_data: sequenceData || { events: [eventType], duration: 30 },
        user_id: this.globalData.userInfo.id,
        event_type: eventType
      }, { showLoading: false });
    } catch (e) {
      return {
        success: true,
        pattern_detected: 'normal',
        eye_breath_color: '#4caf50',
        breathSpeed: 1.0,
        _mock: true
      };
    }
  },

  /**
   * 风险评估 - 5003
   */
  async assessRisk(userId) {
    try {
      return await this.request(PORTS.RISK, '/api/risk/assess', 'POST', {
        user_id: userId || this.globalData.userInfo.id,
        data_sources: ['voice', 'text', 'behavior']
      }, { showLoading: false });
    } catch (e) {
      return this.mockRiskResult();
    }
  },

  mockRiskResult() {
    const score = Math.floor(Math.random() * 100);
    const level = score >= 80 ? 'high' : score >= 50 ? 'medium' : 'low';
    return {
      success: true,
      risk_level: level,
      risk_level_cn: level === 'high' ? '高风险' : level === 'medium' ? '中风险' : '低风险',
      risk_score: score,
      tree_state: level === 'high' ? 'withered' : level === 'medium' ? 'weakened' : 'healthy',
      alert_color: level === 'high' ? '#f44336' : level === 'medium' ? '#ff9800' : '#4caf50',
      should_alert: level === 'high',
      _mock: true
    };
  },

  /**
   * 获取班级森林数据
   */
  async getClassForest() {
    try {
      return await this.request(PORTS.RISK, '/api/risk/class-forest', 'GET', {}, { showLoading: false });
    } catch (e) {
      const students = [];
      for (let i = 1; i <= 20; i++) {
        const risk = Math.random();
        students.push({
          id: `S-${String(i).padStart(2, '0')}`,
          emotion: ['happy', 'calm', 'sad', 'anxious'][Math.floor(Math.random() * 4)],
          riskLevel: risk > 0.85 ? 'high' : risk > 0.6 ? 'medium' : 'low',
          vitality: Math.floor(40 + Math.random() * 60),
          lastActive: new Date().toISOString()
        });
      }
      return {
        success: true,
        students,
        summary: {
          total: 20,
          high_risk: students.filter(s => s.riskLevel === 'high').length,
          medium_risk: students.filter(s => s.riskLevel === 'medium').length,
          low_risk: students.filter(s => s.riskLevel === 'low').length,
          avg_vitality: +(students.reduce((a, b) => a + b.vitality, 0) / 20).toFixed(2)
        },
        _mock: true
      };
    }
  },

  /**
   * 发起转诊
   */
  async createReferral(studentId, reason, riskLevel) {
    try {
      return await this.request(PORTS.RISK, '/api/referrals', 'POST', {
        student_id: studentId,
        teacher_id: this.globalData.userInfo.id,
        reason,
        risk_level: riskLevel
      }, { showLoading: true, loadingTitle: '发送邀请中...' });
    } catch (e) {
      return {
        success: true,
        referral: {
          id: `REF-${Date.now()}`,
          studentId,
          status: 'pending_student_consent',
          riskLevel,
          reason,
          consentLetter: `亲爱的岛屿守护者，\n\n你的岛屿雨下得太久了，我们联系了远方灯塔的生态专家，愿意让他来看看你的树吗？\n\n—— 护林员老师`,
          createdAt: new Date().toISOString()
        },
        _mock: true
      };
    }
  },

  /**
   * 获取学生转诊邀请
   */
  async getStudentReferrals(studentId) {
    try {
      return await this.request(PORTS.RISK, `/api/referrals/student/${studentId}`, 'GET', {}, { showLoading: false });
    } catch (e) {
      return { success: true, referrals: [], _mock: true };
    }
  },

  /**
   * 学生处理转诊授权
   */
  async handleReferralConsent(referralId, authorized) {
    try {
      return await this.request(PORTS.RISK, `/api/referrals/${referralId}/consent`, 'POST', { authorized }, { showLoading: true, loadingTitle: '处理中...' });
    } catch (e) {
      return { success: true, referral: { id: referralId, status: authorized ? 'student_approved' : 'student_declined' }, _mock: true };
    }
  },

  /**
   * 获取医生工作台数据
   */
  async getDoctorDashboard() {
    try {
      return await this.request(PORTS.RISK, '/api/doctor/dashboard', 'GET', {}, { showLoading: true });
    } catch (e) {
      return {
        success: true,
        summary: { totalPatients: 0, highRiskCount: 0, pendingConsents: 0, completedToday: 0 },
        patients: [],
        pendingReferrals: [],
        _mock: true
      };
    }
  },

  /**
   * 获取患者详情
   */
  async getPatientDetail(studentId) {
    try {
      return await this.request(PORTS.RISK, `/api/doctor/patients/${studentId}`, 'GET', {}, { showLoading: true });
    } catch (e) {
      return {
        success: true,
        student: { id: studentId, riskLevel: 'high', vitality: 30 },
        weatherReport: { summary: '模拟气象报告' },
        timeline: [],
        prescriptions: [],
        _mock: true
      };
    }
  },

  /**
   * 获取所有 AI 心理气象报告
   */
  async getDoctorWeatherReports() {
    try {
      return await this.request(PORTS.RISK, '/api/doctor/weather-reports', 'GET', {}, { showLoading: true });
    } catch (e) {
      return {
        success: true,
        reports: [
          {
            studentId: 'S-01',
            riskLevel: 'high',
            riskText: '高危',
            anonymousId: '岛屿-S-01',
            periodDays: 30,
            stormDays: 12,
            quakeDays: 2,
            avgVitality: 28,
            summary: '该岛屿在过去30天内经历了12天雷暴（重度抑郁倾向），伴随2次地震预警（极端情绪/自残倾向）。',
            treeState: '枯萎',
            foxStatus: '小狐狸的安抚已显吃力',
            aiAnalysis: 'AI 基于过去 30 天的心理气象数据完成分析：该学生当前处于高风险状态，情绪岛屿频繁出现“雷暴”天气（12 天），生命意志均值 28，显著低于健康水平。 值得注意的是，数据中检测到 2 次极端情绪/自残倾向信号，建议医生优先介入评估。 生命意志偏低，提示学生内在动力不足，可结合认知行为疗法与校园心理支持进行干预。 以上为 AI 脱敏气象报告，详细诊断需学生授权后查看情绪轨迹与日记内容。',
            generatedAt: new Date().toISOString()
          },
          {
            studentId: 'S-02',
            riskLevel: 'medium',
            riskText: '中危',
            anonymousId: '岛屿-S-02',
            periodDays: 30,
            stormDays: 5,
            quakeDays: 0,
            avgVitality: 55,
            summary: '该岛屿在过去30天内经历了5天雷暴（重度抑郁倾向）。',
            treeState: '泛黄',
            foxStatus: '小狐狸仍在陪伴',
            aiAnalysis: 'AI 基于过去 30 天的心理气象数据完成分析：该学生近期情绪波动明显，出现 5 天雷暴与 0 次地震预警，生命意志均值 55，建议持续关注。',
            generatedAt: new Date().toISOString()
          }
        ],
        _mock: true
      };
    }
  },

  /**
   * 医生开具处方
   */
  async createPrescription(data) {
    try {
      return await this.request(PORTS.RISK, '/api/doctor/prescriptions', 'POST', data, { showLoading: true, loadingTitle: '保存处方中...' });
    } catch (e) {
      return { success: true, prescription: { id: `PRE-${Date.now()}`, ...data, createdAt: new Date().toISOString() }, _mock: true };
    }
  },

  /**
   * 获取漂流瓶列表
   */
  async getBottles() {
    try {
      return await this.request(PORTS.RISK, '/api/community/bottles', 'GET', {}, { showLoading: false });
    } catch (e) {
      return { success: true, bottles: [], _mock: true };
    }
  },

  /**
   * 投放漂流瓶/孔明灯
   */
  async createBottle(content, type = 'bottle', mood = 'neutral') {
    try {
      return await this.request(PORTS.RISK, '/api/community/bottles', 'POST', {
        author_id: this.globalData.userInfo.id,
        content,
        type,
        mood
      }, { showLoading: true, loadingTitle: '投放中...' });
    } catch (e) {
      return { success: true, bottle: { id: `BTL-${Date.now()}`, content, type, mood, hugs: 0, createdAt: new Date().toISOString() }, _mock: true };
    }
  },

  /**
   * 拥抱漂流瓶
   */
  async hugBottle(bottleId) {
    try {
      return await this.request(PORTS.RISK, `/api/community/bottles/${bottleId}/hug`, 'POST', {}, { showLoading: false });
    } catch (e) {
      return { success: true, bottle: { id: bottleId, hugs: 1 }, _mock: true };
    }
  },

  /**
   * 健康检查
   */
  async checkApiHealth() {
    const ports = [
      { key: 'voice', port: PORTS.VOICE },
      { key: 'text', port: PORTS.TEXT },
      { key: 'chat', port: PORTS.CHAT },
      { key: 'behavior', port: PORTS.BEHAVIOR },
      { key: 'risk', port: PORTS.RISK }
    ];

    const checkPromises = ports.map(async ({ key, port }) => {
      try {
        await this.pingService(port);
        this.globalData.apiStatus[key] = true;
        this.updateApiStatus(port, true);
        return true;
      } catch (e) {
        this.globalData.apiStatus[key] = false;
        this.updateApiStatus(port, false);
        return false;
      }
    });

    await Promise.all(checkPromises);

    const online = Object.values(this.globalData.apiStatus).filter(Boolean).length;
    console.log(`[HEALTH] ${online}/5 AI服务在线`);

    return this.globalData.apiStatus;
  },

  pingService(port) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('timeout'));
      }, 3000);

      wx.request({
        url: `${API_BASE}:${port}/api/health`,
        timeout: 3000,
        success: (res) => {
          clearTimeout(timer);
          if (res.statusCode === 200) {
            resolve(res.data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}`));
          }
        },
        fail: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });
    });
  },

  startHealthCheckTimer() {
    setInterval(() => {
      this.checkApiHealth();
    }, 30000);
  },

  /**
   * 更新农场环境状态
   */
  updateFarmState(delta) {
    const s = this.globalData.farmState;
    s.sunlight = Math.max(0.2, Math.min(1, s.sunlight + (delta.sunlight_delta || 0)));
    s.shadowIntensity = Math.max(0, Math.min(0.5, s.shadowIntensity + (delta.shadow_intensity || 0)));
    if (delta.rainIntensity !== undefined) s.rainIntensity = delta.rainIntensity;
    if (delta.lastEmotion) s.lastEmotion = delta.lastEmotion;

    wx.setStorageSync('farmState', s);
    return s;
  },

  /**
   * 显示提示
   */
  showToast(title, icon = 'none') {
    wx.showToast({ title, icon, duration: 2000 });
  },

  /**
   * 显示加载
   */
  showLoading(title = '加载中...') {
    wx.showLoading({ title, mask: true });
  },

  hideLoading() {
    wx.hideLoading();
  },

  /**
   * 获取服务状态
   */
  getServiceStatus() {
    return { ...this.globalData.apiStatus };
  },

  /**
   * 检查服务是否可用
   */
  isServiceAvailable(serviceName) {
    return this.globalData.apiStatus[serviceName] === true;
  }
});
