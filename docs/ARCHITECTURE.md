# 架构说明

## 运行模型

Ember Quest 是纯前端静态网页。浏览器内存持有当前对局状态，`localStorage` 保存玩家进度及开发者卡牌配置。项目使用浏览器原生 ES Modules，不需要打包器、服务端或数据库。

`index.html` 只包含页面结构与样式，并通过 `<script type="module" src="./src/main.js">` 启动应用。`src/main.js` 负责创建状态、注入依赖、注册事件和暴露测试调试接口。

## 模块职责

| 路径 | 职责 |
| --- | --- |
| `src/main.js` | 应用入口、运行时状态、依赖组装和事件注册 |
| `src/controllers/combat-controller.js` | 战斗生命周期、出牌与回合编排、战斗视图回调；规则计算委托给 `combat-rules.js` |
| `src/data/game-data.js` | 卡牌、英雄、敌人和基础卡牌快照 |
| `src/core/save-service.js` | 存档校验、读写和旧路线版本迁移 |
| `src/systems/route-system.js` | 路线生成、节点可达性和进度结算 |
| `src/systems/combat-rules.js` | 洗牌、抽牌、卡牌伤害、格挡、敌人意图和回合结算 |
| `src/systems/reward-system.js` | 战斗奖励、遗物、药水、商店、卡牌移除、营火恢复和锻造 |
| `src/systems/event-system.js` | 随机事件及其可用条件和效果 |
| `src/ui/game-ui.js` | 屏幕切换、战斗视图、路线图、图鉴和牌组渲染 |
| `src/ui/event-bindings.js` | 静态按钮、筛选器和页面生命周期事件绑定 |
| `assets/characters/` | 角色精灵图资源 |
| `tests/e2e/` | 浏览器交互和系统规则回归测试 |

## 依赖与状态边界

- 数据模块只导出数据，不读取 DOM 或持有对局状态。
- 核心与系统模块通过参数接收状态、随机数源和回调，不依赖页面全局变量。
- UI 模块接收 DOM 访问器、状态 getter 和业务回调，只负责呈现和交互绑定。
- 应用入口持有当前对局状态、敌人和活动路线节点，并创建各模块实例。
- 战斗控制器通过 getter/setter 和 UI 回调访问运行时依赖；战斗规则仍由纯规则模块提供，不直接读取应用全局状态。
- 模块间通过显式 `import/export` 和依赖注入协作，不通过 `window` 命名空间传递依赖。

## 存档与兼容性

- 主存档键：`emberQuestSave_v2`。
- 开发者卡牌覆盖键：`emberQuestDevOverrides_v1`。
- 开发者自定义卡牌键：`emberQuestDevCustom_v1`。
- 主存档仍使用版本 2 结构；路线版本 5/7 的迁移行为保持兼容。
- 读取存档前会校验游戏数值、牌组、战斗牌堆、敌人快照和路线连通结构；无效的运行时状态不会覆盖最后一份有效存档。
- 战斗存档会恢复当前敌人与活动路线节点，使刷新页面后可以从原战斗回合继续；缺失敌人快照的战斗存档会被拒绝。
- 存档服务延迟访问 `localStorage`，将浏览器存储异常限制在读写操作内部。

## 调试接口

自动化测试使用唯一浏览器调试命名空间 `window.EmberQuestDebug`。它提供状态访问器、数据和系统规则引用，以及少量 UI/存档操作入口。应用运行时不再向 `window` 暴露 `s`、`enemy`、`save()` 等独立全局变量。

## 扩展约束

- 新玩法优先放入 `src/systems/`，避免将业务规则写入 UI。
- 新增视图放入 `src/ui/`，由入口注入状态读取器和业务回调。
- 玩法改动必须增加或更新 Playwright 回归测试。
- 不得更改既有本地存储键，存档结构升级必须显式迁移。
