# 架构说明

## 1. 当前运行模型与目标方向

Ember Quest 当前正式版本仍是静态前端单页游戏：index.html 提供页面，浏览器通过原生 ES Modules 加载 JavaScript；游戏状态在内存中运行，持久化依赖浏览器 localStorage。当前没有应用服务器、数据库、账号服务或远程 API。

长期产品方向为 Web、Windows、macOS、Android、iOS。当前执行目标是完成并打磨现有 Web 2.0；Godot/Unity 选型与新客户端迁移均暂缓，不创建第二套客户端。多平台路线仅作为未来规划，须在 2.0 品质验收完成后重新评估。

现有 Web 客户端在迁移期间继续作为可运行版本，不应在新客户端达到平台验收门槛前删除或停止部署。

当前 Web 启动链路：
index.html -> src/main.js -> createGameApp() -> data/core/systems/controllers/ui/event-bindings。

## 2. 当前模块职责

| 路径 | 职责 | 约束 |
| --- | --- | --- |
| src/main.js | 调用应用工厂启动游戏 | 不承载业务规则 |
| src/app/create-game-app.js | 运行时状态、依赖注入、服务/控制器/UI 装配 | 组合根；新业务逻辑应下沉 |
| src/controllers/combat-controller.js | 卡牌远征战斗流程编排 | 不重复实现规则 |
| src/controllers/dungeon-controller.js | 动作地牢实时循环、移动输入、近战、闪避和 Boss 结算 | 与卡牌模式战斗和存档隔离 |
| src/controllers/route-controller.js | 路线节点、营火、商店、事件、奖励和通关 | 通过系统服务和 UI 回调转换状态 |
| src/controllers/profile-controller.js | 存档槽选择、继续、重开、删除和损坏存档归档 | 不负责存档格式完整校验 |
| src/core/save-service.js | 主存档校验、读写、备份恢复、路线版本迁移 | 不负责存档槽列表 UI |
| src/core/profile-service.js | 三个存档槽、旧档迁移、槽位备份和恢复归档 | 槽位有效性与主存档校验分层 |
| src/data/game-data.js | 卡牌、英雄、敌人和基础内容数据 | 不依赖 DOM |
| src/data/game-config.js | 路线、遗物、药水和图鉴配置 | 不持有对局状态 |
| src/systems/combat-rules.js | 卡牌洗牌、抽牌、意图、伤害、格挡和敌人回合规则 | 不操作 DOM |
| src/systems/dungeon-rules.js | 动作地牢状态、向量和距离规则 | 与卡牌规则隔离 |
| src/systems/route-system.js | 四幕路线生成、连通性、节点选择和进度 | 不操作 DOM |
| src/systems/reward-system.js | 战斗奖励、遗物、药水、商店、移牌、休息和锻造 | 规则层 |
| src/systems/event-system.js | 随机事件池、选项条件和效果 | 通过注入状态访问器工作 |
| src/systems/ascension-system.js | 奖杯、进阶惩罚和无限挑战记录 | 当前记录在客户端 |
| src/ui/ | 页面、路线、战斗、奖励、图鉴、牌组和奖杯视图 | 负责渲染，不拥有业务规则 |
| tests/e2e/ | Playwright 浏览器和规则回归 | 当前以 Chromium 为主，未覆盖原生移动端 |

## 3. 依赖方向

- 当前 Web 对局状态由应用组合根持有。
- 控制器通过 getter/setter、系统服务和 UI 回调访问运行时依赖。
- core、data、systems 不应依赖应用、控制器或 UI。
- controllers 不应依赖应用组合根或 UI 实现细节。
- ui 不应直接依赖业务系统或存档服务；业务变更通过回调完成。
- 未来若启动新客户端，不得复制 DOM 或 localStorage 依赖；跨客户端协作通过版本化数据契约和规则 fixtures 验证。当前不为尚未启动的客户端提前增加抽象层。

## 4. 两种玩法现状

### 卡牌远征
回合制卡牌 Roguelike，包含英雄、卡组、敌人意图、格挡、状态效果、遗物、药水、四幕路线、事件、商店、营火、奖励和 Boss。

### 动作地牢
独立实时玩法，由 dungeon-controller.js 的 requestAnimationFrame 驱动，支持 WASD/方向键、屏幕虚拟摇杆、近战和翻滚。当前原型包含连续房间、奖励选择和 Boss。状态仅在内存中保留，刷新页面后重置；与卡牌远征存档键隔离。

两种玩法共享产品入口和未来的基础内容定义，但各自拥有独立规则、控制器、场景和进度命名空间。

## 5. 当前 Web 存档事实

| 用途 | 键名 |
| --- | --- |
| 活动存档槽 ID | emberQuestActiveSaveSlot_v1 |
| 三个存档槽主数据 | emberQuestRunSlot_v1_slot-1/2/3 |
| 各槽最近有效备份 | 主键追加 .backup |
| 损坏存档恢复归档 | 主键追加 .recovery-<n> |
| 奖杯/进阶数据 | emberQuestTrophies_v1 |
| 开发者卡牌覆盖 | emberQuestDevOverrides_v1 |
| 开发者自定义卡牌 | emberQuestDevCustom_v1 |

当前主存档 envelope 为 version 2，路线结构使用 routeVersion: 7。旧版本来源包括 emberQuestSave_v2、emberQuestProfiles_v1 和 emberQuestProfileSave_v1_<id>。Web 存档局限于当前浏览器来源；当前没有账号、云同步或内置导入/导出。动作地牢没有持久化存档。

新格式和跨平台迁移策略见 PLATFORM_ROADMAP_3.0.md。旧档迁移必须先读取、校验和备份，验证新档可回读后才可切换，不能覆盖唯一原始数据。

## 6. 测试调试接口

应用目前创建 window.EmberQuestDebug 供现有 Playwright 测试使用。它不是安全边界。未来应逐步将规则测试迁移到纯函数和 golden fixtures，并将浏览器 E2E 测试改为可见 UI 流程。

## 7. 扩展约束

- 新规则放入独立系统模块，流程编排放入控制器。
- UI 不直接修改业务状态。
- 现有存档键名和格式属于兼容性约束；结构变化必须增加迁移和回归测试。
- 跨客户端规则一致性通过固定输入/输出 fixtures 验证。
- 新平台能力必须经过真实设备或对应 runner 验证，不能仅凭编辑器可运行判定完成。
