# 开发与发布

## 1. 环境准备

建议使用 Node.js 22：

```bash
npm install
npx playwright install chromium
```

仓库当前没有 npm lockfile。依赖版本并未完全锁定，CI 使用 `npm install --no-audit --no-fund`；本地与 CI 的依赖解析结果可能随时间变化。后续应提交锁文件并评估依赖审计策略。

## 2. 常用质量与测试命令

```bash
npm run quality:check
npm run test:smoke
npm run test:combat
npm run test:damage
npm run test:combat-safety
npm run test:intent-layout
npm test
npm run test:full
```

| 命令 | 目的 |
| --- | --- |
| `quality:check` | ESLint、指定文件格式检查、模块边界检查 |
| `test:smoke` | 页面启动、角色/敌人资源和 ES Module 全局隔离 |
| `test:combat` | 连续回合和重复结束回合保护 |
| `test:damage` | 伤害、格挡、玩家死亡和敌人胜利结算 |
| `test:combat-safety` | 战斗存档恢复和敌人动画 |
| `test:intent-layout` | 桌面端敌人意图锚点和动画布局 |
| `test` | 运行 Playwright 默认测试集合 |
| `test:full` | 两名英雄各自完成四幕、60 层完整玩家流程 |

当前测试配置只使用 Chromium。没有自动化 Firefox、WebKit/Safari、多浏览器兼容性或正式无障碍审计。

## 3. PC 产品范围

当前产品验收目标为 PC 桌面浏览器。新增 UI、战斗布局、卡牌交互和视觉验收均以桌面环境为准，不将移动端适配或移动端布局测试作为 PC 功能 PR 的验收条件。

仓库仍保留 `src/ui/mobile-ux.css` 和 `tests/e2e/mobile-ux.spec.cjs`。PR #35 在 Playwright 配置中将 `mobile-ux.spec.cjs` 加入 `testIgnore`，因此 main 默认 `npm test` 和 PR 测试均不再执行该移动端测试；遗留 CSS/测试文件仍保留。该变更等待 CI 验证。

## 4. 开发约束

- 玩法改动同步更新专项测试；不要仅通过放宽断言使 CI 通过。
- 优先运行与改动直接相关的专项测试、质量门禁和必要冒烟测试。
- 除非明确要求或改动涉及全局流程，不运行双英雄四幕完整流程作为每个小 PR 的默认验证。
- 不要在一个 PR 中混入大规模格式化、无关美术调整或无关重构。
- 保留现有 DOM ID，若必须修改，应同步更新所有引用和测试。
- 保留现有存档键名与兼容读取逻辑；存档结构变化必须提供迁移测试。
- 模块通过 ES Modules 和依赖注入协作，不通过独立 `window.*` 属性共享业务状态。
- `window.EmberQuestDebug` 目前是历史测试接口，不应将其当作正式业务 API。

## 5. GitHub Actions 工作流

### `pages.yml`

- 触发：推送到 `main`、面向 `main` 的 Pull Request、手动触发。
- PR：运行静态质量门禁、冒烟、战斗回合、伤害结算、战斗恢复/动画、敌人意图布局专项；PR 不部署 Pages。
- main push：运行质量门禁、冒烟、伤害、恢复、意图布局和数据完整性专项；通过后部署 Pages。
- 完整浏览器回归和双英雄四幕完整流程仅由手动 `workflow_dispatch` 触发，不作为每次 PR/main push 的默认门禁。
- 部署 job 单独使用 `pages` 并发组，并设置 `cancel-in-progress: false`。
- PR #35 将 workflow 顶层并发组调整为 `cancel-in-progress: false`：正在执行的 run 不会被新提交取消，但 GitHub 仍可能替换尚未开始的 pending run。
- 测试 job 不获得 Pages 写权限；部署 job 才获得 `pages: write` 和 OIDC 权限。

### `full-gameplay.yml`

- 包含每日定时和手动触发。
- push 触发只针对工作流中列出的历史功能分支。
- 该工作流用于单独验证双英雄四幕完整流程；main push 的 Pages 工作流本身也会执行完整流程。

## 6. 发布验收

不能仅凭 PR 测试通过或 main 的静态检查通过宣称已部署。

发布确认至少应核对：

1. 对应 main commit 的 workflow 已完成。
2. `test` job 成功。
3. `full-gameplay` job 成功。
4. `deploy` job 成功。
5. GitHub Pages 部署记录对应预期 main commit。

PR workflow 的 deploy 被跳过是正常行为，不代表生产部署成功。

## 7. 分支与 PR 管理

- 以 `main` 当前提交为唯一集成基线。
- PR 必须基于最新 main 处理冲突，再执行与改动范围匹配的验证。
- 当前 PR #18（多种子战斗平衡遥测）和 PR #19（旧角色存档可靠性实现）保持未合并，不作为 main 功能基线。
- 审查时 main 分支未启用 GitHub branch protection，也没有必需状态检查；因此 GitHub 本身没有强制阻止未经 PR/CI 的直接推送。该治理风险见 [项目风险审查](PROJECT_RISK_REVIEW.md)。
