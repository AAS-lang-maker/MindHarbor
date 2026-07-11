const app = getApp();

const RISK_TEXT = {
  high: '高危',
  medium: '中危',
  low: '低风险'
};

const STATUS_TEXT = {
  student_approved: '已授权，待查看',
  doctor_viewed: '已查看',
  completed: '已开具处方'
};

const TREE_STATE = {
  high: 'withered',
  medium: 'yellow',
  low: 'healthy'
};

const TREE_LABEL = {
  withered: '枯萎',
  yellow: '泛黄',
  healthy: '葱郁'
};

Page({
  data: {
    summary: {
      totalPatients: 0,
      highRiskCount: 0,
      pendingConsents: 0,
      completedToday: 0
    },
    patients: [],
    pendingReferrals: [],
    showReportSidebar: false,
    weatherReports: [],
    selectedReport: null,
    showReportDetail: false
  },

  async onLoad() {
    await this.loadDashboard();
  },

  async onShow() {
    await this.loadDashboard();
  },

  async loadDashboard() {
    app.showLoading('加载中...');
    try {
      const result = await app.getDoctorDashboard();
      if (result.success) {
        const patients = (result.patients || []).map(p => {
          const treeState = TREE_STATE[p.riskLevel] || 'healthy';
          return {
            ...p,
            riskText: RISK_TEXT[p.riskLevel] || '未知',
            statusText: STATUS_TEXT[p.status] || p.status,
            treeState,
            treeLabel: TREE_LABEL[treeState]
          };
        });
        this.setData({
          summary: result.summary,
          patients,
          pendingReferrals: result.pendingReferrals || []
        });
      }
    } catch (e) {
      console.error(e);
    }
    app.hideLoading();
  },

  onPatientTap(e) {
    const studentId = e.currentTarget.dataset.id;
    const referralId = e.currentTarget.dataset.referral;
    wx.navigateTo({
      url: `/pages/doctor/patient?studentId=${studentId}&referralId=${referralId}`
    });
  },

  goBack() {
    wx.navigateBack();
  },

  // AI 心理气象报告侧边栏
  async openReportSidebar() {
    this.setData({ showReportSidebar: true });
    const result = await app.getDoctorWeatherReports();
    if (result.success) {
      this.setData({ weatherReports: result.reports || [] });
    }
  },

  closeReportSidebar() {
    this.setData({ showReportSidebar: false });
  },

  stopPropagation() {
    // 阻止冒泡，点击侧边栏内容不关闭
  },

  onReportTap(e) {
    const index = e.currentTarget.dataset.index;
    const report = this.data.weatherReports[index];
    this.setData({ selectedReport: report, showReportDetail: true });
  },

  closeReportDetail() {
    this.setData({ showReportDetail: false, selectedReport: null });
  }
});
