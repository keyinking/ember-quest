# Ember Quest

Ember Quest（余烬远征）是一款基于浏览器运行的单人卡牌 Roguelike 游戏。当前版本通过 GitHub Pages 发布，游戏状态和开发者自定义卡牌保存在浏览器本地存储中。

## 运行环境

- Node.js 22（用于运行自动化测试）
- npm
- Chromium（由 Playwright 安装）

游戏本身是静态网页，不需要后端服务或数据库。

## 本地开发

```bash
npm install
npx playwright install chromium
npm test
```

Playwright 配置会启动本地静态 HTTP 服务并运行浏览器回归测试。直接游玩时，也可以用任意静态文件服务器托管项目根目录。

## 项目结构

```text
.
├── index.html                 # 页面、样式与当前运行时入口
├── src/
│   └── data/
│       └── game-data.js       # 卡牌、英雄、敌人等静态内容数据
├── assets/characters/         # 角色精灵图资源
├── tests/e2e/                 # Playwright 端到端回归测试
├── docs/
│   ├── ARCHITECTURE.md        # 架构与模块边界
│   └── DEVELOPMENT.md         # 开发、测试和发布流程
├── package.json
└── playwright.config.cjs
```

## 当前状态

游戏运行时的主要逻辑仍集中在 `index.html` 的脚本中。解耦工作按小步迁移进行：优先抽离静态数据，再逐步拆分存档、路线、战斗、奖励/商店和界面模块。迁移过程中保留现有 DOM ID、存档键和浏览器测试所依赖的调试接口，避免一次性重写造成玩法回归。

## 文档

- [架构说明](docs/ARCHITECTURE.md)
- [开发与发布指南](docs/DEVELOPMENT.md)
