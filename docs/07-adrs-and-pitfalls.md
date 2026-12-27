# TwoNook 核心架构决策与避坑清单（ADRs & Pitfalls）

> 适用版本为 `v2.15.2`｜最后更新 2026-12-18
> 收录产品迭代中涉及数据保护、移动端体验和实时同步的设计决定。旧版本记录按当时的实现保留，最新边界见文末。

---

## ADR-01：为什么必须采用「HTTP/2 秒开 + WebSocket 实时升级 + `rev` 轻量轮询」双通道？

- **背景与踩坑**：在微信内置 WebView 及国内移动弱网环境下，直连 `wss://` 经常出现握手耗时数秒甚至直接被拦截超时，导致用户进房白屏或点按钮无响应。
- **当前方案**（[useNookSocket.ts](../src/web/lib/useNookSocket.ts) + [NookRoom.ts](../src/worker/NookRoom.ts)）：
  1. 进房第一步复用浏览器已有 HTTPS/HTTP2 连接调 `POST /api/rooms/:id/join`，百毫秒拿到首屏快照；
  2. 后台异步升级 `wss://`；如果握手失败或断开，自动切至 `GET /api/rooms/:id/snapshot?since=<rev>`；
  3. 服务端维护复合版本号 `rev`，无状态变化时仅返回约 91 字节的 `{ unchanged: true, rev, serverNow }`。
- **禁止改动**：**不可删除 HTTP/2 `/join`、`/snapshot`、`/action` 路由**；新增任何实时指令时，必须复用 `NookRoom.ts` 统一的 `handleClientMessage()`，保证 WS 与 HTTP/2 双通道 100% 同步生效。

---

## ADR-02：为什么背景环境音改用「离线 PCM 合成 WAV Blob + `<audio>`」，而不是持续运行的 `AudioContext`？

- **背景与踩坑**：iOS Safari 与微信 WebView 下，纯 `AudioContext` 只要锁屏、切后台或接电话就会进入 `interrupted` / `suspended` 状态导致突然失声，且锁屏界面没有媒体控制条；另外 `HTMLAudioElement.volume` 在 iOS Safari 上为只读属性。
- **当前方案**（[audioEngine.ts](../src/web/lib/audioEngine.ts)）：
  - 长循环背景音（10 条单轨纯净音轨）由纯 JS 离线合成 16 秒 32kHz 立体声 PCM 并封装为内存 WAV `Blob`，交给持久化 `<audio loop playsinline>` 播放，同时注册 `navigator.mediaSession` 元数据与播控回调，实现**锁屏后稳定续播**；
  - 短提示音（进房、微碰、翻牌、撸猫、风铃、黑胶、圣诞树）走独立短音效 `AudioContext` + `DynamicsCompressorNode`，互不干扰。
- **禁止改动**：**不要把长背景音改回 `AudioContext.createBufferSource().loop`**；新增音轨时务必遵守 RMS `~0.18–0.21`、Peak `<= 0.85` 与首尾 0.35s 交叉淡化。

---

## ADR-03：为什么 `/r/:roomId` 必须区分「爬虫」与「真实浏览器」？

- **背景与踩坑**：为了让微信/微博/Twitter 转发链接时展示房主昵称和悬念标题（动态 OG），`src/worker/index.ts` 使用了 `HTMLRewriter`。早期对所有请求都先查一次 DO 再注入 OG，导致真实手机打开 `/r/:roomId` 时多出一次跨洲 DO 往返，首屏明显变慢。
- **当前方案**（[src/worker/index.ts](../src/worker/index.ts)）：
  - `shouldInjectDynamicOg(request)` 识别 `Sec-Fetch-Mode: navigate` + 移动浏览器 UA，真实用户访问直接零延迟返回静态 `index.html`；仅对链接预览爬虫查询 DO 并动态替换 `<meta property="og:*">`。
- **禁止改动**：**不要在真实浏览器访问 `/r/:id` 的主路径中重新引入同步 DO 查询**。

---

## ADR-04：为什么必须保留「跨标签页 `storage` 座位同步」与「关闭 WS 立即清理 `httpHeartbeats`」？

- **背景与踩坑**：
  1. 用户在同一浏览器开两个标签页，旧标签页停在座位 A，新标签页切到座位 B 后，旧标签页一收到心跳就会把座位 A 写回 `localStorage`，导致刷新后「自己莫名其妙又变回另一个人」；
  2. 用户刚进房（HTTP `/join` 记了 15 秒心跳）立刻关掉网页，WebSocket 虽已关闭，但因 `httpHeartbeats` 尚未过期，对方还会看到其多在线 15 秒；
  3. 旧连接卸载后残余 `onmessage` 若不校验连接实例，会把旧身份快照刷进新状态。
- **当前方案**：
  - [RoomView.tsx](../src/web/components/RoomView.tsx) 通过 `lastSavedProfileKeyRef` 与 `window.addEventListener('storage')` 监听 `getRoomProfileStorageKey(roomId)` 变化，多标签页自动对齐座位；
  - [NookRoom.ts](../src/worker/NookRoom.ts) 在 `webSocketClose` 中立即 `this.httpHeartbeats.delete(att.memberId)`；
  - [useNookSocket.ts](../src/web/lib/useNookSocket.ts) 为每条 WS 连接加 `cancelled` / 实例校验与 8 秒 `pong` 超时断线检测。
- **禁止改动**：**不可删掉 `storage` 跨标签页监听，不可移除 `webSocketClose` 对 `httpHeartbeats` 的清理**。

---

## ADR-05：为什么 `NookSwitcher` 顶栏绿点在 2 人房必须表示「对方在线」？

- **背景与踩坑**：在 2 人房里，顶栏写着「`● 与 peak`」，早期圆点绑定的是「自己的 WS 是否连上」，结果对方离线时旁边却亮着绿点，让用户误以为对方在线。
- **当前方案**：2 人房中顶栏圆点绑定 `partnerOnline`（对方在线亮绿、离线灰、自己断网亮琥珀色）；1 人房未加入对方时才表示本机连接状态。

---

## ADR-06：为什么 `ModalDialog` 绝不能把 `onClose` 放进焦点初始化 `useEffect` 的依赖数组？

- **背景与踩坑**：在 HTTP/2 轮询模式下，父组件每隔几秒随快照更新重渲染，传入的匿名 `onClose={() => setOpen(false)}` 引用会变化；若 `ModalDialog` 的初始化焦点 `useEffect` 依赖了 `onClose`，每隔 3 秒焦点就会被强行拉回弹窗容器，导致用户在弹窗里的 `<input>` 根本打不了字！
- **当前方案**（[ModalDialog.tsx](../src/web/components/ModalDialog.tsx)）：使用 `onCloseRef.current = onClose` 保存最新回调，焦点初始化 `useEffect` 仅依赖 `[open]`。

---

## ADR-07：为什么所有隐私数据都必须在服务端 `NookRoom.ts` 脱敏，不能只靠前端隐藏？

- **背景与踩坑**：盲答翻牌前、慢递信到期前、以及未加入房间的陌生人调用 `/api/rooms/:id` 时，如果服务端把原文下发给前端再隐藏，打开 DevTools Network 就能偷看。
- **当前方案**（[NookRoom.ts](../src/worker/NookRoom.ts)）：
  - `buildSnapshotFor(viewerId)` 严格校验：盲答未双方同时提交前绝不返回对方答案文本；慢递信未到 `unlockAt` 前绝不返回对方信件正文；
  - `/internal/meta` 校验 `isMemberViewer` 后才返回 `partnerSummary`、`latestWhisper.text`、`latestNudge` 与 `promptWaitingOnMe`；
  - `/api/rooms/status` 必须传入本机 `memberIds` 及对应 `seatTokens`，排除自身心跳，彻底避免单人房误报「对方在线」。

---

## ADR-08：为什么微信分享封面必须保留真 PNG（`public/og-card.png`），微信内必须隐藏 `<a download>`？

- **背景与踩坑**：
  - 微信、QQ 与多数社交 App 链接卡片爬虫不渲染 `.svg` 作为 `og:image`，只会退化为默认灰图标；
  - 微信内置 WebView 屏蔽 Blob URL 的 `<a download>` 点击行为，用户点「保存图片」毫无反应。
- **当前方案**：
  - `public/og-card.png` 为 `1200×630` 真 PNG 封面；
  - [PolaroidPreviewModal.tsx](../src/web/components/PolaroidPreviewModal.tsx) 检测微信 UA 后隐藏 `<a download>`，引导用户直接长按图片保存到相册。

---

## ADR-09：为什么涂鸦画板用「透明 Canvas + CSS 点阵纸背景」，且撤销限定为本人上一笔？

- **背景与踩坑**：若把点阵背景直接画进 Canvas，橡皮擦一擦就会把点阵擦出白洞；若双人同画时点「撤销」直接删全局最后一笔，很容易把对方刚画好的线条删掉。
- **当前方案**（[DoodleWallPanel.tsx](../src/web/components/DoodleWallPanel.tsx) + [polaroidExport.ts](../src/web/lib/polaroidExport.ts)）：
  - 画板 Canvas 保持透明，点阵纸与底图模板放在下层 CSS/SVG，导出明信片 PNG 时再由 Canvas 合成完整底色与底图；
  - 服务端 `undo_stroke` 仅删除 `authorId === senderId` 的最后一笔。

---

## ADR-10：为什么严禁修改或删除 `wrangler.jsonc` 中的 `migrations`？

- **背景与后果**：Cloudflare Durable Objects 的 SQLite 存储与 `migrations` 中的 `new_sqlite_classes: ["NookRoom"]` 强绑定；如果更改类名或删除 migration，Cloudflare 会销毁已有 DO 实例的 SQLite 数据，导致所有线上历史房间清空。
- **安全演进方式**：永远保持 `class_name: "NookRoom"` 不变；新增表结构或全局模块时，在 `NookRoom.ts` 构造函数里用 `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` 幂等扩展，并用单例名（如 `__<feature>_registry__`）承载全局功能。

---

## ADR-11：为什么必须实行「房间级独立 `memberId` + 4 位个人座位码 + 禁止顶掉在线座位 + 1 人房同名拦截」？

- **背景与踩坑（`byndkvd3` 实测案例）**：
  1. 房主建房后换另一个浏览器打开自己的 1 人链接，系统未拦截同名导致自己把第 2 个座位也占满（形成 `["Milktea", "Milktea"]`）；
  2. 满员页「找回座位」直接点击名字即可无校验顶入，甚至能直接顶掉此刻在线的对方，用户极易手滑串成对方身份；
  3. 跨房间复用全局 `memberId` 会让一次串号污染本机其他房间。
- **当前方案**（`NookRoom.ts`、`JoinRoomView.tsx`、`RoomModals.tsx`、`storage.ts`）：
  - 新建/入房一律生成房间级全新 `memberId`；`saveRoomProfile(..., { syncGlobal: false })` 确保找回/切换座位不污染全局默认昵称；
  - 1 人房检测到与房主同名时拦截 `DUPLICATE_NICKNAME`，引导房主回到原座位而非占掉第 2 座；
  - 每人分配私有 4 位 `seat_code`，仅本人可见。回座需个人座位码，设有房间口令时同时验证。连续输错 5 次锁定 15 分钟。回归链接只打开验证入口。有效角落簿可恢复座位凭据。
  - 仅允许新建私密房的房主在没有互动、对方已离线时纠正误占。老房间默认禁用。要和新伙伴相处请另开角落。

---

## ADR-12：为什么首屏提速采用「HTML 并行预热 + 哈希资产专属 SW」，绝不缓存 HTML 或 `/api/*`？

- **背景与踩坑（`v2.8`）**：此前访问 `/r/:id` 需要「下载 HTML → 下载 JS → 解析 React → 再发 `/api/rooms/:id`」四级串行，且 Cloudflare Assets 默认下发 `max-age=0`，二次打开仍需重新协商。
- **当前方案**（`index.html`、`public/_headers`、`public/sw.js`、`vite.config.ts`）：
  - `index.html` 内联暗/浅启动壳消除白屏，并在 `/r/:id` 立即发起并行 `fetch` 挂到 `window.__TWONOOK_PRELOAD__`，由 `JoinRoomView` / `useNookSocket` 零等待复用；
  - `public/_headers` 仅为带哈希的 `/assets/*` 开启 `Cache-Control: public, max-age=31536000, immutable`；`public/sw.js` 仅缓存 `/assets/*` 与静态图标，**严禁缓存 HTML、`/api/*` 与 `/ws/*`**，彻底杜绝发版后用户卡旧页面或实时同步异常。

---

## ADR-13：为什么「初见破冰」必须通过 `vibe === 'icebreaker'` 维度隔离，而不是重做第二套页面？

- **背景与权衡（`v2.9–v2.9.2`）**：熟人角落与陌生人破冰共享 90% 的底层能力（实时窗台、5 连测、你画我猜、五子棋），若拆成两套系统会增加维护负担，且熟了之后关系无法无缝延续。
- **当前方案**：统一通过 `vibe === 'icebreaker'` 动态裁剪体验——自动切换礼貌微碰组、引导房主先答 5 题再发悬念邀请、展示 3 阶防冷场救场条（`RoomView` 动态 `import('@shared/prompts')` 不增大首屏包）、并在熟悉后一键平滑升级为熟人氛围，零冲突且不打扰老用户。

---

## ADR-14：为什么非微信平台必须支持「首页输房号 + 无链接纯文字口令」？

- **背景与现实（`v2.9.3`）**：Soul、探探、青藤、小红书私信、抖音私信等多数交友与内容平台既屏蔽外部 URL，又会拦截含二维码的图片；如果只提供链接和二维码，在非微信渠道几乎无法传播。
- **当前方案**（`LandingView.tsx`、`i18n.ts`、`SoloConnectCard.tsx`、`InviteShareModal.tsx`、`polaroidExport.ts`）：
  - 首页卡片顶部常驻「点亮新角落 / 输房号进入」切换，内置智能房号提取器可从纯 8 位码或整段粘贴文案中识别房号；
  - 分享入口同时提供「带链接版」「无链接防屏蔽纯文字版（不含 `http/https`）」与「醒目标注房号的二维码图」，盲盒题卡支持「仅复制纯文字问题」，覆盖全社交平台。

---

## ADR-15：为什么必须守住「3 级表面层级」与「1 人极简待客室」，禁止继续往首屏堆白卡？

- **踩坑现象（`v2.9.3` → `v2.10`，Impeccable Run #3）**：连续 15 轮功能加法后，全站几乎所有区块无差别套用 `.nook-card + 1px border`，导致页面缺乏纵深感（H8 跌至 `1/4`）；390×844 移动端首页主按钮掉出首屏；1 人空房首屏塞进 32+ 控件且对着空气展示微碰与留言，造成强烈「进来不知道做什么」的压迫感。
- **固化红线（`index.css`、`LandingView.tsx`、`WindowsillStage.tsx`、`RoomView.tsx`、`QuietPresencePanel.tsx`）**：
  - **严禁框中套框与全员白卡**：仅主舞台（`.nook-stage`）与当前唯一核心任务用白卡托起，轻量功能（如指尖微碰、说明区）直接落于 `--bg-paper` 纸面并用留白与细分割线分组；`JoinRoomView` 嵌套窗台必须传 `frameless`；
  - **严格区分 1 人待客态与 2 人常态**：`members.length < 2` 时隐藏空房指尖微碰与留言条，专注「邀请 / 先埋悬念 + 试听细雨」，禁止空房对空气暴露双人互动；
  - **禁止空闲态自曝横幅与全站常驻开发者反馈块**：`NextActionBanner` 仅在对方有待响应项时才渲染；房内反馈统一收口于设置弹窗内，保持两人空间私密感；
  - **功能徽标字号底线**：全站禁止使用 `text-[10px]`，长说明段落保持 `text-xs (12px)` 且在 `--bg-muted` 上维持 `>= 4.5:1` 对比度。

## ADR-16 独立座位凭据与恢复确认

成员编号会出现在双方快照中，只作为引用。服务端对 HTTP、WS 和列表摘要统一验证独立凭据。回座会轮换凭据，旧客户端需重新验证。升级步骤见[发布手册](04-deployment-and-ops.md)。

打开角落簿链接只预填恢复码，并清除地址栏中的参数。预览请求不含本机记录。只有用户确认后才合并并切换绑定。后台任务应检查绑定是否改变，避免将新数据同步到之前的角落簿。

## 个人钥匙的授权边界

一次身份验证可以找回已关联的有效座位。房间仍独立校验成员和令牌，禁止将本人昵称、房号或四位码作为跨房授权。设备撤销只收回相应设备的会话和座位令牌。若曾泄露恢复卡还应更换卡片，通行密钥也可单独移除。旧版备份不自动删除，可能保有首次关联设备的原始凭据，必要时可用本房座位码重新验证并更新个人钥匙中的该房关联。

## v2.13 个人密码与旧凭据

单房座位码和旧版专属名短 PIN 均不能直接充当个人密码。原用户需主动验证，旧凭据只在原有范围内生效。补设密码沿用同一身份，不迁移或复制房间。改密保留原有设备、卡片和通行密钥，需另行撤销不再信任的入口。没有备用验证方式时，忘记密码无法仅凭设备会话重置。

## v2.13.1 预览与确认之间的变化

不得将预览的缺失或过期状态沿用到确认之后。确认前另一台设备可能刚补齐有效凭证，反之原凭证也可能刚被撤销。合并以房间核验为准，回座还要检查本机当前成员和令牌是否吻合。禁止用最近访问时间判定座位所有权。升级前如无法核验旧簿，保留旧绑定。

## v2.13.2 密码路由

不要按顺序轮询新旧密码接口。两个专属名索引、鉴权和失败计数相互独立。禁止把旧数字密码自动升级为个人密码、默认尝试单房回座或在修改密码时附带合并。改密和同一专属名的验证需串行，避免并发更新使旧密码重新生效。

## ADR-17 以服务端确认决定本机记录的去留

网络异常可能发生在服务端提交之后。关房先查结果再离开，删除作品保留原件直到确认。心愿写入显式完成状态和版本，重试沿用请求标识。即使仍有连接，已关闭的房间也按首次关闭时间清理。

## ADR-18 角落簿条目不证明成员归属

旧簿持有者能查看自己的列表。取得房内座位仍需有效令牌或房间端已签发的有效回执。无凭据的历史记录只对相关房间补验。拒绝以保存次数或客户端访问时间推断身份。

## ADR-19 区分等待和加载失败

v2.27.2 的启动壳和页面组件在 6.5 秒后显示等待与重试选项，继续原下载。旧逻辑会在弱网下打断本来能够完成的请求，浏览器禁用会话存储时还有机会反复刷新。入口模块明确加载失败时，首次导航使用 `_r` 保留原路径并重试一次。重试标记存在或已离线时显示手动入口。

后台预取失败由发起方处理。不要监听所有 `vite:preloadError` 统一重载，用户可能还在首页输入昵称。渲染时实际需要的模块失败由错误边界处理。手动刷新只清理 TwoNook 静态资源缓存，保留本机角落、座位和个人钥匙。

验证见 `scripts/regression.mjs` 内 `verifyBootRecovery`，覆盖受限会话存储、入口失效、首页与房内组件慢加载、返回首页、原路径重试、座位记录保留与预取失败时的输入保护。
