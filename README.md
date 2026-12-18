# Ember Quest

Ember Quest（余烬远征）是一款运行在浏览器中的单人卡牌 Roguelike 游戏。游戏以静态文件发布到 GitHub Pages，不依赖后端服务或数据库；远征进度和开发者卡牌配置保存在当前浏览器的 `localStorage` 中。

## 运行环境

- 游玩：现代浏览器，支持原生 JavaScript ES Modules。
- 开发与测试：Node.js 22、npm、Playwright 和 Chromium。

## 本地开发与验证

```bash
npm install
npx playwright install chromium
npm test
```

Playwright 配置会启动本地静态 HTTP 服务，并在 Chromium 中执行 `tests/e2e/` 下的端到端测试。也可以使用任意静态文件服务器托管项目根目录后直接游玩。

## 项目结构

```text
.
├── index.html
├── src/
│   ├── main.js                 # 应用组装、运行时状态和游戏流程协调
│   ├── data/
│   │   └── game-data.js        # 卡牌、英雄、敌人和基础卡牌快照
│   ├── core/
│   │   └── save-service.js     # 存档校验、读写和旧版本迁移
│   ├── systems/
│   │   ├── route-system.js     # 路线生成、节点可达性和进度结算
│   │   ├── combat-rules.js     # 抽牌、伤害、格挡、意图和回合规则
│   │   ├── reward-system.js    # 奖励、遗物、药水、商店和营火规则
│   │   └── event-system.js     # 随机事件条件与效果
│   └── ui/
│       ├── game-ui.js          # 通用屏幕、战斗、路线、图鉴和牌组视图
│       ├── node-ui.js          # 角色选择、营火、锻造、商店和事件视图
│       └── event-bindings.js   # 静态控件和页面生命周期事件绑定
├── assets/characters/          # 角色精灵图
├── tests/e2e/                  # Playwright 浏览器回归与流程测试
├── docs/
│   ├── ARCHITECTURE.md         # 架构、依赖方向和模块边界
│   └── DEVELOPMENT.md          # 开发、测试和发布说明
├── package.json
└── playwright.config.cjs
```

## 架构约束

- `index.html` 只承载页面结构和样式，通过 `<script type="module" src="./src/main.js">` 启动应用。
- `src/main.js` 负责创建运行时状态、组装系统依赖和协调跨系统流程；不通过独立的 `window.*` 属性共享业务状态。
- `src/core/` 和 `src/systems/` 不依赖 DOM。状态、随机数源和副作用回调通过参数显式注入。
- `src/ui/` 只负责视图呈现和用户交互；购买、锻造、事件效果等状态变更委托给注入的业务回调。
- 浏览器自动化仅通过 `window.EmberQuestDebug` 访问受控测试接口，不将运行时变量挂载为独立全局属性。

## 存档兼容性

以下本地存储键名属于兼容性约束，不应在普通重构中修改：

- `emberQuestSave_v2`：玩家远征存档，继续使用 version 2 数据结构。
- `emberQuestDevOverrides_v1`：开发者对内置卡牌的覆盖。
- `emberQuestDevCustom_v1`：开发者自定义卡牌。
- `emberQuestTrophies_v1`：各英雄独立的长期奖杯、进阶通关次数和无限挑战纪录。

路线版本迁移由存档服务负责。若未来需要升级存档结构，必须增加显式迁移并保留旧存档读取测试。浏览器禁用或限制本地存储时，存档读写操作应安全失败，不应阻止应用模块初始化。

## 测试范围

Playwright 覆盖：

- 角色与敌人立绘、角色选择和 ES Module 全局隔离。
- 战斗回合、卡牌结算、敌人意图、抽牌堆/弃牌堆和格挡重置。
- 战斗胜利、奖励选择、路线推进和存档恢复。
- 路线生成、节点连通性与四幕 Boss 位置。
- 商店购买、服务购买、卡牌移除、营火恢复、卡牌锻造和随机事件选择。
- 战斗、奖励、路线、存档、商店、营火和事件系统的规则级回归。

运行全部测试：`npm test`。

角色奖杯和进阶挑战的规则、数据键、惩罚与无限挑战机制见 [docs/ASCENSION_TROPHY_SYSTEM.md](docs/ASCENSION_TROPHY_SYSTEM.md)。

## GitHub Actions 与 Pages

工作流：`.github/workflows/pages.yml`。

- 推送到 `main`：先运行 Playwright 测试；测试通过后才部署 Pages。
- 面向 `main` 的 Pull Request：只运行测试，不部署。
- 测试任务不设置按 ref 的取消并发组，避免新提交主动取消另一个测试运行。
- Pages 部署使用独立并发组并设置 `cancel-in-progress: false`。
- 部署 job 单独授予 `pages: write`、`id-token: write` 和读取 workflow artifact 所需的 `actions: read` 权限；测试 job 不获得 Pages 写权限。

部署验收不能只看构建或测试成功。应同时确认 main push workflow 的 test 与 deploy job 均成功，并在 GitHub Pages 的部署记录中确认最新发布对应预期 main commit。
