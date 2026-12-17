# 开发与发布

## 环境准备

建议使用 Node.js 22。安装依赖：

```bash
npm install
npx playwright install chromium
```

## 测试

```bash
npm test
```

Playwright 使用 `playwright.config.cjs` 启动本地 HTTP 服务，并在 Chromium 中运行 `tests/e2e/` 下的测试。测试覆盖角色立绘、战斗回合、抽牌堆、存档、路线生成、战斗规则、奖励/商店/事件/营火，以及 ES Module 入口和全局变量隔离。

## 开发约束

- 玩法改动必须同步更新或新增浏览器回归测试。
- 模块拆分不得改变现有 DOM ID，除非同步更新所有引用和测试。
- 保留 `localStorage` 现有键名与兼容读取逻辑。
- 内容数据与战斗/界面逻辑分离；卡牌数据字段调整时检查奖励、商店、图鉴和开发者编辑器。
- 不要在 PR 中混入大规模格式化或无关美术改动，便于审查和定位回归。
- 浏览器入口为 `src/main.js`，模块必须使用原生 `import/export`。
- 禁止通过独立 `window.*` 属性共享模块依赖；测试只使用 `window.EmberQuestDebug`。

## GitHub Actions 与 Pages

工作流位于 `.github/workflows/pages.yml`：

- 推送到 `main` 时执行浏览器回归测试；测试通过后部署 GitHub Pages。
- 面向 `main` 的 Pull Request 只运行测试，不部署预览站点。
- 测试任务不使用按 ref 的取消并发组，独立提交和 PR 更新可并行执行。
- Pages 部署使用独立并发组，部署串行执行且正在执行的部署不会被新运行取消。
- Pages 写权限和 OIDC token 权限仅授予部署 job。

线上站点由 GitHub Pages 从 `main` 分支发布。部署状态以仓库 Actions 中最新的 main push workflow 为准。
