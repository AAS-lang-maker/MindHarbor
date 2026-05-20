const app = getApp();

Page({
  data: {
    currentMood: 'all',
    posts: [
      {
        id: 1,
        author: '匿名倾诉-小明',
        avatar: '匿',
        time: '1小时前',
        content: '今天感觉压力好大，感觉要崩溃了...',
        tags: ['树洞君', '压力'],
        hugs: 23,
        hugged: false,
        shares: 5
      },
      {
        id: 2,
        author: '匿名倾诉-小红',
        avatar: '匿',
        time: '3小时前',
        content: '考试结束了，感觉轻松了好多！谢谢大家的鼓励~',
        tags: ['轻松', '感恩'],
        hugs: 45,
        hugged: false,
        shares: 12
      },
      {
        id: 3,
        author: '匿名倾诉-小华',
        avatar: '匿',
        time: '5小时前',
        content: '最近总是睡不好，翻来覆去的，有没有什么办法可以缓解焦虑？',
        tags: ['焦虑', '求助'],
        hugs: 18,
        hugged: false,
        shares: 8
      },
      {
        id: 4,
        author: '匿名倾诉-小芳',
        avatar: '匿',
        time: '昨天',
        content: '今天的阳光真好，出去走走心情变好了很多。推荐大家也去公园走走！',
        tags: ['阳光', '分享'],
        hugs: 67,
        hugged: false,
        shares: 20
      }
    ],
    filteredPosts: []
  },

  onLoad() {
    this.setData({ filteredPosts: this.data.posts });
    app.reportBehavior('page_view', { page: 'community' });
  },

  selectMood(e) {
    const mood = e.currentTarget.dataset.mood;
    this.setData({ currentMood: mood });
    // 可在此添加筛选逻辑
  },

  onHug(e) {
    const id = e.currentTarget.dataset.id;
    const posts = this.data.posts.map(p => {
      if (p.id === id) {
        return { ...p, hugged: !p.hugged, hugs: p.hugged ? p.hugs - 1 : p.hugs + 1 };
      }
      return p;
    });
    this.setData({ posts, filteredPosts: posts });
  },

  onComment(e) {
    const id = e.currentTarget.dataset.id;
    wx.showToast({ title: '打开评论...', icon: 'none' });
  },

  onShare(e) {
    const id = e.currentTarget.dataset.id;
    const posts = this.data.posts.map(p => {
      if (p.id === id) return { ...p, shares: p.shares + 1 };
      return p;
    });
    this.setData({ posts, filteredPosts: posts });
    wx.showToast({ title: '已传递', icon: 'success' });
  },

  onSearchInput(e) {
    const keyword = e.detail.value.toLowerCase();
    const filtered = this.data.posts.filter(p => 
      p.content.toLowerCase().includes(keyword) || 
      p.tags.some(t => t.toLowerCase().includes(keyword))
    );
    this.setData({ filteredPosts: filtered });
  },

  showPostDialog() {
    wx.showModal({
      title: '发布倾诉',
      editable: true,
      placeholderText: '写下你想说的话...',
      success: (res) => {
        if (res.confirm && res.content) {
          const newPost = {
            id: Date.now(),
            author: '匿名倾诉-' + app.globalData.userInfo.name.slice(0, 2),
            avatar: '匿',
            time: '刚刚',
            content: res.content,
            tags: ['新发布'],
            hugs: 0,
            hugged: false,
            shares: 0
          };
          this.setData({ posts: [newPost, ...this.data.posts] });
          // 分析文本情绪
          this.analyzePostEmotion(res.content);
        }
      }
    });
  },

  async analyzePostEmotion(text) {
    const result = await app.analyzeText(text);
    if (result.success) {
      app.updateFarmState({
        sunlight_delta: result.sunlight_delta,
        shadow_intensity: result.shadow_intensity
      });
      if (result.sentiment === 'negative') {
        app.showToast('检测到消极情绪，小灵狐在关心你', 'none');
      }
    }
  }
});