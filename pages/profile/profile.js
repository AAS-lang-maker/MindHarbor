const app = getApp();

Page({
  data: {
    userInfo: {},
    farmDays: 12,
    treeLevel: 3,
    chatCount: 8,
    statusClass: ''
  },

  onLoad() {
    this.setData({ userInfo: app.globalData.userInfo });
    this.loadStats();
    app.reportBehavior('page_view', { page: 'profile' });
  },

  onShow() {
    const farmState = app.globalData.farmState;
    const sunlight = farmState.sunlight || 1;
    let status = '生机勃勃', cls = '';
    if (sunlight < 0.4) { status = '需要关怀'; cls = 'withered'; }
    else if (sunlight < 0.7) status = '尚可';

    this.setData({
      userInfo: { ...app.globalData.userInfo, status },
      statusClass: cls
    });

    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  loadStats() {
    const stored = wx.getStorageSync('symbiosis_stats');
    if (stored) {
      this.setData({
        farmDays: stored.farmDays || 12,
        treeLevel: stored.treeLevel || 3,
        chatCount: stored.chatCount || 8
      });
    }
  },

  goToDiary() {
    wx.navigateTo({ url: '/pages/diary/diary' });
  },

  goToHistory() {
    wx.navigateTo({ url: '/pages/history/history' });
  },

  goToCommunity() {
    wx.switchTab({ url: '/pages/community/community' });
  },

  goToSettings() {
    wx.showActionSheet({
      itemList: ['隐私设置', '通知设置', '修改昵称', '关于共生'],
      success: (res) => {
        const labels = ['隐私设置', '通知设置', '修改昵称', '关于共生'];
        wx.showToast({ title: labels[res.tapIndex], icon: 'none' });
      }
    });
  },

  goToForest() {
    wx.navigateTo({ url: '/pages/forest/forest' });
  }
});