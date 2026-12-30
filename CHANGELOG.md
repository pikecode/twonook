# Changelog

All notable changes to **TwoNook (`twonook.com`)** are documented in this file.

---

## [v2.29.0] - 2026-12-30（已上线）

- **全球化门面与英文体验原生化（出海首发就绪）**（`index.html`、`public/og-card.svg`、`public/og-card.png`、`public/manifest.webmanifest`、`public/sw.js`、`public/robots.txt`、`public/sitemap.xml`、`src/worker/index.ts`、`src/web/lib/audioEngine.ts`、`src/web/components/WindowsillStage.tsx`、`src/web/components/CatCompanionModal.tsx`、`src/web/components/RoomView.tsx`、`src/web/components/DoodleWallPanel.tsx`、`src/web/components/SelfCarrySeatCard.tsx`）：
  - 全站默认 Meta/OG/Twitter Card、PWA `manifest.webmanifest`、SW 默认通知标题与 `1200×630` 分享封面图全面升级为地道英文编辑风（`"TwoNook — A quiet second room for two, beyond chat."`），并在首帧启动脚本中为中文浏览器保持零闪烁中文显示；新增 `robots.txt` 与 `sitemap.xml`；
  - `/r/:roomId` 动态 OG 注入升级为智能中英双语（按房主昵称是否含中文、UA 与 `Accept-Language` 自动选择英文或中文预览卡片）；
  - 修复英文模式下默认小猫名显示为中文「年糕」的问题（自动展示为 `Mochi`）、修复钉子板五子棋奖杯文案硬编码中文、锁屏音频署名统一为 `TwoNook`、清理英文跨浏览器提示中的 `WeChat` 字样。

## [v2.28.1] - 2026-12-30（已上线）

- **五子棋空盘自由开局（取消第 2 局/重开后锁定特定先手）**（`src/worker/NookRoom.ts`、`src/web/lib/useNookSocket.ts`、`src/web/components/GomokuPanel.tsx`）：
  - 空棋盘（`moveCount === 0`）无论第几局均不锁死先手，两位成员随时谁先点棋盘谁就自动执青玉先手、另一方接暖陶后手，落完第 1 子再严格一人一步交替；
  - 空盘时两张玩家卡片改为温和中性提示「随时可先落子」，不再提前标成「等待对方落子」，胜负横幅按钮文案简化为「再来一局」。

## [v2.28.0] - 2026-12-30（已上线）

- **四层「彻底解决回不到原座位」全链路升级**（`src/shared/seatDevices.ts`、`src/shared/protocol.ts`、`src/worker/index.ts`、`src/worker/NookRoom.ts`、`src/web/components/SelfCarrySeatCard.tsx`、`src/web/components/JoinRoomView.tsx`、`src/web/components/RoomView.tsx`、`src/web/components/RoomModals.tsx`、`src/web/components/InviteShareModal.tsx`、`index.html`）：
  - **多设备 / 多环境共存（根除微信 ↔ Safari 互踢死循环）**：新增 `seat_devices:${memberId}` 零迁移多端信任列表（单座位支持最多 6 个环境共存，超限按最旧淘汰并关闭对应 WS），通过回座链接、敲门放行或跨端直达认主时不再踢掉原浏览器；「设置 → 我的与外观」新增当前已记住环境计数与一键「退出其他设备」（`POST /api/rooms/:id/seat-devices/revoke-others`），4 位应急座位码找回仍保留强制踢旧设备安全策略；
  - **反向一键「敲门请房内 TA 放我回座」**：满员页顶部新增免记密码/免记座位码的敲门卡片（`POST /api/rooms/:id/knock-request|poll|decide`，含防骚扰频控、不泄露任何房内隐私），房内成员顶部实时响铃收到含设备提示与附言的放行条，点一下「同意放行」外面即 1 秒自动滑回原座位；
  - **本人跨浏览器 5 分钟专属直达接力**：房内「分享」与「设置 → 我的与外观」新增「把我的座位带去别的浏览器」（`POST /api/rooms/:id/carry-create|accept` + `#carry=...` 地址栏即刻抹除），粘贴到 Safari / 微信 / 电脑 0 点击自动入座且原浏览器保持登录；
  - **个人钥匙静默 0 点击回座**：本浏览器已登录个人钥匙时，打开任意 `/r/:roomId` 自动后台静默核验并直接进房，不再被满员页拦截；补齐单元与双端 E2E 回归验证。

## [v2.27.11] - 2026-12-30（已上线）

- **修复五子棋中途可单方面随意清盘重开 Bug，升级为服务端强校验的双方同意制**（`src/shared/gomoku.ts`、`src/shared/protocol.ts`、`src/worker/NookRoom.ts`、`src/web/lib/useNookSocket.ts`、`src/web/components/GomokuPanel.tsx`、`src/web/components/DoodleWallPanel.tsx`、`src/web/components/RoomView.tsx`、`src/web/components/NextActionBanner.tsx`）：
  - 提取前后端共用规则 `canDirectResetGomoku` / `resolveGomokuReset`：仅在已分胜负/平局、空棋盘、房内仅 1 人或先手刚落第 1 子时允许直接重开；双人进行中任何单方面 `gomoku_reset` 只写入 `resetProposal` 而不清盘，且发起方无法自审通过；
  - 发起方在棋盘上方看到等待横幅并可「取消申请」；对方实时收到红点/顶部行动提示与确认横幅，可选择「同意重开」（清盘并换手）或「继续下完」（取消申请、保持棋局）；任意一方继续落子亦自动取消挂起的重开申请；
  - 补齐单元测试与双人浏览器 E2E 用例 `verifyGomokuMutualResetFlow`。

## [v2.27.10] - 2026-12-29（已上线）

- **「一起玩」视觉层级与桌面感精修**（`src/web/components/RoomView.tsx`、`src/web/components/SyncQuizPanel.tsx`、`src/web/components/BlindPromptPanel.tsx`）：
  - 将顶部容易在 `390px` 手机上截断的 6 项横滑胶囊重构为统一圆角托盘内的 **3 列全露出轻网格**（桌面端保持单行），消除五子棋/自由画板被藏在屏外的横滑盲区；
  - 删除 `SyncQuizPanel` 底部重复渲染的第二份「已保存的 5 连测记录」冗余卡片，并将「往期 5 连测战报」默认收成 1 行轻折叠条，把视觉焦点还给当前对局主卡；
  - 将 `BlindPromptPanel` 上方零散悬浮的题库切换与「自己出题」按钮合并为一条统一的柔和工具条。

## [v2.27.9] - 2026-12-29（已上线）

- **窗外声音轻量化改版 + 自愿加入共听（Opt-in）**（`src/web/components/RoomView.tsx`、`src/web/components/QuietPresencePanel.tsx`）：
  - 彻底改为「默认静音、自愿加入」：进入房间或对方点亮声音时不再自动在本机外放、不再抢断用户其他媒体；仅以单行温柔提示展示「TA 正在听 · 本机保持静音不打扰」+「一起听」按钮；
  - 默认音量下调为柔和 `45%` 并持久化至 `localStorage`（`twonook:sound-vol:v1`）；明确区分「仅自己静音」（只停本机，不关对方）与展开面板中的「关闭窗台声音」；
  - 平时未播放声音时，紧凑氛围条退居「指尖微碰」与「角落留言条」下方，大幅减轻首屏视觉负担。

## [v2.27.8] - 2026-12-29（已上线）

- **修复长期陪伴 5 连测反复推破冰题与重复抽题 + 新增 3 套老熟人题库**（`src/shared/quizzes.ts`、`src/worker/NookRoom.ts`、`src/web/components/SyncQuizPanel.tsx`）：
  - 新增 `isQuizPackEligibleForVibe` / `eligibleQuizPacksForVibe`：非「初见破冰」氛围不再将 `icebreaker_quiz` 纳入自动推荐与随机盲抽池，非「亲子角落」同理过滤 `family_sync`（折叠列表底部仍保留手动浏览入口）；
  - 改用永久 `seenQuizQuestionIds` 判定题包是否已探索（彻底消除 `quizHistory` 达 36 条上限后误重推破冰包的缺陷），全部探索完后不再兜底回退到 `packs[0]`，而是进入带冷却期的智能轮换盲抽（排除最近几局刚答过的题，防止连局撞题）；
  - 新增 3 套长期陪伴 5 连测题包（🏠「老熟人生活细节」、🌤️「情绪与和好节奏」、🗺️「未来小约定」，共 +15 道全新双语题）。

## [v2.27.7] - 2026-12-29（已上线）

- **回座链接升级 7 天有效 + 可选发起人进房前二次同意把关**（`src/shared/protocol.ts`、`src/worker/index.ts`、`src/worker/NookRoom.ts`、`src/web/components/PartnerRejoinInviteCard.tsx`、`src/web/components/RoomView.tsx`、`src/web/components/JoinRoomView.tsx`）：
  - 将一次性回座链接有效期从 15 分钟升级为 **7 天**（依然单次消费、随时可撤销/重发覆盖）；
  - 新增可选「进房前需我点同意」二次认证模式（新增 `/api/rooms/:id/rejoin-decide` 仅限发起人审批）：开启后申请方提交回座请求进入等待页且无法查看任何房内数据，发起人在房内顶部实时收到含设备提示的审批条，点「同意回座」后申请方自动无刷新进房（同步旋转旧凭据），点「拒绝并撤销」立即拦截并作废链接。

## [v2.27.6] - 2026-12-29（已上线）

- **带 TA 回座 · 15 分钟一次性回座链接**（`src/shared/protocol.ts`、`src/worker/index.ts`、`src/worker/NookRoom.ts`、`src/web/components/PartnerRejoinInviteCard.tsx`、`src/web/components/InviteShareModal.tsx`、`src/web/components/RoomModals.tsx`、`src/web/components/RoomView.tsx`、`src/web/components/JoinRoomView.tsx`）：
  - 满 2 人角落中，房内已验证的任一方可在「分享」或「设置 → 本角落与分享」一键为对方生成 128-bit 一次性回座链接（`#rejoin=...` 不走服务端日志、仅存 SHA-256 哈希于房内 KV、15 分钟有效、单次消费、随时可撤销、零表迁移）；
  - 对方点开链接后自动抹除地址栏 hash 并展示双向认可确认页，确认后无需 4 位座位码或口令即可回到原 `memberId`，旧设备/误占会话自动通过 `issueToken` 断开失效，房内发起方同步收到风铃与到访提示，发起方自己误点链接自动防自顶；
  - 满员与自主验证页同步补充「让房内 TA 点分享发 15 分钟回座链接」温柔引导。

## [v2.27.5] - 2026-12-29（已上线）

- **角落关系升级仪式与时光里程碑**（`src/shared/protocol.ts`、`src/worker/NookRoom.ts`、`src/web/components/RoomView.tsx`、`src/web/components/MemoryTimeline.tsx`）：
  - 在 `update_room_settings` 实际切换关系氛围时，服务端将 `{ id, fromVibe, toVibe, byId, byName, at }` 持久化至房内 KV `vibe_history`（保留最近 12 条，同氛围重复提交幂等去重，零表迁移）；
  - 双端实时响起柔和风铃与轻震动并展示顶栏升级提示（区分从「初见破冰」毕业升级与日常氛围切换，也区分本人操作与对方开启）；
  - 「记忆 · 我们的时光」自动记录每次关系升级里程碑，同时导出纪念卡片使用不含昵称的隐私安全文案。

## [v2.27.4] - 2026-12-29（已上线）

- **彻底根除发版后旧哈希静态资源被缓存投毒的问题**：将 `wrangler.jsonc` 的 `not_found_handling` 调整为 `"none"`（不改 DO 迁移），在 `src/worker/index.ts` 中对缺失/已下线的 `/assets/*` 明确返回 `404 + Cache-Control: no-store`（彻底阻止此前 `single-page-application` + `/assets/* immutable` 规则把缺失旧 JS 包装成 `200 text/html` 并被边缘/浏览器缓存 1 年的线上致命隐患），同时保持有效静态资源零 Worker 费用直出及 `/admin/feedback` 等 SPA 路由正常返回 `no-store` HTML。
- **全链路加载稳定性加固**：新增 `lazyWithRetry` 对动态路由与分包瞬态失败自动原地重试 2 次；失败/慢网重试默认保留已缓存不可变静态资源；`public/sw.js`（v6）为 `/assets/*` 增加 10 秒超时与自动重试；`useNookSocket` 与 `index.html` 预加载补齐 10 秒超时、自动退避重连及 `pollInFlight` 并发锁防请求堆积；`src/worker/index.ts` 修复桌面/iPad 微信动态 OG 误判并为 OG DO 查询加 1.5 秒熔断、为 `/api/rooms/status` 单房 DO 查询加 4 秒超时；首页建房、亮灯走廊与找回座位补齐请求超时防按钮卡死。
- **窗台留声机 & 此刻的窗外轻联动**：在「角落留言条」收起条与展开标题栏新增留声机/此刻的窗外快捷图标（零挤占手机输入宽度）；房内顶部 `NextActionBanner`、窗台 Tab 红点与成员鉴权版 `/internal/meta`（首页多角落列表及切换器）统一感知未听语音与未看窗外新照，公开接口严格脱敏。

## [v2.27.3] - 2026-12-29（已上线）

- **首屏与进房极致瘦身**：将 `APP_VERSION` 独立至 `src/shared/version.ts`、懒加载 `ChangelogModal` 与 `NudgeStageOverlay`、进房按需动态加载 `polaroidExport` 并解除其对全量盲答题库的静态依赖；首屏入口 `index-*.js` 从 `99.28 kB`（`43.52 kB gzip`）降至 `42.37 kB`（`16.87 kB gzip`），进房关键路径净减约 `165 kB` 原始 JS。
- **后端性能与安全加固**：`NookRoom` 新增实例级 KV 读缓存与双人广播共享快照基座；拆出 `roomMedia.ts`（零停机新增 `sill_media.data_blob BLOB` 二进制存储，兼容读取旧 `data_b64`）与 `roomVault.ts`；补齐全局安全响应头、接口请求体 `413` 上限、推送目标地址防护及 Web Push / Resend 外发超时；`SillPhotoModal` 增加弱网失败重试入口；前端抽出 `React.memo` 化的 `WindowsillBackdrop`、`RoomBottomDock` 与 `RoomClosedScreen`。

## [v2.27.2] - 2026-12-27（已上线）

- 慢网启动超过 6.5 秒时保留下载，显示等待和重试提示。首页、房间和入座组件等待过久时提供重试，房间页也可返回首页。
- 后台预加载失败不再刷新当前页。入口脚本失效只自动重试一次，手动刷新保留当前路径和本机座位。

## [v2.27.1] - 2026-12-27（已上线）

- 按北京时间切换节日。12 月 26 日起窗台挂上新年彩旗，1 月 4 日回到日常。已关闭装扮的角落保持关闭。
- 新增双人烟花与流星入口、新年默契 5 连测、5 张新年小纸条和 4 个猜画词。换季后收起限定装扮、配饰、音乐和新出题入口，保留进行中的回合与历史作品。

## [v2.27] - 2026-12-27（已上线）

- 等待录音权限时可取消。关闭弹窗后释放迟到的媒体流。按设备和端点核对离屏提醒，撤销设备同步清理，锁屏提示隐藏姓名和正文。
- 恢复自律与记忆中的开心罐，增加今日在线约数和首屏开签邀请。统一找回入口、保留期限与查版本失败提示。
- 心跳按复合版本刷新，减少重复快照。按建房氛围和完整观察窗口展示回访样本，单列运动、专注、饮食、清单、和好与双人回应。
- [改造与验收记录](docs/18-v2.27-implementation.md)。存量提醒需要按设备重新确认，原角落与历史作品保留。

## [v2.26.5] - 2026-12-26（已上线）

- **黑胶留声机录音交互与归属反馈精修**（`src/web/components/SillVoiceModal.tsx`、`src/web/components/WindowsillStage.tsx`）：
  - 录音中新增 Web Audio `AnalyserNode` 驱动的 16 柱实时声波跳动、脉冲红点、15 秒线性进度条及顶部黑胶旋转刻录反馈，彻底消除「不确定有没有在录」的迷茫；
  - 录完后替换生硬原生 `<audio controls>` 为手工定制「试听这段录音」进度条；上传成功后自动平滑滚回顶部唱盘、展示「已放到窗台留声机」确认卡并高亮「刚录好」标签；窗台底部快捷入口同步高亮显示「N 段 · 去听」，关掉弹窗也能一眼找到。

## [v2.26.4] - 2026-12-26（已上线）

- **修复 iPhone 浏览器已允许麦克风仍无法录音**（`src/web/lib/audioEngine.ts`、`src/web/components/SillVoiceModal.tsx`、`src/web/lib/mediaPermissions.ts`、`src/worker/NookRoom.ts`）：
  - `audioEngine` 新增 `setRecordingMode(active)`：录音时将 iOS `navigator.audioSession.type` 从输出专用 `playback` 临时切换为 `play-and-record` 并暂停背景 `<audio>`，录完自动恢复，彻底消除 iOS 17+ 听过白噪音/微碰音效后无法调起麦克风的问题；
  - `SillVoiceModal` 将 `getUserMedia` 与 `MediaRecorder` 初始化拆分捕获，对 `MediaRecorder` 增加 3 级兼容回退（兼容 iOS `audio/mp4`），报错附带精确系统错误码并在引导卡提供「刷新当前页使权限生效」按钮；`mediaPermissions.ts` 新增 `ios_other_browser`（iPhone Chrome/Edge/夸克等）专属指引，`NookRoom.ts` 补充兼容 `audio/m4a` 与 `audio/wav`。

## [v2.26.3] - 2026-12-26（已上线）

- **修复跨版切换瞬间懒加载 `e.LandingView` 报错并升级全站强刷穿透缓存**（`src/web/main.tsx`、`src/web/lib/appUpdate.ts`）：
  - 修复 `vite:preloadError` 在 15 秒节流期内仍调用 `event.preventDefault()` 导致 Vite 将失败分包吞为 `undefined`、进而触发 `TypeError: undefined is not an object (evaluating 'e.LandingView')` 的缺陷；
  - 将 `reloadFreshPage`、`reloadToLatestVersion` 与错误边界「重新加载页面 / 返回首页」统一升级为等待静态缓存清理 + SW 更新（1.2s 超时兜底）后带 `?_r=` 穿透 iOS Safari 磁盘缓存刷新（绝不触碰 `localStorage`）。

## [v2.26.2] - 2026-12-26（已上线）

- **紧急修复 iOS 主屏 PWA 退出重进卡在「正在点亮」**（`public/sw.js`、`public/_headers`、`index.html`、`src/web/main.tsx`）：
  - `sw.js` 升至 `twonook-static-v5`，移除 `req.mode === 'navigate'` 拦截（彻底消除 iOS Safari Standalone PWA 拦截导航导致的旧 HTML 缓存死锁，同时完整保留 `push` / `notificationclick` 离屏推送）；
  - `public/_headers` 为 `/`、`/index.html`、`/r/*` 与 `/sw.js` 设置 `Cache-Control: no-cache, no-store, must-revalidate`；
  - `index.html` 内置 6.5 秒启动看门狗与自救重载按钮（检测到入口脚本未挂载时自动清 SW 缓存并带 `?_r=` 刷新，绝不清空 `localStorage`）。

## [v2.26.1] - 2026-12-26（已上线）

- **主屏 PWA 自动检测新版与手动刷新入口**（`src/worker/index.ts`、`src/web/lib/appUpdate.ts`、`src/web/App.tsx`、`RoomModals.tsx`、`ChangelogModal.tsx`）：
  - `/api/health` 附带 `version: APP_VERSION`（`Cache-Control: no-store`），前端切回前台时节流（10 分钟）静默比对版本并触发 SW 更新，有新版时顶部温柔展示「立即更新 / 稍后」提示条；
  - 房间设置页与「最近更新」弹窗均内置「检查更新」与一键「刷新页面」按钮，彻底解决 iPhone 主屏独立 PWA 无地址栏无法刷新的痛点。

## [v2.26] - 2026-12-26（已上线）

- **零成本标准 Web Push 离屏温柔提醒（RFC 8291 `aes128gcm` + RFC 8292 VAPID，零迁移）**（`src/worker/webPush.ts`、`src/worker/index.ts`、`src/worker/NookRoom.ts`、`public/sw.js`、`src/web/lib/webPushClient.ts`、`RoomModals.tsx`）：
  - 纯 Web Crypto API 实现标准 `aes128gcm` 负载加密与 VAPID ES256 签发（通过真实接收方 P-256 密钥加解密往返单测与 JWT 验签），无需任何第三方收费推送 SDK；配置 `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` secret 后自动激活，未配置时前端平滑隐藏；
  - 新增 `GET /api/push/config` 与严格 `X-Seat-Token` 鉴权的 `POST /api/rooms/:id/push/{subscribe,unsubscribe}`（每人最多 3 台设备，404/410 失效订阅自动清理）；仅向当前离线或 `idle` 的对方发送脱敏温柔提醒（留言纸条、微碰、黑胶留声、窗外实景照、书信、今晚小事、默契揭晓，25 秒防抖、绝不泄露私密正文、绝不发打卡催促）；
  - `sw.js`（v4）新增 `push` 与 `notificationclick` 处理（弹窗通知、更新桌面角标、点击聚焦或直达对应 `/r/:roomId`）及彻底断网时的暖米白离线提示页。
- **PWA 体验全面收口**（`public/manifest.webmanifest`、`src/web/lib/pwaInstall.ts`、`src/web/main.tsx`、`RoomView.tsx`、`RoomModals.tsx`）：
  - 启动首帧全局捕获 `beforeinstallprompt`，在房间设置页提供「放到手机桌面」与「离屏温柔提醒」常驻入口，按微信 iOS/安卓、iOS Safari 与桌面浏览器给出专属指引，并规范 `manifest.webmanifest` `id`/`scope` 与拆分 `any`/`maskable` 图标声明。

## [v2.25.1] - 2026-12-26（已上线）

- **录音与拍照权限分设备精准引导 & 零死胡同兜底**（`src/web/lib/mediaPermissions.ts`、`SillVoiceModal.tsx`、`SillPhotoModal.tsx`）：
  - 黑胶留声机打开时静默探测 `navigator.permissions` 麦克风状态，并在 `NotAllowedError` / `NotFoundError` / `NotReadableError` / 不支持录音时自动区分原因，按微信（iPhone/安卓）、iOS Safari、安卓浏览器、Mac Safari 与桌面浏览器呈现专属 2 步设置路径、一键「重新检测并录音」、微信一键复制链接去浏览器打开，以及「导入手机短语音（≤180KB）」兜底入口；
  - 「此刻的窗外」实景拍立得拆分为「直接拍一张（`capture="environment"`）」与「从相册选一张（系统沙箱零相机权限）」双入口，并附分设备相机/相册权限求助指引。

## [v2.25] - 2026-12-26（已上线）

- **窗台真实温度：15 秒黑胶留声机 × 此刻窗外实景拍立得（零迁移、严格成员鉴权）**（`NookRoom.ts`、`worker/index.ts`、`SillVoiceModal.tsx`、`SillPhotoModal.tsx`、`WindowsillStage.tsx`）：
  - `NookRoom.ts` 零停机热迁移新增 `sill_media` 表，新增鉴权接口 `POST /api/rooms/:id/media/{voice,photo}` 与 `GET/DELETE /api/rooms/:id/media/:mediaId`（严格校验本房 `X-Seat-Token`，快照仅传轻量元数据零膨胀，前端 `fetch` 带头转 `ObjectURL` 绝不在 URL 泄露令牌）；
  - 窗台左侧「迷你黑胶唱机」与右侧「拍立得相框」取消后期解锁门槛第 1 天即活，并配 1 行极轻快捷入口：支持录制 ≤15 秒真实语音（保留最新 3 张、播放自动压低背景音并回显「TA 已听过」）与客户端 Canvas 压缩 4:3 实景拍立得（保留最新 4 张、支持点赞与本人两步撤下）。
- **雨夜雾窗物理同屏触感**（`WindowsillStage.tsx`、`RoomView.tsx`、`useNookSocket.ts`、`NookRoom.ts`）：
  - 新增纯内存瞬态广播协议 `fog_touch` / `fog_stroke`（零 SQLite 写放大）；窗台顶部新增「雾窗」开关，玻璃浮起 SVG `<mask>` 水雾层，支持指尖实时哈气划字（22 秒自然重新起雾）与双人指尖光点贴合时的暖光共鸣、微震与五声轻铃。
- **「今晚交换一件小事」每日真实情绪交付**（`src/shared/dailyExchange.ts`、`DailyExchangeCard.tsx`、`NookRoom.ts`、`RoomView.tsx`）：
  - 内置 14 道全关系友好的双语日常温柔引子与 5 枚心情标签（零打卡、零连续天数压力），服务端在双锁前严格脱敏对方正文，双方提交后同步温柔拆封并支持暖心回应与往期夜晚回看。

## [v2.24] - 2026-12-25（已上线）

- **黄金 3-Tab 精品化大减法（零迁移、老数据 100% 保留）**（`RoomView.tsx`、`NextActionBanner.tsx`、`QuietPresencePanel.tsx`、`WindowsillStage.tsx`、`DailyFortuneCard.tsx`）：
  - 移除独立「自律」主 Tab（隐藏 `WellnessCompanionCard` 运动饮食入口），将 `FocusTimerCard` 作为轻巧折叠条归位至窗台「同听窗外声音」卡片内（专注进行中自动展开），底部导航收口为更舒展的 `窗台 / 一起玩 / 记忆` 3-Tab；
  - 窗台隐藏未对齐视觉风格的 `CareCorner`、环境音收敛回 8 条纯治愈白噪音（隐去 2 条运动节拍）、心情收敛为 5 项轻情绪（兼容老房已有状态）、`DailyFortuneCard` 默认收为单行轻条（收到邀请或点击挂签自动展开）；
  - 「一起玩」默认呈现 5 项通用精品玩法（`36 问` 仅对 `couple` 或已有数据房间显形）；「记忆」重排为画册顺序（`窗台书信 → 拍立得纪念墙 → 我们的时光 → 小事清单`），`GiftWishlistCard` 仅对已有数据或相伴满 7 天情侣自然浮现。
- **首页纯净收口 × 单人零门槛初体验**（`LandingView.tsx`、`LandingWindowsillHero.tsx`）：
  - 首页隐藏公开亮灯走廊（`HallwaySection`），氛围胶囊精简为 4 种核心（`自由角落 / 情侣日常 / 闺蜜死党 / 初见破冰`，`study`/`family` 仍保留在房内设置切换），并重写 3 列文案去除运动/自律字眼；
  - 首屏活窗台新增「点击打盹小猫（呼噜声 + 暖心气泡）」与右上角「✨ 放烟花」全屏试玩预览，让单人访客无需填表建房即可在 5 秒内感受到产品灵魂。

## [v2.23.1] - 2026-12-24（已上线）

- **圣诞限定「送个苹果 × 两人一起分吃平安果」**（`src/shared/protocol.ts`、`src/shared/i18n.ts`、`src/worker/NookRoom.ts`、`NudgeAnimations.tsx`、`QuietPresencePanel.tsx`、`WindowsillStage.tsx`、`RoomView.tsx`）：
  - 开启圣诞装扮（12 月默认开启）时，全关系 6 种氛围的指尖微碰栏第一位自动替换为手绘「🍎 送个苹果」；
  - 发出后在圣诞窗台小圣诞树旁摆上可点击的平安果：先点的人咬下第一口（苹果显示可爱缺口），另一半留给对方，双方都点过后触发「一起分吃完了这颗平安果」温柔庆祝。

## [v2.23] - 2026-12-24（已上线）

- **生活轻报备状态标签**（`src/shared/protocol.ts`、`src/shared/i18n.ts`、`src/worker/NookRoom.ts`、`WindowsillStage.tsx`）：
  - 零 SQLite 迁移扩充 `MoodId`，新增 `home`（🏠 刚到家）、`commuting`（🚇 在路上）、`low_battery`（🪫 快没电了）、`resting`（🌙 准备睡了）4 项全关系友好生活状态，移动端升级为 2 列舒适触控网格。
- **纪念日推门自动惊喜 + 纪念卡导出 + 系统日历提醒**（`RoomView.tsx`、`polaroidExport.ts`、`calendarExport.ts`、`GiftWishlistCard.tsx`）：
  - `todayCelebrations` 命中当天且两人已入座时，推门延迟 850ms 自动绽放一轮全屏烟花庆祝（按日去重，仅首次自动触发）；
  - 新增 `generateAnniversaryPolaroid()` 导出 `1080×1440` 3:4《角落特别纪念日》拍立得；
  - 新增 `buildAnniversaryIcsContent()` / `downloadAnniversaryIcs()`，在「记忆」Tab 的纪念日卡片与即将到来提示条提供一键写入系统日历（支持年度循环 `RRULE:FREQ=YEARLY` 与直达角落链接）。
- **「我们的时光」双人志分类筛选 & 桌外直达体验**（`MemoryTimeline.tsx`、`src/web/lib/pwaInstall.ts`、`RoomView.tsx`）：
  - `MemoryTimeline` 新增 `全部 / 书信 / 画与棋 / 默契` 分类筛选，并补齐 `memories-capsule` 锚点平滑跳转；
  - 新增 `pwaInstall.ts`（`beforeinstallprompt` + iOS Safari 2 步引导 + `navigator.setAppBadge` 桌面角标），在房间产生共同记忆后于「记忆」Tab 底部安静露出可关闭的「把角落放到手机桌面」卡片。

## [v2.22] - 2026-12-24（已上线）

- **窗台书信 · 来回通信与回信功能**（`src/shared/capsule.ts`、`src/shared/protocol.ts`、`src/worker/NookRoom.ts`、`TimeCapsuleCard.tsx`、`NextActionBanner.tsx`、`RoomView.tsx`、`MemoryTimeline.tsx`）：
  - **收到信后可来回回信（书信往来串）**：信件到达/拆封后，收信方可直接点击「写一封回信」在同一封书信下续写回信（每组书信最多 30 封往来，带「回信 #1 / 致 XXX / 邮戳时间」信笺排版与虚线邮路串联），支持本人两步确认撤回；
  - **支持即刻寄达 + 慢递回信双节奏**：新写书信新增「即刻寄出」与原有「明天 / 3 天后 / 7 天后 / 30 天后」慢递并存；回信同样支持「即刻寄达」或慢递（1 小时 / 明天 / 3 天 / 7 天后），未到期的慢递回信由服务端 `NookRoom.ts` 严格脱敏，对方仅见「正在路上」火漆提示与倒计时，零内容泄露；
  - **真实邮筒级来回提醒**：抽离共享 `src/shared/capsule.ts`，窗台发光火漆信封、首页/切换器待跟进状态、记忆 Tab 红点与 `NextActionBanner` 随来信与回信自动在双方之间交替点亮（回复后自动熄灭，对方回信后再次亮起），零 `wrangler.jsonc` 迁移改动。
- **自动化验证**：`tests/unit.test.mjs` 新增书信来回状态单测；`scripts/regression.mjs` 新增 `verifyLetterCorrespondenceReply`（覆盖即刻寄信、390×844 手机端回信 UI、来回提醒切换、慢递回信服务端脱敏、权限隔离撤回与未拆封信拦截提前回信）。

## [v2.21] - 2026-12-23（已上线）

- **邮箱 6 位验证码防丢账号（Resend 免费层，零依赖纯 `fetch`）**（`src/worker/emailOtp.ts`、`src/worker/personalKey.ts`、`src/worker/NookRoom.ts`、`src/worker/index.ts`、`src/shared/personalKey.ts`）：
  - 复用 `NookRoom` DO 零迁移新增 `__key_email_<sha256>` 索引，仅存邮箱哈希与 10 分钟一次性加盐 OTP 哈希（零明文邮箱存库），内置 55 秒发信冷却、每小时上限 5 次与 5 次输错锁 15 分钟防爆破保护；
  - 新增 `GET /api/key/capabilities`、`POST /api/key/email-send`、`POST /api/key/email-verify`，支持邮箱一键开启防丢备份、给已有暗号账号补绑邮箱，以及换手机收 6 位码一键找回全部角落；
  - 未配置 `RESEND_API_KEY` 时平滑降级展示「无邮箱 · 暗号」，配置后无需改代码即刻自动亮起「邮箱 6 位验证码」作为默认首选。
- **小朋友 / 无邮箱友好：3 词治愈暗号与心智大简化**（`PersonalKeyModal.tsx`、`RoomModals.tsx`、`src/shared/personalKey.ts`）：
  - 内置 `generateCozyPassphrase` 一键生成中英文 3 词治愈暗号（如 `橘猫-热茶-星星` / `sunny-cat-star`），口令长度门槛从 12 位优化为更易记的 8 位以上（仍严格拦截纯数字、弱口令与同专属名）；
  - 设置页清晰区分「防丢账号（仅自己用）」与「进房门锁（需告诉对方）」，彻底缓解用户混淆；所有旧版 4–6 位数字 PIN、旧角落簿、Passkey 与单房座位码 100% 无损兼容。

## [v2.20] - 2026-12-23（已上线）

- **全屏烟花与流星雨特效修复**（`SyncBurstOverlay.tsx`）：
  - 将烟花爆点分布扩展至全屏中段多波次绽放、流星雨覆盖全屏 8 档纵深并补齐窗口 resize 监听与柔和暮色半透明底幕，彻底解决此前仅贴顶渲染且浅色模式下不易察觉的问题，达到与初雪同等的全屏沉浸惊喜。
- **反 KPI 阶段陪伴里程碑引擎**（`milestones.ts`、`protocol.ts`、`NookRoom.ts`）：
  - 核心玩法 Day 1 全开放，按真实相伴天数（支持设置 `metDate` 真实相识日或默认建房日，只增不减、零断签惩罚）在 **7 天 / 30 天 / 90 天** 逐步解锁「秘密礼物清单 & 小事清单盲抽」、「纪念日见面交换礼物仪式 & 36 问第三阶」、「三月长情徽章」；老情侣填入真实相识日即刻点亮对应阶段。
- **秘密礼物清单 + 纪念日庆祝与线下交换 + 小事清单盲抽**（`GiftWishlistCard.tsx`、`BucketListCard.tsx`、`NookRoom.ts`、`RoomView.tsx`）：
  - 双方私密写下礼物心愿（`buildSnapshotFor` 服务端严格脱敏，未盲抽/未揭晓前对对方不返回 `title`/`note`）；
  - 勾掉一条「一起想做的小事清单」后，可一键从对方保密清单中随机盲抽 1 份礼物（每条小事限抽 1 份，其余仍保持严格保密）；
  - 自动推算相识满 1 个月（30 天）、100 天、周年及自定义生日/情人节，当天在窗台顶部呈现庆祝条（一键放全屏烟花 + 跳转交换礼物），支持线下见面时两人同时确认开启「见面交换礼物揭晓仪式」并记录已交换。
- **爱人问答 36 问（3 阶星光旅程 + 纪念卡导出）**（`love36.ts`、`Love36Panel.tsx`、`polaroidExport.ts`、`RoomView.tsx`）：
  - 懒加载完整 36 道双语 Arthur Aron 经典问答（3 阶 × 12 题，首屏 0 字节负担），服务端严格按题号盲答脱敏、双方提交后同时点亮星光网格；支持答完本阶提前解锁下一阶，并可一键导出 `1080×1440`《我们的 36 问星光纪念卡》PNG。
- **自动化验证**：`tests/unit.test.mjs` 扩至 12/12 通过（新增里程碑/纪念日推算与 36 问结构单测），`scripts/regression.mjs` 新增 `verifyV220GiftsLove36Milestones`（全量 35 项回归含服务端保密脱敏、小事盲抽、双人见面揭晓、36 问盲答、全屏烟花画布尺寸及 `390×844` 零横向溢出验证）。

## [v2.19] - 2026-12-23（已上线）

- **零 PII 匿名功能热度、分氛围漏斗与 D7 留存决策看板**（`returnWindow.ts`、`protocol.ts`、`NookRoom.ts`、`hallwayFeedback.ts`、`AdminFeedbackView.tsx`）：
  - `daily_metrics` 零迁移热扩 `day7_return` 列（建房满 6–8 天首次回访）；新增 `feature_metrics`（13 个核心模块按 UTC+8 独立房间·日去重统计）与 `vibe_metrics`（按 6 种氛围聚合建房、入座、20–48h 与 D7 回访）；
  - `/admin/feedback` 新增「近 14 天功能真实热度」横向占比条与「分氛围转化与回访对比」表格，为后续 14 天减法与主战场聚焦提供真实数据依据。
- **零成本反 KPI 温柔回访触达**（`calendarExport.ts`、`TimeCapsuleCard.tsx`、`QuietPresencePanel.tsx`）：
  - 慢递信新增纯前端 RFC 5545 `.ics` 一键导出系统日历提醒（含 15 分钟前提醒与直达本角落链接），穿透微信沉底限制且零推送打扰；
  - 对方处于 `offline` 或 `idle`（开着角落去忙别的）时，留完纸条后自动呈现自然真人口吻的「顺手喊 TA 来看小纸船」一键复制入口。
- **价值瞬间个人钥匙引导与方案文档**（`RoomView.tsx`、`docs/16-v2.19-focus-and-retention-plan.md`）：
  - 当角落已有拍立得画作或慢递信时，个人钥匙提示自动切换为回忆保护语境；输出完整 4 周焦点收口与真机/用户观察计划文档。
- **自动化验证**：`tests/unit.test.mjs` 扩至 10/10 通过（新增 D7 窗口与 `.ics` 转义格式单测），`scripts/regression.mjs` 新增 `verifyV219MetricsAndRetention`（全量 34 项回归通过）。

## [v2.18] - 2026-12-23（已上线）

- **真实在场 3 档状态（消除“假在线”落差）**（`presence.ts`、`protocol.ts`、`NookRoom.ts`、`useNookSocket.ts`、`WindowsillStage.tsx`）：
  - 新增纯内存轻量 `presence_state` 同步（零 SQLite 写压力、不刷暖意/漏斗）与 3 分钟无操作/后台切换自动进入 `'idle'`；
  - 将在线状态诚实拆分为 🟢「此刻正在窗台」、🌙「开着角落 · 忙别的事去了」与 🕯️「暂离留灯」，并纳入复合 `rev` 支持纯 HTTP 轮询同步；并肩流萤光晕仅在双方都处于 `'active'` 时柔和点亮。
- **「🏡 亲子角落 (`family`)」氛围 + 反说教亲子题库 & 5 连测**（`i18n.ts`、`prompts.ts`、`quizzes.ts`、`BlindPromptPanel.tsx`、`SyncQuizPanel.tsx`、`NookRoom.ts`）：
  - 新增第 6 种私密 1 对 1 氛围 `family`（严格不接入公开亮灯偶遇走廊），配齐 6 枚全年龄亲子微碰、16 道平等趣味不爹味的双语亲子盲答题与「亲子默契 5 连测」（进房自动默认推荐）。
- **窗边「慢慢被彼此点亮的并肩星光小身影」**（`WindowsillStage.tsx`）：
  - 在 2 人角落窗景中央新增 4 阶只增不减、零打分的手绘星光双人剪影（初遇微光轮廓 → 慢慢看清围巾 → 轻轻牵起手 → 共享星光同行），轻点展示温柔成长故事气泡。
- **自动化验证**：`tests/unit.test.mjs` 新增 2 项单测（9/9 通过），`scripts/regression.mjs` 新增 `verifyHonestPresenceAndFamily` 端到端用例（覆盖 `family` 建房默认 5 连测、`active ↔ idle` 实时切换与 `rev` 变更、`390×844` 6 氛围首页与窗台并肩小身影零溢出）。

## [v2.17] - 2026-12-23（已上线）

- **窗台具象化留痕（小纸船 / 发光信封 / 签条）**（`WindowsillStage.tsx`、`RoomView.tsx`、`index.css`）：
  - 对方留下未读留言条时，窗台木台面上会出现轻摇的手绘折纸小纸船；慢递信到期时亮起火漆小信封；对方发起今日一签邀请时窗拱垂下小签条；轻点即平滑滚动/切换至对应区域并收起提醒，零数据库改动、零 KPI 负担。
- **双人并肩微光与窗景星光回响**（`WindowsillStage.tsx`、`RoomView.tsx`、`NookRoom.ts`、`protocol.ts`、`audioEngine.ts`）：
  - 双方同时在线时，窗拱内自动浮现暖光晕与 4 颗缓慢漂浮的流萤光点（完整适配 `prefers-reduced-motion`）；
  - 轻点窗外天空玻璃会在指尖坐标处荡开双层星光涟漪并播放柔和五声呼唤泛音（自方暖金、对方鼠尾草星光），经扩展的 `poke_sill`（`target: 'echo'`，坐标与音高服务端边界校验）实时同步双端。
- **不会弹错的五声风铃合奏**（`WindowsillStage.tsx`、`RoomView.tsx`、`audioEngine.ts`、`NookRoom.ts`）：
  - 窗台右上角新增轻巧音符切换钮（点击玻璃风铃亦可展开），默认收起零增首屏高度；展开后呈现宫商角徵羽（`C5/D5/E5/G5/A5`）5 枚手绘风铃键，支持单人随手解闷或双人在线实时合奏（`target: 'chime_note'`，双端同步亮灯与 Web Audio 玻璃风铃音色）。
- **自动化验证**：在 `scripts/regression.mjs` 新增 `verifySkySillPresence` 端到端用例，验证 `echo`/`chime_note` 边界校验、`390×844` 手机端零横向溢出、纸船出现与点击收起、五声风铃展开点击及天空回响点击。

## [v2.16.1] - 2026-12-23（已上线）

- **安全与防滥用加固**（`NookRoom.ts`、`hallwayFeedback.ts`、`roomGames.ts`、`worker/index.ts`、`protocol.ts`）：
  - 房间 4 位口令在 `/join` 与 WebSocket `join` 路径增加 5 次连错锁 15 分钟（`429 RATE_LIMITED`）防爆破限流（空口令 `PASSCODE_REQUIRED` 不计失败，正确口令后清零）；
  - 为 `__feedback_inbox__` 与 `__hallway_registry__` 单例 DO 增加匿名 IP 摘要滑动窗口限频与重复反馈去重，且亮灯走廊先做限频预检再创建房间 DO，防止刷爆单例或产生孤儿房间；
  - 对保存至 `wall_notes` 的涂鸦笔触增加单笔点数与总点数上限保护（`clampWallNoteStrokes`），防止极端画作撑大单房 SQLite 行。
- **移动端 PWA / 锁屏封面、重连与错误边界**（`index.html`、`manifest.webmanifest`、`_headers`、`sw.js`、`useNookSocket.ts`、`main.tsx`）：
  - 从 `public/icon.svg` 生成 `apple-touch-icon.png`（180×180）、`icon-192.png` 与 `icon-512.png`，接入 `index.html`、`manifest.webmanifest`、`_headers`、`sw.js` 及 `audioEngine.ts` 的 `MediaSession` 锁屏封面；
  - `useNookSocket.ts` 在 `visibilitychange`（切回前台）与 `window.online` 触发时立刻取消退避定时器并重建 WS 连接；
  - `main.tsx` 的 `AppErrorBoundary` 区分分包更新失效（`isChunkLoadError`）与普通运行时异常，避免真实报错误导用户反复刷新并提供脱敏诊断摘要与返回首页入口。
- **首屏包体瘦身、音频内存回收与 SW 缓存治理**（`audioTracks.ts`、`audioEngine.ts`、`RoomView.tsx`、`sw.js`）：
  - 将 10 条 32kHz PCM 音轨合成器拆出为按需动态加载的 `src/web/lib/audioTracks.ts`，并在 `audioEngine.ts` 中通过用户手势内同步静默 WAV 激活保持 iOS Safari 锁屏兼容、增加 3 条音轨 LRU 与 `URL.revokeObjectURL` 回收；
  - 将 `JoinRoomView` 与 `SyncBurstOverlay` 改为 `React.lazy` 按需分包，`RoomView` 主包由 `213 KB` 降至 `188 KB`（`55.1 KB gzip`）；
  - `public/sw.js` 升级至 `twonook-static-v3`，为 `/assets/*` 增加条目数上限裁剪，并将图标与 `manifest.webmanifest` 改为 Stale-While-Revalidate。
- **零迁移模块化与单元测试**（`hallwayFeedback.ts`、`roomGames.ts`、`tests/unit.test.mjs`、`package.json`）：
  - 保持 `NookRoom` 类与 `wrangler.jsonc` migrations 零改动，抽离 `src/worker/hallwayFeedback.ts` 与 `src/worker/roomGames.ts`；
  - 新增零依赖 `node:test` 单元测试套件（`npm run test:unit`，7 项核心纯逻辑单测 ~86 ms 完成）并纳入 `npm test` / `npm run test:upgrade`，补充 `join` 口令限流与 PNG PWA 图标回归用例。

## [v2.16] - 2026-12-23（已上线）

- 每日签支持站内邀请和分享房间入口。站内邀请保留到当天，不承诺系统推送。
- 你画我猜可以主动结束并揭晓，猜中画作按轮次去重保存到记忆纪念墙。
- 新增和好角落与开心储蓄罐，支持双方提议、各自同意、先欣赏后表达希望改变的事以及随时暂停。
- 今日陪伴时长按双方活跃连接累计，每日重新开始。每日小物变化不清除历史成长。
- 运动支持 60 分钟和 5–180 分钟自定义时长。


## 找回状态修正（2026-12-18，已上线）

- 重新检查座位时撤下旧报告，网络失败仅展示当前错误。
- 个人钥匙的失败、冲突、未收录和未返回完整数据分别判断，验证失败不再解释为未收录。
- 找回报告增加「查看已找回的角落」入口。
- 回归覆盖未收录后断网、恢复网络再检查，以及不完整个人钥匙结果。

## [v2.15.2] - 2026-12-18（已上线）

- 关闭角落先确认服务端结果。响应丢失时复查，未确认时保留本机座位。已关闭的角落按首次关闭时间满七天清理，结束页面不再延长保留期。
- 旧簿中的昵称和成员编号不能直接换取座位。已有凭证继续有效，缺少凭证的房间可从原设备同步或单独验证。
- 纪念墙按作品版本更新历史分页，删除失败时保留作品与导出入口。数据库新增时间和 ID 联合索引。
- 心愿完成状态带版本校验。弱网重试保留原请求标识，重复操作不再反转状态。
- 回访率只统计建房日结束后已满 48 小时的日期。增加关闭失败、加速到期、翻页、重试、旧簿和统计边界测试。

## [v2.15.1] - 2026-12-17（已上线）

- **P0-1 · 统一 `www.twonook.com` 访问并保护已有本机数据**（`src/worker/index.ts`、`index.html`、`App.tsx`）：
  - 停止对 `www.twonook.com` 下 `/api/*` 与 `/ws/*` 返回 301（修复跨域重定向导致 `POST /api/vault/restore-alias` 等表单请求报 `Failed to fetch`）；
  - 启动壳自动检测：若浏览器在 `www.twonook.com` 无历史本地记录，首帧无感跳转主域名 `twonook.com`（完整保留邀请路径、参数与 `#hash`）；若检测到本机已有旧记录，允许照常使用并在顶部温和提示先云端同步后切换主域名，绝不清空或要求清缓存、也不在 URL 传递凭据。
- **P0-2 · 收紧旧座位（v2.11 以前）一次性迁发凭据的归属边界**（`src/worker/vault.ts`、`src/worker/NookRoom.ts`）：
  - 移除 `/api/rooms/:id/join` 仅凭公开 `memberId + 昵称` 自动签发首个 `seatToken` 的路径；
  - 仅对服务端已核验的 pre-v2.11 既有云端角落簿条目允许一次性签发，并增加 10 分钟同簿幂等防超时保护；任何轮换、关联或撤销操作均立即作废迁移声明。
- **P0-3 · 拍立得纪念墙停止按 16 条删除历史作品，支持分页回看**（`NookRoom.ts`、`worker/index.ts`、`PolaroidGalleryWall.tsx`、`DoodleWallPanel.tsx`）：
  - 移除写入涂鸦与五子棋奖牌时超出 16 条即删除旧记录的 SQL，完整保留房间 90 天静默周期内的全部纪念作品；
  - 首屏快照仍仅携带最近 16 条保持轻快，新增鉴权游标分页接口 `GET /api/rooms/:id/wall-notes` 与记忆墙「加载更早的纪念作品」按钮（支持分页浏览、单张导出与主动删除）。
- **P1-1 · 修正匿名漏斗统计口径与自然日看板**（`NookRoom.ts`、`worker/index.ts`、`AdminFeedbackView.tsx`）：
  - 移除活跃续期中重复上报建房计数的缺陷；OG 链接预览爬虫调用 `/internal/meta?source=og` 不再计入「邀请打开」；次日回访收口至建房后 20–48 小时窗口；后台看板按 UTC+8 自然日补零并标注未满 48 小时的「观察中」日期。
- **P1-2 & P1-3 · 弱网写入回滚重试、幂等防重与纯轮询一致性**（`useNookSocket.ts`、`RoomView.tsx`、`NookRoom.ts`、`protocol.ts`）：
  - 为心愿单、餐食与运动记录补齐 `requestId` 幂等防重；HTTP 持久写入失败或超时时自动回滚至服务端已确认快照并展示轻量「重试」条；
  - 修正纯 HTTP 轮询忽略复合版本 `rev` 变化的问题，确保对方上下线、专注到期、慢递信解锁在数字 `revision` 未变时也能及时同步。

## [v2.15] - 2026-12-17（已上线）

- **记忆栏升级「拍立得纪念墙」& 钉子墙 24 小时自动归档**（`PolaroidGalleryWall.tsx`、`DoodleWallPanel.tsx`、`RoomView.tsx`）：
  - 在「记忆」Tab 新增 2 列图文 **拍立得纪念墙**：直观展示每一枚五子棋奖牌（含 11×11 获胜棋盘缩略图、胜者与奖品名）和墙上涂鸦缩略图，支持按「全部 / 五子棋奖牌 / 涂鸦画作」筛选，点任意卡片即可预览保存 `1080×1440` 高清拍立得或五子棋奖状；
  - 自由画板的「今日钉子板」默认展示 24 小时内新鲜画作与奖牌，隔天自动归档进「记忆」拍立得墙（也可一键展开含往日作品）。
- **默契 5 连测常驻「已保存往期记录」**（`SyncQuizPanel.tsx`）：
  - 无论当前处于选题、答题还是等待状态，只要做过 5 连测，底部始终展示「已保存的 5 连测记录（共 N 份）」，换下一套题也能随时点回往期任何一套查看完整 5 题答案并导出拍立得战报。
- **「一起放烟花 / 看流星 / 看下雪」提到窗台显眼位 & 窗景大扩展**（`SyncHoldOrb.tsx`、`SyncBurstOverlay.tsx`、`WindowsillStage.tsx`）：
  - 将双人 3 秒同屏奇观提到窗台首屏显眼位置（2 人房常驻可见，并支持单人先预览），新增 **🎆 放烟花 / 🌠 看流星 / ❄️ 看下雪** 三种同步全屏特效；
  - 窗台窗景扩至 **6 种同步实景（青山 / 夕阳 / 月色湖畔 / 流星雨 / 城市 / 海边）** 并改为一键胶囊直选，同时保留反 KPI 永不枯萎大物件、新增每天轻盈换新的 **「今日窗台小花」**。
- **一起运动新增「一起冥想」「自选运动」与 10/15/20 分钟短时**（`WellnessCompanionCard.tsx`、`NookRoom.ts`）：
  - 新增 **🧘 一起冥想**（默认 10 分钟配治愈颂钵）与 **✨ 自选运动**（支持自由填写「打羽毛球 / 普拉提 / 瑜伽 / 跳绳 / 游泳」等并同步给对方），快捷时长优化为 **10 / 15 / 20 / 30 分钟**。
- **高延迟弱网下的 0ms 乐观交互与全 Tab 预热提速**（`useNookSocket.ts`、`RoomView.tsx`、`LandingView.tsx`、`NookSwitcher.tsx`）：
  - 为摸猫、点窗台物件、轻碰、五子棋落子/重开、专注钟、一起运动/冥想、画板撤销/清空、小猫互动、今日签、盲答反应、心愿/餐食记录补齐 0ms 本地即时反馈（含服务端回声去重与旧轮询防回滚）；
  - 将首页 `SyncHoldOrb` / `DailyFortuneCard` 改为直出免二次请求，首页空闲自动预热 `RoomView`，房内分批预热全部 4 个 Tab 与弹窗，并延迟多房状态轮询避开进房峰值。

## [v2.14] - 2026-12-17（已上线）

- **老用户专属回访首屏 & 新用户首屏减负**（`LandingView.tsx`）：
  - 已有角落的老用户打开首页时，首屏主舞台直接呈现「欢迎回来 + 优先级最高的角落（在线 / 等你翻牌 / 慢递信解锁 / 最新纸条预览）+ 一键回到上次的角落」与角落列表，将「点亮新角落 / 输房号 / 找回角落」收为下方次级入口条；
  - 新用户建房卡片补充透明留存承诺说明（「免下载免注册 · 默认保留 90 天，随时可安静关闭角落」）。
- **有温度的「我们的时光」回忆时间线 & 五连测亮点直达**（`MemoryTimeline.tsx`、`SyncQuizPanel.tsx`）：
  - 时间线由模板句升级为真实故事短句（双人相遇、五连测合拍分数与共同选择、盲答摘要、画作标题/五子棋奖牌、已完成心愿、慢递信等待天数），支持点击直达对应记录；导出时光卡仍严格脱敏不含姓名与正文；
  - 五连测战报顶部直接拎出「最有意思的 1 道分歧或神同步题目 + 双方选择」引导顺势聊一句；统一全站「30 秒」承诺文案。
- **陌生人破冰「和平结束本次相遇」与转长期角落**（`NookRoom.ts`、`RoomModals.tsx`、`RoomView.tsx`、`JoinRoomView.tsx`）：
  - 在「设置 → 角落与隐私」新增非惩罚性的「和平结束本次相遇（关闭此角落）」，服务端真实关闭房间并停止互动、通知对方展示温和结束页、7 天后自动彻底清理；初见破冰房内同步提供一键「转为长期安静角落」。
- **零隐私侵入的匿名每日漏斗看板**（`NookRoom.ts`、`worker/index.ts`、`AdminFeedbackView.tsx`）：
  - 在 `__feedback_inbox__` 单例 DO 新增 `daily_metrics` 表（零 Wrangler 迁移改动），按建房日匿名聚合「建房 → 邀请打开 → 第 2 人入座 → 双人互动 → 次日回访」5 项总数，零正文/零昵称/零 IP/零第三方 SDK，鉴权后可在 `/admin/feedback` 顶部直接查看近 7 天转化率与 14 天趋势。

## [v2.13.5] - 2026-12-17（已上线）

- **点击响应与页面加载提速**：
  - `vite.config.ts` 将 `lucide-react` 合并为独立 `vendor-icons` chunk，消除 15+ 个 0.3–0.5 KB 碎图标串行请求瀑布；
  - 用即刻显形的 `ModalLoadingFallback` 替代全站弹窗的 `<Suspense fallback={null}>`（消灭点开设置/个人钥匙/分享时 1–2 秒「无任何反馈」的假死感），并在首页与房内空闲时静默预取高频弹窗与「一起玩」分包；
  - `src/web/lib/useNookSocket.ts` 新增本地 0ms 乐观更新（Optimistic UI），覆盖开关台灯、切心情、换窗景/节日氛围、切背景音、点赞/删纸条、勾心愿、运动/饮食加油与画板模板切换，点击瞬时响应、服务端权威快照到达后自动对齐。
- 修复发版后老页面 / iOS Safari 因 Service Worker 缓存污染导致的无限 loading 问题：
  - 将 `public/sw.js` 缓存升级为 `twonook-static-v2`（自动清理旧缓存），严禁缓存 `text/html` 回退内容到 `/assets/*`、不再缓存旧版 `index.html`；
  - `src/web/main.tsx` 新增 `vite:preloadError` 监听与 `AppErrorBoundary`，检测到旧版分包失效时自动清理缓存并单次刷新（带防循环保护），失败时展示一键刷新兜底卡片；
  - 补齐 `useNookSocket.ts` 无 `seatToken` 老座位 HTTP 引导失败自动重试，及 `JoinRoomView.tsx` 房间元数据请求 12 秒超时兜底。

## [v2.13.4] - 2026-12-17（已上线）

- 新增 `v2.11` 之前存量老座位的一次性安全自动迁移：仅对服务端 SQLite 中存在对应成员且从未签发过 `seat:${memberId}` 的老房间生效。
  - 在旧版云端角落簿执行「重新检查座位」「确认合并并绑定」「立即同步」或「升级为一把个人钥匙」时，自动为所有 `v2.11` 之前的老角落一次性签发并落盘首个 `seatToken`，无需提前记录的 4 位座位码即可直接回座并全部迁移至新版个人钥匙。
  - 原设备直接打开 `v2.11` 之前的老房间且昵称匹配时，也支持通过 HTTP `/join` 一次性补发 `seatToken` 并写回本地存储；签发完成后该座位立即进入 `v2.11+` 严格模式，后续不可再仅凭 `memberId` 进入，也不影响任何 `v2.11+` 新房间或已迁移/轮换的座位。
- `scripts/regression.mjs --upgrade` 同步覆盖真实 `v2.10` SQLite 数据库的一次性旧簿迁移、原设备直进迁移、迁移后锁定与 4 位座位码轮换全链路回归。

## [v2.13.3] - 2026-12-17（已上线）

- 修复 Cloudflare Workers 生产环境 Web Crypto PBKDF2 硬上限（`100,000` 次迭代）导致的线上致命回归：将 `src/worker/personalKey.ts` 中的 `PBKDF2_ITERATIONS` 由 `600000` 调整至 `100_000`（并补充回归断言与服务端异常日志），彻底修复线上 `setup`、`set-password` 与旧簿升级个人钥匙报 `INVALID` 的问题。
- 优化 `PersonalKeyModal.tsx` 恢复卡体验：扫码 `/#sync=<48位恢复码>` 进入时直接在弹窗顶部突出恢复码预览区，且在主密码框直接粘贴 48 位恢复码时无需填写专属名即可直接预览恢复。

## [v2.13.2] - 2026-12-17（已上线）

- 统一找回入口。填写专属名和 4–6 位旧版数字密码，直接进入旧角落簿预览，不再消耗新版个人密码的验证次数。仍需主动确认合并。
- 旧簿预览和管理页可单独修改数字密码，支持两次输入核对。无需先合并或上传本机角落。更新后原数字密码失效，已授权设备、恢复码与个人钥匙仍由用户单独管理。
- [使用说明和验证记录](docs/10-personal-key-plan.md)。

## [v2.13.1] - 2026-12-17（已上线）

- 旧簿同步时由房间验证发生变化的凭证。合并、升级和重新检查按最终验证结果回座，预览后补齐的凭证也可用。
- 已绑定的原设备打开首页即可同步。升级时自动核对旧簿与本机座位，可沿用符合规则且未被占用的旧专属名。没有可用座位时保留原绑定。
- 结果页区分已验证数量和待处理房间。遇到网络中断可以重试，成员冲突保留本机座位，单房应急入口默认收起。
- 详见[旧角落簿与原座位恢复](docs/10-personal-key-plan.md)。

## [v2.13] - 2026-12-17（已上线）

- 设置个人钥匙时填写专属名和个人密码。换设备一次提交即可找回已关联的有效座位，保留本机其他座位和设备替换确认。
- 通行密钥和恢复卡收进可选项。已有个人钥匙可在验证原凭据后补设密码，保留原有房间、授权设备及备用方式。
- 个人密码至少 12 个字符。服务端加盐派生，限制连续失败尝试，修改密码作废旧验证票据。四位座位码继续用于单个角落。
- 详情见[改造计划和操作说明](docs/10-personal-key-plan.md)。

## [v2.12] - 2026-12-17（已上线）

- 新增可选个人钥匙，聚合已验证座位。新房自动关联，每把钥匙最多关联 100 个角落，每个角落保留独立身份。
- 支持通行密钥、私密二维码卡和备用恢复码。换设备先预览数量，确认后分批恢复，已有其他成员座位时保留本机选择并提示。
- 可更换恢复码、移除通行密钥、退出设备。恢复码与设备会话分离，设备撤销同步收回该设备的座位访问。
- 旧角落簿可主动升级。单房 4 位座位码收进应急选项。已包含下面的 v2.11.2 改造。详见[改造文档](docs/10-personal-key-plan.md)。

## [v2.11.2] - 2026-12-17（并入 v2.12，未单独发布）

- 从房间找回角落簿时，合并前检查当前座位。分别提示可直接回座、旧备份需钥匙、凭据失效、未收录或暂时无法核验。首页预览显示有座位凭据的角落数量。
- 确认后显示合并进度，等待时防止重复提交。回座以服务端确认的成员快照为准。
- 用个人钥匙回座后，已绑定的角落簿立即更新。核对云端返回的座位后再提示成功，断网可以在房内重试。
- 沿用原房间、个人钥匙和数据库结构。检查备份不加入房间，不刷新在线状态。

## [v2.11.1] - 2026-12-17（已上线）

- 首页增加「找回角落」，从房号或原链接进入个人钥匙验证，也可以单独预览云端备份。满员或锁定房间优先展示原成员回座入口。
- 「我的与外观」顶部显示个人钥匙，旁边提供复制、私密恢复卡和免注册备份入口。窗台内联提醒可以推迟，进房时无需确认。
- 个人恢复卡在本机生成 1080×1440 PNG。个人恢复卡与角落簿备份卡均隐藏分享按钮，文件名不含凭据。微信内提供长按保存提示。
- 沿用 v2.11 的座位、口令、后端校验和存储协议。没有重置旧座位或清理线上数据。

## [v2.11] - 2026-12-17（已上线）

- 房间身份改用独立座位凭据。回座换发凭据，旧回归链接仅进入验证。误占纠正仅适用于未发生互动的新建私密房。旧版升级演练已通过，线上直接切换，旧设备可能需要个人座位码。
- 角落簿恢复先预览再确认，区别本机移除与云端合并。补齐角落簿与专属名 180 天过期清理。举报后立即离开，当前页面可重试失败的提交。
- 纸条在收到确认后清空，失败可重试。处理双通道快照乱序、入房重复请求及五连测误连点。回访和追问入口提前，创建者可随代号。
- 「记忆」增加共同时间线与 1080×1440 时光卡。战报展示最近 36 份的保留规则。
- 加入隔离本地 Worker 和 Chrome 双会话回归，运行 `npm test`。详见[改造计划和验收记录](docs/09-improvement-plan.md)。

## [v2.10] - 2026-12-17
### Redesigned & Polished (Based on Impeccable Run #3 Critique)
- **3 级表面层级与首页首屏大减法（`index.css`、`LandingView.tsx`、`HallwaySection.tsx`、`JoinRoomView.tsx`）**：
  - 建立清晰的 3 级纸面秩序（`--bg-paper: #F2ECE1` / `.nook-stage` / `.nook-card` / `.nook-editorial-band`），取消无差别边框与多层框中套框（`JoinRoomView` 传入 `frameless` 窗台预览），并将 `--placeholder` / `--ink-faint` 校准至 `#615C54` 确保全站 `>= 4.5:1` 零对比度警告；
  - 首页移除顶栏过早抢焦的陶土分享胶囊、移除 3 步微步骤框与下方重复「找回角落」长条、将 5 氛围卡收敛为紧凑自适应胶囊行、弱化「先测 5 题 / 先画一笔」为次级副入口，实现 `390×844` 手机首屏完整呈现主 CTA 与全部氛围选项；「亮灯偶遇走廊」降为描边次级探索区并消除空态重复 CTA。
- **1 人极简待客室 & 2 人窗台主线重构（`WindowsillStage.tsx`、`SoloConnectCard.tsx`、`NextActionBanner.tsx`、`QuietPresencePanel.tsx`、`NookSwitcher.tsx`）**：
  - 窗台去 HUD：顶部仅留 1 枚轻标本角标与 1 个 `窗景` 切换弹层（天色/窗景/圣诞装扮收于画布外且触控 `>= 36px`），4 个此刻状态收进点自己头像展开，窗台提示首次互动后自动隐藏，移动端离线短文案不再截断；
  - 1 人待客态（`soloMode`）自动隐藏对着空气的指尖微碰与留言条，收敛为「干净窗台 + 唯一邀请/先答 5 题主卡 + 同听声音条」，修复 `NookSwitcher` 空房误亮绿点为柔和琥珀等待圆点；
  - 2 人房移除自曝式「不知道先玩啥？」空闲横幅（仅对方有待响应项时才高亮浮现），将「同听窗外声音」提至窗台正下方，指尖微碰改为无外框纸面轻胶囊行，并移除房内 4 Tab 底部常驻开发者反馈大横幅（保留设置内反馈入口）。
- **桌面双栏布局 × 内部 4-Tab 秩序校准 × 全站微字号规范（`RoomView.tsx`、`BlindPromptPanel.tsx`、`SyncQuizPanel.tsx`、`IcebreakerFlowCard.tsx`）**：
  - 桌面端（`lg:`）升级为「左栏固定窗台（42%）+ 右栏顶部 4-Tab 与内容（58%）」双栏布局；修复房内移动端分享按钮无效 `xs:inline` 并显示清晰文字；
  - 校准 4-Tab 归属：「今日一签」与双人在线「长按 3 秒烟花」回归窗台 Tab，「记忆」Tab 直接内联预览最近纸条墙与五子棋奖牌；「一起玩」改为单行滚动胶囊栏且点带红点 Tab 自动直达最高优先级待回应活动；「单题翻牌」题目置顶、7 题包收进顶部下拉抽屉；「5 连测」折叠 8 主题题库并去重盲抽；「自律」改为「同屏专注钟 / 一起运动·饮食」2 段单焦点切换；「2 人破冰卡」默认折叠救场话题；
  - 全站 30 处 `text-[10px]` 徽标与多处 `11px` 长说明段落统一抬升至 `11px` / `text-xs (12px)`，`impeccable detect` 零质量报错。

## [v2.9.3] - 2026-12-16
### Added
- **「全平台跨渠道破冰闭环」—— 适配非微信环境（Soul / 探探 / 青藤 / 小红书 / 抖音 / QQ / 短信）**：
  - **首页首屏「🔑 输房号进入」入口**：`LandingView.tsx` 建房卡片顶部新增「点亮新角落 / 输房号进入」双模式切换，内置智能房号提取器（支持 `NMGS2C4B`、`#NMGS2C4B`、`NMGS-2C4B`、完整 URL 及整段无链接邀请文案），先实时校验房间存在性再 3 秒进房。
  - **防屏蔽无链接纯文字口令分享**：`i18n.ts` 新增 `formatNoLinkInviteText()`（不含 `http/https`），`SoloConnectCard.tsx` 与 `InviteShareModal.tsx` 均内置「无链接防屏蔽版（房号接头）」一键复制，绕开交友软件外链与二维码拦截。
  - **全站分享文案 & 二维码海报去「微信」强绑定**：统一更新首页步骤条、分享按钮、追问句复制、五子棋/运动/胶囊喊人提示及 `polaroidExport.ts` 二维码海报底部提示为全渠道通用表达（醒目标注 `扫码 / 打开 twonook.com 输房号 #XXXX`）。
  - **单题盲盒「仅复制问题（无链接）」**：`BlindPromptPanel.tsx` 题卡右上角新增一键复制纯文字问题按钮，聊卡壳时可直接作为现成话题粘贴到任意社交软件里聊。

## [v2.9.2] - 2026-12-16
### Added
- **「交友软件 / 刚加微信异步破冰高转化闭环」**：
  - **房主先答 5 题再发悬念邀请（无需同时在线）**：`SoloConnectCard.tsx` 在 1 人初见破冰房默认引导「先花 20 秒答好 5 道初见破冰题」，一键直达 `icebreaker_quiz` 第 1 题；锁完 5 题后 `SoloConnectCard`、`SyncQuizPanel` 与 `InviteShareModal` 自动切换为悬念钩子文案（「刚答完 5 道初见破冰题，20 秒选完就能立刻看咱俩合拍度 + 我选了啥」）。
  - **交友软件专属「破冰二维码图」（绕开外链拦截 & 降低戒备心）**：`polaroidExport.ts` 的 `generateInviteCard` 为破冰房生成暖陶土小测试风格二维码图，印上「已封存 5 道初见破冰题」「纯网页小游戏 · 不留手机号 / 不索要授权」安心声明；`InviteShareModal.tsx` 支持 `initialTab="card"` 直达图片 Tab。
  - **受邀页实时剧透 + 一键随机代号 + 透明隐私背书**：`src/worker/index.ts` 动态 OG 区分 `activeChallenge === 'quiz'` 展示「✨ XXX 已答好 5 道破冰题，20 秒测咱俩合拍度」；`JoinRoomView.tsx` 补齐「🎲 随个代号」免打字入座、`20 秒揭晓合拍度 →` 按钮与底部透明隐私安心条。

## [v2.9.1] - 2026-12-16
### Added
- **「破冰防冷场续聊闭环」—— 专治刚认识聊几句就没话题**：
  - **3 阶渐进式破冰救场盲盒**：`prompts.ts` 破冰题包扩充至 **24 题**（全站达 **169 题**），并内置 `pickIcebreakerPromptByDepth('light' | 'deeper' | 'spark')` 按深浅去重抽题；`IcebreakerFlowCard.tsx` 内置「💬 聊着没词了？按深浅抽 1 张救场盲盒题」（`🌿 轻松开场` / `✨ 了解彼此` / `🔥 微微升温`），一键抽题并直达盲盒翻牌。
  - **5 连测战报自动生成「顺着结果接着聊」追问桥**：`SyncQuizPanel.tsx` 揭晓战报后自动挑出你们选异或神同步的题目，生成可直接发微信的自然追问句（支持 1 键复制）与「抽 1 张深度盲盒题 →」衔接按钮。
  - **建房 / 微信分享 / 推门加入页全链路破冰区分**：首页选「初见破冰」时主按钮切换为「生成 30 秒破冰链接 →」；`src/worker/index.ts` 动态 OG 卡片与 `JoinRoomView.tsx` 推门页针对破冰房自动展示「👋 邀你 30 秒破冰不尬聊」，降低新朋友防备心。

## [v2.9] - 2026-12-16
### Added
- **全新「👋 初见破冰（Icebreaker）」氛围与完整破冰流（与熟人模式 0 冲突）**：
  - **零社死礼貌微碰 & 新增手绘「打个招呼」动画**：`protocol.ts` / `i18n.ts` / `NudgeAnimations.tsx` 新增 `wave`（打个招呼）微碰；初见破冰模式下自动展示「打个招呼 / 递杯咖啡 / 递杯奶茶 / 击个掌 / 加油打气 / 辛苦啦」，避免对新朋友出现越界动作。
  - **专属「👋 初见破冰 5 连测」题包 & 破冰分享话术**：`quizzes.ts` 扩容至 9 套主题 45 题（全站总题库 **161 题**），涵盖社交电量、聊天节奏、周末充电、初次相约与加分瞬间；`SoloConnectCard` / `InviteShareModal` 在破冰氛围下自动生成「别干聊查户口啦，花 30 秒测测咱俩合不合拍」分享文案。
  - **「不尬聊，3 步轻松熟悉起来」引导卡（`IcebreakerFlowCard.tsx`）& 随时升级氛围**：仅在破冰双人房出现，自动追踪「① 初见破冰 5 连测 → ② 你画我猜/五子棋 → ③ 一键发送礼貌问候」进度，完成后弹出 1 键升级按钮（陪伴搭子 / 闺蜜死党 / 情侣日常 / 自由角落）；同时在房间设置页补充氛围切换器，且「亮灯偶遇走廊」新建房间默认自动进入破冰氛围。

## [v2.8.1] - 2026-12-16
### Polished
- **云端同步状态安心可见**：首页顶部「找回角落」胶囊与房间设置页新增 `已同步 · 别名` 实时状态展示，一眼确认换机可一键找回全部历史角落。
- **五子棋 & 一起运动一键微信喊人闭环**：五子棋获胜后支持一键复制「炫耀奖牌喊 TA 复仇」、错峰落子后支持一键「喊 TA 接招」；同步运动开练中支持一键复制「喊 TA 一起动起来」话术。
- **移动端首页文案对齐**：同步更新手机端首页底部介绍（10 条锁屏音轨 / 5 连测与五子棋 / 一起运动饮食）及别名+密码找回提示。

## [v2.8] - 2026-12-16
### Performance
- **首帧零白屏 & 房间接口提前并行预热（`index.html`、`useNookSocket.ts`、`JoinRoomView.tsx`）**：
  - `index.html` 内联主题同步与呼吸窗台启动壳，彻底消除 JS 下载前的白屏等待；
  - 访问 `/r/:roomId` 时，HTML 内联微脚本在下载 JS 的同时立即并行预发 `/api/rooms/:id`（新访客）或 `/api/rooms/:id/join`（老成员），`JoinRoomView` 与 `useNookSocket` 直接复用已预热的响应 Promise，彻底消除第 4 级串行等待。
- **深度按需分包与字体精简（`RoomView` 主包体积直降 54%）**：
  - 将 `LandingView`、非首屏 3 个 Tab（`BlindPromptPanel` / `DoodleWallPanel` / `WellnessCompanionCard` / `FocusTimerCard` / `DailyFortuneCard` / `BucketListCard` / `TimeCapsuleCard` / `SyncHoldOrb`）与 `JoinRoomView` 全部改为按需懒加载 + 访问后保活；`vite.config.ts` 独立拆分 `vendor-react` 长效缓存包；`RoomView` 主包从 `333 KB (99 KB gzip)` 降至 **`156 KB (45 KB gzip)`**。
  - `index.css` 仅保留 `latin` 字体子集并启用 `font-display: swap`，剔除 4 个冗余多语种 `.woff2` 字体文件。
- **静态资源 1 年不可变缓存 + 轻量安全 Service Worker**：
  - 新增 `public/_headers` 为 `/assets/*` 配置 `Cache-Control: public, max-age=31536000, immutable`（彻底修复此前 `max-age=0, must-revalidate` 导致的每次跨洋 304 校验）；
  - 新增 `public/sw.js` 仅对带哈希的静态资源与图标走 Cache-First（绝不拦截 `/api/*` 与 `/ws/*`），二次打开角落近乎瞬开。

## [v2.7.1] - 2026-12-16
### Polished (Real-User Dual-Phone Walkthrough)
- **消除重逢首屏打断感**：将「云端备份与个人钥匙」提示条移出 Tab 1 顶部，轻柔安置在「记忆」页底部；两人刚连线时首屏纯粹聚焦于陪伴与互动。
- **消除 1 人房 3 处重复邀请按钮**：统一顶栏为轻巧分享图标，窗台右侧空座位改为温和的「留给 TA 的座位 · 等 TA 推门进来」，把全部视觉焦点留给中间的 3 步连线引导卡。
- **5 连测一键开局推荐卡**：无进行中测验时，顶部按房间氛围（闺蜜/情侣/搭子/自由角落）自动展示 1 张「为你推荐 · 马上开始第 1 题 →」快捷卡，免去面对 8 套题库的选择困难。
- **画面细节打磨**：修复 390px 手机端右侧状态「刚刚活跃 · 正在…」截断（改为「刚刚活跃 · 在线」），并收轻窗台四角胶囊的尺寸与透明度以留出更多插画呼吸感。

## [v2.7] - 2026-12-16
### Changed & Improved
- **全面信息架构收口与连接动线重构（零功能丢失、首屏减负 65%）**：
  - **清晰 4-Tab 场景导航**：底部拇指 Dock 与桌面顶栏升级为 **「窗台（此刻陪伴）/ 一起玩（5 合一互动游戏）/ 自律（运动·饮食·专注）/ 记忆（今日一签·清单·慢递信·珍藏）」** 4 个清晰场景；双人首屏（Tab 1）总高度从 ~3400px 瘦身至 **1116px（约 1.3 屏）**。
  - **1 人房专属连线引导卡（`SoloConnectCard`）& 首页 3 步说明**：首页建房卡新增 `① 起昵称开角落 → ② 发微信链接 → ③ TA 3 秒入座` 微步骤条；1 人房内隐藏云端备份提示，聚焦展示「把链接发给 TA，3 秒同屏连线」引导卡与「先答 5 题 / 先画一笔」暖场钩子。
  - **双人房动态「此刻推荐一件事」横幅（`NextActionBanner`）**：自动识别对方已交卷 5 连测、正在画画、五子棋轮到你、开启运动等状态，一键直达对应玩法。
  - **单行折叠音轨条 & 统一 5 合一「一起玩」**：Tab 1 的 10 条背景音默认收起为 1 行快捷条（含细雨/海浪/颂钵 1 键速启 + `全部 10 首 ▾` 展开）；Tab 2 去除嵌套二级 Tab，采用统一 3+2 砖块切换栏直达 5 大玩法并将 3 秒同按烟花收归于此。

## [v2.6] - 2026-12-16
### Added & Improved
- **五子棋胜利奖牌与奖品自动钉上钉子板**：
  - 每次五子棋决出胜负，服务端自动轮换颁发 6 款专属荣誉奖牌与奖品（`🏅 金色暖阳奖牌`、`🏆 暖木棋圣奖杯`、`🎁 热奶茶兑换券`、`🎖️ 小猫认证勋章`、`🌟 星光连珠奖章`、`👑 角落小皇冠`），并自动将奖牌卡片与 11×11 决胜棋盘快照钉入「窗台纸条墙 · 钉子板」（容量扩容至 `16` 张）。
  - 「窗台纸条墙 · 钉子板」在「自由画板」与「五子棋」两个子页下均常驻可见，并支持点击奖牌卡片一键生成 `1080×1440`（3:4）《TwoNook 五子棋荣誉奖牌》高清拍立得证书。
- **30 秒默契 5 连测战报显眼永久存档与自由翻阅**：
  - 后端 `start_quiz` 新增兜底自动归档逻辑（即使旧版本已揭晓的套题在换新套题前也会自动写入 `quiz_history`，历史容量提升至 `36` 份），确保换套题永不丢失前面的 5 题答案。
  - 前端 `SyncQuizPanel` 在答题卡头部新增 `往期 (N)` 快捷入口，并将「已保存的 5 连测答案与战报」卡片直接置顶在 8 套题包选择区上方（默认展开最近 3 份，支持展开全部），回看历史战报时支持 `← / →` 上一份/下一份无缝翻阅并随时一键返回当前测验。

## [v2.5] - 2026-12-16
### Added
- **「一起运动 · 健康饮食」双人自律搭子模块（`WellnessCompanionCard`）**：
  - **5 种同步运动开练 & 足迹夸夸**：支持「一起慢跑 / 一起散步 / 健身跳操 / 一起骑行 / 拉伸放松」同步倒计时或一键补录完成，双端可互相点 `👏 夸夸`，零断签惩罚、只增不减。
  - **2 条纯前端立体声运动韵律音轨（支持锁屏揣兜听）**：`audioEngine.ts` 新增 **「轻跑韵律 · 128 BPM」**（暖底鼓 + 沙锤 + 温暖电钢和弦，适合散步/慢跑/骑行）与 **「跳操节拍 · 136 BPM」**（活力底鼓 + 拍手 + 弹跳贝斯，适合居家跳操/健身），开练自动配对应韵律音乐，全站扩展至 10 条音轨（2×5 对称网格）。
  - **今日健康饮食记录与温柔互监督**：支持按早餐/午餐/晚餐/加餐饮水记录吃了什么（清爽健康 / 好好吃饭 / 开心放纵，零热量焦虑），对方可一键送出「🥗 很健康」或「💧 记得喝水」。

## [v2.4] - 2026-12-16
### Added
- **仓库级 `CHANGELOG.md` & 站内「最近更新」弹窗**：新增共享更新日志数据源 `src/shared/changelog.ts` 与懒加载弹窗 `ChangelogModal.tsx`，首页底部与房间设置内均可随时查看版本更新记录（新版本轻柔红点提示，阅读一次即自动消隐，绝不强弹打扰）。

## [v2.3] - 2026-12-16
### Added
- **「30 秒默契 5 连测」扩容至 8 套主题（40 题）+ 随机盲抽全新 5 题**：新增「吃货灵魂 / 旅行搭子 / 审美同频 / 奇奇怪怪脑洞」4 套双语题包，并支持从全池 40 题中随机抽取 5 道未做新题（`random_mix`），全站默契题库达 **156 题**。
- **历史战报归档 & 已测题包回看**：后端持久化记录 `quiz_history`（最多 24 份完整战报）与 `seen_quiz_question_ids`；已测题包标明 `✓ 已测 X/5`，点击直接回看战报与导出 3:4 拍立得，不再盲目重做覆盖。
- **「单题盲盒翻牌」全量永久去重与题包进度**：服务端持久化 `seen_prompt_ids`（不受 24 条历史上限限制），每包显示完成进度（如 `3/12`、`✓`）。

## [v2.2] - 2026-12-16
### Added
- **按场景切换的 12 种专属手绘「指尖微碰」**：根据房间氛围自动展示 6 项专属微碰与手绘全屏动画——情侣日常（亲一下 / 抱抱 / 揉揉肩 / 想你了 / 摸摸头 / 喝口水）、闺蜜死党（递杯奶茶 / 有瓜速来 / 揉揉肩 / 抱抱 / 击个掌 / 辛苦啦）、陪伴搭子（递杯咖啡 / 揉揉肩 / 喝口水 / 加油打气 / 击个掌 / 辛苦啦）、自由角落（想你了 / 抱抱 / 揉揉肩 / 递杯奶茶 / 摸摸头 / 辛苦啦）。
- **新增第 8 条立体声背景音「海浪拍岸」**：16 秒双潮汐周期纯前端 PCM 立体声合成海浪与退潮白沫声场，无缝循环并支持手机锁屏后台保活；音轨区升级为 2×4 对称网格。

## [v2.1] - 2026-12-16
### Added
- **「先玩再甩链接」首页悬念直通车 & B 端直达悬念**：首页支持直接「先测 5 题默契」或「先画一笔给 TA 猜」，建房并预开题；受邀方加入页展示强悬念提示卡片，入座自动跳转对应挑战。
- **《灵魂画手鉴定书》3:4 爆笑拍立得 PNG**：你画我猜猜中后一键拼合原画、斜盖印章评级、猜错的离谱记录与吐槽评语生成 `1080×1440` 长图。
- **双人同时按住 3 秒 · 同频流星烟花**：新增 `SyncHoldOrb` 与全屏非遮挡烟花流星雨动画 `SyncBurstOverlay`，双人同按 3 秒渐强微震触发。
- **「一起想做的小事清单」长期沉淀 & 活人感窗台小猫**：新增 `BucketListCard`（内置 10 条精选灵感一键加入，零期限零 KPI），窗台小猫新增每日随机暖心/微皮语录与投喂俏皮回应。

## [v2.0.1] - 2026-12-16
### Fixed
- **「自由画板」与「你画我猜」双画布彻底隔离**：后端拆分为独立的 `doodleStrokes` 与 `pictionaryStrokes`，互不清空、互不串底图模板，且服务端严格锁定猜词方画板防误画。
- **手机滑动防误触画布**：触屏默认开启「上下滑不误触」保护层，手指滑动页面零误画；轻点画布即刻解锁画画，右上角常驻「恢复滑动」一键锁回，并屏蔽多指误触。

## [v2.0] - 2026-12-16
### Added
- **30 秒默契 5 连测 + 3:4 战报拍立得**：零打字快选，双锁同步揭晓，服务端严格隐私脱敏。
- **双人你画我猜 + 11×11 不限时温柔五子棋**：44 个双语词库、首字提示、青玉 vs 暖陶棋盘、五子连珠金环高亮与计分。
- **第 1 天即活起来的共享窗台小猫 & 今日窗台一签**：首日窗台就有共享小猫，支持喂小鱼干、挠下巴、5 套同步换装与改名；新增反 KPI 每日一签。
- **首屏互动入口（PlayHubStrip）**：紧贴窗台下方，一键直达三大互动玩法并展示实时动态徽章。

## [v1.13] - 2026-12-15
### Security & Polish
- 永久关闭无凭证离线点选座位后门，强制校验本人 4 位个人座位码（连错 5 次锁定 15 分钟防爆破）。
- 满员（2/2）或锁定房间对外 `/internal/meta` 与 OG 卡片完全脱敏，隐藏成员昵称、头像与动态。
- 移动端 `390px` 7 项视觉精修（精简个人钥匙轻提醒、首页置顶「找回角落」、重排找回顺序、修复占位符字距与孤行换行）。

## [v1.12] - 2026-12-15
### Added
- **免注册「云端角落簿」**：支持「专属名 + 4~6 位数字密码」（连错 5 次锁定防爆破）、8 位备用恢复码、`?sync=` 一键恢复链接与 `1080×1440` 相册二维码备份卡 PNG；本机与云端角落上限扩至 30 个。
- `www.twonook.com` 自动 301 规范跳转至 `twonook.com`，彻底消除域名缓存分家；精简声音界面回归清爽单选。

## [v1.11] - 2026-12-15
### Fixed
- 1 人房拦截与房主重名误占第 2 座，引导房主找回原座位；每个房间独立分配 `memberId` 与 4 位个人座位码；新增原地释放误占离线空位能力。

## [v1.10] - 2026-12-15
### Added
- **多角落智能跟进列表**：按紧急度自动排序、快捷筛选、未读留言摘要与房内顶部未读数字徽章。
- **圣诞节日特别版**：窗台柔雪/花环/针织袜/可点击叮咚圣诞树、八音盒《铃儿响叮当》与 12 道圣诞限定盲答题。

## [v1.9] - 2026-12-15
### Added
- **音频引擎 v2（锁屏后台保活）**：纯前端 32kHz 立体声 PCM 合成 WAV Blob + `<audio loop>` + `MediaSession` 锁屏控件；新增「泉水叮咚」与「治愈颂钵」，彻底拉开雨声与柴火听感差异。
- 全站分享入口外露与品牌二维码海报弹窗 `ShareSiteModal`。

## [v1.8] - 2026-12-15
### Added
- 104 道双语盲答题（含免打字二选一）、4 套同步涂鸦底图模板、3 套窗外风景（山野/城市/海边）、窗台全小物双端互动、窗台慢递信（时间胶囊）与温柔相对离线文案。

## [v1.5 – v1.7] - 2026-12-15
### Added
- 4 套手绘指尖微碰全屏动画 + 72 小时离线补播、角落留言条、自建私密用户意见箱（`/admin/feedback`）、二维码邀请函 PNG、动态 OG 注入、窗台 10 阶小物成长与「亮灯窗台走廊（24h 异步偶遇）」。

## [v1.0 – v1.4] - 2026-12-15
### Added
- TwoNook 正式上线 `https://twonook.com`：Cloudflare Workers + Durable Objects（WebSocket Hibernation + SQLite + HTTP/2 微信弱网双通道容灾）、免下载 3 秒开房、治愈反 KPI 窗台、同听白噪音、盲盒翻牌、同屏涂鸦与拍立得导出、移动端单手拇指 Dock 及全套无障碍对比度精修。
