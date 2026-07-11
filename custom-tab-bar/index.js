Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/farm/farm',
        text: '心理岛屿',
        icon: 'island'
      },
      {
        pagePath: '/pages/community/community',
        text: '共鸣星海',
        icon: 'galaxy'
      },
      {
        pagePath: '/pages/profile/profile',
        text: '我的档案',
        icon: 'profile'
      }
    ]
  },

  methods: {
    switchTab(e) {
      const { index, path } = e.currentTarget.dataset;
      if (this.data.selected === index) return;

      wx.switchTab({
        url: path
      });
    }
  }
});