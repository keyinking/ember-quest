# 开发与发布

## 1. 当前 Web 开发环境

建议使用 Node.js 22：
npm ci
npx playwright install chromium

## 2. 当前 Web 质量与测试命令

npm run quality:check
npm run test:smoke
npm run test:combat
npm run test:damage
npm run test:combat-safety
npm run test:intent-layout
npm test
npm run test:full

当前 Playwright 主要使用 Chromium；尚未建立 Firefox、WebKit/Safari 和原生移动设备自动化矩阵。

## 3. 产品平台目标

目标交付平台：
- Web 浏览器：保留 GitHub Pages 版本。
- Windows：独立桌面构建。
- macOS：独立桌面构建。
- Android：原生移动应用。
- iOS：原生移动应用。

移动端是正式产品目标，不再视为遗留或非验收范围。移动端验收必须覆盖触控、屏幕安全区、暂停/恢复、性能和存档持久性；不能仅通过桌面浏览器缩放测试代替。

当前 HTML/CSS/JavaScript 客户端仍然是现有生产版本。新引擎迁移计划见 PLATFORM_ROADMAP_3.0.md。Godot 4.x + GDScript 是首选验证方案，Unity 是条件备选；全量迁移前必须完成 Web、桌面和真实移动设备垂直切片。

## 4. 质量门禁原则

- 玩法改动同步更新专项测试。
- 存档结构变化必须提供迁移测试和回滚验证。
- 保留现有 DOM ID，除非同步更新所有引用和测试。
- 模块通过显式依赖注入协作，不通过多个独立全局变量共享业务状态。
- 新引擎规则需通过 golden fixtures 与旧 Web 规则比对。
- 每个平台的构建成功与设备运行通过分开记录。
- iOS 必须在 macOS + Xcode 环境导出和验证；Android 必须验证实际设备输入、生命周期和性能。

## 5. GitHub Actions 工作流

当前 .github/workflows/pages.yml 继续负责旧 Web 项目的测试和 GitHub Pages 部署。新 Godot 项目应建立独立 workflow，按 godot/**、game-data/** 和相关资源路径触发，避免 Godot 构建失败影响旧 Web 版本部署。

新 workflow 分阶段增加：
1. Godot headless 导入、脚本检查和单元测试。
2. Web export smoke build。
3. Windows/macOS 构建。
4. Android 构建（SDK/JDK 环境）。
5. iOS Xcode 工程导出（macOS runner）。
6. 签名和商店发布仅在受控 release workflow 执行，证书和密钥不得进入仓库。

PR 只验证构建，不发布正式安装包。正式版本通过版本 tag 和人工审批发布。

## 6. 发布验收

Web 发布必须确认对应 main commit 的 Pages workflow、test job 和 deploy job 成功。

原生平台发布必须额外确认：
- 对应平台构建产物存在且可下载。
- 在目标 OS/设备安装并启动。
- 核心玩法流程可完成。
- 存档创建、读取、升级和恢复通过。
- 暂停、后台切换和恢复不丢失关键状态。
- 版本更新与卸载行为符合数据保留政策。

PR workflow 通过不等于生产部署成功；桌面构建通过也不等于移动端验收通过。
