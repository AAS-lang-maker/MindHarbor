const app = getApp();

const MOODS = ['😊 开心', '😐 平静', '😔 难过'];
const MOOD_EMOJIS = ['😊', '😐', '😔'];

Page({
  data: {
    diaryContent: '',
    charCount: 0,
    selectedMood: 0,
    aiEmotion: '',
    aiAdvice: '',
    previewClass: '',
    history: []
  },

  onLoad() {
    this.loadHistory();
    app.reportBehavior('page_view', { page: 'diary' });
  },

  loadHistory() {
    const h = wx.getStorageSync('diary_history') || [];
    this.setData({ history: h.slice(0, 5) });
  },

  onInput(e) {
    const text = e.detail.value;
    this.setData({ diaryContent: text, charCount: text.length });

    // 延迟分析
    if (this._analyzeTimer) clearTimeout(this._analyzeTimer);
    this._analyzeTimer = setTimeout(() => {
      this.analyzeText(text);
    }, 800);
  },

  selectMood(e) {
    this.setData({ selectedMood: parseInt(e.currentTarget.dataset.index) });
  },

  async analyzeText(text) {
    if (text.length < 5) {
      this.setData({ aiEmotion: '', aiAdvice: '' });
      return;
    }

    const result = await app.analyzeText(text);
    if (result.success) {
      this.setData({
        aiEmotion: result.sentiment_cn,
        aiAdvice: result.sentiment === 'negative' ? '检测到消极情绪，建议多与朋友交流' :
          result.sentiment === 'positive' ? '积极的心情会让你的农场更加茂盛！' :
            '保持平常心，每一天都是新的开始',
        previewClass: result.sentiment === 'negative' ? 'negative' : ''
      });
    }
  },

  async saveDiary() {
    if (!this.data.diaryContent.trim()) {
      app.showToast('请先写下你的心情');
      return;
    }

    app.showLoading('保存中...');

    // 分析文本
    const result = await app.analyzeText(this.data.diaryContent);

    const entry = {
      timestamp: Date.now(),
      date: new Date().toLocaleDateString('zh-CN'),
      content: this.data.diaryContent,
      preview: this.data.diaryContent.slice(0, 60) + (this.data.diaryContent.length > 60 ? '...' : ''),
      mood: MOODS[this.data.selectedMood],
      moodEmoji: MOOD_EMOJIS[this.data.selectedMood],
      tags: result.success ? result.keywords : ['日记'],
      sentiment: result.success ? result.sentiment : 'neutral',
      rainfall: result.success ? result.rainfall : 0,
      fertilizer: result.success ? result.fertilizer : 0
    };

    // 保存
    const history = [entry, ...this.data.history];
    wx.setStorageSync('diary_history', history);

    // 记录日记时间戳（用于农场检测新日记）
    wx.setStorageSync('lastDiaryTime', Date.now());

    // 更新农场状态
    if (result.success) {
      app.updateFarmState({
        sunlight_delta: result.sunlight_delta,
        shadow_intensity: result.shadow_intensity,
        rainIntensity: result.rainfall
      });
    }

    // 获取AI回复
    const chatResult = await app.chatWithFox(this.data.diaryContent);

    app.hideLoading();

    // 构建自然能量描述信息
    const energyMsg = result.success && result.energy_description ?
      `\n\n${result.energy_description.rainfall || ''}${result.energy_description.fertilizer || ''}${result.energy_description.overall || ''}` : '';

    wx.showModal({
      title: '小灵狐的回应',
      content: chatResult.ai_response + energyMsg,
      showCancel: false,
      confirmText: '谢谢',
      success: () => {
        this.setData({ diaryContent: '', charCount: 0, aiEmotion: '', aiAdvice: '' });
        this.loadHistory();
      }
    });
  },

  goBack() {
    wx.navigateBack();
  }
});