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

## 3. 长期平台方向与当前范围

目标交付平台：
- Web 浏览器：保留 GitHub Pages 版本。
- Windows：独立桌面构建。
- macOS：独立桌面构建。
- Android：原生移动应用。
- iOS：原生移动应用。

Windows、macOS、Android、iOS 是长期产品目标，但当前不作为 2.0 的交付门槛。当前唯一执行范围是现有 HTML/CSS/JavaScript Web 客户端的玩法、UI、美术、存档和稳定性完善。

Godot/Unity 选型、原生客户端、移动端适配和跨平台构建均暂缓。不得为了未来平台提前重写现有模块或增加未被当前玩法需要的基础设施。只有 2.0 完成品质验收后，才重新启动平台技术验证。

## 4. 质量门禁原则

- 玩法改动同步更新专项测试。
- 存档结构变化必须提供迁移测试和回滚验证。
- 保留现有 DOM ID，除非同步更新所有引用和测试。
- 模块通过显式依赖注入协作，不通过多个独立全局变量共享业务状态。
- 若未来批准新引擎迁移，新引擎规则需通过 golden fixtures 与旧 Web 规则比对。
- 每个平台的构建成功与设备运行通过分开记录。
- iOS 必须在 macOS + Xcode 环境导出和验证；Android 必须验证实际设备输入、生命周期和性能。

## 5. GitHub Actions 工作流

当前 .github/workflows/pages.yml 继续负责 Web 项目的测试和 GitHub Pages 部署。当前不创建 Godot workflow。未来正式批准新客户端迁移后，再单独设计原生构建流水线，避免影响现有 Web 发布。

未来新 workflow 可分阶段增加：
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
