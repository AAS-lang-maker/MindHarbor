const app = getApp();

const MOOD_EMOJI = {
  happy: '😊', sad: '😢', anxious: '😰', angry: '😠', calm: '😌', neutral: '😐'
};

const TYPE_NAME = {
  bottle: '漂流瓶',
  lantern: '孔明灯'
};

Page({
  data: {
    activeTab: 'chat', // chat | bottle
    // AI 聊天
    messages: [],
    inputValue: '',
    voiceMode: false,
    scrollToId: '',
    // 漂流瓶
    bottles: [],
    filteredBottles: []
  },

  async onLoad() {
    await this.loadBottles();
    app.reportBehavior('page_view', { page: 'community' });
  },

  async onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    await this.loadBottles();
  },

  // Tab 切换
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    if (tab === 'bottle') this.filterBottles();
    if (tab === 'chat') {
      this.setData({ scrollToId: `msg-${this.data.messages.length - 1}` });
    }
  },

  // ================= AI 聊天 =================
  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  sendMessage() {
    const content = this.data.inputValue.trim();
    if (!content) return;

    const messages = [...this.data.messages, { type: 'user', content }];
    this.setData({
      messages,
      inputValue: '',
      scrollToId: `msg-${messages.length - 1}`
    });

    setTimeout(() => this.getAIResponse(content), 800);
  },

  getAIResponse(userInput) {
    const responses = [
      '我理解你的感受，有时候生活中的压力确实会让人感到疲惫。你愿意和我多分享一些吗？',
      '谢谢你的信任，能够倾听你的心声是我的荣幸。',
      '听起来你遇到了一些挑战，记住你不是一个人，我们一起面对。',
      '深呼吸，一切都会好起来的。你已经做得很棒了！',
      '有时候停下来休息一下也是很重要的，不要对自己太苛刻。',
      '我在这里，随时准备倾听。你想说什么都可以。',
      '你的感受很重要，不要压抑自己，说出来会好很多。',
      '生活中总会有起起落落，但你有足够的力量去面对。'
    ];

    const randomResponse = responses[Math.floor(Math.random() * responses.length)];
    const messages = [...this.data.messages, { type: 'ai', content: randomResponse }];
    this.setData({
      messages,
      scrollToId: `msg-${messages.length - 1}`
    });
  },

  toggleVoice() {
    this.setData({ voiceMode: !this.data.voiceMode });
    if (this.data.voiceMode) {
      wx.showToast({ title: '语音模式已开启', icon: 'none' });
    }
  },

  showEmoji() {
    wx.showToast({ title: '表情选择', icon: 'none' });
  },

  startBreathing() {
    wx.showModal({
      title: '🐬 海豚呼吸训练',
      content: '小海豚邀请你一起在海洋中深呼吸~\n\n🌊 跟着海豚一起：\n• 吸气 4秒（想象海浪涌来）\n• 屏息 4秒（像海豚潜入海底）\n• 呼气 6秒（像海豚浮出水面）\n\n让我们开始吧！',
      confirmText: '潜入海洋',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) wx.showToast({ title: '🐬 海豚带你遨游海洋', icon: 'none' });
      }
    });
  },

  startMeditation() {
    wx.showModal({
      title: '🐿️ 森林冥想',
      content: '小松鼠邀请你来到宁静的森林~\n\n🌲 在这片森林中：\n• 找一棵舒适的大树靠坐\n• 聆听树叶沙沙作响\n• 感受阳光透过树梢\n• 跟随松鼠的节奏深呼吸\n\n准备好了吗？',
      confirmText: '进入森林',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) wx.showToast({ title: '🐿️ 松鼠陪你冥想', icon: 'none' });
      }
    });
  },

  startMusic() {
    wx.showModal({
      title: '🦉 夜听森林',
      content: '猫头鹰邀请你来到夜晚的森林~\n\n🌙 夜幕降临，萤火虫开始起舞：\n• 闭上眼睛，聆听虫鸣\n• 跟随萤火虫的光芒\n• 让身心完全放松\n\n让我们一起进入梦乡...',
      confirmText: '点亮萤火',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) wx.showToast({ title: '🦉 猫头鹰伴你入眠', icon: 'none' });
      }
    });
  },

  startConsult() {
    wx.showModal({
      title: '🦉 智慧咨询',
      content: '智慧的猫头鹰导师愿意为你解答疑惑~\n\n请选择咨询时间：\n• 🌞 今天下午 14:00\n• 🌅 明天上午 10:00\n• 🌙 明天下午 15:30',
      confirmText: '预约时间',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) wx.showToast({ title: '🦉 猫头鹰期待与你见面', icon: 'success' });
      }
    });
  },

  // ================= 漂流瓶 =================
  async loadBottles() {
    const result = await app.getBottles();
    if (result.success) {
      const bottles = (result.bottles || []).map(b => ({
        ...b,
        typeName: TYPE_NAME[b.type] || '漂流瓶',
        moodEmoji: MOOD_EMOJI[b.mood] || '😐',
        timeText: this.formatTime(b.createdAt)
      }));
      this.setData({ bottles });
      this.filterBottles();
    }
  },

  filterBottles() {
    const { bottles, activeTab } = this.data;
    if (activeTab !== 'bottle') return;
    const filtered = bottles.filter(b => b.type === 'bottle');
    this.setData({ filteredBottles: filtered });
  },

  async onHug(e) {
    const id = e.currentTarget.dataset.id;
    const result = await app.hugBottle(id);
    if (result.success) {
      const bottles = this.data.bottles.map(b => {
        if (b.id === id) return { ...b, hugs: (b.hugs || 0) + 1, hugged: true };
        return b;
      });
      this.setData({ bottles });
      this.filterBottles();
      wx.showToast({ title: '你的拥抱已化作洋流', icon: 'none' });
    }
  },

  showPostDialog() {
    wx.showActionSheet({
      itemList: ['投放漂流瓶', '放飞孔明灯'],
      success: (res) => {
        const type = res.tapIndex === 0 ? 'bottle' : 'lantern';
        this.promptPost(type);
      }
    });
  },

  promptPost(type) {
    const title = type === 'bottle' ? '投放漂流瓶' : '放飞孔明灯';
    wx.showModal({
      title,
      editable: true,
      placeholderText: '写下你想说的话，它会漂向远方...',
      success: async (res) => {
        if (res.confirm && res.content) {
          const result = await app.createBottle(res.content, type, type === 'bottle' ? 'sad' : 'happy');
          if (result.success) {
            wx.showToast({ title: type === 'bottle' ? '已投入星海' : '已化作星光', icon: 'success' });
            await this.loadBottles();
          }
        }
      }
    });
  },

  formatTime(iso) {
    if (!iso) return '刚刚';
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return '刚刚';
    if (mins < 60) return `${mins}分钟前`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    return `${days}天前`;
  }
});
