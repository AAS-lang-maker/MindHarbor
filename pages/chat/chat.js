const app = getApp();

Page({
  data: {
    messages: [],
    inputValue: '',
    voiceMode: false,
    scrollToId: ''
  },

  onLoad() {
    app.reportBehavior('page_view', { page: 'chat' });
  },

  goBack() {
    wx.navigateBack();
  },

  onInput(e) {
    this.setData({ inputValue: e.detail.value });
  },

  sendMessage() {
    const content = this.data.inputValue.trim();
    if (!content) return;

    const userMsg = {
      type: 'user',
      content: content
    };

    this.setData({
      messages: [...this.data.messages, userMsg],
      inputValue: '',
      scrollToId: `msg-${this.data.messages.length}`
    });

    setTimeout(() => {
      this.getAIResponse(content);
    }, 800);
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

    const aiMsg = {
      type: 'ai',
      content: randomResponse
    };

    this.setData({
      messages: [...this.data.messages, aiMsg],
      scrollToId: `msg-${this.data.messages.length}`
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
    // 海豚呼吸训练 - 沉浸式海洋体验
    wx.showModal({
      title: '🐬 海豚呼吸训练',
      content: '小海豚邀请你一起在海洋中深呼吸~\n\n🌊 跟着海豚一起：\n• 吸气 4秒（想象海浪涌来）\n• 屏息 4秒（像海豚潜入海底）\n• 呼气 6秒（像海豚浮出水面）\n\n让我们开始吧！',
      confirmText: '潜入海洋',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '🐬 海豚带你遨游海洋', icon: 'none' });
        }
      }
    });
  },

  startMeditation() {
    // 森林冥想 - 与松鼠一起冥想
    wx.showModal({
      title: '🐿️ 森林冥想',
      content: '小松鼠邀请你来到宁静的森林~\n\n🌲 在这片森林中：\n• 找一棵舒适的大树靠坐\n• 聆听树叶沙沙作响\n• 感受阳光透过树梢\n• 跟随松鼠的节奏深呼吸\n\n准备好了吗？',
      confirmText: '进入森林',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '🐿️ 松鼠陪你冥想', icon: 'none' });
        }
      }
    });
  },

  startMusic() {
    // 夜听森林 - 萤火虫之夜
    wx.showModal({
      title: '🦉 夜听森林',
      content: '猫头鹰邀请你来到夜晚的森林~\n\n🌙 夜幕降临，萤火虫开始起舞：\n• 闭上眼睛，聆听虫鸣\n• 跟随萤火虫的光芒\n• 让身心完全放松\n\n让我们一起进入梦乡...',
      confirmText: '点亮萤火',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '🦉 猫头鹰伴你入眠', icon: 'none' });
        }
      }
    });
  },

  startConsult() {
    // 智慧咨询 - 猫头鹰导师
    wx.showModal({
      title: '🦉 智慧咨询',
      content: '智慧的猫头鹰导师愿意为你解答疑惑~\n\n请选择咨询时间：\n• 🌞 今天下午 14:00\n• 🌅 明天上午 10:00\n• 🌙 明天下午 15:30',
      confirmText: '预约时间',
      cancelText: '稍后',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '🦉 猫头鹰期待与你见面', icon: 'success' });
        }
      }
    });
  }
});