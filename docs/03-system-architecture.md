# TwoNook 系统设计与全栈架构手册

> 适用版本：`v1.10`（`https://twonook.com`）｜最后更新：2026-12-15
> 本文档面向后续接手开发、架构评审或 AI 协作，完整说明 TwoNook 的产品设计原则、前后端架构、实时双通道同步、SQLite 数据模型、音频/出图引擎与安全隐私边界。

---

## 1. 产品设计核心原则

TwoNook（**「两个人的安静角落 / A quiet nook for two」**）针对现有双人互动应用「强迫下载 App、断火花焦虑、强绑粉红恋爱风、题库枯竭」四大痛点，确立了四条不可违背的设计红线（详见 [AGENTS.md](../AGENTS.md)）：

1. **零下载 3 秒进房**：无需手机号注册、无 App Store 下载墙，发送一条 `https://twonook.com/r/<roomId>` 链接，对方起个昵称即可 3 秒进入双人实时互动；支持 PWA 添加到手机主屏幕。
2. **绝对反 KPI 陪伴**：严禁「断签惩罚」「火花熄灭」「宠物饿死/生病」等焦虑机制；窗台 10 阶风景小物只增不减、不展示数字积分，离线状态用温柔的「刚刚还在 / X 分钟前来过」表达。
3. **全关系友好**：采用暖米白 / 柔和陶土 / 鼠尾草绿 / 暮光暖灯的手绘编辑风，覆盖情侣、闺蜜、轻熟破冰与学习/摸鱼搭子，中英双语一键切换（`zh` / `en`）。
4. **移动端单手优先**：以 `390×844` 竖屏单手拇指操作为基准（底部固定 3-Tab Dock、所有输入框 `text-base sm:text-sm` 防 iOS Safari 自动放大、完整安全区适配）。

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
    HallwayDO["走廊单例: __hallway_registry__\n亮灯窗台异步偶遇索引 (24h TTL, 上限 24 扇)"]
    FeedbackDO["反馈单例: __feedback_inbox__\n用户意见私密收件箱 (Bearer Admin Key 鉴权)"]
  end

  UI --> Socket
  UI --> Audio
  UI --> Canvas
  UI --> LS
  Socket -->|"HTTPS /api/rooms/* & WSS /ws/*"| Worker
  UI -->|"GET / & 静态资源"| Worker
  Worker -->|"静态文件 / 浏览器正常访问 /r/:id"| Assets
  Worker -->|"爬虫抓分享卡片 /r/:id"| RoomDO
  Worker -->|"房间实时与读写"| RoomDO
  Worker -->|"GET/POST /api/hallway"| HallwayDO
  Worker -->|"POST/GET/DELETE /api/feedback"| FeedbackDO
```

### 为什么这套架构天然具备高并发与零运维优势？
- **强隔离水平扩展**：每对用户独占一个 `NookRoom` Durable Object 实例，10,000 对用户同时在线互不争抢锁与数据库 I/O。
- **WebSocket Hibernation API**：房间无人说话或离开时内存自动休眠（不计费），消息到达或重连时毫秒级唤醒。
- **90 天自动清理 Alarm**：房间长期无互动超过 90 天，DO 内置 Alarm 自动清空过期 SQLite 数据，防止存储无限膨胀。
- **零媒体带宽成本**：7 条环境白噪音/圣诞音乐完全在客户端实时合成 32kHz PCM；所有 `1080×1440` 拍立得与二维码海报完全由客户端 Canvas 2D 绘制。

---

## 3. 代码目录与核心模块映射

```text
twonook/
├── wrangler.jsonc              # Cloudflare Workers、自定义域名、ASSETS 与 DO 绑定配置
├── vite.config.ts              # Vite + Tailwind v4 构建与路径别名 (@shared / @web)
├── public/                     # PWA manifest、图标与 1200×630 分享封面 (og-card.png)
└── src/
    ├── shared/                 # 前后端共享的纯 TypeScript 领域层（零浏览器/Node 依赖）
    │   ├── protocol.ts         # 全部 HTTP DTO、RoomSnapshot、WS Client/Server 消息契约
    │   ├── i18n.ts             # 中英双语工具 t()、头像/氛围/微碰/轻状态/7 条音轨元数据
    │   ├── prompts.ts          # 7 大题包共 116 道双语盲答题（含圣诞限定 & 免打字二选一）
    │   ├── windowsill.ts       # 10 阶治愈窗台小物定义与静默解锁门槛
    │   └── safety.ts           # 亮灯走廊公开文本风控（拦截外链/微信/QQ/手机号/引流）
    │
    ├── worker/                 # Cloudflare Workers + Durable Objects 后端
    │   ├── index.ts            # HTTP/WS 路由网关、动态 OG 注入、批量状态查询、管理员鉴权
    │   └── NookRoom.ts         # Durable Object 核心实现（SQLite、WS Hibernation、房间逻辑）
    │
    └── web/                    # React 19 + Tailwind v4 前端 SPA
        ├── App.tsx             # 客户端路由（/、/r/:id、/admin/feedback）、主题与语言状态
        ├── index.css           # 语义色令牌（日/夜高对比度）、窗台/微碰 GPU 动画关键帧
        ├── lib/
        │   ├── useNookSocket.ts   # 双通道实时 Hook（HTTP/2 极速首屏 + WSS 升级 + 心跳重连）
        │   ├── audioEngine.ts     # AudioEngine v2（32kHz PCM WAV + <audio> 锁屏保活 + 叠音）
        │   ├── polaroidExport.ts  # 1080×1440 拍立得、涂鸦明信片、房间邀请卡、品牌分享海报
        │   └── storage.ts         # 本机多角落列表、座位凭据、已读游标、跨标签页同步 Key
        └── components/
            ├── LandingView.tsx         # 首页（3 秒建房、活窗台试听、亮灯走廊、多角落列表）
            ├── LandingWindowsillHero.tsx # 首页交互式迷你窗台（试听细雨/昼夜预览）
            ├── JoinRoomView.tsx        # 受邀入房页 + 满员页「找回我的座位」验证入口
            ├── RoomView.tsx            # 双人房主容器（顶栏、窗台、3 Tab 保活、离线补播、弹窗）
            ├── WindowsillStage.tsx     # 10 阶窗台 SVG 主舞台、3 套窗景、圣诞装扮、全小物点击
            ├── QuietPresencePanel.tsx  # Tab 1 无声陪伴（微碰、留言条、慢递信、7 音轨叠音、专注钟）
            ├── BlindPromptPanel.tsx    # Tab 2 盲盒默契翻牌（7 题包、快选、自定义出题、拍立得）
            ├── DoodleWallPanel.tsx     # Tab 3 同屏涂鸦画板（4 套底图模板、随机画题、纸条墙）
            ├── TimeCapsuleCard.tsx     # 窗台慢递信（1/3/7/30 天定时双开时间胶囊）
            ├── NookListContent.tsx     # 多角落智能排序列表（筛选/未读摘要/去回应/一键发邀请）
            ├── NookSwitcher.tsx        # 房内顶部角落切换抽屉 + 25 秒后台未读数字徽章
            ├── NudgeAnimations.tsx     # 4 套手绘指尖微碰全屏非遮挡动画
            ├── HallwaySection.tsx      # 首页「亮灯窗台走廊」异步偶遇列表
            ├── LightWindowModal.tsx    # 点亮走廊窗台发布弹窗
            ├── InviteShareModal.tsx    # 房间高转化智能悬念分享弹窗 + 二维码邀请函
            ├── ShareSiteModal.tsx      # 全站品牌安利弹窗 + 品牌二维码海报
            ├── PolaroidPreviewModal.tsx# 拍立得预览弹窗（微信长按存图 / 原生分享 / 下载）
            ├── RoomModals.tsx          # 房间设置（外观/口令/锁定/座位切换）与记忆标本抽屉
            ├── FeedbackModal.tsx       # 用户反馈弹窗
            ├── AdminFeedbackView.tsx   # /admin/feedback 管理员私密意见收件箱
            └── ModalDialog.tsx         # 统一无障碍弹窗基座（焦点陷阱、Esc 关闭、安全区）
```

---

## 4. 实时双通道与状态同步机制

针对微信内置 WebView 及国内弱网环境偶尔阻塞 `wss://` 握手的问题，TwoNook 设计了 **HTTP/2 秒开 + WebSocket 实时升级 + 无缝降级** 的双通道引擎（[useNookSocket.ts](file:///Users/peakom/peak/twonook/src/web/lib/useNookSocket.ts)）：

1. **首屏秒开（Bootstrap via HTTP/2）**：进入房间后立即复用意图已有 HTTPS 连接调用 `POST /api/rooms/:id/join`，百毫秒内拿到完整 `RoomSnapshot` 渲染窗台，不阻塞在 WebSocket 握手上。
2. **后台升级 WebSocket**：并行建立 `wss://twonook.com/ws/:roomId`，连上后接管低延迟实时同步（涂鸦笔触流式广播、光标、微碰、打字态），并通过 20 秒心跳 + 8 秒 `pong` 超时检测死连接自动重连。
3. **自动降级与增量 `rev` 轮询**：若 `wss://` 受限，自动切至 HTTPS 轮询模式（`GET /api/rooms/:id/snapshot?since=<rev>`）。服务端维护复合版本号 `rev`，无变更时仅返回约 91 字节的 `{ unchanged: true, rev, serverNow }`，极大降低流量与 CPU 开销。
4. **精准在线判定与防误判**：
   - 在线判定综合 **有效 WebSocket 连接** 与 **15 秒内 HTTP 心跳**；
   - `webSocketClose` 立即清除该成员的 `httpHeartbeats` 缓存，避免关闭标签页后仍短暂显示在线；
   - 离线时按 `lastSeenAt` 计算温柔相对时间（`刚刚还在 / X 分钟前来过`）；对方活跃时通过 `lastActiveAt` 显示柔和的 `刚刚活跃 / 动笔中`。
5. **跨标签页座位一致性**：同一浏览器打开同一房间的多个标签页时，通过 `window.addEventListener('storage')` 监听房间 Profile Key 变化，切换座位后所有标签页自动对齐，防止旧标签页覆盖新座位。

---

## 5. Durable Object SQLite 数据模型

`NookRoom` 类复用于 3 种角色（普通双人房、走廊单例、反馈单例），在构造阶段通过 `CREATE TABLE IF NOT EXISTS` 自动初始化 9 张表（[NookRoom.ts](file:///Users/peakom/peak/twonook/src/worker/NookRoom.ts)）：

| 表名 | 归属 DO 实例 | 核心字段与用途 |
| :--- | :--- | :--- |
| `kv` | 双人房 | 房间配置与实时状态键值表：`vibe`、4 位口令 `passcode_hash`、`locked`、`warmth_points`、`soundscape`、`focus_timer`、`prompt_round`、`window_scene`、`festive_theme`、`doodle_template`、`lamp_on`、`recent_nudge`、`recent_cat_pet`、`last_activity_at` |
| `members` | 双人房 | 成员表（上限 2 人）：`id`、`name`、`avatar`、`mood`、`joined_at`、`last_seen_at`、`last_active_at` |
| `prompt_history` | 双人房 | 已翻牌盲答历史归档（最多保留近期记录，含双方答案与贴纸反应） |
| `doodle_strokes` | 双人房 | 当前画布上的矢量笔触序列（支持按成员撤销本人最后一笔） |
| `wall_notes` | 双人房 | 涂鸦纸条墙（保留最近 12 张画作快照） |
| `whisper_notes` | 双人房 | 角落留言条（保留最近 12 条，支持本人收回与对方点亮 `♥`） |
| `time_capsules` | 双人房 | 窗台慢递信（`unlock_at` 到期前服务端严格过滤对方正文，返回 `partnerHasWritten` 布尔标记） |
| `hallway_windows` | `__hallway_registry__` | 亮灯窗台走廊索引（`room_id`、`host_name`、`intent`、`note`、`expires_at`；24h 自动过期、上限 24 扇，被推门后原子删除） |
| `feedback_items` | `__feedback_inbox__` | 用户意见收件箱（`category`、`message`、`contact`、`page_path`、`device_hint`、`created_at`） |

### 服务端隐私与边界保护
- **盲答翻牌前脱敏**：`buildSnapshotFor(viewerId)` 在双方未同时锁定答案前，绝不下发对方真实答案文本，仅下发已提交成员 ID 列表。
- **慢递信到期前脱敏**：未到 `unlockAt` 时间戳前，服务端屏蔽对方信件正文，防止前端抓包偷看。
- **列表状态成员鉴权**：`POST /api/rooms/status` 转发 `memberId` 给 `/internal/meta`，仅当 `memberId` 确属本房成员时，才返回留言摘要、未看微碰、对方轻状态与待翻牌提示；未加入该房间的外部请求只拿到最基础的房主昵称与人数。

---

## 6. HTTP / WebSocket 接口速查

### 对外 HTTP 路由（[src/worker/index.ts](file:///Users/peakom/peak/twonook/src/worker/index.ts)）

| 方法与路径 | 说明 |
| :--- | :--- |
| `GET /api/health` | 健康检查，返回 `{ ok: true, service: 'twonook' }` |
| `POST /api/rooms` | 创建新双人角落（生成 8 位高熵房号，初始化 DO） |
| `GET /api/rooms/:id` | 获取公开房间元信息（供受邀加入页展示房主、人数、是否需口令） |
| `POST /api/rooms/status` | 批量查询最多 12 个角落的实时状态（驱动首页列表与顶部未读徽章） |
| `POST /api/rooms/:id/reclaim` | 满员房间通过选择成员名（+ 4 位口令校验）找回座位 |
| `POST /api/rooms/:id/join` | HTTP/2 通道入房与首屏快照拉取 |
| `GET /api/rooms/:id/snapshot` | HTTP/2 增量快照轮询（支持 `since=<rev>` 省流） |
| `POST /api/rooms/:id/action` | HTTP/2 通道提交交互指令（与 WS 指令格式完全统一） |
| `GET /ws/:id` | WebSocket 实时长连接升级入口 |
| `GET /r/:id` | 房间页入口：真实浏览器直出静态 SPA；社交/微信爬虫经 `HTMLRewriter` 动态注入悬念 OG 标题 |
| `GET / POST /api/hallway` | 读取亮灯走廊列表 / 发布新窗台（强制过 `safety.ts` 风控校验） |
| `POST /api/feedback` | 提交用户意见反馈（自动提取设备与浏览器指纹如 `iOS · 微信`） |
| `GET / DELETE /api/feedback` | 管理员查看/删除反馈（需 `Authorization: Bearer <FEEDBACK_ADMIN_KEY>`） |

### WebSocket 核心消息类型（[src/shared/protocol.ts](file:///Users/peakom/peak/twonook/src/shared/protocol.ts)）
- **成员与状态**：`join`、`update_profile`、`set_mood`、`set_lock`、`set_passcode`、`ping`
- **陪伴与窗台**：`nudge`、`set_soundscape`、`focus_control`、`set_window_scene`、`set_festive_theme`、`poke_sill`、`pet_cat`、`add_whisper`、`delete_whisper`、`heart_whisper`
- **慢递信**：`create_capsule`、`seal_capsule`、`delete_capsule`
- **盲盒翻牌**：`draw_prompt`、`prompt_typing`、`submit_answer`、`react_prompt`
- **同屏涂鸦**：`set_doodle_template`、`stroke_start`、`stroke_point`、`stroke_end`、`stroke_commit`、`undo_stroke`、`clear_canvas`、`pin_note`、`delete_note`

---

## 7. 客户端音频引擎与出图引擎

### 7.1 AudioEngine v2（锁屏保活与高辨识度 7 音轨）
位于 [src/web/lib/audioEngine.ts](file:///Users/peakom/peak/twonook/src/web/lib/audioEngine.ts)，彻底解决移动端 Safari 锁屏断音与 Web Audio `interrupted` 失声问题：
- **离线 PCM 烘焙 + 持久化 `<audio>`**：点击任意音轨时，客户端纯算法合成 16 秒 32kHz 立体声 PCM 并封装为内存 WAV `Blob`（带首尾无缝交叉淡化），交由持久化 `<audio loop playsinline>` 播放；
- **系统级锁屏控制**：接入 `navigator.mediaSession` 元数据与播放/暂停回调，锁屏及后台切应用仍可持续听雨/听歌；
- **7 条差异化音轨 + 双层自由叠音**：`rain`（细雨）、`fireplace`（低频炉火+干脆木柴爆裂声）、`stream`（泉水叮咚冒泡与五声水滴）、`bowl`（174/220Hz 颂钵泛音拍频）、`wind`（山林微风）、`pink`（暖粉噪）、`christmas`（16 秒八音盒《铃儿响叮当》）；支持任意两条音轨 59ms 内实时混音叠加；
- **独立短音效通道**：短促提示音（`join` / `nudge` / `flip` / `purr` / `chime` / `vinyl` / `jingle`）走独立 `AudioContext` + `DynamicsCompressorNode` 限幅，互不打断长背景音。

### 7.2 Canvas 2D 高清出图引擎
位于 [src/web/lib/polaroidExport.ts](file:///Users/peakom/peak/twonook/src/web/lib/polaroidExport.ts)，纯前端零成本输出 `1080×1440`（3:4）高清 PNG：
- 支持 4 类卡片：**默契翻牌拍立得**、**同屏涂鸦明信片**（自动渲染井字棋/左右接力/四格底图）、**房间二维码纸质邀请函**、**TwoNook 品牌安利二维码海报**；
- 内置 CJK + Latin 智能断行、手绘矢量头像、本地打包字体防乱码，并在微信内置浏览器中自动切换为长按保存引导（[PolaroidPreviewModal.tsx](file:///Users/peakom/peak/twonook/src/web/components/PolaroidPreviewModal.tsx)）。
