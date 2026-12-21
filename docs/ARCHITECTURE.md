# 架构说明

> 产品范围和当前阶段以 [产品方向与开发路线](PROJECT_DIRECTION_AND_ROADMAP.md) 为准。本文描述当前 Web 实现，不构成原生应用或引擎迁移承诺。

## 1. 运行模型

Ember Quest 当前是静态前端单页游戏。页面由 `index.html` 提供，浏览器通过原生 JavaScript ES Modules 加载代码；GitHub Pages 负责静态托管。当前没有应用服务器、数据库、账号服务或远程 API。卡牌远征进度持久化在浏览器 `localStorage`；动作地牢是独立内存态实验玩法。

启动链路：

```text
index.html
  └─ src/main.js
       └─ createGameApp()
            ├─ data / core / systems
            ├─ controllers
            ├─ ui / node-ui
            └─ event-bindings
```

`src/main.js` 是入口；`src/app/create-game-app.js` 是组合根，负责创建状态、注入依赖和装配页面行为。

## 2. 模块职责

| 路径 | 职责 | 约束 |
|---|---|---|
| `src/main.js` | 调用应用工厂启动 | 不承载业务规则 |
| `src/app/create-game-app.js` | 运行时状态、依赖注入、服务/控制器/UI 装配 | 组合根只装配，不继续堆积业务判断 |
| `src/controllers/combat-controller.js` | 卡牌战斗流程、回合、药水和结算 | 编排流程，不重复实现规则 |
| `src/controllers/dungeon-controller.js` | 动作地牢实时帧循环、移动、攻击、闪避和房间结算 | 与卡牌远征规则和存档隔离 |
| `src/controllers/route-controller.js` | 路线节点、营火、商店、事件、幕间和最终结算 | 通过系统与 UI 回调完成状态转换 |
| `src/controllers/profile-controller.js` | 三个存档槽的继续、重开、删除、归档和生命周期协调 | 不承担存档格式底层读写 |
| `src/core/save-service.js` | 主存档结构校验、读写、备份恢复和迁移 | 不负责槽位 UI |
| `src/core/profile-service.js` | 三个槽位、旧档迁移、备份和恢复归档 | 与 save service 协同完成严格校验 |
| `src/data/` | 卡牌、英雄、敌人、遗物、药水和玩法配置 | 不依赖 DOM |
| `src/systems/` | 战斗、地牢、路线、奖励、事件、构筑与进阶规则 | 规则模块，不操作 DOM |
| `src/ui/` | 页面视图、卡牌插画、样式和交互绑定 | 通过注入回调请求业务变更 |
| `tests/e2e/` | Playwright 浏览器行为和规则回归 | 区分调试接口测试与真实 UI 流程 |

具体文件职责以当前源码为准；模块拆分时同步更新本表。

## 3. 依赖方向

- `core`、`data`、`systems` 不依赖 DOM、UI 或应用组合根。
- `controllers` 负责流程编排，通过显式依赖访问服务、规则和 UI 回调。
- `ui` 不直接拥有业务规则，不直接绕过控制器修改核心状态。
- `create-game-app.js` 是组合根；新业务逻辑应放入对应控制器或系统。
- 模块通过 ES Module import/export 和依赖注入协作。
- `scripts/check-module-boundaries.cjs` 检查既定依赖边界和循环本地导入。

## 4. 关键流程

### 4.1 卡牌远征存档

- 用户在三个存档槽中选择继续、新建、重新开始或删除。
- `profile-service.js` 负责槽位数据、旧档迁移和备份恢复。
- `save-service.js` 负责主存档 payload 严格校验、读写和迁移。
- `profile-controller.js` 协调玩家可见的生命周期操作。
- 存档格式变更必须保留旧版本迁移、原始数据归档和三槽隔离测试。

### 4.2 路线与战斗

- 路线系统生成四幕、60 层的节点结构。
- `route-controller.js` 协调战斗、营火、事件、商店、宝藏、奖励和最终通关。
- `combat-controller.js` 编排战斗；伤害、格挡、敌人意图和回合规则由系统模块计算。
- 战斗恢复、奖励待处理状态和最终结算属于关键存档路径。

### 4.3 独立动作地牢

- 动作地牢从独立入口进入，不复用卡牌远征回合制控制器。
- `dungeon-controller.js` 使用 requestAnimationFrame 驱动实时状态。
- 当前为实验原型，挑战状态只保存在内存中；返回主菜单可暂停后继续，刷新页面会重置。
- 不得在未设计独立数据模型前，将地牢数据塞入卡牌远征存档。

### 4.4 奖杯与进阶

奖杯和进阶记录按英雄分别保存，数据键为 `emberQuestTrophies_v1`。具体解锁规则见[奖杯与进阶挑战](ASCENSION_TROPHY_SYSTEM.md)。数据存于客户端，不具备防篡改或跨设备同步能力。

## 5. 本地持久化

| 用途 | localStorage 键 |
|---|---|
| 活动存档槽 ID | `emberQuestActiveSaveSlot_v1` |
| 三个存档槽 | `emberQuestRunSlot_v1_slot-1/2/3` |
| 各槽备份 | 主键追加 `.backup` |
| 奖杯/进阶 | `emberQuestTrophies_v1` |
| 开发者卡牌覆盖 | `emberQuestDevOverrides_v1` |
| 开发者自定义卡牌 | `emberQuestDevCustom_v1` |

旧版本迁移来源包括 `emberQuestSave_v2`、`emberQuestProfiles_v1` 和 `emberQuestProfileSave_v1_<id>`。准确字段与版本号以 `src/core/save-service.js` 当前实现为准。

所有数据局限于当前浏览器的站点存储。清理站点数据、切换浏览器或设备可能导致数据不可用；当前没有云同步或内置导出/导入。

## 6. UI 样式加载

当前样式加载顺序定义在 `index.html`，包括设计令牌、基础样式、图鉴、远征 UI、战斗覆盖、存档槽、历史移动端样式和像素覆盖层。后加载规则可能覆盖前序样式。修改战斗 HUD、意图锚点、精灵动画或卡牌布局时，必须检查浏览器最终计算样式和实际截图。

详细规则见[UI 样式架构](UI_STYLESHEET_ARCHITECTURE.md)。

## 7. 测试接口

`window.EmberQuestDebug` 是当前部分 Playwright 测试使用的调试辅助接口，不是安全边界或正式游戏 API。新增测试优先直接测试纯规则模块；需要验证玩家流程时优先通过可见 UI 操作。不要在没有替代覆盖的情况下移除故障注入能力。

## 8. 扩展约束

- 新规则放入 `src/systems/`，流程编排放入 `src/controllers/`。
- 新 UI 通过参数注入状态读取器和业务回调。
- 存档键和已有格式是兼容性约束；结构变化必须增加迁移和回归测试。
- 开发者自定义卡牌属于合法内容来源，存档 ID 校验必须兼容它。
- 不为未来多平台目标提前引入引擎、账号、云服务或复杂抽象。
