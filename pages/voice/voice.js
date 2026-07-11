const app = getApp();

Page({
  data: {
    isRecording: false,
    recordingHint: '点击麦克风开始倾诉',
    emotionValue: '--',
    emotionDetail: '等待语音输入...',
    emotionClass: '',
    showWaveVisual: false,
    waveScale: 1,
    waveParticles: [],
    waveBars: [],
    raindrops: [],
    rainLevel: 30,
    fertLevel: 25,
    isRaining: false,
    treeAnimating: false,
    recordingTimer: null,
    waveTimer: null
  },

  onLoad() {
    this.initWaveParticles();
    this.initWaveBars();
    this.initRaindrops();
  },

  onUnload() {
    this.stopRecording();
  },

  initWaveParticles() {
    const particles = [];
    for (let i = 0; i < 20; i++) {
      particles.push({
        left: i * 5,
        height: Math.floor(10 + Math.random() * 30),
        opacity: +(0.3 + Math.random() * 0.5).toFixed(2)
      });
    }
    this.setData({ waveParticles: particles });
  },

  initWaveBars() {
    const bars = [];
    for (let i = 0; i < 30; i++) {
      bars.push(Math.floor(20 + Math.random() * 80));
    }
    this.setData({ waveBars: bars });
  },

  initRaindrops() {
    const drops = [];
    for (let i = 0; i < 25; i++) {
      drops.push({
        left: Math.floor(Math.random() * 100),
        delay: +(Math.random() * 1.5).toFixed(2)
      });
    }
    this.setData({ raindrops: drops });
  },

  toggleRecording() {
    if (this.data.isRecording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  },

  startRecording() {
    this.setData({
      isRecording: true,
      recordingHint: '正在聆听...点击停止',
      emotionValue: '分析中...',
      emotionDetail: 'AI正在识别声纹情绪',
      emotionClass: '',
      showWaveVisual: true
    });
    
    // 模拟波形动画
    this.data.waveTimer = setInterval(() => {
      const particles = this.data.waveParticles.map(p => ({
        ...p,
        height: Math.floor(10 + Math.random() * 50),
        opacity: +(0.3 + Math.random() * 0.6).toFixed(2)
      }));
      this.setData({ waveParticles: particles, waveScale: +(1 + Math.random() * 6).toFixed(2) });
    }, 100);
    
    // 5秒后自动停止
    this.data.recordingTimer = setTimeout(() => {
      this.stopRecording();
    }, 5000);
  },

  stopRecording() {
    if (this.data.recordingTimer) {
      clearTimeout(this.data.recordingTimer);
      this.data.recordingTimer = null;
    }
    if (this.data.waveTimer) {
      clearInterval(this.data.waveTimer);
      this.data.waveTimer = null;
    }
    
    this.setData({
      isRecording: false,
      recordingHint: '点击麦克风开始倾诉',
      waveScale: 1
    });
    
    this.analyzeVoice();
  },

  async analyzeVoice() {
    app.showLoading('分析中...');
    
    try {
      const result = await app.analyzeVoice('simulated_audio', '模拟语音内容');
      
      if (result.success) {
        const emotionClass = result.emotion === 'sad' || result.emotion === 'depressed' ? 'sad' :
                           result.emotion === 'anxious' || result.emotion === 'angry' ? 'negative' : '';
        
        this.setData({
          emotionValue: result.emotion_cn,
          emotionDetail: `置信度: ${(result.confidence * 100).toFixed(1)}%`,
          emotionClass: emotionClass,
          rainLevel: Math.floor((result.rain_intensity || 0) * 100),
          fertLevel: Math.floor(20 + Math.random() * 40)
        });
        
        // 触发雨效果
        if (result.is_rain_trigger) {
          this.setData({ isRaining: true, treeAnimating: true });
          setTimeout(() => this.setData({ isRaining: false, treeAnimating: false }), 5000);
        }
        
        // 更新农场环境
        app.updateFarmState({
          sunlight_delta: result.emotion === 'sad' ? -0.15 : result.emotion === 'happy' ? 0.1 : 0,
          shadow_intensity: result.emotion === 'sad' ? 0.15 : 0,
          rainIntensity: result.rain_intensity || 0,
          lastEmotion: result.emotion
        });
      }
    } catch (e) {
      this.setData({
        emotionValue: '未知',
        emotionDetail: '分析失败，请重试',
        emotionClass: ''
      });
    }
    
    app.hideLoading();
  },

  goBack() {
    wx.navigateBack();
  }
});