# Ember Quest（余烬远征）

Ember Quest 是一款以奇幻世界观为背景的单人 Roguelike 浏览器游戏，提供两种彼此独立的玩法：回合制卡牌远征，以及实验阶段的实时动作地牢。两种模式共享世界观与部分视觉资源，但不共享战斗规则或对局存档。当前产品验收目标为 **PC 桌面浏览器**。游戏使用原生 JavaScript ES Modules，以静态文件发布到 GitHub Pages，不依赖自建后端或数据库。

玩家远征进度、角色存档槽、奖杯进度和开发者卡牌配置均保存在当前浏览器的 `localStorage`。这不是账号系统，也不提供云同步或跨设备恢复。

## 游戏模式

- **经典卡牌远征**：回合制卡牌战斗、路线选择、卡牌构筑、遗物与四幕远征。现有进度和存档逻辑保持独立。
- **动作地牢（实验阶段）**：实时移动、近战武器攻击、翻滚闪避、四房间地牢流程、近战敌人与守卫 Boss。支持房间推进、宝箱二选一成长奖励和局内武器强化。使用独立运行状态，不读写卡牌远征存档；返回主菜单会暂停挑战，再次进入可继续，刷新页面则重置。

## 运行环境

- 游玩：支持原生 JavaScript ES Modules 和 `localStorage` 的现代桌面浏览器。
- 开发与自动化测试：Node.js 22、npm、Playwright、Chromium。
- 发布：GitHub Pages 静态托管。

## 本地开发与验证

```bash
npm install
npx playwright install chromium
npm run quality:check
npm test
```

`npm test` 会运行 `tests/e2e/` 中未被配置排除的 Playwright 测试。主分支 CI 还会单独执行双英雄四幕完整流程。PR CI 使用静态质量检查和按功能划分的专项测试，避免每次 PR 都运行耗时的全流程。

依赖通过根目录 `package-lock.json` 锁定。CI 使用 `npm ci` 按锁文件安装，并执行 `npm audit --audit-level=high`；本地首次安装使用 `npm ci`，修改依赖后使用 `npm install` 更新锁文件并提交。

## 项目结构

```text
.
├── index.html
├── assets/characters/           # 英雄、敌人和战斗场景图片
├── src/
│   ├── main.js                  # ES Module 启动入口
│   ├── app/create-game-app.js   # 应用组合根、运行时状态和依赖装配
│   ├── controllers/             # 战斗、路线、存档槽和开发者卡牌流程
│   ├── core/                    # 存档校验/读写/迁移、存档槽管理
│   ├── data/                    # 卡牌、英雄、敌人、路线与玩法配置
│   ├── systems/                 # 战斗、路线、奖励、事件、构筑协同、进阶规则
│   └── ui/                      # 页面渲染、事件绑定、设计令牌和样式
├── tests/e2e/                   # Playwright 浏览器回归
├── tests/helpers/               # 完整玩家流程测试辅助方法
├── docs/                        # 架构、开发、验证和风险文档
├── scripts/                     # 模块依赖边界检查
├── .github/workflows/           # GitHub Actions 测试和 Pages 发布
├── package.json
└── playwright.config.cjs
```

## 核心架构

- `src/main.js` 只调用 `createGameApp()`。
- `src/app/create-game-app.js` 是唯一组合根，负责创建运行时状态、存档服务、系统、控制器、UI 和事件绑定。
- `src/core/` 与 `src/systems/` 不应依赖 DOM；业务规则通过参数和回调组合。
- `src/controllers/` 负责跨系统流程编排；规则计算由系统模块承担。
- `src/ui/` 负责视图和交互绑定，业务状态变更委托给控制器。
- 浏览器自动化可使用 `window.EmberQuestDebug` 访问受控调试接口；它是测试辅助面，不是安全边界或正式游戏 API。

详细说明见：
- [架构说明](docs/ARCHITECTURE.md)
- [开发与发布](docs/DEVELOPMENT.md)
- [玩法验证与测试策略](docs/GAMEPLAY_VALIDATION_QUALITY_ENGINEERING.md)
- [2.0 品质审计基线](docs/QUALITY_AUDIT_2.0.md)
- [项目风险审查](docs/PROJECT_RISK_REVIEW.md)
- [UI 样式架构](docs/UI_STYLESHEET_ARCHITECTURE.md)
- [卡牌内容与视觉系统](docs/CARD_CONTENT_AND_VISUAL_SYSTEM.md)
- [奖杯与进阶挑战](docs/ASCENSION_TROPHY_SYSTEM.md)

## 玩法范围

- 两名可玩英雄：灰烬骑士、焰语巫女。
- 四幕、共 60 层路线；每幕第 15 层为 Boss。
- 战斗包含敌人意图、格挡、力量、灼烧、易伤、反击、遗物和药水。
- 路线节点包含普通战斗、精英、Boss、营火、商店、事件和宝藏。
- 卡牌奖励、商店、营火锻造、事件和六类构筑协同。
- 七级奖杯进度与无限挑战记录按英雄分别保存。

## 存档与兼容性

当前主要存储键：

| 用途 | localStorage 键 |
| --- | --- |
| 当前活动存档槽 | `emberQuestActiveSaveSlot_v1` |
| 存档槽 1 | `emberQuestRunSlot_v1_slot-1` |
| 存档槽 2 | `emberQuestRunSlot_v1_slot-2` |
| 存档槽 3 | `emberQuestRunSlot_v1_slot-3` |
| 存档备份 | 对应存档槽键名追加 `.backup` |
| 奖杯与进阶记录 | `emberQuestTrophies_v1` |
| 开发者卡牌覆盖 | `emberQuestDevOverrides_v1` |
| 开发者自定义卡牌 | `emberQuestDevCustom_v1` |

`emberQuestSave_v2`、`emberQuestProfiles_v1` 和 `emberQuestProfileSave_v1_<id>` 是旧版本迁移来源，不是当前活动存档槽的主键。存档槽服务会尝试将旧单存档或旧角色档案迁移到三个新槽位。

**数据限制：** 存档仅在当前浏览器、当前站点来源下有效。清理浏览器站点数据、切换浏览器或设备都可能导致进度不可用。当前没有云同步、账号绑定或内置导出/导入功能。奖杯记录保存在客户端，不能作为防篡改记录。

## 测试与发布

常用命令：

- `npm run quality:check`：ESLint、格式检查和模块边界检查。
- `npm run test:smoke`：应用入口与角色/敌人资源冒烟测试。
- `npm run test:combat`：连续回合结算专项。
- `npm run test:damage`：伤害、死亡与胜利结算专项。
- `npm run test:combat-safety`：战斗恢复和动画专项。
- `npm run test:intent-layout`：桌面端敌人意图与战斗场景布局专项。
- `npm run test:data-integrity`：存档损坏恢复、奖杯幂等和最终通关恢复专项。
- `npm run test:full`：两名英雄各自完成四幕的完整流程。

PR 和 main push 均运行质量门禁及专项测试；main push 通过后部署 GitHub Pages。完整浏览器回归和双英雄四幕流程仅在手动触发时运行，避免每次迭代执行耗时全流程。具体工作流行为见 [开发与发布](docs/DEVELOPMENT.md)。

当前代码树仍保留 `mobile-ux.css` 和 `mobile-ux.spec.cjs`。它们属于历史遗留的响应式实现/测试；移动端不是当前产品验收目标。`playwright.config.cjs` 已通过 `testIgnore` 将 `mobile-ux.spec.cjs` 排除在默认 `npm test` 集合之外；CSS 与测试文件暂时保留，不作为 PC 功能验收标准。
