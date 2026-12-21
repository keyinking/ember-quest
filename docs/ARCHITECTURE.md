# 架构说明

## 1. 运行模型

Ember Quest 是静态前端单页游戏。页面由 `index.html` 提供，浏览器通过原生 ES Modules 加载 JavaScript。没有应用服务器、数据库、账号服务或远程 API；游戏状态在内存中运行，持久化依赖浏览器 `localStorage`。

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

`src/main.js` 是极薄入口；`src/app/create-game-app.js` 是唯一组合根，创建状态、依赖和页面行为。

## 2. 模块职责

| 路径 | 职责 | 约束 |
| --- | --- | --- |
| `src/main.js` | 调用应用工厂启动游戏 | 不承载业务规则 |
| `src/app/create-game-app.js` | 运行时状态、依赖注入、服务/控制器/UI 装配、调试接口 | 当前组合根较大；新业务逻辑应下沉到对应模块 |
| `src/controllers/combat-controller.js` | 卡牌远征战斗开始/结束、出牌、药水、敌人行动、回合恢复和胜利流程 | 编排流程，不重复实现规则 |
| `src/controllers/dungeon-controller.js` | 动作地牢实时帧循环、移动输入、近战攻击、闪避、敌人波次和 Boss 结算 | 只持有动作地牢内存状态，不接入卡牌远征存档与回合控制器 |
| `src/controllers/route-controller.js` | 路线节点、营火、商店、事件、幕间奖励和最终通关 | 通过系统服务和 UI 回调完成状态转换 |
| `src/controllers/profile-controller.js` | 存档槽选择、继续、重开、删除和损坏存档归档 | 不负责存档格式的完整校验 |
| `src/controllers/developer-card-editor.js` | 开发者卡牌编辑和本地持久化 | 仅处理开发者卡牌配置 |
| `src/core/save-service.js` | 主存档结构校验、读写、备份恢复、路线版本迁移 | 不负责存档槽列表 UI |
| `src/core/profile-service.js` | 三个存档槽、旧档迁移、槽位备份与恢复归档 | 当前槽位有效性判断比主存档校验浅，详见风险审查 |
| `src/data/game-data.js` | 卡牌、英雄、敌人和基础卡牌数据 | 不依赖 DOM |
| `src/data/game-config.js` | 路线节点、幕配置、遗物、药水和图鉴分类 | 不持有对局状态 |
| `src/systems/combat-rules.js` | 卡牌远征洗牌、抽牌、意图规划、伤害、格挡和敌人回合结算 | 规则模块，不操作 DOM |
| `src/systems/dungeon-rules.js` | 动作地牢初始状态、向量归一化、距离和边界计算 | 与卡牌战斗规则隔离的纯规则模块 |
| `src/systems/route-system.js` | 四幕路线生成、连通性、节点可选性和进度结算 | 规则模块，不操作 DOM |
| `src/systems/reward-system.js` | 战斗奖励、遗物、药水、商店、移牌、休息和锻造 | 规则模块，不操作 DOM |
| `src/systems/event-system.js` | 随机事件池、选项条件和效果 | 通过注入的状态访问器工作 |
| `src/systems/build-synergy-system.js` | 六类构筑计数、阶段效果和卡牌协同 | 基于卡牌数据的显式 build 标记 |
| `src/systems/ascension-system.js` | 按英雄独立的奖杯、进阶惩罚和无限挑战记录 | 记录存于客户端，不具备防篡改能力 |
| `src/ui/game-ui.js` | 主页面、路线、战斗、奖励、图鉴、牌组和奖杯视图 | 负责渲染，不拥有业务规则 |
| `src/ui/node-ui.js` | 角色选择、营火、商店、事件等节点视图 | 通过回调请求业务状态变更 |
| `src/ui/event-bindings.js` | 静态控件事件与页面生命周期事件 | 将 DOM 事件转发给控制器/UI |
| `src/ui/card-art.js` | 卡牌 SVG 插画生成 | 无网络图片依赖 |
| `src/ui/*.css` | 设计令牌、基础样式、页面布局和功能覆盖 | 样式不应改变游戏规则 |
| `tests/e2e/` | Playwright 浏览器和规则回归，包括 `dungeon-mode.spec.cjs` 的动作地牢专项验证 | UI 测试与调试接口测试需区分 |

## 3. 运行状态与依赖方向

- 当前对局状态 `s`、敌人状态 `enemy`、活动路线节点和存档槽选择状态由应用组合根持有。
- 控制器通过 getter/setter、系统服务和 UI 回调访问运行时依赖，避免模块自行读取全局状态。
- `core`、`data`、`systems` 不应依赖应用、控制器或 UI。
- `controllers` 不应依赖应用组合根或 UI 实现细节。
- `ui` 不应直接依赖业务系统、存档服务或控制器；业务变更通过注入的回调完成。
- 模块通过 ES Module `import/export` 和显式依赖注入协作，不应通过多个独立 `window.*` 变量共享业务依赖。
- `scripts/check-module-boundaries.cjs` 检查既定依赖边界和循环本地导入。

## 4. 关键业务流程

### 4.1 新建或继续远征

1. 用户从主菜单进入三个存档槽。
2. `profile-service.js` 读取槽位数据并选择主存档或备份。
3. 新建流程选择英雄，创建新状态并写入对应槽位。
4. 继续流程先设置活动槽位，再由 `save-service.js` 校验并恢复状态。
5. 若处于战斗，恢复敌人快照、当前回合和活动路线节点；若存在待处理奖励，则恢复奖励界面。

### 4.2 路线与战斗

- 路线由 `route-system.js` 生成，包含 60 层、四幕，每幕 15 层；第 15、30、45、60 层为幕 Boss。
- 用户选择节点后，`route-controller.js` 校验可达性并分发到战斗、营火、事件、商店或宝藏流程。
- 战斗由 `combat-controller.js` 编排；伤害、格挡、敌人意图和敌人回合由 `combat-rules.js` 计算。
- 战斗胜利后奖励系统结算资源，控制器保存待处理奖励，用户选取/跳过奖励后才推进路线。
- 战斗存档包括敌人快照和活动节点 ID，刷新后可以恢复进行中的战斗。

### 4.3 独立动作地牢模式

- 主菜单的“动作地牢”入口进入独立 screen；经典卡牌远征入口、战斗控制器和存档服务不参与该模式。
- `dungeon-controller.js` 使用 `requestAnimationFrame` 驱动实时战斗，支持 WASD/方向键、屏幕虚拟摇杆、长剑攻击和带短暂无敌帧的翻滚。
- 当前原型包含四个连续房间：骷髅战士战斗、骸骨猎犬战斗、失落宝库奖励选择、地牢守卫 Boss。击败房间敌人后开放出口；宝库可选择恢复生命并获得金币，或强化长剑并获得金币。动作地牢状态只保存在内存中，返回主菜单会暂停未完成挑战，再次进入时恢复；页面刷新后重置，不会改写卡牌远征的 localStorage 键。
- 后续扩展应继续保持模式隔离：地牢房间、宝箱、装备和局外成长进入独立的 dungeon 数据/规则/存档命名空间，不复用卡牌远征的回合制战斗流程。

### 4.4 奖杯与进阶

- `ascension-system.js` 分英雄保存通关次数和无限挑战纪录。
- 七次成功完成四幕远征后解锁全部奖杯；后续通关记录无限挑战进度。
- 骑士与巫女使用不同进阶惩罚。
- 奖杯记录与远征存档写入不同 localStorage 键，底层仍不是跨键事务；当前实现通过稳定 run ID、pending-final-victory 标记和继续旅途自动重试实现幂等恢复。修复已在 PR #35 提交，合并前仍需 CI 验证。

## 5. 本地持久化

| 用途 | 键名 |
| --- | --- |
| 活动存档槽 ID | `emberQuestActiveSaveSlot_v1` |
| 三个存档槽主数据 | `emberQuestRunSlot_v1_slot-1/2/3` |
| 各槽最近有效备份 | 主键追加 `.backup` |
| 损坏存档恢复归档 | 主键追加 `.recovery-<n>`，备份归档追加 `.backup.recovery-<n>` |
| 奖杯/进阶数据 | `emberQuestTrophies_v1` |
| 开发者卡牌覆盖 | `emberQuestDevOverrides_v1` |
| 开发者自定义卡牌 | `emberQuestDevCustom_v1` |

旧版本迁移来源包括 `emberQuestSave_v2`、`emberQuestProfiles_v1` 和 `emberQuestProfileSave_v1_<id>`。当前主存档 payload 的 envelope 版本仍为 2，路线结构使用 `routeVersion: 7`。路线迁移由存档服务负责。

所有这些数据都局限于当前浏览器的站点存储。清理站点数据、切换设备或浏览器会造成数据不可用；当前没有云同步或内置导出/导入功能。

## 6. UI 样式加载顺序

`index.html` 当前加载顺序：

1. `design-tokens.css`
2. `base.css`
3. `card-dex.css`
4. `expedition-ui.css`
5. `combat-overrides.css`
6. `profile-slots.css`
7. `mobile-ux.css`
8. `pixel-art-overrides.css`

最后加载的像素画覆盖层可能覆盖前序组件样式；新增样式前应检查相同选择器和断点下的级联顺序。当前产品验收目标为 PC 桌面端；移动端样式属于遗留代码，不作为新增功能的验收要求。

## 7. 测试调试接口

应用目前无条件创建 `window.EmberQuestDebug`，包含状态 getter/setter、规则对象和部分流程操作，供现有 Playwright 测试使用。它不是安全边界，用户可通过开发者工具修改本地游戏状态。未来应逐步将规则测试迁移到直接导入纯函数，将浏览器 E2E 测试改为可见 UI 流程，并考虑仅在测试/开发环境暴露调试接口。

## 8. 扩展约束

- 新规则放入 `src/systems/`，流程编排放入 `src/controllers/`。
- 新 UI 通过参数注入状态读取器和业务回调，不直接修改业务状态。
- 存档键名和已有数据格式属于兼容性约束；结构变化必须增加迁移和回归测试。
- 新增卡牌效果必须同时更新规则、展示、升级逻辑和对应测试。
- 战斗恢复、路线进度、奖励流程和奖杯记录属于跨模块关键路径，修改时应覆盖成功、失败和刷新恢复场景。
