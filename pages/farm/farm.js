const app = getApp();

Page({
  data: {
    farmStatus: '生机勃勃',
    farmStatusClass: '',
    unreadCount: 3,
    weatherMood: '快乐',
    weatherCondition: '晴朗',
    sunlightOverlay: 0.12,
    shadowOverlay: 0,
    foxAwake: false,
    showFoxMessage: false,
    foxMessage: '',
    menuOpen: false,
    showReferralModal: false,
    pendingReferral: null
  },

  onLoad() {
    this._growthLevel = 3;

    const farmState = wx.getStorageSync('farmState') || app.globalData.farmState;
    this.updateVisualState(farmState);
    app.reportBehavior('page_view', { page: 'farm' });

    this.startFoxMessageTimer();
  },

  onShow() {
    const farmState = wx.getStorageSync('farmState') || app.globalData.farmState;
    this.updateVisualState(farmState);
    this.checkNewDiary();
    this.checkReferrals();

    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  async checkReferrals() {
    const result = await app.getStudentReferrals(app.globalData.userInfo.id);
    if (result.success && result.referrals && result.referrals.length > 0) {
      const pending = result.referrals.find(r => r.status === 'pending_student_consent');
      if (pending) {
        this.setData({ showReferralModal: true, pendingReferral: pending });
      }
    }
  },

  async handleReferralConsent(e) {
    const authorized = e.currentTarget.dataset.action === 'agree';
    const referral = this.data.pendingReferral;
    if (!referral) return;

    const result = await app.handleReferralConsent(referral.id, authorized);
    if (result.success) {
      this.setData({ showReferralModal: false, pendingReferral: null });
      wx.showToast({
        title: authorized ? '已同意授权，生态专家将收到你的数据' : '已拒绝',
        icon: 'none'
      });
    }
  },

  closeReferralModal() {
    this.setData({ showReferralModal: false });
  },

  preventClose() {
    // 阻止冒泡，点击弹窗内容不关闭
  },

  updateVisualState(state) {
    const sunlight = state.sunlight || 1;
    const shadow = state.shadowIntensity || 0;

    let status = '生机勃勃', mood = '快乐', condition = '晴朗', cls = '';
    if (sunlight < 0.4) {
      status = '需要关怀'; mood = '忧郁'; condition = '阴天'; cls = 'withered';
    } else if (sunlight < 0.7) {
      status = '尚可'; mood = '平静'; condition = '多云';
    }

    this.setData({
      farmStatus: status, farmStatusClass: cls,
      weatherMood: mood, weatherCondition: condition,
      sunlightOverlay: sunlight * 0.12,
      shadowOverlay: shadow
    });
  },

  checkNewDiary() {
    const lastDiaryTime = wx.getStorageSync('lastDiaryTime') || 0;
    const lastCheckTime = wx.getStorageSync('lastCheckTime') || 0;

    if (lastDiaryTime > lastCheckTime) {
      const diaryHistory = wx.getStorageSync('diary_history') || [];
      const latestDiary = diaryHistory[0];
      this.onNewDiary(latestDiary);
      wx.setStorageSync('lastCheckTime', Date.now());
    }
  },

  onNewDiary(latestDiary = null) {
    if (latestDiary && (latestDiary.rainfall || latestDiary.fertilizer)) {
      this.applyNaturalEnergy({
        rainfall: latestDiary.rainfall,
        fertilizer: latestDiary.fertilizer
      });
    } else {
      this.addGrowth();
      this.improveWeather();
    }

    this.foxSpeak();

    wx.showToast({ title: '🌱 心灵树木在生长...', icon: 'none', duration: 1500 });
  },

  addGrowth() {
    const diaryCount = wx.getStorageSync('diaryCount') || 0;
    wx.setStorageSync('diaryCount', diaryCount + 1);
  },

  improveWeather() {
    const farmState = wx.getStorageSync('farmState') || app.globalData.farmState;
    farmState.sunlight = Math.min(1, (farmState.sunlight || 0.7) + 0.15);
    farmState.shadowIntensity = Math.max(0, (farmState.shadowIntensity || 0) - 0.1);
    farmState.rainIntensity = 0;

    wx.setStorageSync('farmState', farmState);
    app.globalData.farmState = farmState;
    this.updateVisualState(farmState);
  },

  applyNaturalEnergy(energy) {
    const farmState = wx.getStorageSync('farmState') || app.globalData.farmState;

    if (energy.rainfall) {
      farmState.rainIntensity = energy.rainfall;
      if (energy.rainfall > 0.2 && energy.rainfall < 0.7) {
        farmState.sunlight = Math.min(1, (farmState.sunlight || 0.7) + 0.05);
      }
      setTimeout(() => {
        farmState.rainIntensity = 0;
        wx.setStorageSync('farmState', farmState);
        app.globalData.farmState = farmState;
      }, 3000);
    }

    if (energy.fertilizer) {
      if (energy.fertilizer > 0.3 && Math.random() < energy.fertilizer) {
        this.addGrowth();
      }
      farmState.sunlight = Math.min(1, (farmState.sunlight || 0.7) + energy.fertilizer * 0.1);
    }

    wx.setStorageSync('farmState', farmState);
    app.globalData.farmState = farmState;
    this.updateVisualState(farmState);
  },

  foxSpeak() {
    const messages = [
      '你很棒！继续加油哦~',
      '写得真好，我都感动了 ❤️',
      '记录心情是件很勇敢的事！',
      '你已经做得很好了~',
      '有我陪着你呢！',
      '明天一定会更好！',
      '你的努力我都看到了~',
      '别担心，一切都会好起来的',
      '摸摸头~ 你是最棒的！',
      '今天也辛苦了，奖励你一颗小星星 ⭐',
      '有什么不开心的都可以跟我说哦~',
      '你的心灵农场因为有你才更美好！',
      '(*^▽^*) 笑一笑，烦恼都跑掉！',
      '呼呼~ 和我一起深呼吸吧！',
      '你看，树也在为你加油呢！',
      '你让这棵树变得如此美丽！',
      '每片叶子都承载着你的故事...'
    ];

    const randomMsg = messages[Math.floor(Math.random() * messages.length)];

    this.setData({
      foxAwake: true,
      showFoxMessage: true,
      foxMessage: randomMsg
    });

    this._foxMessageTimer = setTimeout(() => {
      this.setData({ showFoxMessage: false });
    }, 3000);

    this._foxSleepTimer = setTimeout(() => {
      this.setData({ foxAwake: false });
    }, 5000);
  },

  onFoxClick() {
    if (this.data.showFoxMessage) {
      clearTimeout(this._foxMessageTimer);
      clearTimeout(this._foxSleepTimer);
    }
    this.foxSpeak();
  },

  startFoxMessageTimer() {
    setInterval(() => {
      if (!this.data.foxAwake && Math.random() > 0.95) {
        this.foxSpeak();
      }
    }, 30000);
  },

  goToVoice() {
    wx.navigateTo({ url: '/pages/voice/voice' });
  },

  goToDiary() {
    wx.navigateTo({ url: '/pages/diary/diary' });
  },

  toggleMenu() {
    wx.showActionSheet({
      itemList: ['心灵日记', '农场进化史', '守护森林(教师端)', '设置'],
      success: (res) => {
        const map = ['/pages/diary/diary', '/pages/history/history', '/pages/forest/forest', '/pages/profile/profile'];
        wx.navigateTo({ url: map[res.tapIndex] });
      }
    });
  },

  showNotifications() {
    wx.showToast({ title: '暂无新通知', icon: 'none' });
    this.setData({ unreadCount: 0 });
  }
});