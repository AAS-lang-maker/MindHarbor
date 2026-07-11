const app = getApp();

const RISK_TEXT = {
  high: '高危',
  medium: '中危',
  low: '低风险'
};

const EMOTION_CN = {
  happy: '快乐', sad: '悲伤', angry: '愤怒', anxious: '焦虑',
  calm: '平静', depressed: '抑郁', neutral: '中性'
};

Page({
  data: {
    studentId: '',
    referralId: '',
    student: {},
    weatherReport: {},
    timeline: [],
    prescriptions: [],
    riskText: '',
    preTitle: '',
    preContent: '',
    preAdvice: '',
    preLink: '',
    preHotline: '400-161-9995'
  },

  async onLoad(options) {
    const studentId = options.studentId || '';
    const referralId = options.referralId || '';
    this.setData({ studentId, referralId });
    await this.loadPatient();
  },

  async loadPatient() {
    app.showLoading('加载中...');
    try {
      const result = await app.getPatientDetail(this.data.studentId);
      if (result.success) {
        const timeline = (result.timeline || []).slice(-14).map(t => ({
          ...t,
          emotionCN: EMOTION_CN[t.emotion] || t.emotion
        }));
        this.setData({
          student: result.student,
          weatherReport: result.weatherReport || {},
          timeline,
          prescriptions: result.prescriptions || [],
          riskText: RISK_TEXT[result.student.riskLevel] || '未知'
        });
      }
    } catch (e) {
      console.error(e);
    }
    app.hideLoading();
  },

  onTitleInput(e) { this.setData({ preTitle: e.detail.value }); },
  onContentInput(e) { this.setData({ preContent: e.detail.value }); },
  onAdviceInput(e) { this.setData({ preAdvice: e.detail.value }); },
  onLinkInput(e) { this.setData({ preLink: e.detail.value }); },
  onHotlineInput(e) { this.setData({ preHotline: e.detail.value }); },

  async submitPrescription() {
    const { referralId, studentId, preTitle, preContent, preAdvice, preLink, preHotline } = this.data;
    if (!preContent) {
      app.showToast('请填写生态修复描述', 'none');
      return;
    }

    const result = await app.createPrescription({
      referral_id: referralId,
      student_id: studentId,
      doctor_id: 'D-01',
      title: preTitle || '生态修复处方',
      content: preContent,
      medical_advice: preAdvice,
      hospital_link: preLink,
      hotline: preHotline
    });

    if (result.success) {
      app.showToast('处方已开具', 'success');
      this.setData({
        preTitle: '',
        preContent: '',
        preAdvice: '',
        preLink: '',
        preHotline: '400-161-9995'
      });
      await this.loadPatient();
    }
  },

  copyLink(e) {
    wx.setClipboardData({
      data: e.currentTarget.dataset.link,
      success: () => app.showToast('链接已复制', 'success')
    });
  },

  goBack() {
    wx.navigateBack();
  }
});
