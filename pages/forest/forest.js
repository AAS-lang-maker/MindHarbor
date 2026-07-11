const app = getApp();

Page({
  data: {
    avgVitality: '66.58',
    trendValue: '10.11',
    trendUp: true,
    shadowOpacity: 0,
    forestSummary: '20名学生',
    orangeAlerts: [
      { id: 1, text: 'S-12号的动物躲藏' }
    ],
    redAlerts: [
      { id: 2, text: 'S-04号的植被枯萎（危机）' }
    ],
    students: [],
    summary: {}
  },

  async onLoad() {
    await this.loadForest();
    app.reportBehavior('page_view', { page: 'forest' });
  },

  async loadForest() {
    app.showLoading('加载中...');
    try {
      const result = await app.getClassForest();
      if (result.success) {
        this.setData({
          students: result.students,
          summary: result.summary,
          avgVitality: result.summary.avg_vitality.toFixed(2),
          forestSummary: `${result.summary.total}名学生 | 高风险${result.summary.high_risk}人`
        });

        if (result.summary.high_risk > 0) {
          this.setData({ shadowOpacity: 0.08 });
        }
      }
    } catch (e) {
      this.loadMockData();
    }
    app.hideLoading();
  },

  loadMockData() {
    const students = [];
    for (let i = 1; i <= 20; i++) {
      const r = Math.random();
      students.push({
        id: `S-${String(i).padStart(2, '0')}`,
        riskLevel: r > 0.85 ? 'withered' : r > 0.6 ? 'medium' : 'low',
        vitality: Math.floor(40 + Math.random() * 60)
      });
    }
    this.setData({
      students,
      avgVitality: '66.58',
      forestSummary: '20名学生 | 高风险3人'
    });
  },

  onStudentTap(e) {
    const id = e.currentTarget.dataset.id;
    const student = this.data.students.find(s => s.id === id);
    if (student && (student.riskLevel === 'withered' || student.riskLevel === 'high')) {
      wx.showModal({
        title: '红色预警',
        content: `${id}号学生的植被枯萎，建议立即进行心理干预`,
        confirmText: '确认',
        showCancel: true,
        cancelText: '忽略'
      });
    }
  },

  async onReferralTap(e) {
    const id = e.currentTarget.dataset.id;
    const student = this.data.students.find(s => s.id === id);
    if (!student) return;

    const confirmed = await wx.showModal({
      title: '发起灯塔转诊',
      content: `将为 ${id} 号学生发送一封「灯塔邀请信」，学生授权后医生端才能查看详细数据。是否继续？`,
      confirmText: '发送邀请',
      cancelText: '取消'
    });

    if (confirmed.confirm) {
      const result = await app.createReferral(id, '教师端发现高危迹象，发起转诊', student.riskLevel);
      if (result.success) {
        app.showToast('邀请已发送', 'success');
      }
    }
  },

  goToDoctor() {
    wx.navigateTo({ url: '/pages/doctor/doctor' });
  },

  goBack() {
    wx.navigateBack();
  }
});