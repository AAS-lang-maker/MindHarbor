const app = getApp();

Page({
  data: {
    timeline: []
  },

  onLoad() {
    this.loadTimeline();
    app.reportBehavior('page_view', { page: 'history' });
  },

  loadTimeline() {
    // 从本地存储加载
    const diaryHistory = wx.getStorageSync('diary_history') || [];
    const voiceLogs = wx.getStorageSync('voice_logs') || [];

    const items = [];

    // 添加日记记录
    diaryHistory.forEach(d => {
      items.push({
        timestamp: d.timestamp,
        date: d.date,
        type: d.sentiment === 'negative' ? 'alert' : d.sentiment === 'positive' ? 'growth' : 'diary',
        badge: d.sentiment === 'negative' ? '消极' : d.sentiment === 'positive' ? '积极' : '日记',
        content: d.preview,
        meta: `心情: ${d.mood}`
      });
    });

    // 添加示例数据
    if (items.length === 0) {
      items.push(
        { timestamp: Date.now() - 86400000, date: '昨天', type: 'diary', badge: '日记', content: '记录了第一篇心灵日记', meta: '心情: 😊 开心' },
        { timestamp: Date.now() - 172800000, date: '2天前', type: 'growth', badge: '成长', content: '心灵植被升到了Lv.3', meta: '阳光值 +15%' },
        { timestamp: Date.now() - 259200000, date: '3天前', type: 'emotion', badge: '情绪', content: '完成首次语音倾诉', meta: '识别到: 平静' }
      );
    }

    // 按时间排序
    items.sort((a, b) => b.timestamp - a.timestamp);

    this.setData({ timeline: items });
  },

  goBack() {
    wx.navigateBack();
  }
});