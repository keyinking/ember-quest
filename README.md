# Ember Quest（余烬远征）

《余烬远征》是一款奇幻题材的单人卡牌 Roguelike 游戏，采用精致像素风作为视觉方向。

**当前目标：先完成并打磨 Web 2.0。** 长期目标是在 Web 之外支持 Windows、macOS 和移动端独立应用；Steam 不是必要登录或发行前提。当前不启动 Godot/Unity 迁移，不开发账号系统或云存档。

## 当前产品状态

- **核心模式：经典卡牌远征。** 两名英雄、四幕路线、卡牌战斗、构筑、遗物、药水、事件、商店、营火、Boss、奖杯与无限挑战。
- **实验模式：动作地牢。** 独立的实时动作原型，不与卡牌远征共享战斗规则或存档。返回主菜单可暂停后继续；刷新页面会重置挑战。
- **当前验收平台：PC 桌面浏览器。** 移动端是长期方向，不是当前 2.0 验收范围。
- **部署方式：** 原生 JavaScript ES Modules + HTML/CSS，静态发布到 GitHub Pages；当前无自建后端、账号服务或数据库。

## 产品方向与路线

产品边界、分阶段目标、2.0 完成标准和下一项任务统一记录在：
[产品方向与开发路线](docs/PROJECT_DIRECTION_AND_ROADMAP.md)。

## 运行与开发

环境：Node.js 22、npm、Playwright、Chromium。

```bash
npm ci
npx playwright install chromium
npm run quality:check
npm test
```

常用专项：
- `npm run test:smoke`：启动和资源冒烟。
- `npm run test:dungeon`：动作地牢专项。
- `npm run test:damage`：伤害与结算。
- `npm run test:combat-safety`：战斗恢复和动画。
- `npm run test:intent-layout`：敌人意图与桌面战斗布局。
- `npm run test:data-integrity`：存档、备份和奖杯数据完整性。
- `npm run test:full`：双英雄四幕完整玩家旅程。

`npm test` 使用 Playwright 默认测试集合；`mobile-ux.spec.cjs` 已被配置排除，不作为当前验收。自动化浏览器目前只配置 Chromium。

## 项目结构

```text
.
├── index.html
├── assets/                  # 像素角色、敌人、场景等资源
├── src/
│   ├── main.js              # 启动入口
│   ├── app/                 # 应用组合根与依赖装配
│   ├── controllers/         # 业务流程编排
│   ├── core/                # 存档校验、读写、迁移与槽位服务
│   ├── data/                # 卡牌、英雄、敌人和配置
│   ├── systems/             # 战斗、路线、奖励等规则
│   └── ui/                  # 页面渲染、交互和样式
├── tests/e2e/               # Playwright 回归测试
├── tests/helpers/           # 玩家旅程测试辅助
├── docs/                    # 产品、架构、开发和质量文档
└── .github/workflows/       # CI 与 Pages 发布
```

## 存档说明

卡牌远征、三个存档槽、奖杯和内置卡牌数值覆盖配置保存在当前浏览器的 `localStorage`。开发者模式只允许调整内置卡牌，不支持创建自定义卡牌；历史存档引用的旧自定义卡牌定义会以只读方式兼容加载。这不是账号系统，不支持自动云同步或跨设备恢复。清理站点数据、切换浏览器或设备可能导致进度不可用。动作地牢当前为内存态挑战。

## 文档索引

| 文档 | 用途 |
|---|---|
| [产品方向与开发路线](docs/PROJECT_DIRECTION_AND_ROADMAP.md) | 唯一产品方向、当前边界、路线与完成标准 |
| [架构说明](docs/ARCHITECTURE.md) | 模块职责、依赖方向、存档与运行模型 |
| [开发与发布](docs/DEVELOPMENT.md) | 环境、命令、CI、PR 与发布验收 |
| [玩法验证与质量工程](docs/GAMEPLAY_VALIDATION_QUALITY_ENGINEERING.md) | 测试覆盖、执行策略和验收纪律 |
| [2.0 品质审计](docs/QUALITY_AUDIT_2.0.md) | 当前审计发现与优先修复项 |
| [工程基线记录](docs/ENGINEERING_BASELINE_2.0.md) | 历史工程整改、当前状态索引 |
| [项目风险审查](docs/PROJECT_RISK_REVIEW.md) | 历史风险证据及状态更新入口 |
| [UI 样式架构](docs/UI_STYLESHEET_ARCHITECTURE.md) | CSS 归属、加载顺序和视觉维护规则 |
| [卡牌内容与视觉系统](docs/CARD_CONTENT_AND_VISUAL_SYSTEM.md) | 卡牌数据字段、英雄归属和插画规则 |
| [奖杯与进阶挑战](docs/ASCENSION_TROPHY_SYSTEM.md) | 奖杯解锁、英雄惩罚和无限挑战 |

## 发布说明

PR CI 运行质量门禁和专项测试；main push 运行对应测试并尝试部署 Pages。双英雄四幕完整旅程仅在手动触发时运行。检查结果时必须区分成功、失败、跳过和仍在执行的任务。具体规则见[开发与发布](docs/DEVELOPMENT.md)。
