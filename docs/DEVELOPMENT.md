# 开发与发布

> 当前开发目标、产品边界与阶段路线以 [产品方向与开发路线](PROJECT_DIRECTION_AND_ROADMAP.md) 为准。本文件只定义工程工作方式。

## 1. 环境准备

- Node.js 22
- npm（按仓库 lockfile 安装）
- Playwright + Chromium

```bash
npm ci
npx playwright install chromium
```

修改依赖后使用 `npm install` 更新 `package-lock.json`，并将 manifest 与 lockfile 一并提交。CI 使用 `npm ci`，并运行 `npm audit --audit-level=high`。

## 2. 常用命令

```bash
npm run quality:check
npm run test:smoke
npm run test:dungeon
npm run test:damage
npm run test:combat-safety
npm run test:intent-layout
npm run test:data-integrity
npm test
npm run test:full
```

| 命令 | 用途 |
|---|---|
| `quality:check` | ESLint、Prettier 指定文件检查、模块边界检查 |
| `test:smoke` | 应用启动、角色/敌人资源冒烟 |
| `test:dungeon` | 实验动作地牢专项 |
| `test:damage` | 伤害、死亡和胜利结算 |
| `test:combat-safety` | 战斗恢复和动画 |
| `test:intent-layout` | 桌面端敌人意图和战斗布局 |
| `test:data-integrity` | 三槽存档、损坏恢复、奖杯幂等等数据测试 |
| `test` | Playwright 默认 E2E 集合（排除移动端历史测试和 full-run） |
| `test:full` | 双英雄四幕完整旅程 |

Playwright 当前使用 Chromium。Firefox、WebKit/Safari 尚未纳入自动化验证。

## 3. 当前验收范围

- 2.0 功能和视觉验收以 PC 桌面浏览器为准。
- `mobile-ux.css` 与 `mobile-ux.spec.cjs` 仍在仓库中作为历史遗留；`playwright.config.cjs` 已将后者加入 `testIgnore`。不得将其描述为默认测试的一部分，也不得将旧移动端样式视为已完成的移动端产品。
- 动作地牢是实验模式，必须维持其与卡牌远征的规则、存档隔离，并明确告知刷新会重置挑战。
- 不在当前迭代引入账号、云同步、原生构建或新引擎迁移。

## 4. 模块与兼容性约束

- 规则计算放入 `src/systems/`；流程编排放入 `src/controllers/`。
- `src/core/`、`src/data/`、`src/systems/` 不依赖 DOM。
- UI 负责渲染和交互绑定，业务状态变更委托给控制器。
- 应用组合根负责依赖装配，不继续累积业务规则。
- 通过 ES Modules 和依赖注入协作，不通过多个全局变量共享业务依赖。
- 保留现有 DOM ID，修改时同步更新引用与测试。
- 存档键、格式、三个槽位和旧档迁移是兼容性约束。变更前先设计迁移与恢复，再写代码。
- 开发者自定义卡牌是合法内容来源；存档校验不能仅凭“是否出现在内置目录”决定有效性。

## 5. GitHub Actions

工作流以 `.github/workflows/pages.yml` 和 `.github/workflows/full-gameplay.yml` 为准。

### Pull Request

- 安装依赖并执行 npm audit。
- 执行静态质量门禁。
- 运行按功能划分的专项测试。
- 不部署 Pages。
- 完整浏览器回归和双英雄四幕流程不属于默认 PR 门禁。

### main push

- 运行质量门禁及配置的专项测试。
- 测试成功后执行 GitHub Pages 部署。
- `full-gameplay` 在 pages 工作流中只在手动 `workflow_dispatch` 时运行，不要把普通 push 的 skipped 误报为通过。

### 手动完整验收

手动触发 Pages 工作流可运行完整浏览器回归和双英雄四幕流程；也可单独手动触发 `Full Gameplay Validation` 工作流。涉及路线、战斗结算、奖励、存档生命周期或正式发布时，应显式运行完整旅程。

## 6. 发布验收

发布状态必须对应明确的 main commit。至少检查：
1. 对应 main commit 的 workflow 已完成。
2. `test` job 为 success。
3. 对于要求完整旅程的版本，`full-gameplay` job 为 success；若 skipped，必须如实标注未执行。
4. `deploy` job 为 success。
5. Pages 部署对应预期 main commit。

PR 的 deploy skipped 是正常行为；它不是生产部署证据。Workflow 总体 success 也不代表其中每个 job 都运行成功，必须逐项检查。

## 7. PR 交付纪律

- 一个 PR 聚焦一个目标，避免混入无关重构和大规模格式化。
- 从最新 main 建立工作分支。
- 增加或修改行为时同步增加回归测试。
- 不得通过删除断言、扩大忽略范围或降低测试要求来制造绿色 CI。
- 合并前检查最新 head SHA 的 Actions 和 review findings。
- 用户要求最终集成 main；通过验证后使用 squash merge。
- 合并后核对 main 新 SHA、Actions 和 Pages 部署结果。

## 8. 当前已知边界

- 仅 Chromium 自动化；不声称 Safari/Firefox 已验证。
- 部分测试仍使用 `window.EmberQuestDebug`，它是测试辅助接口，不是安全边界或正式 API。
- 完整双英雄四幕流程是手动验收，不是每次 PR 的默认门禁。
- 当前存档保存在本地浏览器，不提供云同步。
