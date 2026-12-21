# Ember Quest 2.0 工程基线整改记录

- 更新时间：2026-12-21
- 基线分支：`main`
- 基线提交：`0bc6e86a0cf52010a29328ed2eebeff76f279845`
- 对应整改 PR：[#39](https://github.com/keyinking/ember-quest/pull/39)
- 范围：PC 桌面端；本轮优先处理存档迁移正确性、存储依赖注入、风险文档准确性和 CI 可重复性。

## 1. 基线事实校正

此前 `PROJECT_RISK_REVIEW.md` 中关于 PR #35 尚未合并的描述已经过期。PR #35 已合并到 main，合并提交为 `53985fb4dd8cd7c0cfbc6b3d802a4e61ba2e9a16`。

PR #35 已落地的内容包括：

- 存档槽使用 save service 严格 payload validator。
- 主存档和备份均无效时，重用槽位前归档原始快照。
- 槽位楼层展示复用经过校验的主/备份快照。
- 最终通关通过稳定 run ID、pending completion 标记和重试流程实现幂等恢复。
- PC-only Playwright 默认测试范围。
- Actions 顶层并发不取消正在执行的同 ref 验证。
- 完整浏览器回归和双英雄四幕旅程改为手动触发。

因此，以上项目不得再作为“尚未合并”的风险重复实施；仍需以当前 main 测试和实际代码为准。

## 2. 本轮已确认并修复的问题

### BL-01：严格存档校验器注入晚于旧档迁移

**等级：P1｜修复提交：PR #39**

原初始化顺序先调用 `profileService.migrateLegacy()`，之后才注入 `saveService.isValidPayload`。这会让迁移阶段使用 profile service 的浅层默认校验，允许外层 envelope 和英雄 ID 正常、内部游戏状态却无效的旧存档被复制到新槽位。

修改后顺序：

1. 创建 profile service。
2. 创建 save service。
3. 注入 `saveService.isValidPayload`。
4. 执行旧存档迁移。

新增回归标准：

- envelope 合法但内部 `hp` 为负数的旧存档不得迁移。
- 原始旧存档索引和 payload 必须保留。
- 三个新存档槽保持空闲，不得产生无效新槽快照。

### BL-02：save service 未使用应用注入的 storage adapter

**等级：P2｜修复提交：PR #39**

应用已通过 `windowRef` 注入浏览器对象，但 `createSaveApp` 创建 save service 时未传入 `storage`，导致服务在默认路径读取全局 `window.localStorage`。

修改后显式传入 `storage: window.localStorage`。

新增回归标准：

- save service 使用注入的 storage adapter 读取主存档和备份。
- 即使全局 localStorage 有同名有效快照，注入存储为空时也必须返回无存档。
- 测试断言注入 adapter 实际收到的读取键。

## 3. 当前仍待处理的工程风险

### BL-03：依赖安装不可完全复现

**等级：P2｜状态：已实施，等待 PR 验证与合并**

已在整改分支生成并提交根目录 `package-lock.json`（lockfileVersion 3），由 Node.js 22 / npm 10.9.9 在 GitHub Actions 中真实生成。锁文件生成任务成功，生成提交为 `42afa4e096855352e774c1aa861455914ce88239`。

本次配套修改将 Pages 工作流和完整玩法工作流的安装命令统一为 `npm ci --no-audit --no-fund`，并增加 `npm audit --audit-level=high`。README 同步更新本地安装和依赖更新流程。

最终验收仍要求 PR 的专项测试、质量门禁、依赖审计全部通过，并在合并后确认 main 的 Pages 工作流成功。

验收标准：

- [x] 生成并提交 npm lockfile。
- [x] CI 改用 `npm ci`。
- [x] 保留 npm audit 安全审计。
- [ ] PR 和 main 的最新 CI 全部通过。
- [ ] 本地按 `npm ci` 与 CI 安装保持一致。

### BL-04：main 分支保护状态无法通过当前连接读取

**等级：P1（发布治理）｜状态：待仓库设置核验**

本次 GitHub API 对 branch protection 查询返回 403（集成权限不足），不能据此断言分支保护已启用或未启用。

验收标准：

- 在 GitHub 仓库 Settings 中核实 main ruleset/branch protection。
- 要求通过 PR 合并。
- 将 main 必需的质量门禁设为 required checks。
- 明确管理员紧急绕过规则及记录方式。

### BL-05：组合根仍承担存档 UI 和调试接口职责

**等级：P2｜状态：部分实施，等待专项与回归验证**

第一阶段已将存档槽 DOM 渲染、详情展示及展示层键盘/点击交互迁移至 `src/ui/profile-slots.js`。第二阶段将新建旅途的完整生命周期（槽位校验、角色档案创建、运行状态初始化、首次保存和地图导航）及活动存档恢复迁移到 `profile-controller.js`。`create-game-app.js` 仅注入游戏状态工厂、保存能力和控制器依赖，不再直接编排新旅途流程。全局调试接口、放弃旅途和其他页面事件仍留在组合根，不在本 PR 扩大范围。

验收标准：

- [x] profile UI 渲染迁移到独立 UI 模块。
- [x] profile controller 不直接操作 profile DOM。
- [x] app 组合根通过装配连接 UI 与业务控制器。
- [x] 新建旅途与活动存档恢复由 profile controller 协调。
- [ ] 三槽流程、存档格式和玩家操作路径专项回归通过。
- [ ] 模块边界与关联质量门禁通过。

### BL-06：存档内容 ID 引用校验仍不完整

**等级：P2｜状态：待进一步代码审计**

当前 save service 对卡牌、遗物和药水 ID 的结构校验不等同于目录存在性校验。

下一步需先明确内容目录和迁移策略，再决定未知 ID 是拒绝、降级还是兼容迁移。不能直接在校验层拒绝所有旧版本内容 ID。

### BL-07：默认 E2E 测试仍有调试接口依赖

**等级：P2｜状态：待分阶段治理**

部分 Playwright 测试通过 `window.EmberQuestDebug` 注入状态。该方式适合测试夹具，但不能替代所有真实玩家路径测试。

验收标准：

- 纯规则行为尽量直接测试系统函数。
- 玩家流程使用可见 UI 操作。
- 调试接口只在开发/测试构建暴露，或明确记录其边界。
- 不得因此削弱存档故障注入测试。

### BL-08：应用组合根和 CSS 仍存在维护成本

**等级：P2｜状态：待后续专项审计**

当前 UI 样式由多份样式表按顺序加载，最终计算样式可能受后加载覆盖规则影响。下一轮应以浏览器实际 DOM、计算样式和截图验收为依据，而不是只检查单个 CSS 文件。

## 4. 本轮测试标准与执行记录

| 测试案例 | 预期行为 |
|---|---|
| 深层无效旧档迁移 | 不迁移，不覆盖原始旧档 |
| storage adapter 隔离 | 只读注入的 storage |
| 三槽隔离 | 角色、进度互不串档 |
| 深层损坏归档 | 主存档和备份原始字节均保留 |
| 奖杯幂等恢复 | 同一 run ID 不重复记账 |
| 战斗恢复 | 敌人、回合和活动节点一致 |

PR #39 新增两个专项回归，并把它们加入 `test:data-integrity`。最终是否通过，以 PR #39 最新 head SHA 对应的 GitHub Actions 结果为准。

## 5. CI 和发布基线

当前 main 的最新已查询 push workflow：

- Commit：`0bc6e86a0cf52010a29328ed2eebeff76f279845`
- Run：[#50710549877](https://github.com/keyinking/ember-quest/actions/runs/50710549877)
- 结果：`success`

这证明该 main 提交的既定专项 CI 和 Pages 发布链路成功，不代表本文件所有待处理风险均已解决。

PR #39：

- [查看 PR #39](https://github.com/keyinking/ember-quest/pull/39)
- 验证状态：等待最新 PR workflow 完成。
- 不得在 CI 未通过前合并。

其他开放 PR：

- PR #38：独立动作地牢模式；保持独立验收，不与本次存档基线整改混合。
- PR #18、#19：旧分支方案；重新评估前不得直接合并到当前 main。

## 6. 后续执行顺序

1. 完成 PR #39 的专项和关联回归，修复所有失败。
2. 更新并验证工程风险文档。
3. 生成 lockfile，切换 CI 到 `npm ci`。
4. 核实 main 分支保护和 required checks。
5. 分离 profile UI 与 app 组合根。
6. 完成存档内容 ID 引用校验。
7. 降低 E2E 对全局调试 API 的依赖。
8. 进行 PC 战斗 UI 和全页面计算样式验收。

## 7. 交付约束

每项整改都必须同步维护业务代码和测试，先运行专项测试，再运行关联回归，最后检查最新 PR head 的 CI。CI 成功后才具备合并资格；合并后还要核对 main 新提交和部署结果。

本文件记录的是当前工程基线，不是对尚未执行的工作作完成声明。


**BL-05 第三阶段：存档生命周期职责收敛**

- [x] 继续旅途、重新开始、删除存档均由 `profile-controller.js` 执行业务协调。
- [x] `create-game-app.js` 不再保留上述生命周期操作的转发包装函数，事件直接绑定控制器方法。
- [x] `profile-slots.js` 仅负责存档槽展示与交互呈现，删除操作通过回调交给控制器。
- [x] `profile-service.js` 负责槽位、活动槽与原始存档数据读写，不承担界面行为。
- [ ] 三槽继续、重开、删除及数据隔离专项回归通过 CI。
- [ ] 全项目模块依赖审计通过。
