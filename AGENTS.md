# TwoNook (`twonook.com`) — AI 协作与工程规范

> **换新机器或开新对话窗口时，按顺序阅读**：
> 1. 本文件（产品红线与工程禁区）
> 2. `docs/00-handoff-context.md`（当前版本号与演进进度）
> 3. `docs/03-system-architecture.md`（全栈架构、SQLite 表与协议）
> 4. 按任务类型按需查阅：`docs/04-deployment-and-ops.md`（发布运维）、`docs/05-extension-and-roadmap.md`（功能扩展）、`docs/06-design-system.md`（视觉交互规范）、`docs/07-adrs-and-pitfalls.md`（架构决策与避坑清单）、`docs/08-new-machine-guide.md`（换机冷启动与协作模板）。

---

## 1. 品牌与产品红线（必须严格遵守）

- **核心定位与品牌词**：`A quiet nook for two.` / `两个人的安静角落`。**全站中文心智统一使用「角落」，禁止使用「小窝」**（避免局限于恋爱/幼稚语境）。
- **绝对反 KPI（差异化护城河）**：**严禁**引入「断签惩罚」「火花熄灭」「宠物饿死/生病」「数字积分角标 `+1/+2`」等焦虑打卡机制。所有窗台成长只增不减，不展示分数进度条，离线文案保持温柔（「刚刚还在 / X 分钟前来过」）。
- **零下载 3 秒开房**：用户 A 创建房间 → 分享链接 / 防屏蔽纯文字房号 / 二维码图 → 用户 B 点开或输房号、填昵称（或一键随代号）即可 3 秒进入实时互动，**禁止强制手机号注册或跳转 App Store 下载墙**。
- **不限情侣，全关系友好**：视觉采用温暖治愈手绘编辑风（暖米白 / 柔和陶土 / 鼠尾草绿 / 暮光暖灯），**严禁甜腻荧光粉红恋爱风或刺眼霓虹色**；氛围默认覆盖 5 种场景（「自由角落 / 情侣日常 / 闺蜜死党 / 陪伴搭子 / 👋 初见破冰」）。
- **移动端优先**：默认按手机竖屏（`390×844`）单手操作设计；房内保持清爽 **4-Tab（窗台 / 一起玩 / 自律 / 记忆）** 架构；所有 `<input>` / `<textarea>` 在移动端保持 `16px`（`text-base sm:text-sm`）防止 iOS Safari 聚焦自动放大。

---

## 2. 技术栈与架构约束

- **前端**：轻量 SPA + PWA（Vite + React 19 + TypeScript + Tailwind CSS v4，支持 `manifest.webmanifest` 添加到主屏幕 + `public/sw.js` 静态哈希资源缓存 + `public/_headers` `immutable` 长效缓存），中英双语切换（EN / 中文），首帧零白屏内联启动壳 + `/r/:id` 并行 API 预热（`window.__TWONOOK_PRELOAD__`），`LandingView` / 非首屏 Tab / 弹窗全部按需 `React.lazy` 分包。
- **实时双人同步**：**Cloudflare Workers + Durable Objects（WebSocket Hibernation API + 内置 SQLite Storage）+ HTTP/2 双通道容灾**：
  - 每个双人房（`roomId`）映射到唯一 Durable Object 实例（另含全局单例 DO：`__hallway_registry__` 亮灯走廊、`__feedback_inbox__` 反馈收件箱，以及 `__vault_*` / `__vault_alias_*` 免注册云端角落簿）；
  - 进房优先 HTTP/2 `/join` 秒开首屏快照，后台并行升级 `wss://`；若微信 WebView 或弱网阻塞 WebSocket，自动无缝降级为基于 `rev` 复合版本号的轻量轮询；
  - 闲置房间自动休眠，90 天完全静默通过 DO Alarm 自动清理，近乎零固定运维成本。
- **音频引擎 v2（锁屏保活）与客户端出图**：
  - 10 条长背景环境音 / 节日音乐 / 运动韵律音轨采用 **纯前端 32kHz 立体声 PCM 离线合成 WAV Blob + 持久化 HTML5 `<audio loop playsinline>` + `MediaSession` API**（解决 iOS Safari 锁屏断音与 `AudioContext` 中断失声，单轨纯净切换），短促反馈音效走独立 `AudioContext` + `DynamicsCompressorNode` 限幅；**禁止把背景循环音改回纯 Web Audio 持续播放**；
  - 双人默契翻牌卡 / 5 连测合拍战报 / 灵魂画手鉴定书 / 五子棋奖牌证书 / 涂鸦明信片 / 二维码邀请函 / 品牌海报均由纯客户端 Canvas 2D 绘制 `1080×1440`（3:4）高清 PNG，零服务端渲染成本；微信内自动隐藏 `<a download>` 改用长按存图引导。

---

## 3. 高危禁区（踩坑固化，重构时严禁触碰）

- **严禁修改或删除 `wrangler.jsonc` 中的 `migrations`（`NookRoom`）**：否则会清空线上所有已有房间的 SQLite 数据。新增表或字段一律在 `NookRoom.ts` 构造函数里用 `CREATE TABLE IF NOT EXISTS` / `try { ALTER TABLE ... } catch {}` 零停机热迁移。
- **严禁对真实浏览器访问 `/r/:roomId` 执行同步 DO 查询**：`src/worker/index.ts` 中 `shouldInjectDynamicOg` 仅对社交分享爬虫触发动态 OG 注入，普通浏览器必须直出静态 SPA，保证首屏速度。
- **隐私脱敏必须在服务端 `NookRoom.ts` 执行**：盲答未双锁前的对方答案、慢递信未到期前的对方正文、非本房成员查询 `/internal/meta` 时的留言摘要，均不得下发给前端。
- **所有弹窗必须使用 `ModalDialog.tsx`**：且不得把 `onClose` 放进初始化焦点 `useEffect` 依赖数组，避免 HTTP/2 轮询刷新时输入框反复丢失焦点。
- **明文密钥严禁入库**：`FEEDBACK_ADMIN_KEY` 等敏感配置只放在本地 `.dev.vars`（已忽略）或通过 `npx wrangler secret put` 写入线上。

---

## 4. 工程门禁与文档维护

- 每次改动提交前，必须执行 `npm run build`（Vite 前端构建 + Web / Worker 双端 TypeScript 类型检查），确认零报错。
- 国内网络 `npm install` 若缓慢，使用 `npm install --registry=https://registry.npmmirror.com --no-audit --no-fund`。
- 每完成一次重要里程碑，必须同步更新 `CHANGELOG.md`、`src/shared/changelog.ts` 与 `docs/00-handoff-context.md`（若涉及架构、发布或设计规范变更，同步更新 `docs/03`–`08` 对应文档）。
