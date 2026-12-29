# TwoNook 系统设计与全栈架构手册

## 2026-12-29 性能与安全加固补充

- **首屏与进房分包瘦身**：`APP_VERSION` 独立拆至 `src/shared/version.ts`（`src/shared/changelog.ts` 保留重导出），`RoomModals.tsx` 懒加载 `ChangelogModal`，将 ~60 kB 历史更新日志移出首屏入口（`index-*.js` 从 `99.28 kB / 43.52 kB gzip` 降至 `42.37 kB / 16.87 kB gzip`）；`RoomView.tsx` 改为点击时动态加载 `polaroidExport.ts`，且 `polaroidExport.ts` 解除对 `@shared/prompts` 的静态依赖，进房首屏不再预载 `89 kB` 出图与全量题库；`NudgeStageOverlay` 独立拆包并懒加载。
- **P2 模块化拆分与媒体 BLOB 存储**：后端从 `NookRoom.ts` 拆出 `roomMedia.ts`（新增 `sill_media.data_blob BLOB` 零停机列直接存二进制，省 33% SQLite 空间且免读时 `atob` 循环，兼容旧 `data_b64` 行）与 `roomVault.ts`；前端拆出 `React.memo` 化的 `WindowsillBackdrop.tsx`、`RoomBottomDock.tsx`、`RoomClosedScreen.tsx` 与懒加载的 `NudgeStageOverlay.tsx`。
- **DO KV 内存缓存与广播共享快照**：`NookRoom` 新增实例级 `kvRawCache`（缓存 JSON 原文保持零别名语义、在 `setKV` / `deleteKV` / `clearExpiredRoom` 同步维护），将稳态 KV 读取降为 0 次 SQLite 查询；`broadcastSnapshots()` 通过 `buildSharedSnapshotBase()` 在双人广播中复用共享状态查询，再按 `viewerId` 独立脱敏。
- **安全头、请求体上限与外发超时**：`public/_headers` 与 Worker HTML 响应补齐 `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Frame-Options: DENY`，媒体下载接口附加 `Content-Security-Policy: default-src 'none'; sandbox`；网关对 `/reclaim`、`/join`、`/push/*`（64 KB）、`/action`（128 KB）与 `/media/*`（320 KB）强制 `413` 请求体上限；`isValidPushSubscription` 拦截自有域、本地/内网主机、裸 IP、URL 凭据与非 443 端口；Web Push（8s）与 Resend OTP（10s）均补齐 `AbortSignal.timeout`。
- **实景照弱网重试**：`SillPhotoModal.tsx` 在拉图失败时清除已请求标记并展示「点击重试」按钮，避免瞬时网络抖动导致永久占位。

## v2.27.1 节日规则

- `src/shared/season.ts` 复用每日一签的北京时间日历。Worker 用当前时间生成快照，客户端用快照的 `serverNow` 计算同一季节和年份。已有复合版本号包含日期，跨日后的下一次心跳或轮询会刷新房间。
- 12 月 1 日至 25 日为 `christmas`，12 月 26 日至次年 1 月 3 日为 `newyear`。旧房保存的节日名称表示开启当季装扮，显式 `none` 跨季保持关闭。装扮开关控制窗台和相关互动，题库与音乐列表按日历筛选。
- 限定内容筛选只影响新出题和推荐，回看及已开始的回合仍使用完整题库按原 ID 解析。换季时停止单独的节日音乐，混音时保留日常环境声。旧房里存下的猫咪名字、喂食记录、作品和答案无需改写。
- `npm run test:upgrade` 在临时 Worker 副本中推进时钟，核对两端跨日换装、停播、旧客户端操作与未完成答题。生产环境无调时接口。

## v2.27 架构补充 · 2026-12-27

- **设备通知**。网关增加带座位凭据的 `POST /api/rooms/:id/push/status`，按当前成员、有效授权、浏览器端点匹配，只返回状态。快照不再携带成员级开关。操作响应保留当前浏览器状态。订阅记录使用独立座位标记或个人钥匙设备编号，绝不复制座位令牌。投递时再按有效设备过滤。旧记录没有归属时停止发送，重新开启后换新。单房换码、首次关联个人钥匙、解绑时清理无法继续核实的订阅。撤销单台设备时保留其余有效设备。本机关闭需要匹配端点，全设备关闭必须显式提交 `scope=all`。通知正文使用订阅时语言，不含昵称或互动正文。
- **媒体**。录音使用独立取消信号，释放时停止轨道、计时和声波分析并恢复原音频状态。媒体上传仍使用独立授权接口，二进制不入房间快照。上传后关闭误入座位纠正入口。
- **实时同步**。25 秒心跳保留 pong，比较最近广播的复合 rev。在线、暂离、专注、运动、已拆信件及回信数、共同按住状态、北京时间日期与共同在线分钟变化会刷新。一次广播只在同一成员的连接间复用快照。HTTP 轮询共用版本口径。休眠唤醒后首个心跳允许刷新。
- **统计**。新房创建时保留 createdVibe。旧房无原始值时，后续事件进入总量，不猜测其分组。按建房自然日判断 20–48 小时与第 6 至 8 天窗口是否完整，成熟分子与分母配对。旧版合计独立显示，功能热度在相应有效操作后按房间和北京时间自然日去重。first_interaction 只在房内保存，只有两名成员都发生计入的互动后才上报匿名双人互动。未完成的旧房不从历史心跳推断已互动。详见 [实施记录](18-v2.27-implementation.md)。

> 以下为 v2.15.2 架构基线及历次增补。当前改动见页首。
> 本文档面向后续接手开发、架构评审或 AI 协作，完整说明 TwoNook 的产品设计原则、前后端架构、实时双通道同步、首屏性能优化、SQLite 数据模型、音频/出图引擎与安全隐私边界。

---

## 1. 产品设计核心原则

TwoNook（**「两个人的安静角落 / A quiet nook for two」**）针对现有双人互动应用「强迫下载 App、断火花焦虑、强绑粉红恋爱风、题库枯竭」四大痛点，确立了四条不可违背的设计红线（详见 [AGENTS.md](../AGENTS.md)）：

1. **零下载 3 秒进房（全平台跨渠道）**：无需手机号注册、无 App Store 下载墙，支持链接直达、首页「输房号进入」（防屏蔽纯文字口令）与扫码卡片，对方起个昵称（或一键随代号）即可 3 秒进入双人实时互动；支持 PWA 添加到手机主屏幕。
2. **绝对反 KPI 陪伴**：严禁「断签惩罚」「火花熄灭」「宠物饿死/生病」等焦虑机制；窗台 10 阶风景小物只增不减、不展示数字积分，离线状态用温柔的「刚刚还在 / X 分钟前来过」表达。
3. **全关系友好（熟人 + 初见破冰零冲突）**：采用暖米白 / 柔和陶土 / 鼠尾草绿 / 暮光暖灯的手绘编辑风，覆盖 5 种相处氛围（自由角落 / 情侣日常 / 闺蜜死党 / 陪伴搭子 / 👋 初见破冰），中英双语一键切换（`zh` / `en`）。
4. **移动端单手优先**：以 `390×844` 竖屏单手拇指操作为基准（底部固定 **4-Tab Dock：窗台 / 一起玩 / 自律 / 记忆**、所有输入框 `text-base sm:text-sm` 防 iOS Safari 自动放大、完整安全区适配）。

---

## 2. 总体架构全景

TwoNook 采用 **Cloudflare Workers + Durable Objects（内置 SQLite）+ 静态 SPA 资源** 的**单仓一体化无服务器架构**，无需维护独立数据库、Redis 或对象存储，静态资源与动态边缘计算同域托管，天然具备高并发隔离与近零闲置成本。

```mermaid
flowchart TB
  subgraph Client["客户端（iOS Safari / 微信 WebView / Android Chrome / 桌面浏览器 / PWA）"]
    UI["React 19 + Vite + Tailwind v4 SPA\n(React.lazy 路由与弹窗分包)"]
    Socket["useNookSocket 双通道传输层\n(HTTP/2 秒开 + WSS 实时升级 + 弱网降级)"]
    Audio["AudioEngine v2\n(32kHz PCM WAV Blob + HTML5 audio + MediaSession)"]
    Canvas["Canvas 2D 客户端出图引擎\n(1080×1440 拍立得 / 明信片 / 邀请海报)"]
    LS["localStorage\n(多角落记录 / 本机座位 / 跨标签页 storage 同步)"]
  end

  subgraph Edge["Cloudflare Global Edge (twonook.com)"]
    Worker["src/worker/index.ts\n路由分发 / 动态 OG HTMLRewriter / 风控 / 鉴权"]
    Assets["ASSETS 静态资源绑定 (./dist/client)"]
  end

  subgraph DO["Cloudflare Durable Objects (NookRoom 类 + SQLite Storage)"]
    RoomDO["房间实例: idFromName(roomId)\n1 个双人房 = 1 个独立 SQLite + WS Hibernation"]
    VaultDO["云端角落簿: __vault_<hash> & __vault_alias_<hash>\n免注册跨设备多角落备份 (8 位恢复码 / 别名+PIN)"]
    HallwayDO["走廊单例: __hallway_registry__\n亮灯窗台异步偶遇索引 (24h TTL, 上限 24 扇)"]
    FeedbackDO["反馈单例: __feedback_inbox__\n用户意见私密收件箱 (Bearer Admin Key 鉴权)"]
  end

  UI --> Socket
  UI --> Audio
  UI --> Canvas
  UI --> LS
  Socket -->|"HTTPS /api/rooms/* & WSS /ws/*"| Worker
  UI -->|"GET / & 静态资源 (immutable + SW)"| Worker
  Worker -->|"静态文件 / 浏览器正常访问 /r/:id"| Assets
  Worker -->|"爬虫抓分享卡片 /r/:id"| RoomDO
  Worker -->|"房间实时与读写"| RoomDO
  Worker -->|"POST /api/vault/*"| VaultDO
  Worker -->|"GET/POST /api/hallway"| HallwayDO
  Worker -->|"POST/GET/DELETE /api/feedback"| FeedbackDO
```

### 为什么这套架构天然具备高并发、秒开与零运维优势？
- **强隔离水平扩展**：每对用户独占一个 `NookRoom` Durable Object 实例，10,000 对用户同时在线互不争抢锁与数据库 I/O。
- **WebSocket Hibernation API**：房间无人说话或离开时内存自动休眠（不计费），消息到达或重连时毫秒级唤醒。
- **90 天自动清理 Alarm**：房间长期无互动超过 90 天，DO 内置 Alarm 自动清空过期 SQLite 数据，防止存储无限膨胀。
- **首帧零白屏与并行预热（`v2.8`）**：`index.html` 内联主题同步与呼吸窗台启动壳，并在访问 `/r/:id` 时先于 JS 下载并行预发 `/api/rooms/:id` 或 `/join` 请求（`window.__TWONOOK_PRELOAD__`）；`vite.config.ts` 独立拆分 `vendor-react`，`LandingView` 与非首屏 3 个 Tab 按需懒加载；`public/_headers` 为 `/assets/*` 启用 1 年 `immutable` 缓存，配合轻量安全的 `public/sw.js` 缓存哈希静态资源（绝不拦截 `/api/*` 与 `/ws/*`）。
- **零媒体带宽成本**：10 条环境白噪音/圣诞音乐/运动节拍完全在客户端实时合成 32kHz PCM；所有 `1080×1440` 拍立得、战报与二维码海报完全由客户端 Canvas 2D 绘制。

---

## 3. 代码目录与核心模块映射

```text
twonook/
├── wrangler.jsonc              # Cloudflare Workers、自定义域名、ASSETS 与 DO 绑定配置
├── vite.config.ts              # Vite + Tailwind v4 构建、vendor-react 拆包与路径别名
├── index.html                  # 首帧零白屏启动壳 + /r/:id 并行 API 预热脚本
├── public/                     # PWA manifest、_headers、sw.js、图标与 og-card.png
└── src/
    ├── shared/                 # 前后端共享的纯 TypeScript 领域层（零浏览器/Node 依赖）
    │   ├── version.ts          # 轻量版本号单一事实来源（避免首屏引入完整 changelog）
    │   ├── protocol.ts         # 全部 HTTP DTO、RoomSnapshot、WS Client/Server 消息契约
    │   ├── i18n.ts             # 中英双语工具 t()、6 种氛围、14 种分场景微碰、10 条音轨、无链接口令格式化
    │   ├── prompts.ts          # 盲答题库（含 3 阶破冰、亲子、圣诞/新年限定）
    │   ├── quizzes.ts          # 默契 5 连测题库（含初见破冰、亲子、圣诞/新年限定）
    │   ├── pictionaryWords.ts  # 双语你画我猜词库与模糊命中判定
    │   ├── love36.ts           # 36 个亲密对话问题（3 阶段 × 12 题）
    │   ├── dailyContent.ts     # 每日窗台一签 & 共享小猫装扮/语录
    │   ├── dailyExchange.ts    # 每日一句问答与服务端未双锁脱敏
    │   ├── capsule.ts          # 慢递信/即时回信状态与待回应判定
    │   ├── care.ts             # 共同在线时长、开心储蓄罐与双方自愿和好状态机
    │   ├── milestones.ts       # 陪伴里程碑与纪念日自动派生
    │   ├── personalKey.ts      # 个人钥匙/专属名/邮箱验证码/儿童暗号校验规则
    │   ├── presence.ts         # 3 档诚实在场态（offline / idle / active）
    │   ├── returnWindow.ts     # UTC+8 自然日 20–48h 与 D7 完整观察期判定
    │   ├── season.ts           # 北京时间圣诞/新年节日日历与房间开关解析
    │   ├── changelog.ts        # 站内「最近更新」弹窗数据源（重导出 APP_VERSION）
    │   ├── windowsill.ts       # 10 阶治愈窗台小物定义与静默解锁门槛
    │   └── safety.ts           # 亮灯走廊公开文本风控（拦截外链/微信/QQ/手机号/引流）
    │
    ├── worker/                 # Cloudflare Workers + Durable Objects 后端
    │   ├── index.ts            # HTTP/WS 路由网关、安全头、请求体上限、动态 OG 注入、管理员鉴权
    │   ├── NookRoom.ts         # Durable Object 核心实现（SQLite + KV 缓存、WS Hibernation、房间/媒体/推送）
    │   ├── personalKey.ts      # 个人钥匙（密码/通行密钥/恢复卡/邮箱绑定/多设备撤销）
    │   ├── emailOtp.ts         # 邮箱 6 位 OTP 索引 DO 与 Resend 发送（10s 超时）
    │   ├── webPush.ts          # RFC 8291 aes128gcm 加密、RFC 8292 VAPID 签发与端点安全校验
    │   ├── roomPush.ts         # 按设备归属筛选推送目标与脱敏锁屏文案
    │   ├── hallwayFeedback.ts  # 亮灯走廊、用户反馈与匿名漏斗统计（__hallway_registry__ / __feedback_inbox__）
    │   ├── roomMedia.ts        # 窗台留声机/实景照上传与读取（BLOB 二进制存储 + 旧 data_b64 兼容）
    │   ├── roomVault.ts        # 旧版云端角落簿与专属名 PIN 指针 DO 路由
    │   ├── roomGames.ts        # 五子棋四向判胜与纸条墙笔触裁剪
    │   ├── roomMetrics.ts      # 分氛围成熟队列统计聚合
    │   ├── vault.ts            # 旧版云端角落簿合并与旧座位核验
    │   ├── seat.ts             # 座位凭据格式校验
    │   └── fields.ts           # 共享文本截断与头像白名单
    │
    └── web/                    # React 19 + Tailwind v4 前端 SPA
        ├── App.tsx             # 客户端路由（/、/r/:id、/admin/feedback）、版本更新条、主题与语言状态
        ├── main.tsx            # 应用挂载、错误边界 + 生产 HTTPS 注册轻量 sw.js
        ├── index.css           # 语义色令牌（日/夜高对比度）、latin 打包字体、GPU 动画关键帧
        ├── lib/
        │   ├── useNookSocket.ts    # 双通道实时 Hook（复用预热 Promise + HTTP/2 秒开 + WSS 升级）
        │   ├── audioEngine.ts      # AudioEngine v2（锁屏保活 + 录音模式切换 + 短音效限幅）
        │   ├── audioTracks.ts      # 10 条 32kHz 立体声 PCM 离线合成音轨生成器
        │   ├── polaroidExport.ts   # 按需加载的 1080×1440 Canvas 2D 拍立得/战报/奖状/邀请卡导出
        │   ├── storage.ts          # 本机多角落列表、房间级独立座位凭据、云端同步与跨标签页对齐
        │   ├── personalSync.ts     # 个人钥匙多设备同步与分批关联客户端
        │   ├── webPushClient.ts    # 浏览器推送权限、订阅同步与本机/全设备退订
        │   ├── mediaPermissions.ts # 跨浏览器（微信/Safari/Chrome）麦克风与相机权限引导
        │   ├── recordingSession.ts # 录音异步授权取消与延迟流释放控制
        │   ├── pwaInstall.ts       # 添加到主屏幕分平台指引与桌面角标管理
        │   ├── appUpdate.ts        # 静默版本检查与清缓存穿透重载
        │   └── calendarExport.ts   # 慢递信与纪念日 RFC 5545 `.ics` 日历导出
        └── components/
            ├── LandingView.tsx         # 首页（新/老用户分流、建房/输房号进入、亮灯走廊、多角落）
            ├── JoinRoomView.tsx        # 受邀入房页（已封存挑战剧透、随个代号、严格验证回座）
            ├── RoomView.tsx            # 双人房主容器（顶栏、窗台、4-Tab 懒加载+保活、离线补播、弹窗）
            ├── RoomBottomDock.tsx      # 移动端单手 4-Tab 底部导航 Dock（memo 隔离）
            ├── RoomClosedScreen.tsx    # 和平关房结束态视图
            ├── WindowsillStage.tsx     # 10 阶窗台 SVG 主舞台、圣诞/新年装扮、雾窗涂抹与互动小物
            ├── WindowsillBackdrop.tsx  # 6 套窗外风景与天气粒子 SVG（memo 隔离避免高频重绘）
            ├── NudgeStageOverlay.tsx   # 按需懒加载的 14 种全屏手绘指尖微碰动画
            ├── SoloConnectCard.tsx     # 1 人房先埋悬念引导 + 带链接 / 无链接房号 / 二维码图 3 路分享
            ├── IcebreakerFlowCard.tsx  # 初见破冰双人房 3 步引导 + 3 阶救场盲盒 + 一键升级熟人氛围
            ├── NextActionBanner.tsx    # 窗台页单行「现在最值得做的一步」上下文引导条
            ├── QuietPresencePanel.tsx  # 窗台页陪伴核心（分场景微碰、1 行折叠音轨条、离线留言条）
            ├── SillVoiceModal.tsx      # 窗台黑胶留声机（15 秒实时声波录音、试听、可取消授权）
            ├── SillPhotoModal.tsx      # 此刻的窗外实景拍立得（端侧压缩、鉴权拉图与失败重试）
            ├── DailyExchangeCard.tsx   # 每日一句双人盲写互换
            ├── BlindPromptPanel.tsx    # 一起玩（5 连测 + 单题盲盒翻牌 + 仅复制问题）
            ├── SyncQuizPanel.tsx       # 30 秒默契 5 连测（含往期战报归档与追问桥）
            ├── Love36Panel.tsx         # 36 问深聊模式（双锁揭晓与拍立得导出）
            ├── DoodleWallPanel.tsx     # 一起玩（你画我猜独立画布 + 防误触自由画板 + 钉子板）
            ├── GomokuPanel.tsx         # 一起玩（11×11 温柔五子棋 + 获胜自动钉奖牌 + 奖状导出）
            ├── WellnessCompanionCard.tsx # 自律 Tab（同步运动/冥想/自定义时长 + 健康饮食）
            ├── FocusTimerCard.tsx      # 自律 Tab（15/25/45m 同屏专注钟）
            ├── CareCorner.tsx          # 记忆 Tab（开心储蓄罐 + 双方自愿和好流程）
            ├── DailyFortuneCard.tsx    # 窗台/记忆（每日窗台一签与站内邀请）
            ├── BucketListCard.tsx      # 记忆 Tab（一起想做的小事清单）
            ├── GiftWishlistCard.tsx    # 记忆 Tab（秘密心愿单与双向礼物交换）
            ├── TimeCapsuleCard.tsx     # 记忆 Tab（即时/慢递往来书信与 `.ics` 提醒）
            ├── PolaroidGalleryWall.tsx # 记忆 Tab（图文拍立得纪念墙与游标分页）
            ├── MemoryTimeline.tsx      # 记忆 Tab（共同记忆时间线与时光卡）
            ├── SyncHoldOrb.tsx         # 双人同时按住 3 秒烟花/流星/初雪触发球
            ├── PersonalKeyModal.tsx    # 个人钥匙（邮箱 6 位验证码 / 专属名与密码 / 通行密钥 / 恢复卡）
            ├── NookVaultModal.tsx      # 兼容旧版云端角落簿与恢复预览
            ├── InviteShareModal.tsx    # 全平台分享弹窗（带链接 / 防屏蔽无链接房号版 / 二维码图）
            ├── PolaroidPreviewModal.tsx# 拍立得预览弹窗（微信长按存图 / 原生分享 / 下载）
            ├── RoomModals.tsx          # 房间设置（外观/氛围/设备推送/4 位个人座位码/版本检查）与记忆标本
            ├── ChangelogModal.tsx      # 懒加载版本更新日志弹窗
            └── ModalDialog.tsx         # 统一无障碍弹窗基座（焦点陷阱、Esc 关闭、安全区）
```

---

## 4. 实时双通道与状态同步机制

针对微信内置 WebView 及国内弱网环境偶尔阻塞 `wss://` 握手的问题，TwoNook 设计了 **HTTP/2 秒开 + WebSocket 实时升级 + 无缝降级** 的双通道引擎（[useNookSocket.ts](file:///Users/peakom/peak/twonook/src/web/lib/useNookSocket.ts)）：

1. **首屏秒开（Bootstrap via HTTP/2）**：进入房间后立即复用意图已有 HTTPS 连接调用 `POST /api/rooms/:id/join`，百毫秒内拿到完整 `RoomSnapshot` 渲染窗台，不阻塞在 WebSocket 握手上。
2. **后台升级 WebSocket**：并行建立 `wss://twonook.com/ws/:roomId`，连上后接管低延迟实时同步（涂鸦笔触流式广播、光标、微碰、打字态），并通过 25 秒心跳 + 8 秒 `pong` 超时检测死连接自动重连。
3. **自动降级与增量 `rev` 轮询**：若 `wss://` 受限，自动切至 HTTPS 轮询模式（`GET /api/rooms/:id/snapshot?since=<rev>`）。服务端维护复合版本号 `rev`，无变更时仅返回约 91 字节的 `{ unchanged: true, rev, serverNow }`，极大降低流量与 CPU 开销。
4. **精准在线判定与防误判**：
   - 在线判定综合 **有效 WebSocket 连接** 与 **15 秒内 HTTP 心跳**；
   - `webSocketClose` 立即清除该成员的 `httpHeartbeats` 缓存，避免关闭标签页后仍短暂显示在线；
   - 离线时按 `lastSeenAt` 计算温柔相对时间（`刚刚还在 / X 分钟前来过`）；对方活跃时通过 `lastActiveAt` 显示柔和的 `刚刚活跃 / 动笔中`。
5. **跨标签页座位一致性**：同一浏览器打开同一房间的多个标签页时，通过 `window.addEventListener('storage')` 监听房间 Profile Key 变化，切换座位后所有标签页自动对齐，防止旧标签页覆盖新座位。

---

## 5. Durable Object SQLite 数据模型

快照的 `revision` 由每次实例唤醒后首次使用时递增的持久化序号和实例内操作序号组成。复合 `rev` 另含在线、专注、解锁与同时按住状态，供 HTTP 判断是否省略响应正文。WS 接管后忽略旧的初始化、轮询与操作响应。纸条重发沿用同一 `requestId`，在最近 12 条记录内按成员和请求编号去重。

`NookRoom` 类复用于双人房、走廊、反馈、角落簿与专属名索引，在构造阶段通过 `CREATE TABLE IF NOT EXISTS` 自动初始化 9 张表（[NookRoom.ts](file:///Users/peakom/peak/twonook/src/worker/NookRoom.ts)）：

| 表名 | 归属 DO 实例 | 核心字段与用途 |
| :--- | :--- | :--- |
| `kv` | 双人房 | 房间配置与实时状态键值表：`vibe`、4 位口令 `passcode_hash`、`locked`、`warmth_points`、`soundscape`、`focus_timer`、`prompt_round`、`window_scene`、`festive_theme`、`doodle_template`、`lamp_on`、`recent_nudge`、`recent_cat_pet`、`last_activity_at` |
| `members` | 双人房 | 成员表（上限 2 人）：`id`、`name`、`avatar`、`mood`、`joined_at`、`last_seen_at`、`last_active_at`、`seat_code` |
| `prompt_history` | 双人房 | 已翻牌盲答历史归档（最多保留近期记录，含双方答案与贴纸反应） |
| `doodle_strokes` | 双人房 | 当前画布上的矢量笔触序列（支持按成员撤销本人最后一笔） |
| `wall_notes` | 双人房 | 涂鸦纸条墙（保留最近 12 张画作快照） |
| `whisper_notes` | 双人房 | 角落留言条（保留最近 12 条，支持本人收回与对方点亮 `♥`） |
| `time_capsules` | 双人房 | 窗台慢递信（`unlock_at` 到期前服务端严格过滤对方正文，返回 `partnerHasWritten` 布尔标记） |
| `hallway_windows` | `__hallway_registry__` | 亮灯窗台走廊索引（`room_id`、`host_name`、`intent`、`note`、`expires_at`；24h 自动过期、上限 24 扇，被推门后原子删除） |
| `feedback_items` | `__feedback_inbox__` | 用户意见收件箱（`category`、`message`、`contact`、`page_path`、`device_hint`、`created_at`） |

### 服务端隐私与边界保护
- 房间的 `kv` 新增 `seat:<memberId>`、`allow_seat_correction`、`revision_epoch`。房主由服务端发证，新访客首次入座通过安全随机数生成凭据，HTTP 和 WS 共用同一份，服务端在允许新入座时绑定。通过个人座位码回座会换发凭据并关闭原连接。凭据不得进入房间快照或邀请链接。
- 独立角落簿与专属名实例分别使用 `vault` 和 `vault_alias`。各自从最后更新时间计算 180 天有效期，Alarm 清理并在读取时兜底。角落簿保留最近 30 个角落及其可用座位凭据。云端移除后保留最多 60 条房号和移除时间以阻止离线旧列表回写。重新访问后可再次备份。
- `MemoryTimeline` 只读取当前快照中可见的已揭晓或已解锁事件。生成时光卡时只传入最近六条的日期和事件类型。

- **盲答翻牌前脱敏**：`buildSnapshotFor(viewerId)` 在双方未同时锁定答案前，绝不下发对方真实答案文本，仅下发已提交成员 ID 列表。
- **慢递信到期前脱敏**：未到 `unlockAt` 时间戳前，服务端屏蔽对方信件正文，防止前端抓包偷看。
- **列表状态成员鉴权**：`POST /api/rooms/status` 按房号读取 `memberIds` 和 `seatTokens`，在 `/internal/meta` 验证成员与私密凭据匹配后，才返回留言摘要、未看微碰、对方轻状态与待翻牌提示；未加入该房间的外部请求只拿到最基础的房主昵称与人数。

---

## 6. HTTP / WebSocket 接口速查

### 对外 HTTP 路由（[src/worker/index.ts](file:///Users/peakom/peak/twonook/src/worker/index.ts)）

| 方法与路径 | 说明 |
| :--- | :--- |
| `GET /api/health` | 健康检查，返回 `{ ok: true, service: 'twonook' }` |
| `POST /api/rooms` | 创建新双人角落（生成 8 位高熵房号，初始化 DO） |
| `GET /api/rooms/:id` | 获取公开房间元信息（供受邀加入页展示房主、人数、是否需口令） |
| `POST /api/rooms/status` | 批量查询最多 30 个角落的实时状态（驱动首页列表与顶部未读徽章） |
| `POST /api/rooms/:id/reclaim` | 本人 4 位座位码，设有房间口令时同时校验口令 |
| `POST /api/rooms/:id/join` | 与 WS 的 join 共用 seatToken 校验，首次访客标记 newSeat |
| `GET /api/rooms/:id/snapshot` | 携带 `X-Seat-Token` 增量快照轮询（支持 `since=<rev>` 省流） |
| `POST /api/rooms/:id/action` | 携带 `X-Seat-Token` 提交交互指令（与 WS 指令格式完全统一） |
| `POST /api/vault/restore-alias` | 专属名验证后预览，返回恢复码、数量与可选的当前座位状态 |
| `POST /api/vault/sync` | `preview: true` 只读备份摘要。确认合并后上传本机记录，绑定后可自动同步 |
| `GET /ws/:id` | WebSocket 实时长连接升级入口 |
| `GET /r/:id` | 房间页入口：真实浏览器直出静态 SPA；社交/微信爬虫经 `HTMLRewriter` 动态注入悬念 OG 标题 |
| `GET / POST /api/hallway` | 读取亮灯走廊列表 / 发布新窗台（强制过 `safety.ts` 风控校验） |
| `POST /api/feedback` | 提交用户意见反馈（自动提取设备与浏览器指纹如 `iOS · 微信`） |
| `GET / DELETE /api/feedback` | 管理员查看/删除反馈（需 `Authorization: Bearer <FEEDBACK_ADMIN_KEY>`） |

### WebSocket 核心消息类型（[src/shared/protocol.ts](file:///Users/peakom/peak/twonook/src/shared/protocol.ts)）
- **成员与状态**：`join`、`update_profile`、`set_mood`、`set_lock`、`set_passcode`、`ping`
- **陪伴与窗台**：`nudge`、`set_soundscape`、`focus_control`、`set_window_scene`、`set_festive_theme`、`poke_sill`、`pet_cat`、`send_whisper`、`delete_whisper`、`heart_whisper`
- **慢递信**：`create_capsule`、`seal_capsule`、`delete_capsule`
- **盲盒翻牌**：`draw_prompt`、`prompt_typing`、`submit_answer`、`react_prompt`
- **同屏涂鸦**：`set_doodle_template`、`stroke_start`、`stroke_point`、`stroke_end`、`stroke_commit`、`undo_stroke`、`clear_canvas`、`pin_note`、`delete_note`

---

## 7. 客户端音频引擎与出图引擎

### 7.1 AudioEngine v2（锁屏保活与高辨识度 10 音轨）
位于 [src/web/lib/audioEngine.ts](file:///Users/peakom/peak/twonook/src/web/lib/audioEngine.ts)，彻底解决移动端 Safari 锁屏断音与 Web Audio `interrupted` 失声问题：
- **离线 PCM 烘焙 + 持久化 `<audio>`**：点击任意音轨时，客户端纯算法合成 16 秒 32kHz 立体声 PCM 并封装为内存 WAV `Blob`（带首尾无缝交叉淡化），交由持久化 `<audio loop playsinline>` 播放；
- **系统级锁屏控制**：接入 `navigator.mediaSession` 元数据与播放/暂停回调，锁屏及后台切应用仍可持续听雨/听歌/跟节拍运动；
- **10 条差异化单轨纯净音轨**：`rain`（窗外细雨）、`ocean`（海浪拍岸）、`fireplace`（低频炉火+干脆木柴爆裂声）、`christmas`（16 秒八音盒《铃儿响叮当》）、`stream`（泉水叮咚冒泡与五声水滴）、`bowl`（174/220Hz 颂钵泛音拍频）、`wind`（山林微风）、`pink`（暖粉噪）、`jog_beat`（128 BPM 轻跑/散步/骑行律动）、`cardio_rhythm`（136 BPM 跳操/健身踩点节拍）；
- **独立短音效通道**：短促提示音（`join` / `nudge` / `flip` / `purr` / `chime` / `vinyl` / `jingle`）走独立 `AudioContext` + `DynamicsCompressorNode` 限幅，互不打断长背景音。

### 7.2 Canvas 2D 高清出图引擎
位于 [src/web/lib/polaroidExport.ts](file:///Users/peakom/peak/twonook/src/web/lib/polaroidExport.ts)，纯前端零成本输出 `1080×1440`（3:4）高清 PNG：
- 支持 7 类卡片：**默契翻牌拍立得**、**5 连测合拍战报**、**《灵魂画手鉴定书》**、**五子棋奖牌证书**、**同屏涂鸦明信片**、**跨平台二维码邀请函（含初见破冰测试风卡片 + 醒目房号）**、**TwoNook 品牌安利与云端备份二维码海报**；
- 内置 CJK + Latin 智能断行、手绘矢量头像、本地打包字体防乱码，并在微信内置浏览器中自动切换为长按保存引导（[PolaroidPreviewModal.tsx](file:///Users/peakom/peak/twonook/src/web/components/PolaroidPreviewModal.tsx)）。

### v2.11.2 角落簿预览与回座确认

两条预览接口都返回 `count` 和 `credentialCount`。后者只统计成员编号、昵称和凭据格式齐全的条目。首页不逐房查询。房内管理或指定房间找回时附带 `targetRoomId`，服务端仅对这一个房间核验。预览不上传本机列表，也不返回房间列表、成员资料或座位凭据。

| `targetSeat` | 根据合并前的备份判断 |
| --- | --- |
| `missing` | 未收录这个角落 |
| `needs_key` | 旧记录缺少完整凭据 |
| `expired` | 当前房间已无法验证该成员及凭据 |
| `verified` | 当前成员与凭据匹配，回座时仍须正常加入 |
| `unchecked` | 房间暂时无法核验，合并后尝试正常加入 |

角落簿 DO 通过内部 POST `/internal/seat/check` 验证成员与凭据，响应只含布尔值。这条路由没有外部入口，不触发进房、心跳或房间续期。预览和同步等待上限为 15 秒。合并时保护已核验的目标座位，保留本机其他成员的身份隔离。用个人钥匙回座后，收到本人快照、本机完成写入才刷新已绑定的角落簿。响应里的房号、成员和凭据必须与当前座位一致，才显示备份已更新。

## 8. v2.12 个人钥匙与分设备座位

协议由 [personalKey.ts](../src/shared/personalKey.ts) 定义。Worker 仅开放 `POST /api/key/*`，从请求来源确定 WebAuthn RP ID 和 origin。所有响应禁用缓存。密钥和凭据放在 JSON 请求体中。

| 操作 | 范围 |
| --- | --- |
| create | 随机生成身份、首台设备和恢复卡。卡片中含 64 位身份标识与 128 位随机秘密，秘密用于校验，身份标识仅定位记录 |
| preview、options、authenticate、confirm | 通过卡片或系统验证，先发 5 分钟一次性票据与关联总数。确认时换取独立设备会话。WebAuthn 使用可发现凭据，挑战 2 分钟过期并单次消费 |
| status、link、pull、remove | 设备会话授权。按 16 个一批核验座位，单房失败独立返回。当前设备先关联，其他设备按需获取独立凭据。云端移除后保留当前设备的单房凭据，撤销其他设备对该座位的访问 |
| register、registered、forget、rotate | 添加通行密钥、移除通行密钥或换卡前需要当前卡或新的系统验证。新卡生效后原卡与未使用的预览票据失效，设备和通行密钥仍可独立管理 |
| revoke、continue、logout | 先停止目标设备的同步，再分批撤销各房间令牌与 WebSocket。页面中断时由 Alarm 继续，用户也可重试 |

`__key_*` 的 DO Storage 保存私有记录、秘密和会话的摘要、通行密钥公钥及计数器、房间授权和设备列表。授权按房号和成员生成，个人记录不保存房内消息或客户端座位令牌。`__key_challenge_*` 只存短期挑战期限。房间 DO 的私有 KV 保存对应成员的授权和设备凭据。单房应急回座会清除该房旧授权，已绑定设备用新令牌补验后才能再次关联。上述对象共用 NookRoom 类，无新增 Cloudflare 迁移。

新会话仅在本机保存，备用恢复码仅在创建或换码时展示。旧版角落簿仍走原协议。恢复卡 QR 使用 `#sync=` 片段，进入后从地址栏清理。初次恢复只下拉，明确开启或导入后才上行既有本机记录。当前客户端每把钥匙最多 100 个座位，最多 20 个已登记设备和 10 枚通行密钥。房间状态批查仍限制最近 30 条。

## 9. v2.13 专属名与个人密码

沿用 v2.12 会话、短期票据和分设备座位。个人密码和备用恢复码独立管理。新接口统一使用同源 JSON POST，凭据只进入请求体。

| /api/key/ 操作 | 约束 |
| --- | --- |
| setup | 创建随机身份，校验专属名和新密码，串行占用名称，发放首个设备会话。默认没有恢复卡 |
| password-preview | 经内部专属名索引定位身份，在身份对象内再次检查名称并验证密码。成功返回限时单次票据，不返回房号和座位令牌 |
| confirm | 沿用预览票据换取独立设备会话。正常密码恢复自动执行。已有旧簿或设备达到上限时，用户需确认，设备清单改变会拒绝错误替换 |
| set-password | 需要设备会话和当前密码、有效恢复卡或刚验证的票据。允许补设或更新密码。专属名设置后固定。清除待使用的验证票据和注册挑战 |
| register、forget、rotate、revoke | 有效会话之外，可重新输入当前密码完成敏感操作。初次主动生成卡片也使用 rotate |

专属名经 NFKC 规范化、去除首尾空白，允许 2–24 个字母、数字、短横线或下划线。索引使用小写名称的 SHA-256 摘要，独立于旧版角落簿别名。内部索引对象 `__key_name_*` 仅保存身份编号和有效期。活跃身份每天最多续期一次，密码更新也会续期。索引最长保留 182 天以覆盖续期间隔，身份闲置 180 天后停止验证。索引清理由 DO Alarm 处理。

自 v2.13.3 起，新密码使用每次独立生成的 16 字节随机盐、100,000 次 PBKDF2-HMAC-SHA256 和 256 位派生值。验证使用记录保存的参数。使用恒定时间比较。每个身份在 15 分钟窗口内密码连续失败 5 次后暂停密码验证至窗口结束。失败不延长身份有效期。浏览器的应用存储只留下设备会话及各房独立凭据，禁止在 URL、应用日志及反馈中记录密码。

## 10. v2.13.1 旧角落簿座位核验

- 旧版 `/api/vault/sync` 在确认合并、重新检查和升级时带 `checkSeats`。预览仍只返回汇总与指定角落的状态。合并前的预览不作为最终入座依据。
- 旧簿 DO 串行执行读取、核验、保存。沿用原来的删除记录与 30 条上限。后台仅核验新增或变更的候选凭证，完整检查每房最多发一次内部请求。一台设备的旧时间戳不影响凭证验证。房间只读检查成员和令牌，无需入房或延长保留期。
- 完整核验返回 `seatStates`。已验证、缺失、失效、暂不可查、成员冲突分别对应 `verified`、`needs_key`、`expired`、`unchecked`、`conflict`。目标房号不在结果中时显示未收录。遇到冲突保留云端原成员和本机另一成员。原始凭证不写入报告和日志。
- 切换到个人钥匙前由客户端再核对旧簿，过滤隐藏、未验证、已由其他个人钥匙管理的座位。核验超时或无可用座位时不发起开户。只有可关联的座位进入原有分批流程，每个房间继续验证授权。个人钥匙找回不上传新设备其他角落。

## 11. v2.13.2 数字密码兼容与改密

找回表单在提交时根据输入格式选择单一验证接口。4–6 位数字走 `/api/vault/restore-alias`，使用旧簿专属名、数字密码、预览标记和可选目标房号。新版个人密码仍走 `/api/key/password-preview`。不在按键、失焦、验证失败时额外发请求。只有用户明确确认后才执行旧簿合并。

`POST /api/vault/change-pin` 只接受旧簿改密。请求体包含专属名、当前旧簿授权码和新数字密码。复用旧版别名 DO，检查别名与旧簿授权一致，不创建新别名或角落簿，不触发房间同步。成功后只返回成功标志。旧版别名验证和更新按对象串行执行，避免过期请求回写旧摘要。保留旧版接口的失败次数限制。凭据禁止放在 URL、应用日志和文档中。

## 12. v2.15.2 关闭、找回和同步

- **关房**　客户端提交 `close_room` 后检查响应及 `snapshot.closed`。超时或结果不明确时只读复查房间状态。仅当服务端确认关闭才移除本机座位。房间记录首次 `closedAt`，广播结束快照后断开连接。关房期限优先于在线状态，七天到期清理该房数据。旧版曾推迟的任务在实例下次唤醒时纠正。独立角落簿的生命周期不变。
- **旧簿**　核验有效令牌，或在同一房间、同一角落簿的十分钟内，完成旧版本已签发且仍有效的授权回执。普通保存、重复同步、房号、昵称和成员编号都不能创建授权。v2.10 未保存归属证明的旧记录返回 `needs_key`。用户可同步仍有有效凭证的设备，或仅为该房验证座位码及可选房间口令。
- **纪念墙**　首屏保留 16 张。新增、删除和五子棋奖牌写入更新 `wallVersion`。`GET /api/rooms/:id/wall-notes` 校验成员和座位凭据，以 `created_at DESC, id DESC` 游标读取。版本变化时重取已展开的页并取消旧请求。数据库通过 `CREATE INDEX IF NOT EXISTS` 建立 `wall_notes_recent`。用户删除作品后，界面等待服务端快照生效。
- **重试**　心愿提交目标状态及 `expectedVersion`，服务端忽略过期写入。每个成员最多保留 128 个受支持操作的近期标识，防止重复新增、切换和加油。新客户端重试复用原标识，旧客户端未提供新字段时保留兼容逻辑。
- **回访**　北京时间建房日按自然日汇总。房龄满 20 小时到未满 48 小时内首次回访计一次。当天结束满 48 小时后整日纳入回访率，观察中日期保留独立标记。

## v2.16 每日陪伴与和好

`care` 房间 KV 保存提议、开心片段、双方同意、本轮欣赏和期望，以及最近 128 个操作标识。服务端校验双人加入和双方欣赏后才接受每人一条期望。暂停清空本轮同意与对话，开心罐和提议保留最近 100/40 条。

`today_together` 按 UTC+8 日期累积双方在线时长，心跳和快照采样单次最多补 30 秒，长时间无连接不回填。它是连接活跃的近似时长，不代表真实注视屏幕的时间。每日植物展示和时长重新开始，原窗台成长不清空。

`invite_daily_fortune` 当天站内邀请冷却 30 秒，分享沿用房间邀请。你画我猜结束后服务端允许双方查看答案，猜中时用轮次 ID 写入纪念墙并更新作品版本。运动启动范围为 5–180 分钟。
