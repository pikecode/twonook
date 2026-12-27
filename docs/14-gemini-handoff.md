# Gemini 新窗口接手说明

## v2.27.2 开发交接 · 2026-12-27

线上版本为 v2.27.2，业务提交 `ba5d02a`。弱网启动与预加载见 [启动与刷新约定](07-adrs-and-pitfalls.md#adr-19-区分等待和加载失败)。新年主题按北京时间在 1 月 4 日自动结束。见 [节日规则](03-system-architecture.md#v2271-节日规则) 和 [生产发布记录](04-deployment-and-ops.md#v2272-生产发布记录)。四栏已恢复。设备授权与提醒、录音、找回、同步和指标变更见 [架构补充](03-system-architecture.md)。下方是各版本历史快照，不用于判断当前生产版本。

交接整理于 2026-12-23。工作目录为 `/Users/ompeak/work/cloudflare/twonook`，远端为 `pikecode/twonook`，分支为 `main`。整理前已执行 `git fetch origin`，本地与远端一致，工作区干净。以下线上状态来自 12 月 18 日发布验收，本次未重新检查 Cloudflare。

## 当前版本与交付状态

2026-12-23 19:51:10（北京时间）**v2.21 已全量发布并验收通过**。业务提交为 `7ee402e`，Cloudflare 生产版本为 `e4638101-a54e-4348-ba3a-67cf7bb20571`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。落地「防丢账号」大简化——接入 Resend 免费层 6 位邮箱验证码绑定/找回（`src/worker/emailOtp.ts`，零迁移、仅存哈希，通过 `npx wrangler secret put RESEND_API_KEY` 写入密钥后即刻自动亮起）、面向无邮箱小朋友的一键 3 词治愈暗号（`橘猫-热茶-星星`）与清晰区隔「防丢账号」与「进房门锁」；已通过 `npm test`（12/12 单测 + 全量 36 项浏览器回归含 `verifyV221EmailOtpAndKidPassphrase`）与双域名 7 项入口/样式/PWA 资源逐字节核验。

2026-12-23 19:07:00（北京时间）**v2.20 已全量发布并验收通过**。业务提交为 `a95a413`，Cloudflare 生产版本为 `04d6415f-f124-4ab5-9a86-3c185f56d0dd`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。落地全屏烟花与流星雨修复（`SyncBurstOverlay.tsx`）、反 KPI 阶段陪伴里程碑引擎（`src/shared/milestones.ts`，7/30/90 天自然解锁且支持真实相识日 `metDate`）、秘密礼物清单 + 纪念日庆祝/线下交换 + 小事清单盲抽（`GiftWishlistCard.tsx`、`BucketListCard.tsx`、服务端严格脱敏）、爱人问答 36 问 3 阶星光旅程与 `1080×1440` 纪念卡导出（`src/shared/love36.ts`、`Love36Panel.tsx`、`polaroidExport.ts`）；已通过 `npm test`（12/12 单测 + 全量 35 项浏览器回归含 `verifyV220GiftsLove36Milestones`）与双域名 7 项入口/样式/PWA 资源逐字节核验。

2026-12-23 18:10:48（北京时间）**v2.19 已全量发布并验收通过**。业务提交为 `fa384ca`，Cloudflare 生产版本为 `f011b48e-c2f6-4162-981e-28d33c4a1433`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。详见 [16-v2.19-focus-and-retention-plan.md](16-v2.19-focus-and-retention-plan.md)：落地零 PII 功能热度/分氛围/D7 决策看板、慢递信 `.ics` 系统日历提醒、忙碌/暂离小纸船轻喊与价值瞬间钥匙引导；已通过 `npm test`（10/10 单测 + 全量 34 项浏览器回归含 `verifyV219MetricsAndRetention`）与双域名 7 项入口/样式/PWA 资源逐字节核验。

2026-12-23 16:47:13（北京时间）**v2.18 已全量发布并验收通过**。业务提交为 `439b126`，Cloudflare 生产版本为 `57412e83-093e-49b6-a70c-6b66db04a54f`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。落地真实在场 3 档状态（`active` / `idle` / `offline`）、私密「🏡 亲子角落 (`family`)」氛围 + 16 道反说教亲子盲答题 + 亲子 5 连测，以及窗边随陪伴慢慢被点亮的并肩星光小身影；已通过 `npm test`（9/9 单测 + 全量浏览器回归含 `verifyHonestPresenceAndFamily`）与双域名 7 项入口/样式/PWA 资源逐字节核验。

2026-12-23 16:03:07（北京时间）**v2.17 已全量发布并验收通过**。业务提交为 `e40f513`，Cloudflare 生产版本为 `ba5984d4-5878-457e-98ce-354f174dc641`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。落地 3 项《光·遇》灵感窗台微光升级（窗台小纸船/发光信封/签条留痕、双人并肩微光与窗景星光回响、五声风铃合奏）；已通过 `npm test`（含 `verifySkySillPresence`）与 `twonook.com`/`www.twonook.com` 双域名健康检查及 7 项入口/样式/PWA 资源逐字节核验。

2026-12-23 14:30:40（北京时间）**v2.16.1 已全量发布并验收通过**。业务提交为 `9d0e404`，Cloudflare 生产版本为 `6f4a5836-c922-4408-81e4-95943cab066d`（承接 100% 流量，`wrangler.jsonc` 迁移未改动）。包含 `join` 4 位口令限流、走廊/反馈匿名防刷与笔触上限、PNG PWA/iOS 主屏与锁屏封面、`visibilitychange`+`online` 立即重连、`AppErrorBoundary` 错误区分、`audioTracks.ts` 按需拆分与 3 轨 LRU 内存回收、`JoinRoomView`/`SyncBurstOverlay` 懒加载、`sw.js` v3 缓存裁剪、零迁移抽离 `hallwayFeedback.ts`/`roomGames.ts` 以及 `npm run test:unit`（7 项单测）；已通过 `npm run test:upgrade`（32 项回归）与 `twonook.com`/`www.twonook.com` 双域名健康检查及 6 项入口/PWA 资源逐字节核验。

2026-12-23 v2.16 已发布，见 [每日陪伴与和好角落](15-shared-rituals.md)。业务提交为 `1d8604e`，生产版本为 `0fb1a6b4-d550-489f-b42b-f2d99f91eafd`。下面提交表保留此前交付历史，当前状态以新发布记录为准。

应用版本为 v2.15.2，定义在 `src/shared/changelog.ts`。`package.json` 的 0.1.0 不是应用发布版本。

| 范围 | 最近记录 |
| --- | --- |
| 可靠性改造 | `000f5e9`，完成九项修复 |
| 可靠性发布记录 | `c35f3c4` |
| 找回状态补丁 | `c2e0372`，仍使用 v2.15.2 版本号 |
| 整理前远端 main | `a526890`，补丁发布记录 |
| 最后已验证生产部署 | `8e56530c-2ca3-48c0-a9f7-8cb950ea320d`，12 月 18 日承接 100% 流量 |

已完成 Git 提交、推送和 Cloudflare 部署。发布时两个域名的健康检查及入口构建文件比对通过。新窗口必须重新检查实际状态，不能只看应用版本号判断补丁是否生效。

## 产品与用户目标

TwoNook 是「两个人的安静角落」，免下载、免强制注册，分享链接或房号快速进入。面向情侣、朋友、陪伴搭子和初见破冰。移动端优先，保留窗台、一起玩、自律、记忆四个主标签。互动包含环境音、纸条、问答、涂鸦、五子棋、专注、运动、慢递信和共同作品。

用户最关心换设备后用一组个人凭据回到全部房间。主流程使用专属名与个人密码，通行密钥和恢复卡是可选入口。所有承诺限定在已关联且授权仍有效的座位。不要重新要求用户记住每个房间的座位码。

仅有历史列表而没有有效授权的个别房间，仍需要原设备同步或单房补验。四位旧簿数字密码、四位单房座位码和房间口令有不同作用，不能相互替代。

## 文档怎么读

1. 先读根目录 `AGENTS.md`，再读本文件。
2. 读 `docs/00-handoff-context.md` 和 `docs/03-system-architecture.md` 掌握状态与接口。
3. 读 `docs/13-v2.15.2-reliability.md` 了解已实施内容与验收。
4. 涉及发布读 `docs/04-deployment-and-ops.md`，涉及交互读 `docs/06-design-system.md`，涉及架构读 `docs/07-adrs-and-pitfalls.md`，换机器读 `docs/08-new-machine-guide.md`。
5. `docs/09`、`10`、`11`、`12` 是演进与评审记录，其中部分建议已实施。判断当前待办前务必对照代码和 `13`，不能把旧报告的全部问题重新当作未完成事项。

## 已实施的改造

- 关房等待服务端确认。请求失败后只读复查，未确认时保留本地座位并提供重试。确认后才移除本机记录。
- 按首次关闭时间满七天清理，结束页停留不能延长期限。关闭快照后停止长连接与重连，旧版延迟的任务在实例下次唤醒时校正。没有遍历或批量修改线上房间。
- 旧簿中的昵称、房号和成员编号不能签发新令牌。保留有效令牌，以及房间端已有、同簿且未过期的短期回执。旧列表本身不能证明成员归属。
- 作品不再超过 16 张就删除。首屏只传最近 16 张，历史走鉴权游标分页。作品版本变化时重新读取已展开范围，删除等待服务端确认。
- 作品表增加创建时间与 ID 联合索引，没有修改 Wrangler 迁移。
- 心愿写入目标状态和记录版本，过期写入不会覆盖新决定。重试复用请求标识，服务端保留每位成员最近 128 个受支持操作的去重记录。
- HTTP 轮询使用复合版本变化，数字版本不变时也能更新在线状态。
- 统计以 UTC+8 建房日聚合。建房满 20 小时至未满 48 小时的首次回访计一次，当天结束满 48 小时后才进入完整分母。
- 最后一个找回补丁在重新检查时撤下旧报告。失败、冲突、不完整结果与未收录分别判断，并增加「查看已找回的角落」入口。

## 最近故障的上下文

截图曾同时出现「11 个座位已验证」「当前房间未收录」和「暂时无法检查」。代码原因是整体报告、当前房间结果和之后请求的错误同时保留。个人钥匙失败状态也曾被缺少索引误判为未收录。

`c2e0372` 已修复这些判断。共享逻辑位于 `src/shared/personalKey.ts` 的 `personalSeatStatus`，调用点在 `JoinRoomView.tsx` 与 `PersonalKeyModal.tsx`。网络失败不能证明当前房间不在云端。此次没有登录真实账号，也未证明该用户截图里的房间一定在或不在备份中。

用户截图曾包含私密凭据。不要从聊天或本地图片提取它们进行登录，不写入文档、日志、测试或提交。不要让用户清理浏览器本地数据来排查版本问题。

## 工程入口与约束

| 领域 | 主要文件 |
| --- | --- |
| 请求路由 | `src/worker/index.ts` |
| 房间、清理、游戏与 SQLite | `src/worker/NookRoom.ts` |
| 旧簿与个人钥匙 | `src/worker/vault.ts`、`src/worker/personalKey.ts` |
| 协议与状态判断 | `src/shared/protocol.ts`、`personalKey.ts`、`returnWindow.ts` |
| 进房与恢复 | `JoinRoomView.tsx`、`PersonalKeyModal.tsx`、`NookVaultModal.tsx` |
| 实时同步 | `src/web/lib/useNookSocket.ts` |
| 本地及云端记录 | `src/web/lib/storage.ts`、`personalSync.ts` |
| 作品历史 | `PolaroidGalleryWall.tsx` |
| 自动化检查 | `scripts/regression.mjs`、`scripts/personal-key.mjs` |

前端组件路径均在 `src/web/components/`。

- 严禁改删 `wrangler.jsonc` 中现有 NookRoom migrations。新增结构在构造函数中兼容创建。
- 普通浏览器打开房间页面不等待服务端房间查询。动态分享信息只对分享爬虫读取。
- 对方盲答、未解锁信件等隐私必须服务端过滤。
- 弹窗使用 `ModalDialog.tsx`。不要把不稳定的 `onClose` 放入初始化焦点 effect 的依赖。
- 背景音保留合成 WAV 加持久 HTML audio，不改回持续 Web Audio 播放。
- 输入框移动端字号至少 16px，中英文均要检查。
- 禁止打卡惩罚、积分焦虑和枯萎机制，品牌中文统一使用「角落」。
- 密码派生参数的生产兼容问题已处理。改参数前读当前实现及发布记录，避免按旧文档恢复失效设置。密钥只留在受忽略的本地配置或 Cloudflare secrets。

## 验证与发布

本机使用 Node 22，升级测试导入 TypeScript 模块，需要支持该功能的 Node 22.18 或更新版本，并安装 Chrome。

```bash
git status -sb
git fetch origin
git log --oneline HEAD..origin/main
npm run build
npm run test:upgrade
```

先保护未提交内容，再决定是否快进合并。不要覆盖其他窗口正在修改的文件。完整升级回归包含构建与双端类型检查，避免没有代码变化时重复跑相同测试。

上次验证包括真实 v2.10 SQLite 副本升级、多设备恢复、11 个旧角落修复、33 个座位批量关联、关房失败与响应丢失、临时副本六秒到期清理、作品分页增删、心愿重复提交和时间窗口边界。额外 SQLite 检查覆盖 2,000 条含相同时间戳的作品，无重复或遗漏。找回补丁另测未收录后断网、恢复网络后重查。

发布时同步 CHANGELOG、应用内更新说明和交接文档，依次记录 Git 提交、远端 main、Cloudflare 版本与流量，以及线上文件核验。用户要求提交发布时完成整条流程，不要遗漏 Git 推送。线上不执行真实房间删除、改密或关房测试。

## 尚需验证的事项

- 微信和 iOS Safari 真机的弱网、后台重连、锁屏音频与存图。
- 真实用户是否已找回目标房间。用当前错误状态和经授权的诊断判断，不能从总数量推断。
- 持续观察历史分页的请求量和大量作品下的体验。
- 房间服务与视图模块较大，可围绕后续实际需求逐步拆分。
- 过往评估中的主观评分不是用户调研，不能当作真实满意度或留存数据。

## 可以复制给 Gemini 的开场说明

> 你正在接手 TwoNook，项目目录为 /Users/ompeak/work/cloudflare/twonook。请先读 AGENTS.md、docs/14-gemini-handoff.md、docs/00-handoff-context.md、docs/03-system-architecture.md 和 docs/13-v2.15.2-reliability.md。先核对 git status、远端提交和现有代码，不要重做已实施的旧报告事项。当前记录的基线是 v2.15.2 加 c2e0372 找回状态补丁，最后发布记录为 a526890。保留线上房间和浏览器本地座位，遵守产品与工程红线。后续每项任务明确修改、验证及提交发布状态，更新交接文档，使其他模型可以继续接手。读取完毕后用简短中文说明当前状态，按我接下来指定的任务执行。
