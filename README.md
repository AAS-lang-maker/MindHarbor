# Symbiosis 心灵农场 - AI心理监测微信小程序

> 多模态AI心理监测系统 | 微信小程序 + Node.js后端

## 项目结构

```
symbiosis-hackathon/
├── app.js                  # 小程序全局逻辑
├── app.json                # 全局配置/页面路由
├── app.wxss                # 全局样式/CSS变量
├── sitemap.json            # 站点地图
├── pages/
│   ├── farm/               # 我的农场首页
│   │   ├── farm.js
│   │   ├── farm.wxml
│   │   ├── farm.wxss
│   │   └── farm.json
│   ├── voice/              # 语音倾诉
│   │   ├── voice.js
│   │   ├── voice.wxml
│   │   ├── voice.wxss
│   │   └── voice.json
│   ├── community/          # 心灵社区
│   │   ├── community.js
│   │   ├── community.wxml
│   │   ├── community.wxss
│   │   └── community.json
│   ├── profile/            # 个人中心
│   │   ├── profile.js
│   │   ├── profile.wxml
│   │   ├── profile.wxss
│   │   └── profile.json
│   ├── forest/             # 守护森林(教师端)
│   │   ├── forest.js
│   │   ├── forest.wxml
│   │   ├── forest.wxss
│   │   └── forest.json
│   ├── diary/              # 心灵日记
│   │   ├── diary.js
│   │   ├── diary.wxml
│   │   ├── diary.wxss
│   │   └── diary.json
│   └── history/            # 农场进化史
│       ├── history.js
│       ├── history.wxml
│       ├── history.wxss
│       └── history.json
├── components/
│   ├── bottomNav/          # 底部导航
│   ├── foxAvatar/          # 狐狸头像
│   ├── spiritTree/         # 心灵植被
│   └── alertBanner/        # 预警横幅
└── backend/
    ├── package.json        # express, cors, multer
    └── server.js           # 5端口AI网关
```

## 快速启动

### 1. 启动后端

```bash
cd backend
npm install
npm start
```

后端会同时启动5个AI服务:

| 端口 | 服务 | 端点 |
|------|------|------|
| 5001 | 语音情绪识别 | POST /api/voice/analyze |
| 8000 | 文本情绪分析 | POST /api/text/analyze |
| 8001 | AI聊天(小灵狐) | POST /api/chat/message |
| 5002 | 行为模式分析 | POST /api/behavior/analyze |
| 5003 | 风险评估 | POST /api/risk/assess |

### 2. 导入微信小程序

1. 打开 **微信开发者工具**
2. 选择 **导入项目**
3. 选择 `symbiosis-hackathon` 目录
4. AppID 选择测试号或使用你自己的
5. 点击导入即可运行

### 3. 验证服务

```bash
curl http://localhost:5001/api/health
curl http://localhost:8000/api/health
curl http://localhost:8001/api/health
curl http://localhost:5002/api/health
curl http://localhost:5003/api/health
```

## 功能说明

### 学生端
- **我的农场**: 心灵植被(树)、情绪动物(狐狸)、天气(太阳)、农场状态
- **语音倾诉**: 麦克风录音、AI声纹情绪识别、降雨效果、心灵植被动画
- **心灵社区**: 匿名倾诉帖子、树抱/评论/传递互动、心情筛选
- **心灵日记**: 文字记录、AI情绪分析、小灵狐AI回复
- **农场进化史**: 时间线记录农场成长历程

### 教师端
- **守护森林**: 班级总览、匿名学生树木状态、红色/橙色预警
- **风险评估**: 高风险学生自动标红、趋势分析

### AI联动效果
输入"我很焦虑"时:
1. 文本分析API → 识别为消极情绪
2. AI聊天API → 小灵狐提供安慰
3. 农场阳光值降低 + 阴影加深
4. 心灵植被产生轻微颤抖动画

## 设计规范

- 主色: #4a7c59 (自然绿)
- 强调: #e8834f (狐狸橙)
- 背景渐变: #f0f4e8 → #e4ebd8
- 字体: JetBrains Mono(数据) + Noto Sans SC(正文)
- 材质: 拉丝金属、毛玻璃、工业阴影
- 动画: 浮动、呼吸、雨滴、摇摆

## 技术栈

- **前端**: 微信小程序原生框架 (WXML + WXSS + JS)
- **后端**: Node.js + Express (5个独立端口)
- **AI模块**: 模拟多模态AI网关 (语音/文本/聊天/行为/风险)

## License

MIT License - Hackathon Project
