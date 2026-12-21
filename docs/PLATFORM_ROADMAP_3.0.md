# Ember Quest 多平台长期方向与迁移计划

> **当前执行边界（2026-12-21）：本项目当前唯一开发重点是把现有 Web 2.0 做完整、稳定、好玩。多平台是长期产品方向，不代表现在启动 Godot/Unity 迁移。阶段 EQ-MP-00/01 及后续迁移工作全部暂缓，除非 2.0 品质验收完成并重新批准。当前不创建 Godot 工程、不迁移玩法、不增加平台构建流水线。日常开发只处理现有 HTML/CSS/JavaScript 客户端的实际品质问题。**


- 产品目标：Web + Windows + macOS + Android + iOS。
- 不以 Steam 为发行前提，不引入 Steamworks 作为核心依赖。
- 首选验证引擎：Godot 4.x + GDScript；Unity 为条件备选。
- 当前 HTML/CSS/JavaScript 版本继续运行，未达到新平台验收门槛前不得删除。

## 1. 产品定义

双模式 2D 像素风 Roguelike：
- 卡牌远征：回合制战斗、卡组构筑、遗物、路线、事件和 Boss。
- 动作地牢：实时移动、近战、闪避、敌人 AI、房间探索和奖励。

目标交付形态：
- Web：GitHub Pages 浏览器版本。
- Desktop：Windows、macOS 原生应用。
- Mobile：Android、iOS 原生应用。

跨平台不等于所有平台使用同一套 UI。移动端必须触控优先，桌面端优先键鼠，并为不同屏幕比例、系统安全区和设备性能分别验收。

## 2. 引擎决策

### Godot 首选验证

采用 Godot 4.x + GDScript 进行垂直切片，暂不启动全量迁移，也不同时维护 Godot 和 Unity 两套正式客户端。

理由：
- 2D 场景、动画、TileMap/TileSet 和 Control UI 适合像素风双模式。
- 官方支持导出 Windows、macOS、Android、iOS 和 Web。
- 使用 GDScript，避免 Godot 4 C# 项目无法导出 Web 的限制。
- 开源许可和相对轻量的工作流适合当前项目规模。

风险和约束：
- Web 导出在浏览器线程、加载体积、GPU 和移动端性能方面需要真实设备验证。
- iOS 构建需要 macOS、Xcode、签名证书和 Apple 开发者账号。
- Android/iOS 原生导出、应用商店签名、隐私声明和设备测试是独立工作。
- 云同步、账号、跨设备恢复不是引擎自带能力，后续另行设计。
- 核心项目优先只用 GDScript；C#、GDExtension 或第三方平台插件必须先通过平台矩阵验证。

### Unity 重新评估条件

只有 Godot 垂直切片在以下关键条件失败时，才做 Unity 对照原型：
- 目标 iOS/Android 设备性能或稳定性达不到门槛；
- Web 导出无法满足浏览器试玩目标；
- 必需的 SDK 或平台集成没有可维护方案；
- 项目未来明确需要 Unity 专属生态。

正式采用 Unity 前，重新核对当时官方许可、财务资格门槛、构建支持和维护成本。

## 3. 目标架构

采用多客户端、稳定数据协议、共享规则语义，不尝试让 JavaScript 与 GDScript 直接共享源代码。

- legacy-web/：现有 HTML/CSS/JavaScript 版本，迁移期继续维护。
- godot/：新客户端；卡牌 UI 使用 Control，动作地牢使用 Node2D、物理和动画系统。
- game-data/：跨客户端内容定义，优先采用版本化 JSON。
- assets/：原始美术、音频和字体源文件。
- docs/：数据字典、规则规范、存档协议、平台发布和迁移记录。

规则迁移方式：
1. 将现有 JavaScript 规则整理为 UI 无关的行为规范、输入/输出样例和测试案例。
2. 在 Godot 中用 GDScript 实现相同规则。
3. 对同一组 fixtures 执行双端一致性测试。
4. DOM、localStorage、Godot 节点和平台 API 不得进入规则层。

Godot 模块建议：
- core：基础类型、随机数、事件总线、版本常量。
- data：角色、卡牌、敌人、遗物、地牢房间定义。
- rules：卡牌战斗、路线、奖励、地牢战斗纯规则。
- services：存档、资源、音频、设置。
- controllers：玩法流程编排。
- scenes/card_mode、scenes/dungeon_mode、scenes/shared。
- platform：Web、Windows、macOS、Android、iOS 能力适配。
- tests：规则单测、存档迁移测试、场景集成测试。

## 4. 存档与跨设备策略

现有 Web 存档事实：
- 三个槽位使用 localStorage。
- 主存档 envelope 当前为 version 2；路线结构 routeVersion 为 7。
- 当前活动槽、槽位主数据、备份、奖杯/进阶和开发者配置使用不同键。
- 动作地牢目前仅内存保存，刷新后重置。
- 当前没有账号、云同步或内置导入/导出功能。

新协议至少包含 schema_version、game_version、profile_id/slot_id、card_mode、dungeon_mode、settings、updated_at。

迁移约束：
1. 先实现旧档只读读取器，不修改原始数据。
2. 迁移函数必须纯函数化：旧 payload -> 新 payload。
3. 转换后进行结构和语义校验。
4. 写入临时位置，回读验证成功后再切换为主档。
5. 失败时保留旧档，支持恢复或导出。
6. 保留三个原有槽位语义。
7. 桌面和移动端使用平台本地存档；Web 使用浏览器持久化。
8. 云同步暂不纳入第一阶段，后续必须设计冲突策略、账号安全、隐私政策和备份恢复。

## 5. 输入和 UI 策略

桌面：
- 键盘/鼠标为默认，动作地牢保留 WASD/方向键。
- 手柄支持作为后续增强。

移动：
- 动作地牢提供虚拟摇杆/方向控制、攻击和翻滚按钮。
- 卡牌模式支持触控选牌、点选或拖放出牌，核心操作不能依赖 hover。
- UI 适配安全区、动态分辨率、字号和屏幕方向。
- 按设备性能分层控制粒子、阴影、动画和纹理内存。
- 不得把 PC UI 简单缩小后视为移动端适配完成。

## 6. 阶段与验收门槛

### EQ-MP-00：现状基线（未来重启迁移时）
盘点目录、模块边界、双模式功能、资源、存档键、payload 版本、路线版本和测试覆盖。不得改变玩法和存档。
验收：事实可追溯、文档完整、生产行为无变化。

### EQ-MP-01：Godot 垂直切片（当前暂缓，不执行）
建立 godot/ 空工程并固定引擎版本；用 GDScript 实现一个卡牌战斗回合、一个地牢房间的移动/攻击/碰撞；导出 Web、Windows、macOS、Android，并生成 iOS Xcode 工程；在真实 Android/iOS 设备验证触控与性能。
验收：目标平台均能启动；两个模式的最小流程可玩；无阻断级输入、渲染或存档问题；构建可重复。
决策门：未通过不得进入完整迁移。

### EQ-MP-02：数据与规则契约
定义 JSON schema 和规则 fixtures；为卡牌、英雄、敌人、遗物、路线和房间建立稳定 ID；建立旧 JS 与新 GDScript 规则一致性测试。
验收：关键规则样例结果一致。

### EQ-MP-03：平台与存档底座
实现版本化 envelope、本地存档适配器、备份恢复和旧 Web 存档导入；适配分辨率、输入、音频、暂停和应用生命周期。
验收：旧档迁移成功；失败可回滚；三个槽位隔离；移动端挂起/恢复不丢档。

### EQ-MP-04：卡牌模式迁移
迁移卡牌战斗、路线、事件、遗物、奖励、图鉴和角色；使用 golden fixtures 回归。
验收：主线、奖励、战斗恢复和完整通关通过。

### EQ-MP-05：动作地牢迁移
迁移角色控制、动画、碰撞、房间、敌人 AI、攻击、闪避、奖励和 Boss；实现桌面与触控两套输入。
验收：桌面和移动端均能完成完整地牢流程。

### EQ-MP-06：多平台发行准备
完成 Windows/macOS 安装包、Android AAB/APK、iOS archive/TestFlight/App Store 和 Web 部署；验证隐私、权限、崩溃日志、版本升级和数据迁移。
验收：各平台构建、安装、启动、更新、存档和卸载行为均有记录。

## 7. CI/CD

当前 GitHub Actions 继续负责旧 Web 测试和 Pages 部署。新 Godot workflow 独立运行，按 godot、game-data 和相关资源路径触发：
1. Godot headless 导入、脚本检查和单元测试。
2. Web export smoke build。
3. Windows/macOS 构建。
4. Android 构建（SDK/JDK）。
5. iOS Xcode 工程导出（macOS runner）。
6. 签名和商店发布仅在受控 release workflow 执行。

PR 只验证构建，不发布正式安装包。证书、私钥、token 和签名密码不得进入仓库。

## 8. 当前明确不做

- 不删除现有 HTML 游戏。
- 不一次性重写全部玩法。
- 不同时维护 Godot 和 Unity 两套正式客户端。
- 第一阶段不引入账号、云同步、广告或内购。
- 不引入 Steamworks、Steam Cloud 或 Steam 成就依赖。
- 不以桌面构建成功代替移动端验收。
- 未验证前不批量覆盖现有图片资源。

## 9. 官方参考资料

- Godot 平台能力：https://docs.godotengine.org/en/stable/about/list_of_features.html
- Godot Web 导出：https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html
- Godot iOS 导出：https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_ios.html
- Unity Personal：https://unity.com/products/unity-personal

引擎升级或正式发布前，重新核对对应版本的官方文档和导出模板。
