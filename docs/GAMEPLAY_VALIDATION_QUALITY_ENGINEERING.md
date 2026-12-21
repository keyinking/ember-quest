# 玩法验证与质量工程

> 产品完成标准见[产品方向与开发路线](PROJECT_DIRECTION_AND_ROADMAP.md)。本文定义当前测试覆盖、执行策略和验证边界。

## 1. 测试层次

1. **静态质量门禁**：ESLint、Prettier 指定文件检查、模块边界检查。
2. **专项浏览器测试**：通过 Playwright + Chromium 检查启动、战斗、地牢、存档、奖励和 UI。
3. **完整玩家旅程**：通过玩家可见 UI 流程驱动两名英雄完成四幕，使用 `npm run test:full` 单独执行。
4. **人工视觉验收**：在真实浏览器检查布局、遮挡、像素资源、动画和信息层级；自动化测试通过不能替代截图验收。

## 2. 当前测试范围

| 范围 | 命令/文件 | 主要验证 |
|---|---|---|
| 质量门禁 | `npm run quality:check` | lint、格式和模块边界 |
| 启动冒烟 | `npm run test:smoke` | 启动、角色和敌人资源 |
| 动作地牢 | `npm run test:dungeon` | 独立实验模式 |
| 战斗伤害 | `npm run test:damage` | 格挡、伤害、死亡和胜利结算 |
| 战斗恢复 | `npm run test:combat-safety` | 刷新恢复和动画 |
| 敌人意图布局 | `npm run test:intent-layout` | 桌面战斗布局和意图锚点 |
| 数据完整性 | `npm run test:data-integrity` | 三槽、损坏归档、备份、奖杯幂等 |
| 默认 E2E | `npm test` | Playwright 默认集合，排除 full-run 和 mobile-ux |
| 完整旅程 | `npm run test:full` | 两名英雄分别完成四幕 |

部分测试仍通过 `window.EmberQuestDebug` 注入状态。涉及关键玩家体验时，应增加通过可见 UI 操作的测试。

## 3. CI 执行策略

### PR

运行静态质量门禁和配置的专项测试。PR 不部署 Pages；完整浏览器回归和双英雄四幕流程不是默认门禁。

### main push

运行质量门禁及专项测试，成功后执行 Pages 部署。普通 push 不运行完整双英雄四幕流程。

### 手动触发

`.github/workflows/pages.yml` 的 `workflow_dispatch` 可运行完整浏览器回归，并在测试成功后运行 `full-gameplay`。独立的 `Full Gameplay Validation` 工作流也可手动运行双英雄四幕旅程。

## 4. 已知边界

- Playwright 当前只配置 Chromium；不能据此声称 Firefox、Safari/WebKit 已通过。
- `mobile-ux.spec.cjs` 被 Playwright 配置排除，不属于默认测试；历史移动端 CSS 仍存在。
- 没有正式的 axe 等自动化无障碍审计。
- 一部分 E2E 使用调试接口，不完全等同于普通玩家从 UI 操作。
- 完整四幕流程需要手动触发；未运行或 skipped 不等于通过。
- 当前没有已合并的多种子平衡遥测基线。

## 5. 后续质量改进顺序

1. **存档引用 ID 完整性**：覆盖内置卡牌、遗物、药水及开发者自定义卡牌 ID。
2. **核心玩法覆盖**：为战斗、路线、奖励、事件、商店、营火和 Boss 增加可重复场景。
3. **玩家旅程**：保持双英雄四幕旅程可显式运行，并在发布前执行。
4. **视觉验收**：逐屏使用真实浏览器结果检查遮挡、资源缺失、信息层级和交互反馈。
5. **测试接口治理**：逐步降低调试接口依赖，不得削弱故障注入和存档恢复测试。
6. **浏览器/无障碍**：在明确支持承诺后，再增加 Firefox/WebKit 与无障碍审计。

## 6. 验收纪律

- 小改动优先运行专项测试和质量门禁。
- 战斗、路线、存档和奖励变更必须覆盖对应回归路径。
- 发布前或跨整局流程改动必须显式运行完整旅程。
- 测试报告必须注明实际执行的 job 和测试范围。
- `success`、`failure`、`skipped`、`cancelled`、`queued` 和 `in_progress` 不得混为一谈。
- 没有真实浏览器截图时，不宣称视觉验收完成。
- 不通过删除断言或扩大忽略范围制造绿色 CI。
