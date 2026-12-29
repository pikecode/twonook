# 新窗口无缝衔接说明（Handoff Context）

## 当前线上版本 v2.27.8 · 2026-12-29 18:38 北京时间

业务提交 `5305406`，Worker `e78a70ba-e8b1-4eef-a3db-ec7aeb47ac18` 承接 100% 流量。修复长期陪伴房间 5 连测反复推荐「初见破冰 5 连测」及连局撞题缺陷：新增按氛围过滤 `isQuizPackEligibleForVibe` / `eligibleQuizPacksForVibe`（非破冰/亲子房自动将破冰与亲子包移出自动推荐和随机盲抽池）、改用永久 `seenQuizQuestionIds` 判断已探索题包（不再受 36 份历史战报上限失忆，全测完后不再回退 `packs[0]`）、盲抽冷却排除最近 3 局刚答过的题，并新增 3 套老熟人 5 连测题库（🏠「老熟人生活细节」、🌤️「情绪与和好节奏」、🗺️「未来小约定」，+15 道双语新题）。双域名版本、入口脚本（`/assets/index-O5N6GDTC.js`）与缺失资产 `404 no-store` 均核验通过。详见 [生产发布记录](04-deployment-and-ops.md#v2278-生产发布记录)。

## 历史版本 v2.27.7 · 2026-12-29 17:01 北京时间

业务提交 `e784995`，Worker `7c2e5dde-012f-4fc8-b7cc-97ad1f88a16a` 承接 100% 流量。将「带 TA 回座」一次性回座链接升级为 **7 天有效**（依然单次消费、随时可撤销或重发），并新增可选 **「进房前需我点同意（加一层把关）」** 二次确认模式（`/api/rooms/:id/rejoin-decide`，仅限链接发起人审批）：开启后申请方点开链接无法查看任何房内历史数据，进入等待放行页；发起人在房内顶部实时收到含来源设备提示的审批条，点「同意回座」后申请方自动无刷新进房（同步旋转旧凭据），点「拒绝并撤销」立即拦截并作废链接。双域名版本、入口脚本（`/assets/index-DJhwU9zp.js`）与缺失资产 `404 no-store` 均核验通过。详见 [生产发布记录](04-deployment-and-ops.md#v2277-生产发布记录)。

## 历史版本 v2.27.6 · 2026-12-29 15:36 北京时间

业务提交 `4bf29f7`，Worker `cfcbf5aa-2e69-4a41-a2df-acd9decf80b1` 承接 100% 流量。新增「带 TA 回座 · 15 分钟一次性回座链接」：满 2 人角落中，房内已验证的任一方可在「分享」或「设置 → 本角落与分享」一键为对方生成 128-bit 一次性回座链接（`#rejoin=...`，仅存 SHA-256 哈希于房内 KV、零 SQLite 迁移、15 分钟有效、单次消费、随时可撤销）；对方点开确认即可无需 4 位座位码/口令直接回到原座位，旧设备/误占会话自动通过 `issueToken` 断开失效，发起方实时收到风铃与到访提示，且自带防发起方误点自顶保护。双域名版本、入口脚本（`/assets/index-Cdm3SdVy.js`）与缺失资产 `404 no-store` 均核验通过。详见 [生产发布记录](04-deployment-and-ops.md#v2276-生产发布记录)。

## 历史版本 v2.27.5 · 2026-12-29 13:03 北京时间

业务提交 `39ba4b6`，Worker `c2b4d5e6-11cf-4006-82bf-03aebf00316a` 承接 100% 流量。新增角落关系升级仪式与时光里程碑：任一方通过 `update_room_settings` 从「初见破冰」毕业升级或在各关系氛围间切换时，服务端以房内 KV `vibe_history` 持久化最近 12 条转换记录（零表迁移、同氛围幂等去重），双端实时收到柔和风铃、轻震动与顶栏升级提示，并在「记忆 · 我们的时光」中留存里程碑（导出纪念卡片使用隐私安全文案）。双域名版本、入口脚本（`/assets/index-BAFy0URx.js`）与缺失资产 `404 no-store` 均核验通过。详见 [生产发布记录](04-deployment-and-ops.md#v2275-生产发布记录)。

## 历史版本 v2.27.4 · 2026-12-29 12:47 北京时间

业务提交 `c586e19` + 缺失静态资源 404 防缓存投毒修复，Worker `f87eb363-ed7d-4f1d-9c9d-fa2012b2b946` 承接 100% 流量。完成 7 项加载稳定性加固（根除缺失 `/assets/*` 返回 `200 text/html` + `immutable` 投毒、`lazyWithRetry` 分包自动重试、重试保留有效静态缓存、SW v6 10 秒超时重试、`useNookSocket` `/join` 与 `/snapshot` 超时+防堆积+自动重连、桌面/iPad 微信 OG 误判修复与 1.5s 熔断、首页/入房接口超时防卡死）以及「留声机 / 此刻的窗外」与「角落留言条」入口及回访提醒轻联动。双域名版本、入口脚本（`/assets/index-RAgr7AHw.js`）、缺失资源 `404 no-store` 与 SPA 路由 `200 no-store` 均核验通过。详见 [生产发布记录](04-deployment-and-ops.md#v2274-生产发布记录)。

## 历史版本 v2.27.3 · 2026-12-29 11:08 北京时间

业务提交 `387eedd`（含 `9e425c3` 首屏分包瘦身/DO KV 内存缓存/安全头与超时加固，及 `96f0eae` 后端 `roomMedia` BLOB 存储与 `roomVault` 拆分、前端 `WindowsillBackdrop`/`RoomBottomDock` `React.memo` 隔离与 `NudgeStageOverlay` 懒加载），Worker `c3f93e8e-eb22-4f8f-bf41-cedd4614989d` 承接 100% 流量。主域名和 www 版本、安全响应头与入口脚本（`/assets/index-HcXss1a0.js`）均核验通过；`index-*.js` 从 `99.28 kB`（`43.52 kB gzip`）降至 `42.37 kB`（`16.87 kB gzip`），进房关键路径净减约 `165 kB` 原始 JS。详见 [生产发布记录](04-deployment-and-ops.md#v2273-生产发布记录) 与 [架构补充](03-system-architecture.md#2026-12-29-性能与安全加固补充)。

## 历史版本 v2.27.2 · 2026-12-27 19:44 北京时间

业务提交 `ba5d02a`，Worker `7933a363-a4ab-4e1f-b158-55450d8205e6` 承接全部流量。主域名和 www 版本与资源核验通过。线上 Chrome 模拟入口延迟超过 8 秒，页面只导航一次，后台预取失败时保留输入。详见 [生产发布记录](04-deployment-and-ops.md#v2272-生产发布记录)。

修复前线上两域名返回 v2.27.1，Chrome 首页首次及带缓存访问均成功。用本地模拟复现慢网重载、页面组件长时间只有图标，以及后台预加载失败导致输入丢失。尚未确认用户设备遇到的具体情况。见 [启动与刷新约定](07-adrs-and-pitfalls.md#adr-19-区分等待和加载失败)。

## 历史版本 v2.27.1 · 2026-12-27 19:17 北京时间

业务提交 `d705f97`，Worker `e9b98934-a845-44dd-bc40-82d7c3c2e2ba` 承接全部流量。主域名和 www 的版本及静态资源核验通过，详见 [生产发布记录](04-deployment-and-ops.md#v2271-生产发布记录)。

节日按北京时间自动切换。12 月 1 日至 25 日显示圣诞主题，12 月 26 日至次年 1 月 3 日显示新年主题，其余时间回到普通窗台。旧房无需迁移。用户可在「窗景」关闭装扮。已保存的答案、作品与正在进行的回合保留。详见 [节日规则](03-system-architecture.md#v2271-节日规则) 和 [窗台设计](06-design-system.md#v2271-新年窗台)。

## 历史版本 v2.27 · 2026-12-27 18:37 北京时间

2026-12-27 基于 v2.26.5（e07ac10）实施 [复评](17-v2.26.5-system-review.md) 与 [改造计划和验收记录](18-v2.27-implementation.md)。先读这两份，下面历代记录保留原始上下文。当前房内四栏为窗台、一起玩、自律、记忆。开签走站内提醒，个人钥匙支持绑定邮箱或专属名与密码，旧簿仍可补验。录音可取消，离屏提醒按设备核对。原订阅缺设备归属时不再发送，需重新开启。

业务提交 `8aabbdd`，Worker `037b4b68-2337-4701-ab8b-c57d8deeeeef` 已承接全部流量。双域名版本和资源核验通过，Wrangler 迁移保持不变。详见 [生产发布记录](04-deployment-and-ops.md#v227-生产发布记录)。iPhone、微信、锁屏音频及实际通知和邮件送达仍待真机验证。

2026-12-23 整理了 [Gemini 新窗口接手说明](14-gemini-handoff.md)，包含当前提交、已实施改造、历史报告适用范围和可复制开场提示词。换窗口请先读该文件。

> 本文档用于在新对话窗口或新机器上 10 秒恢复 TwoNook 全部上下文与下一步行动。

## 1. 项目由来（2026-12-15 立项）

- **参考与洞察**：调研 **Buni（原火花Memo）** 及 Widgetable / SumOne / Bunny 等双人互动应用后，发现该赛道天然具备 **1 拉 1 强裂变** 与高情绪留存，但现有产品普遍存在 4 大痛点：
  1. 强迫下载 App 与繁琐配对（另一半流失率极高）；
  2. 每日打卡/断火花制造“电子 KPI 焦虑”；
  3. 强绑“粉红恋爱风”导致朋友/闺蜜/搭子社死，且分手即卸载；
  4. 题库刷完很快闲置、基础功能会员墙吃相难看。
- **TwoNook 破局方案**：
  - **免下载 Web / PWA**：微信发一条链接 3 秒同屏开房，零注册零下载；
  - **统一场景承载 A + B + C 三层体验**：一扇随昼夜变化的**共享治愈窗台**（互动自然长出盆栽/台灯/打盹小猫，永不枯萎）+ **无声陪伴**（同听雨声/同步专注/指尖微碰）+ **趣味裂变**（双人盲答翻牌出 PNG 长图 + 同屏实时涂鸦拍立得）。
- **品牌与域名**：已正式注册 **`twonook.com`**（7 字母，“两个人的安静角落” ✅）。

## 2. 当前已完成事项

- [x] 完成 Buni（原火花Memo）及同类双人互动赛道竞品痛点调研。
- [x] 完成 169 个 `.com` 候选词 RDAP + `whois` 双重实测，并正式完成主域名 **`twonook.com`** 注册（详见 `docs/01-domain-research.md`）。
- [x] 完成 TwoNook 产品蓝图、反 KPI 窗台成长体系与 Cloudflare Durable Objects 实时架构设计（详见 `docs/02-product-blueprint.md`）。
- [x] 建立独立项目目录 `/Users/peakom/peak/twonook` 与 `AGENTS.md`。
- [x] **MVP v1.0 全栈编码完成并实测通过（2026-12-15）**：
  - **一体化 Cloudflare Workers + Durable Objects（WebSocket Hibernation + SQLite）后端**：`src/worker/index.ts`、`src/worker/NookRoom.ts`、`wrangler.jsonc`；支持 8 位高熵房号、可选 4 位 SHA-256 口令、满 2 人防陌生人闯入与手动锁定房间、断线自动重连。
  - **3 秒零摩擦开房/入房 + PWA + 中英双语 + 昼夜自适应主题**：`src/web/components/LandingView.tsx`、`JoinRoomView.tsx`、`RoomView.tsx`；本地打包 `Fraunces` + `Plus Jakarta Sans` 字体（零外链阻塞），移动端输入全量 `text-base sm:text-sm` 防 Safari 自动放大。
  - **共享治愈窗台 SVG 主舞台（反 KPI 6 阶段成长）**：`src/web/components/WindowsillStage.tsx`，自动随昼夜与白噪音切换窗外细雨/暖炉光晕/晚风飘叶；按互动暖意点永不衰减解锁 6 阶段物件（陶土盆 → 嫩绿盆栽 → 琥珀台灯 → 两杯热茶 → 可点击呼噜的打盹小猫 → 玻璃风铃与萤火虫），附带轻状态气泡与记忆标本抽屉。
  - **模块 1 · 无声陪伴**：`QuietPresencePanel.tsx` + `src/web/lib/audioEngine.ts`（纯 Web Audio API 4 音轨合成，`-12 dBFS` RMS 归一化 + `DynamicsCompressorNode` 限幅 + Safari `audioSession.type = 'playback'` 兼容，双端独立音量/静音 + 4 种同心水波纹指尖微碰 + 15/25/45m 同屏专注钟）。
  - **模块 2 · 盲盒默契翻牌**：`BlindPromptPanel.tsx` + `src/shared/prompts.ts`（4 套双语题包共 48 题；翻牌前服务端严格屏蔽对方答案；双人提交瞬间同步 3D 翻牌、心动贴纸、历史归档 + 纯前端 Canvas 2D `1080×1440` 3:4 拍立得 PNG 导出）。
  - **模块 3 · 同屏接力画板 & 纸条墙**：`DoodleWallPanel.tsx` + `src/web/lib/polaroidExport.ts`（毫秒级 WebSocket 笔触流式同步、5 支莫兰迪画笔/橡皮/撤销/清空、钉上最近 12 张纸条墙、导出 `1080×1440` 拍立得明信片 PNG）。
  - **MVP v1.1 全套体验打磨完成（2026-12-15）**：
    - **拍立得 PNG 预览弹窗（微信 / iOS Safari 友好）**：`PolaroidPreviewModal.tsx` + `polaroidExport.ts` 升级，支持手机端长按存相册、原生 `navigator.share` 转发与桌面下载，并使用手绘质感首字母徽章替代系统 Emoji。
    - **窗台氛围与解锁仪式感**：`WindowsillStage.tsx` 新增亚麻窗帘、斜射窗光、夜色远处灯火、可切换天色胶囊（随时间/晨光/午后/晚霞/星空）、解锁新阶段庆祝提示条，以及 1 人房间下「等待入座」卡片一键复制邀请。
    - **双人实时临场感与无限可玩性**：`DoodleWallPanel.tsx` 新增对方落笔实时光点光标；`BlindPromptPanel.tsx` 新增「自定义出题」与 1 人锁答邀请引导；`audioEngine.ts` 升级双层 LFO 呼吸雨声/暖炉/林风；`NookRoom.ts` 增加 90 天静默自动清理 Alarm；`RoomView.tsx` 增加弱网重连条；`index.html` 补齐 OG/分享 Meta。
  - **MVP v1.2 品牌升级与 1 对多角落切换 + 接受邀请实时感知（2026-12-15）**：
    - 全站中文心智统一升级为「**角落**」（`TwoNook · 两个人的安静角落`），覆盖全关系零社死。
    - **1 对多无缝切换**：新增 `POST /api/rooms/status` 批量状态接口、房间顶部 `NookSwitcher.tsx` 下拉切换器与首页实时状态卡片（最多记 12 个独立 1 对 1 角落，支持本地备注名，实时显示「对方在线 / 已接受邀请 / 等待接受邀请 / 待翻牌」）。
    - **接受邀请明确提醒**：对方首次接受邀请推门进入或再次上线时，实时触发飘字庆祝提示 + 轻柔提示音 + 微震 + 后台标签页标题提醒。
  - **MVP v1.3 视觉与交互全面打磨上线（2026-12-15，基于 Impeccable 双代理评审）**：
    - **首屏叙事重构**：`LandingView.tsx` + `LandingWindowsillHero.tsx` 去掉 SaaS 3 卡片模板与标题胶囊，首屏直接展示可试听细雨/切夜色的活窗台，手机 `390×844` 与桌面 `1280×800` 首屏一屏直达主按钮；首页失效房间状态修复并支持一键移除。
    - **对比度与无障碍达标**：`index.css` 拆分语义填充色令牌，彻底修复夜间模式主按钮与日间陶土/浅字/placeholder 对比度（`impeccable detect` 零对比度报错）；统一封装 `ModalDialog.tsx`（`Esc` 关闭、ARIA dialog、iPhone 安全区留白）；补齐 `:focus-visible`、`aria-live`、`prefers-reduced-motion` 及 `transform-box: fill-box` SVG 基点修复。
    - **彻底反 KPI 与陪伴减负**：移除各模块 `+1/+2/+3` 暖意积分角标与窗台 `0/3` 分数，窗台小物以自然惊喜成长；陪伴页改为轻量指尖微碰条 + 播放时才展开音量条 + 可折叠专注钟（附完成温柔收尾提示）；盲盒默认题包自动跟随角落氛围。
    - **手机单手拇指 Dock 与防误触**：房间顶栏精简为 4 个舒展按钮（语言/昼夜收进设置）；移动端底部固定 3-Tab 单手 Dock（含 `safe-area-inset-bottom`）；全 Tab 保持挂载不丢草稿；题包切换防覆盖进行中的题目、盲答翻牌前支持修改、清空画板与删纸条改为两步确认；支持跨浏览器回归链接（`?reclaim=`）解决微信切 Safari 座位找回；夜间涂鸦画板改为护眼暖羊皮纸底色。
    - **微信双通道实时容灾（WebSocket + HTTP/2 自动兜底）**：`NookRoom.ts`、`index.ts` 与 `useNookSocket.ts` 新增 `/api/rooms/:id/{join,snapshot,action}` HTTPS 通道；进房即刻复用浏览器已有 HTTP/2 连接秒开窗台，后台并行升级 `wss://`，即使在微信 WebView 或国内弱网 `wss://` 握手遇阻也 100% 流畅同步微碰、听雨、翻牌与涂鸦。
  - **MVP v1.4 全量 23 项评审精修与稳定性加固（2026-12-15，Impeccable Run #2 全部 F1–F23 闭环）**：
    - **协议与传输硬核加固**：修复 `ModalDialog` 轮询期间反复抢焦点（`F1`）并补齐 `Tab/Shift+Tab` 焦点陷阱；修复跨浏览器 `?reclaim=` 回归链接覆盖真实昵称/头像的问题（`F2`）；过期/不存在房间返回 `ROOM_NOT_FOUND` 并自动清理本地记录给出清晰引导（`F3`）；`/api/rooms/status` 传入 `memberIds` 排除自身心跳，彻底消除单人房「对方在线」误报（`F5`）；HTTP/2 轮询模式新增原子化 `stroke_commit`、笔迹乐观缓存防闪烁与 `recentCatPet` 同步（`F6`）。
    - **微信端与 Canvas 拍立得精修**：微信内置浏览器自动隐藏失效 `<a download>`，展示真实长按存图引导（`F4`）；拍立得/明信片导出改为精确 4:3 画布零拉伸、CJK+Latin 智能折行防溢出、6 套矢量手绘头像、本地打包字体及联合署名（`F7`）；涂鸦画板改为透明画布叠加 CSS 点阵纸，橡皮擦不再擦花点阵且撤销严格限定为本人上一笔（`F18`）。
    - **全关系中立与微交互精修**：首页默认选中中性「自由角落」、去掉重复昼夜开关、太阳右移避免与「试听细雨」重叠、头像角标提示可点（`F9/F10/F16/F23`）；受邀加入页新增实时窗台预览与「TA 此刻正在窗台等你」在线感知（`F8`）；房间 2/2 满员后顶栏「邀请 TA」自动变为一键昼夜切换图标，设置弹窗重构为「我的与外观 / 角落与隐私」双栏并支持本机移除记录与内联复制兜底（`F9/F17/F22`）；窗台状态精简为 4 项单行均分零换行，陪伴页新增 `serverNow` 时钟校准、双端幂等专注完成奖励与 `<24h` 离线微碰回显（`F12/F14/F15/F21`）；翻牌贴纸支持二次点击取消并在历史归档展示，题库切换与自定义出题防误覆盖（`F13/F19`）；全站中文态清除残留英文徽章，补齐 `public/og-card.svg` 与动态 `<meta name="theme-color">`（`F11/F20/F22`）。
  - **MVP v1.5 指尖微碰专属手绘动画 + 离线异步留言条与重进补播（2026-12-15）**：
    - **4 套手绘微碰动画**：新增 `NudgeAnimations.tsx` 与 GPU 合成关键帧，为「想你了 / 抱抱 / 喝口水 / 辛苦啦」提供手绘按钮图标与全屏非遮挡专属动画（暖心浮光、双人相拥、水滴涟漪热茶、云朵摸头星光），全面适配日夜主题与 `prefers-reduced-motion`。
    - **离线重进自动补播**：本机记录已看过的微碰 ID（`storage.ts`），对方不在线时收到的微碰（72 小时内）在下次推门进入角落时自动温柔补播一次完整动画与提示。
    - **角落留言条（Sill Notes）**：`NookRoom.ts` 新增 `whisper_notes` SQLite 表（保留最近 12 条，支持本人收回与对方轻点 `♥` 暖心回应），在无声陪伴页展示最新纸条与「新留言」暖色高亮，并在首页卡片、1 对 1 角落切换器及底部 Tab 实时提示未读新留言。
    - **实测 6 项核心交互打磨**：修复离线补播定时器在 WS 升级瞬间被清理的竞态；翻牌/涂鸦页顶部窗台自动折叠为迷你双人状态条（一点展开回窗台），切换 Tab 平滑回顶并自动收起未播完的中心遮罩动画；解锁新风景提示条支持点击「去看看 →」直达窗台；翻牌 4 枚贴纸改为单行均分；涂鸦页工具栏收紧为 2 行实现手机一屏直达画板/工具/钉墙，并新增「纸条墙未读小红点」；无留言时角落留言条自动收成单行入口。
    - **自建用户意见反馈与私密收件箱**：复用独立 Durable Object 单例（`__feedback_inbox__` SQLite）实现零外部依赖意见收集（`POST /api/feedback`、`GET/DELETE /api/feedback`）；首页底部、房间页底部卡片条与房间设置均提供 `FeedbackModal` 入口（分类/文字/可选联系方式，自动附带设备环境如 `iOS · 微信`）；作者可通过 `https://twonook.com/admin/feedback` 凭 `FEEDBACK_ADMIN_KEY` 私密查看、筛选与归档所有用户反馈。
    - **高转化分享套件（v1.6）**：新增 `InviteShareModal.tsx`（智能感知当前房间盲答/涂鸦/雨声/纸条状态推荐悬念开场白 + 4 套去广告化口语模板 + 一键复制文案/纯链接/系统原生转发）与 `generateInviteCard`（动态按需加载 `qrcode` 生成 `1080×1440` 手绘二维码纸质邀请函 PNG）；新增 `1200×630` 真 PNG 分享封面 `public/og-card.png` 并在 `index.ts` 通过 Cloudflare `HTMLRewriter` 为 `/r/:roomId` 动态注入房主昵称与当前悬念 OG 标题；同步上线 HTTP/2 轮询复合版本号 `rev` 免重传优化（无变更响应仅 ~91 字节）。
    - **iOS Safari 音频唤醒修复 & 窗台扩充至 10 阶**：彻底修复 iOS Safari `interrupted` 状态下点击「加入同听」无响应的 Bug（同步手势唤醒 + `resume()` 500ms 防挂起 + `onstatechange` 实时消隐横幅）；保留原有 6 阶门槛只增不减，新增 4 件手绘治愈窗台小物——**琥珀小香薰**（可点击飘香语）、**迷你黑胶唱机**、**软绒毛线球**、**双人拍立得相框与流星夜空**；并在满员页新增轻量的「我是房间里的成员，选名字（+ 4 位口令验证）找回座位」能力（`POST /api/rooms/:id/reclaim`）。
    - **首屏性能优化 & 亮灯窗台走廊（异步偶遇，v1.7）**：
      - **极速加载**：`/r/:roomId` 仅对分享预览爬虫触发 DO 查询与动态 OG 注入，真实手机浏览器零额外等待直出静态 HTML；前端路由与重弹窗全量 `React.lazy` 按需分包，首页主包降至 `89.3 KB` gzip。
      - **亮灯窗台走廊（异步偶遇）**：新增单例 Durable Object 走廊索引 `__hallway_registry__`（SQLite 24h 自动过期、上限 24 扇窗）与 `GET/POST /api/hallway`；用户可在首页通过 `HallwaySection.tsx` / `LightWindowModal.tsx` 点亮一扇窗（4 种意图：盲答等翻牌 / 一起听雨专注 / 画了一半等你接笔 / 留句悄悄话），他人点击「推门偶遇」即原子级转为 1 对 1 专属私密角落并自动从走廊下架；内置 `src/shared/safety.ts` 公开文本风控（拦截外链/微信QQ/手机号/骚扰引流）、房内一键「撤下」等待条及设置页「举报并离开」安全兜底。
    - **全套内容深度与互动升级（v1.8）**：
      - **104 道双语题库 + 免打字「默契二选一」翻牌**：`prompts.ts` 扩充至 6 大题包共 104 题（新增 24 道 3 秒轻点零打字选择题 + 16 道日常搭子脑洞题 + 原 4 题包扩至 16 题/包）；`BlindPromptPanel.tsx` 支持轻点选项锁答、双方选到同一项时弹出「心有灵犀」庆祝提示，并在对方不在线时提供一键「顺手喊 TA 来翻牌」悬念复制。
      - **同屏涂鸦底图模板 & 随机画题**：`NookRoom.ts`、`DoodleWallPanel.tsx` 与 `polaroidExport.ts` 新增双端同步的 4 套底图模板（自由纸 / 井字棋 / 左右接力 / 四格画）及 8 组随机画题灵感，导出拍立得明信片自动绘制对应底图网格。
      - **窗台全小物互动 + 3 套窗景 + 白噪音双层叠音**：`WindowsillStage.tsx` 新增 3 套双端同步窗外风景（山野木窗 / 雨夜城市 / 海边木屋），台灯开关、玻璃风铃（Web Audio 五声风铃音）、两杯热茶、琥珀香薰、迷你黑胶唱机（Cmaj7 暖音）与打盹小猫全员可点且双端实时同步；`audioEngine.ts` 升级双层环境白噪音自由叠音（如细雨 + 暖炉柴火）。
      - **窗台慢递信（时间胶囊）**：新增 `time_capsules` SQLite 表与 `TimeCapsuleCard.tsx`，支持约定 1/3/7/30 天后同时拆封双方私密信件（到期前服务端严格屏蔽对方内容），配齐温柔相对离线文案（「刚刚还在 / X 分钟前来过」）、在线「刚刚活跃 / 动笔中」微提示及跨标签页 `storage` 座位同步。
    - **全站 1 键分享外露 & 音频引擎 v2 锁屏保活（v1.9）**：
      - **分享传播入口外露**：首页顶栏/底部与 2/2 满员房顶栏均常驻「分享」直达按钮，新增 `ShareSiteModal.tsx`（3 套口语种草文案 + `1080×1440` 品牌二维码海报 PNG），房间内分享弹窗支持一键切换「喊 TA 回角落 / 安利 TwoNook 给朋友」。
      - **高辨识度 6 音轨 + 锁屏后台保活**：`audioEngine.ts` 升级为纯前端 32kHz 立体声 PCM 合成 WAV Blob + 持久化 HTML5 `<audio loop playsinline>` + `MediaSession` 锁屏播放控件（手机 Safari / PWA 锁屏后持续播放、彻底解决 Web Audio 突然中断失声）；彻底拉开「窗外细雨（3.8kHz 绵密雨丝）」与「暖炉柴火（515Hz 低频火光 + 干脆木柴爆裂声）」听感差异，并新增 **「泉水叮咚（冒泡变频 + 五声水滴）」** 与 **「治愈颂钵（174/220Hz 非谐泛音 + 拍频共振）」** 共 6 条可自由叠音音轨。
    - **多角落邀请列表智能跟进升级 & 圣诞节日特别版（v1.10）**：
      - **多角落智能排序与状态跟进**：`NookRoom.ts` 升级成员鉴权版 `/internal/meta`（仅本房成员可见，严守隐私边界），新增对方头像/轻状态/相对最后活跃时间、未读留言摘要、最近未看微碰、翻牌待回应与慢递信待拆提示；全新 `NookListContent.tsx`（首页卡片与房内 `NookSwitcher` 共用）支持按紧急度自动置顶（待跟进 > 在线 > 最近活跃 > 待接受 > 已过期）、`全部 / 待跟进 / 在线 / 待接受` 快捷筛选、`去回应 →` 与待接受房间 1 键 `发邀请` 复制、手动刷新与两步防误删；房间顶部切换胶囊支持 25 秒后台轻轮询并在有其它角落待跟进时亮起未读数字徽章。
      - **圣诞节日特别版**：`WindowsillStage.tsx` 新增双端同步的圣诞窗台装扮（12 月默认开启，左下角 `圣诞` 胶囊一键切换）：窗外柔雪飘落、窗拱松枝彩灯花环、右侧手绘针织圣诞袜与可点击闪光叮咚响的迷你圣诞树（同步广播 `tree` 互动与 `jingle` 铃声）；`audioEngine.ts` 新增第 7 条 16 秒立体声八音盒 **「铃儿响叮当」**（支持锁屏播放及与暖炉/细雨叠音）；`prompts.ts` 新增 **「🎄 圣诞限定」** 12 道双语圣诞礼物/冬夜愿望/默契快选盲答题（全站扩充至 7 大题包共 116 题）。
    - **双人防串身份与原地救活加固（v1.11）**：
      - **1 人房防重名误占第 2 座**：`NookRoom.ts` 与 `JoinRoomView.tsx` 拦截第 2 人使用与房主相同的昵称，自动识别「房主换设备回来」并引导找回原座位（杜绝 `["Milktea", "Milktea"]` 自己占满两座）；房间级 `memberId` 彻底与全局默认资料解耦，杜绝跨房串号污染。
      - **4 位个人专属座位码 + 禁止顶掉在线座位**：SQLite `members` 表零停机热迁移新增 `seat_code`（仅对本人快照可见，老房间自动懒补发），满员页「找回座位」升级为「4 位个人座位码（推荐，锁定/同名均可用）」+「点选离线座位（在线座位严格拦截 `409 SEAT_CURRENTLY_ONLINE`，离线座位按 `seatIndex` 区分同名并强制勾选本人身份确认）」。
      - **原地释放误占空位**：`RoomModals.tsx` 新增 `release_partner_seat`（仅对方离线时可用，两步确认），支持原地释放误占的第 2 个重复座位并 100% 保留原有窗台成长、留言与翻牌历史。
    - **免注册云端角落簿 & 体验精简（v1.12）**：
      - **云端角落簿（防微信清缓存 & 跨设备一键找回）**：新增 `POST /api/vault/{create,sync,bind-alias,restore-alias}`（路由至 `SHA-256` 哈希命名的独立 Durable Object `__vault_<hash>` 与 `__vault_alias_<hash>`，180 天滚动续期、加盐哈希存密码、连错 5 次锁定 15 分钟防爆破、原子级按 `roomId` 合并多端列表不覆盖）；懒加载弹窗 `NookVaultModal.tsx` 支持**自定好记的「专属名 + 4~6 位数字密码」**、**8 位备用恢复码**、**一键恢复链接（`?sync=XXXX-XXXX`）**以及 **1080×1440 相册二维码备份卡 PNG**（不印明文密码，微信长按存相册随时扫码找回）。
      - **界面减负与域名统一**：移除「叠一层声音」冗余按钮回归单选清爽体验；将 `www.twonook.com` 301 自动跳转至 `twonook.com` 防止缓存分家；本机与云端角落上限扩容至 `30` 个。
    - **零免密顶号安全封口（v1.13）**：
      - **彻底关闭无凭证离线点选座位后门**：`NookRoom.ts` `/internal/reclaim` 永久移除免密 `seatIndex/nickname` 认领路径，强制校验本人 **4 位个人座位码**（连错 5 次自动锁定 15 分钟防爆破 `429 RATE_LIMITED`）；`RoomModals.tsx` 移除房内一键切入对方身份按钮，仅保留退出重新验证。
      - **满员/锁定房间对外完全脱敏**：`/internal/meta` 对非本房成员自动隐藏满员/锁定房间的成员昵称、头像、在线人数与留言预览（同时阻止 OG 卡片泄露），防止外人社工猜身份。
      - **进房 1 次性座位码与云端备份轻提醒**：`JoinRoomView.tsx` 找回座位直连 `NookVaultModal` 一键拉回身份；`RoomView.tsx` 在未开启云端备份时展示可关闭的 1 行个人座位码与云端备份快捷条。
    - **趣味玩法与强停留升级（v2.0）**：
      - **30 秒默契 5 连测 + 3:4 报告拍立得**：新增 `src/shared/quizzes.ts`（4 套 5 题零打字双语测验包：圣诞默契/日常同频/心底话/闺蜜搭子）与 `SyncQuizPanel.tsx`（服务端在双人全部作答前严格屏蔽对方选项；双锁揭晓 5 题逐项对比与正向评级；`polaroidExport.ts` 新增 `generateQuizReportPolaroid()` 一键生成 `1080×1440` 默契度报告长图）；集成至 `BlindPromptPanel.tsx` 顶栏双模式切换。
      - **双人你画我猜 + 不限时 11×11 温柔五子棋**：新增 `src/shared/pictionaryWords.ts`（44 个趣味双语词库与模糊命中判定）与 `GomokuPanel.tsx`（11×11 暖木棋盘、青玉 vs 暖陶棋子、四方向五子连珠判定与金环高亮、双端计分与换手再来）；`DoodleWallPanel.tsx` 升级为 `自由画板 / 你画我猜 / 五子棋` 3 模式切换——**「自由画板」与「你画我猜」拥有完全独立的后端画布数据（`doodleStrokes` vs `pictionaryStrokes`）**，互不清空、互不串底图模板，且服务端严格锁定猜词方防误画；同时针对移动端新增 **画布滑动防误触保护**（触屏默认上下滑顺畅滚动、轻点一键解锁画画、画布右上角「恢复滑动」随时切回，并屏蔽多指误触）。
      - **第 1 天即活起来的共享窗台小猫 & 今日窗台一签**：`WindowsillStage.tsx` 移除小猫 Stage 5 门槛，新房首日即可在窗台点击共享小猫打开 `CatCompanionModal.tsx`（喂小鱼干只增不减、挠下巴、5 套双端同步装扮：原味/圣诞帽/暖围巾/小领结/酷墨镜、同步改名）；新增 `src/shared/dailyContent.ts`（12 签反 KPI 暖心签文，UTC+8 按日自然刷新，零断签惩罚）。
      - **首屏直达互动入口（PlayHubStrip）**：`PlayHubStrip.tsx` 紧贴窗台下方，一键直达 `默契 5 连测 / 你画我猜 / 五子棋`（实时动态徽章提示「等你答完 / TA 在画 / 轮到你」）与可展开的 `今日窗台一签`，底部 Tab 3 升级为「涂鸦游乐」。
    - **传播钩子 × 心动峰值 × 长期沉淀（v2.1）**：
      - **「先玩再甩链接」首页悬念直通车 & B 端直达悬念**：`LandingView.tsx` 在开房主按钮下方新增「先测 5 题默契 / 先画一笔给 TA 猜」直通入口（`POST /api/rooms` 支持 `initialMode` 自动预开题并直达首题/白纸画布）；`/internal/meta` 对 1/2 开放房间返回 `activeChallenge`（2/2 满员/锁定房依然严格脱敏），`JoinRoomView.tsx` 首屏展示强悬念卡片（如「⚡ Peak 刚答完 30 秒默契 5 连测，填昵称马上解锁分数！」）且入座后自动跳到对应挑战页。
      - **《灵魂画手鉴定书》爆笑 3:4 拍立得**：`polaroidExport.ts` 新增 `generatePictionaryReportPolaroid()`（`1080×1440`），自动拼合原画、斜盖印章评级（「一发入魂 · 心有灵犀 / 抽象派 · 达芬奇在世 / 极限破译 · 全靠爱在猜」）、猜错的离谱猜词气泡与吐槽评语，天然适合微信群与朋友圈传播。
      - **双人同时按住 3 秒 · 同频流星烟花**：新增 `SyncHoldOrb.tsx`、`SyncBurstOverlay.tsx` 与 `NookRoom.ts` 实时 `sync_hold` 协议（支持 WebSocket 毫秒同步与 HTTP/2 兜底），双人同时按住屏幕 3 秒渐强微震蓄力，满 3 秒全屏绽放非遮挡流星雨与暖金烟花（尊重 `prefers-reduced-motion`）。
      - **「一起想做的小事清单」长期沉淀 & 活人感窗台小猫**：新增 `BucketListCard.tsx`（内置 10 条精选双语氛围灵感一键加入、自由写下最多 30 件共同小事、勾选实现不设期限，零 KPI）；`CatCompanionModal.tsx` 新增每日随机暖心/微皮小猫气泡与投喂/挠下巴专属俏皮回应。
    - **场景化指尖微碰（12 种专属手绘动作）& 海浪拍岸音轨（v2.2）**：
      - **按房间氛围切换专属指尖微碰**：`protocol.ts` / `i18n.ts` / `NudgeAnimations.tsx` 将指尖微碰扩充至 12 种专属手绘图标与全屏动画，按房间氛围自动展示 6 项专属动作——**情侣日常**（亲一下 / 抱抱 / 揉揉肩 / 想你了 / 摸摸头 / 喝口水）、**闺蜜死党**（递杯奶茶 / 有瓜速来 / 揉揉肩 / 抱抱 / 击个掌 / 辛苦啦）、**陪伴搭子**（递杯咖啡 / 揉揉肩 / 喝口水 / 加油打气 / 击个掌 / 辛苦啦）、**自由角落**（想你了 / 抱抱 / 揉揉肩 / 递杯奶茶 / 摸摸头 / 辛苦啦）。
      - **新增第 8 条立体声环境音「海浪拍岸」**：`audioEngine.ts` 新增 16 秒双潮汐周期纯前端立体声 PCM 合成海浪音轨（深沉涌浪低频 + 延迟退潮白沫声场平滑循环，全面支持手机锁屏保活），`QuietPresencePanel.tsx` 升级为 2×4 对称 8 音轨网格，`WindowsillStage.tsx` 同步补齐全部 8 条音轨徽章显示。
    - **默契题库扩容 × 永久去重 × 战报归档（v2.3）**：
      - **「30 秒默契 5 连测」扩容至 8 套主题（40 题）+ 随机盲抽全新 5 题**：`quizzes.ts` 新增「吃货灵魂 / 旅行搭子 / 审美同频 / 奇奇怪怪脑洞」4 套双语主题包与 `random_mix` 盲抽算法（全站默契题库总计 **156 题** = 5 连测 40 题 + 单题盲盒 116 题）；`NookRoom.ts` 永久记录 `quiz_history`（最多 24 份战报档案）与 `seen_quiz_question_ids`，随机盲抽绝不抽重。
      - **已测题包默认回顾不重做 + 单题永久去重进度**：`SyncQuizPanel.tsx` 已测主题包标明 `✓ 已测 X/5`，点击直接回看上次战报并导出 3:4 拍立得（仅手动点「重新再测一次」才重开，且切换进行中测验带两步确认防覆盖）；`BlindPromptPanel.tsx` 接入服务端永久 `seen_prompt_ids` 去重并展示各题包完成进度（如 `1/12`、`✓`）。
    - **标准更新日志体系 & 站内「最近更新」弹窗（v2.4）**：
      - 新增根目录 [CHANGELOG.md](../CHANGELOG.md)（完整记录 `v1.0` → `v2.5`）与共享双语数据源 `src/shared/changelog.ts` + 懒加载弹窗 `ChangelogModal.tsx`；在首页底部与房间设置弹窗内提供轻巧入口，新版本亮起柔和小红点，阅读一次即自动消隐不打扰；同步将「发版同步更新 `CHANGELOG.md` 与 `src/shared/changelog.ts`」写入 `AGENTS.md` 工程门禁。
    - **一起运动 + 韵律音乐 + 健康饮食互监督（v2.5）**：
      - 新增 `WellnessCompanionCard.tsx` 与 `NookRoom.ts` 运动/饮食引擎（KV 存储零迁移）：支持「一起慢跑 / 散步 / 健身跳操 / 骑行 / 拉伸」同步开练、补录足迹与 `👏 夸夸`，以及零热量焦虑的三餐/饮水晒餐记录与「🥗 很健康 / 💧 记得喝水」温柔互动。
      - `audioEngine.ts` 新增 2 条纯前端 32kHz 立体声 PCM 运动韵律无缝循环音轨——**「轻跑韵律 · 128 BPM」**（`jog_beat`）与 **「跳操节拍 · 136 BPM」**（`cardio_rhythm`），支持手机锁屏揣兜播放与开练自动伴奏；全站音轨升级为 10 条（2×5 对称网格）。
    - **五子棋荣誉奖牌自动上钉子板 × 5 连测历史战报显眼归档（v2.6）**：
      - `NookRoom.ts` 胜利结算时自动颁发 6 款轮换五子棋奖牌/奖品（金色暖阳奖牌、热奶茶兑换券、小猫认证勋章等），并将含 11×11 决胜棋盘缩略图的 `trophy` 荣誉卡自动钉入 `wall_notes`（容量扩容至 16 张）；`DoodleWallPanel.tsx` 将「窗台纸条墙 · 钉子板」在自由画板与五子棋下统一展示，`polaroidExport.ts` 新增 `generateGomokuTrophyPolaroid()` 一键导出 `1080×1440` 奖牌证书拍立得。
      - `NookRoom.ts` 的 `start_quiz` 补齐切换套题前自动归档兜底（`quiz_history` 上限增至 36 份），`SyncQuizPanel.tsx` 在答题卡头部新增 `往期 (N)` 按钮并将「已保存的 5 连测答案与战报」置顶在 8 套题包上方，支持上一份/下一份无缝翻阅与返回当前测验。
    - **全新 4-Tab 场景信息架构收口 × 3 秒连线清晰引导（v2.7）**：
      - 全面重组房间导航为 **「窗台 / 一起玩 / 自律 / 记忆」** 4 大场景：Tab 1（窗台）仅保留指尖微碰、留言条与默认收起的单行快捷音轨条（首屏总高瘦身至 `1116px`），并将运动/饮食/专注钟（`FocusTimerCard`）收归「自律」Tab、将每日一签（`DailyFortuneCard`）/ 小事清单 / 慢递信 / 珍藏快捷入口收归「记忆」Tab；「一起玩」统一为无嵌套的 5 合一 3+2 切换栏。
      - 首页建房卡增加 3 步连线微提示，1 人房专属展示 `SoloConnectCard`（延迟显示云端备份提示条），2 人房自动展示 `NextActionBanner` 单行动态建议，零功能丢失、零数据影响。
    - **双机真实用户体验精修（v2.7.1）**：
      - 将云端备份/个人钥匙提示条轻柔移至「记忆」Tab 底部避免打断初见氛围；消除 1 人房 3 处重复邀请按钮；为 `SyncQuizPanel` 增加按房间氛围自动推荐的「马上开始第 1 题 →」一键开局首卡；修复 390px 状态文字截断并轻量化窗台四角胶囊。
    - **全站首屏与二次访问性能优化（v2.8）**：
      - `index.html` 内联暗夜/浅色启动壳实现首帧零白屏，并新增 `/r/:roomId` 并行 API 预热脚本（`window.__TWONOOK_PRELOAD__` 由 `JoinRoomView` 与 `useNookSocket` 直接复用），砍掉串行 API 等待；
      - `App.tsx` / `RoomView.tsx` / `vite.config.ts` 深度拆分 `LandingView`、`vendor-react` 与全部非首屏 3 个 Tab（`RoomView` 主包从 `99 KB gzip` 直降至 `45 KB gzip`，剔除 4 个无用 `.woff2` 字体子集）；
      - 新增 `public/_headers`（`/assets/*` 配置 `max-age=31536000, immutable` 修复此前 `max-age=0` 重复校验）与 `public/sw.js`（仅缓存哈希静态资源，不拦截 `/api/*` 与 `/ws/*`）。
    - **收尾精修：云端安心标识 × 五子棋/运动一键微信喊人（v2.8.1）**：
      - 首页与房间设置页展示「已同步 · 别名」云端角落簿状态；五子棋落子/赢奖牌与同步运动开练补齐一键复制微信喊人话术；统一手机端首页底部文案。
    - **全新「👋 初见破冰」氛围 × 3 步破冰引导流（v2.9）**：
      - 新增 `icebreaker` 第 5 种相处氛围与 `wave`（打个招呼）手绘微碰动画（零越界礼貌动作组），新增第 9 套 5 连测题包「👋 初见破冰 5 连测」（全站题库达 161 题），亮灯走廊偶遇房默认进入破冰氛围；
      - 懒加载 `IcebreakerFlowCard.tsx` 仅对破冰双人房展示 3 步引导流，完成后支持一键升级为熟人氛围（设置页同步开放氛围切换器），与现有熟人房间零冲突、零首屏包体负担。
    - **破冰防冷场续聊闭环（v2.9.1）**：
      - `prompts.ts` 破冰题库扩至 24 题（全站 169 题）并按 `light / deeper / spark` 3 阶去重抽取；`IcebreakerFlowCard` 内置 3 阶救场话题盲抽（按需动态加载题库不增首屏体积），`SyncQuizPanel` 战报自动生成顺势追问句；首页建房按钮、微信动态 OG 与 `JoinRoomView` 全面区分破冰与熟人文案。
    - **交友软件异步破冰闭环（v2.9.2）**：
      - 1 人初见破冰房优先引导「先答 5 题封存答案再发悬念邀请」（无需同时在线），一键直达 `icebreaker_quiz`；`polaroidExport.ts` / `InviteShareModal.tsx` 升级交友软件友好「破冰二维码图」（附免注册/不留手机号安心声明）；`worker/index.ts` 动态 OG 与 `JoinRoomView.tsx` 补齐已封存 5 题实时剧透、`🎲 随个代号` 免打字入座与透明隐私安心条。
    - **全平台跨渠道破冰闭环（v2.9.3）**：
      - `LandingView.tsx` 首屏卡片顶部新增「点亮新角落 / 输房号进入」切换，智能识别 8 位房号与整段无链接邀请文案；`i18n.ts` / `SoloConnectCard.tsx` / `InviteShareModal.tsx` 新增不含 `http/https` 的防屏蔽纯文字房号口令分享；全站分享文案与二维码海报去微信强绑定；`BlindPromptPanel.tsx` 新增「仅复制问题」纯文字按钮。
    - **视觉层次与首屏秩序重塑（v2.10，基于 Impeccable Run #3 深度评审）**：
      - **3 级表面层级 & 首页首屏大减法**：`index.css` 建立暖纸底面（`#F2ECE1`）/ 焦点舞台卡（`.nook-stage`）/ 普通纸卡 / 无框纸面区 3 级纵深并校准占位符对比度 `>= 4.5:1`；`LandingView.tsx` 删去 3 步框、重复找回条与顶栏抢焦分享，5 氛围收敛为紧凑胶囊行，`390×844` 手机首屏完整呈现主 CTA 与副入口；`HallwaySection.tsx` 弱化为描边次级探索区并去重空态按钮。
      - **1 人极简待客室 & 2 人窗台秩序**：`WindowsillStage.tsx` 将窗台浮层收进单个 `窗景` 弹层、心情收进点头像展开；`RoomView.tsx` + `QuietPresencePanel.tsx` + `SoloConnectCard.tsx` 在 1 人态隐藏空房微碰/留言，2 人态移除空闲「不知道先玩啥？」横幅并将「同听窗外声音」提至窗台正下方、微碰压为轻胶囊行、移走房内常驻反馈横幅；修复 `NookSwitcher.tsx` 空房绿点误报与移动端分享按钮纯图标回退。
      - **桌面双栏 & 4-Tab 秩序校准**：`RoomView.tsx` 桌面端（`lg:`）升级左窗台固定 + 右栏 4-Tab 双栏布局；「今日一签」与双人在线烟花回窗台、「记忆」直接预览纸条墙与奖牌；「一起玩」改单行胶囊并支持红点直达，「单题翻牌」题目置顶+题库下拉，「5 连测」折叠题库 wall，「自律」改为专注/运动 2 段单焦点切换；全站 30 处 `10px` 徽标与 `11px` 长说明段落统一抬升字号。
  - **工程门禁实测通过**：`npm run build`（Vite 前端构建 + Web/Worker 双端 TypeScript 类型检查零报错）+ 全套 E2E 与 `390×844` / `1280×800` 实机截屏及 `impeccable detect` 零质量报错验证通过。

## 3. 当前状态与下一步计划

**v2.26.5 已上线**（2026-12-26 10:08 北京时间，业务提交 `7665294`，Cloudflare 版本 `8129587d-c95f-46c8-8730-2e0de82badc5`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2265-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：黑胶留声机录音交互升级：`SillVoiceModal` 新增 16 柱 Web Audio 实时声波跳动、红点脉冲、15 秒线性进度条、顶部黑胶旋转刻录态与手工定制试听进度条；上传成功后自动平滑滚回顶部唱盘、展示「已放到窗台留声机」确认卡与「刚录好」标签；`WindowsillStage` 快捷条同步高亮显示「N 段 · 去听」。已通过构建、19/19 单测及双域名逐字节核验。

**v2.26.4 已上线**（2026-12-26 10:01 北京时间，业务提交 `c59a4b7`，Cloudflare 版本 `eec32c82-c9e1-49eb-b938-0c14b50e45f4`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2264-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：修复 iPhone 浏览器允许麦克风后黑胶留声机仍无法录音问题：`audioEngine` 新增 `setRecordingMode(active)` 在录音时将 iOS `navigator.audioSession.type` 由 `playback` 临时切换为 `play-and-record` 并暂停背景音轨；`SillVoiceModal` 拆分 `getUserMedia` 与 `MediaRecorder` 3 级兼容回退并展示系统错误码 + 一键「刷新当前页使权限生效」；`mediaPermissions.ts` 新增 `ios_other_browser` 专属指引，`NookRoom.ts` 兼容 `audio/m4a` 与 `audio/wav`。已通过构建、19/19 单测及双域名逐字节核验。

**v2.26.3 已上线**（2026-12-26 09:50 北京时间，业务提交 `59b2d45`，Cloudflare 版本 `be5e4db6-b7a6-4051-817c-1be43a692655`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2263-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：修复跨版切换瞬间 `vite:preloadError` 节流期误调 `preventDefault()` 导致懒加载返回 `undefined`（`TypeError: undefined is not an object (evaluating 'e.LandingView')`）的隐患，并将 `reloadFreshPage`、`reloadToLatestVersion` 与错误边界按钮统一升级为「清静态缓存 + 更新 SW + 带 `?_r=` 穿透缓存重载」（绝不碰 `localStorage`）。已通过构建、19/19 单测及双域名逐字节核验。

**v2.26.2 已上线**（2026-12-26 09:44 北京时间，业务提交 `f7e5b4f`，Cloudflare 版本 `cf136d08-8b06-470b-a6f5-ca14b37704cf`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2262-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：紧急修复 iOS 主屏独立 PWA 退出重进卡在「正在点亮」：1）`public/sw.js` 升至 `twonook-static-v5` 彻底取消 HTML 导航请求拦截（完整保留离屏 Web Push）；2）`public/_headers` 与 `src/worker/index.ts` 对 `/`、`/index.html`、`/r/*` 与 `/sw.js` 双重强制 `Cache-Control: no-cache, no-store, must-revalidate`；3）`index.html` 与 `src/web/main.tsx` 内置 6.5s 启动自救看门狗（安全清 SW 静态缓存并带 `?_r=` 刷新、绝不碰 `localStorage`）与手动「重新点亮窗台」兜底按钮。已通过构建、19/19 单测及双域名响应头与资源逐字节核验。

**v2.26.1 已上线**（2026-12-26 09:34 北京时间，业务提交 `495c8a1`，Cloudflare 版本 `79713a05-8e18-4817-acba-30a9679f58d8`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2261-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：`/api/health` 返回 `version: APP_VERSION`；新增 `src/web/lib/appUpdate.ts` 在前台恢复时节流检测新版并展示顶部非打断式「立即更新」提示条；在设置页与更新日志弹窗内置「检查更新 / 刷新页面」按钮，解决 iPhone 主屏 PWA 无地址栏无法刷新问题。已通过构建、19/19 单测及双域名线上核验。

**v2.26 已上线**（2026-12-26 09:29 北京时间，业务提交 `c2c34d2`，Cloudflare 版本 `fe651a70-e199-463b-8302-c9ef05b59efc`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v226-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：完整 PWA 收口 + 零成本标准 Web Push 离屏温柔提醒（线上 `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` secrets 已安全写入并激活）：1）`src/worker/webPush.ts` 纯 Web Crypto 实现 RFC 8291 `aes128gcm` + RFC 8292 VAPID ES256 推送（支持苹果 APNs / 谷歌 FCM / 桌面浏览器），仅向离线或 `idle` 对方发送脱敏动态提醒（404/410 自动清理、25s 防抖、零 KPI 催促）；2）`sw.js` 升至 v4 支持 `push` 弹窗、`notificationclick` 直达房间与彻底断网兜底页，`main.tsx` 首帧全局捕获 `beforeinstallprompt`，设置页新增「放到桌面」与「离屏温柔提醒」入口并精准区分微信/iOS 主屏步骤，`manifest.webmanifest` 规范拆分 `any`/`maskable` 图标。已通过 `npm test`（19/19 单测 + 全量 38 项浏览器回归）及双域名健康/Web Push/7 项资源逐字节核验。

**v2.25.1 已上线**（2026-12-26 09:06 北京时间，业务提交 `13ecfd2`，Cloudflare 版本 `c6144668-2f56-4b5c-9cc5-244c022beac0`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2251-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：新增 `src/web/lib/mediaPermissions.ts` 并升级 `SillVoiceModal.tsx` 与 `SillPhotoModal.tsx`，在 Web 沙箱无法直接跳转系统设置的前提下，落地麦克风权限预检 + 失败原因精确归类 + 按设备（微信 iOS/Android、iOS Safari、Android/桌面浏览器）定制 2 步开启路径 + 一键重新检测 + 微信外开复制 + 导入短语音兜底，并将实景拍立得拆分为「直接拍一张」与零相机权限「从相册选一张」双按钮。已通过 `npm test`（17/17 单测 + 全量 38 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.25 已上线**（2026-12-26 08:53 北京时间，业务提交 `66939c2`，Cloudflare 版本 `913e251f-752d-4a4f-9c18-cc3a3315d3b4`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v225-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：落地「深度陪伴三部曲」（零新增主 Tab、全部长在既有窗台上）：1）**窗台真实温度（第 1 天即活）**：热迁移 `sill_media` 表 + 严格 `X-Seat-Token` 鉴权媒体流，点击窗台黑胶唱机可录 ≤15 秒真实留声（保留最新 3 张，播时自动压低背景音），点击拍立得相框可贴此刻窗外实景照（前端 Canvas 压 4:3，保留最新 4 张），快照零膨胀；2）**雨夜雾窗物理同屏触感**：纯内存瞬态 `fog_touch`/`fog_stroke` 同步，玻璃 SVG `<mask>` 水雾哈气划字（22 秒渐隐起雾）+ 双人指尖光点贴合暖光共鸣；3）**今晚交换一件小事**：`dailyExchange.ts` + `DailyExchangeCard.tsx` 反 KPI 每日真实情绪交付（14 道双语引子、服务端双锁脱敏、暖心回应与往期夜晚回看）。已通过 `npm test`（16/16 单测 + 全量 38 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.24 已上线**（2026-12-25 10:57 北京时间，业务提交 `5fb22a5`，Cloudflare 版本 `92dfd8f6-7d8a-4d22-a64e-dfffe2b5c59c`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v224-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：落地「精品化大减法 × 单人零门槛窗台初体验」：1）房内导航从 4-Tab 收口为更清爽的 **「窗台 / 一起玩 / 记忆」黄金 3-Tab**，隐藏出戏的运动饮食打卡（`WellnessCompanionCard`）与原生和好表单（`CareCorner`），将 `FocusTimerCard`（新增无套娃 `embedded` 模式）折叠归位到窗台声音卡片内；2）首页隐藏陌生人公开走廊（`HallwaySection`）、收敛为 4 核心氛围，并在首屏活窗台新增「摸摸打盹小猫（呼噜声+气泡）」与「✨ 放烟花」全屏试玩预览；3）窗台音轨回归 8 首纯治愈白噪音、心情收拢为 5 项轻情绪、`DailyFortuneCard` 默认收为单行轻条；4）「一起玩」默认 5 项通用玩法（`36 问` 仅对 `couple` 或已有数据房间显形），「记忆」重排为画册顺序（书信 → 拍立得墙 → 时光线 → 小事清单，礼物清单仅对老数据或满 7 天情侣浮现），100% 保留老房间数据与后端协议。已通过 `npm test`（15/15 单测 + 全量 37 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.23.1 已上线**（2026-12-24，零 `wrangler.jsonc` 迁移改动）：新增圣诞限定指尖微碰 `apple`（「🍎 送个苹果」），开启圣诞装扮时自动出现在微碰栏第一位，触发全屏手绘平安果与星光动画，并在窗台小圣诞树旁摆出同步可见的小红苹果。

**v2.23 已上线**（2026-12-24，零 `wrangler.jsonc` 迁移改动）：1）新增「刚到家 / 在路上 / 快没电了 / 准备睡了」4 项生活轻报备状态标签（`protocol.ts`、`i18n.ts`、`NookRoom.ts`、`WindowsillStage.tsx`）；2）纪念日当天两人推门自动触发一轮全屏烟花、新增 `generateAnniversaryPolaroid()` 3:4 纪念贺卡导出与 `downloadAnniversaryIcs()` 一键写入系统日历；3）升级 `MemoryTimeline.tsx` 分类筛选（全部/书信/画与棋/默契），并新增 `src/web/lib/pwaInstall.ts`（`beforeinstallprompt` + iOS 2 步加桌面引导 + `setAppBadge` 桌面角标）。

**v2.22 已上线**（2026-12-24 08:43 北京时间，Cloudflare 版本 `6cf86d52-7b8f-4f57-8b3d-098c1e76ca86`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v222-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：窗台书信升级为「可回信的书信往来」：1）新增 `src/shared/capsule.ts` 与 `reply_capsule` / `delete_capsule_reply` 协议及 `create_capsule` `immediate` 支持，拆开收到的信后可在同一书信串下持续来回回信（上限 30 封），既支持「即刻寄达」也支持「慢递回信（1h/1d/3d/7d，到期前服务端严格脱敏）」；2）升级 `TimeCapsuleCard.tsx` 为带邮戳与虚线邮路的信笺往来样式，联动窗台发光信封、`NextActionBanner`、`MemoryTimeline` 与首页/切换器实现「邮筒旗子」式交替提醒。已通过 `npm test`（13/13 单测 + 全量 37 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.21 已上线**（2026-12-23 19:51:10 北京时间，业务提交 `7ee402e`，Cloudflare 版本 `e4638101-a54e-4348-ba3a-67cf7bb20571`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v221-生产发布记录)，零 `wrangler.jsonc` 迁移改动）：面向“质疑 4（4 套找回体系认知负担过重）”落地「单心智 · 双模式」防丢账号：1）新增 `src/worker/emailOtp.ts` 对接 Resend 免费层（`RESEND_API_KEY`），复用 `NookRoom` DO 零迁移实现 6 位一次性邮箱验证码绑定/换机找回（仅存邮箱哈希、55s 冷却、5 次输错锁 15 分钟，未配密钥自动降级、配好后自动亮起）；2）面向没有邮箱的小朋友新增一键生成 3 词治愈暗号（`橘猫-热茶-星星`）并将口令门槛优化为 8 位以上；3）设置页明确区隔「防丢账号（仅自己用）」与「进房门锁（需告诉对方）」，100% 兼容旧版个人钥匙、旧角落簿、Passkey 与单房座位码。已通过 `npm test`（12/12 单测 + 全量 36 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.20 已上线**（2026-12-23 19:07:00 北京时间，业务提交 `a95a413`，Cloudflare 版本 `04d6415f-f124-4ab5-9a86-3c185f56d0dd`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v220-生产发布记录)，严守零 `wrangler.jsonc` 迁移改动与零新增主 Tab）：1）**全屏烟花与流星雨**：重写 `SyncBurstOverlay.tsx` 铺满整屏多波次绽放并叠加柔和夜幕微光，日夜模式均无需上拉即可沉浸观赏；2）**陪伴阶段里程碑引擎**：新增 `src/shared/milestones.ts`（支持填写真实相识日 `metDate`，永不掉级），按相伴 7 天 / 30 天 / 90 天逐步解锁秘密礼物、纪念日交换仪式与三月长情徽章；3）**秘密礼物清单 + 纪念日见面交换 + 小事清单盲抽**：新增 `GiftWishlistCard.tsx` 并联动 `BucketListCard.tsx`，服务端 `NookRoom.ts` 对未揭晓/未盲抽礼物严格脱敏，支持完成小事清单盲抽 1 份礼物与纪念日双人同步确认线下交换；4）**爱人问答 36 问**：新增懒加载 `src/shared/love36.ts`、`Love36Panel.tsx` 与 `generateLove36KeepsakePolaroid`（3 阶 × 12 题、服务端严格盲答脱敏、36 颗星光网格与 `1080×1440` 纪念卡导出）。已通过 `npm test`（12/12 单测 + 全量 35 项浏览器回归）及双域名 7 项资源逐字节核验。

**v2.19 已上线**（2026-12-23 18:10:48 北京时间，业务提交 `fa384ca`，Cloudflare 版本 `f011b48e-c2f6-4162-981e-28d33c4a1433`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v219-生产发布记录)与[v2.19 焦点收口与留存改造方案](16-v2.19-focus-and-retention-plan.md)）。在不新增玩法、严守零迁移与零 PII 红线的前提下完成：1）**决策级匿名看板**：`daily_metrics` 热扩 `day7_return` 并新增 `feature_metrics`（13 模块独立房间·日去重）与 `vibe_metrics`（6 氛围转化与 D2/D7 留存对比），同步接入 `/admin/feedback`；2）**零成本温柔回访**：新增纯前端 `calendarExport.ts` 支持慢递信 `.ics` 一键写入系统日历提醒，以及对方 `offline`/`idle` 时留纸条后的真人口吻小纸船轻喊；3）**价值瞬间钥匙提示**：有画作或慢递信时自然过渡为回忆保护文案。已通过 `npm test`（10/10 单测 + 全量 34 项浏览器回归含 `verifyV219MetricsAndRetention`）及双域名 7 项资源逐字节核验。接下来建议进入 1–2 周功能冻结观察期，结合真实数据与 5 对用户观察做减法。

**v2.18 已上线**（2026-12-23 16:47:13 北京时间，业务提交 `439b126`，Cloudflare 版本 `57412e83-093e-49b6-a70c-6b66db04a54f`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v218-生产发布记录)）。基于真实用户/心理咨询师语音反馈落地 3 项温柔升级（零迁移、零 KPI、零新 Tab）：1）**真实在场 3 档状态**：新增 `src/shared/presence.ts` 与内存态 `presence_state` 同步，后台切换或闲置 3 分钟自动切换为「开着角落 · 忙别的事去了」，彻底消除“显示在线却没回应”的落差；2）**「🏡 亲子角落 (`family`)」私密氛围**：配齐 16 道反说教亲子心里话盲答题 +「亲子默契 5 连测」与专属亲子微碰（严格隔离公开走廊）；3）**窗边并肩星光小身影**：2 人角落随共同陪伴从朦胧微光轮廓慢慢变得清晰、牵手同行。已通过 `npm test`（Vite 构建 + 双端 TS + 9/9 单测 + 全量浏览器回归含 `verifyHonestPresenceAndFamily`）及双域名 7 项资源逐字节核验。

**v2.17 已上线**（2026-12-23 16:03:07 北京时间，业务提交 `e40f513`，Cloudflare 版本 `ba5984d4-5878-457e-98ce-354f174dc641`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v217-生产发布记录)）。借鉴《光·遇》去文字压力的治愈陪伴理念，在不增 Tab、不改 `wrangler.jsonc` migrations、零 KPI 负担的前提下完成 3 项窗台微光升级：1）**窗台具象化留痕**：未读留言化作手绘小纸船、到期慢递信化作发光火漆信封、今日签邀请化作垂挂小签条，推门一眼可见并一键直达；2）**双人并肩微光 + 窗景星光回响**：双方同时在线时窗拱亮起柔和暖晕与流萤，轻点窗外天空可发出带坐标与五声呼唤泛音的同步星光涟漪（复用 `poke_sill` 扩展 `echo`）；3）**五声风铃合奏**：窗台默认收起、一键展开 5 枚宫商角徵羽（`C5/D5/E5/G5/A5`）风铃片，闭眼乱点都和谐，双端实时同步亮灯合奏（`chime_note`）。已通过 `npm test`（Vite 构建 + 双端 TS + 7 项单测 + 全量浏览器回归含 `verifySkySillPresence`）及线上双域名资源逐字节核验。

**v2.16.1 已上线**（2026-12-23 14:30:40 北京时间，业务提交 `9d0e404`，Cloudflare 版本 `6f4a5836-c922-4408-81e4-95943cab066d`，承接 100% 流量，详见[生产发布记录](04-deployment-and-ops.md#v2161-生产发布记录)）。基于代码体检落地安全、移动端/PWA、性能瘦身与可维护性加固：1）`join` 4 位口令 5 次连错锁 15 分钟防爆破、`__feedback_inbox__`/`__hallway_registry__` 匿名 IP 摘要限频与去重、`wall_notes` 笔触点数上限保护；2）补齐 `apple-touch-icon.png`（180×180）、`icon-192.png`、`icon-512.png` 接入 iOS 主屏/PWA/`MediaSession` 锁屏封面；3）`useNookSocket.ts` 支持 `visibilitychange` + `online` 立刻取消退避重建 WS，`main.tsx` 错误边界区分分包更新与真实运行错误；4）拆分按需加载的 `audioTracks.ts`（保留 AudioEngine v2 `<audio>` 锁屏保活与 3 轨 LRU 内存回收）并懒加载 `JoinRoomView`/`SyncBurstOverlay`，`sw.js` 升至 `twonook-static-v3` 增设缓存裁剪与 SWR；5）零迁移抽离 `hallwayFeedback.ts` 与 `roomGames.ts`，新增零依赖 `npm run test:unit`（7 项单测）并通过 `npm run test:upgrade`（32 项升级与 E2E 回归全部通过）。

**v2.16 已上线**（2026-12-23）。见[每日陪伴与和好角落](15-shared-rituals.md)。新增开签邀请、主动揭晓、猜中画作归档、开心储蓄罐、双方自愿的和好流程、每日在线陪伴和自定义运动时长。每日陪伴重新累计，历史成长与作品保留。

2026-12-18 找回页面状态修正已上线，业务提交为 `c2e0372`，部署版本为 `8e56530c-2ca3-48c0-a9f7-8cb950ea320d`。重新检查不沿用旧报告，个人钥匙失败优先于未收录判断，不完整索引保持未核验。报告提供返回首页查看已找回角落的入口。

**v2.15.2 已上线**（2026-12-18）。[复审](12-v2.15.1-review-and-action-plan.md)与[实施记录](13-v2.15.2-reliability.md)覆盖关房确认、七天清理、旧簿凭证、纪念墙分页与删除、弱网重试、索引和回访率。保留现有房间与 Wrangler 迁移。以下旧版本关于无凭证自动签发的说明只描述当时行为，现行规则见[架构第 12 节](03-system-architecture.md)。

**v2.15.1 已于 2026-12-17 全量上线**（落实 [11-v2.15-assessment-and-roadmap.md](11-v2.15-assessment-and-roadmap.md) 全部 3 个 P0 与 3 个 P1）：1）**P0-1 统一域名与保护本机数据**：Worker 不再对 `www.twonook.com` `/api/*` 与 `/ws/*` 返回 301，`index.html` 启动壳对空 `www` 浏览器无感跳主域名、`App.tsx` 对已有本机记录的 `www` 用户展示温和同步迁移条；2）**P0-2 收紧旧座位授权边界**：移除公开 `/join` 自动签发首个 `seatToken`，仅服务端核验过的既有 pre-v2.11 旧簿允许一次性迁移（带 10 分钟同簿幂等保护，轮换/关联/撤销即作废）；3）**P0-3 纪念作品完整留存与分页**：移除 `wall_notes` 超 16 条删除 SQL，首屏快照仍仅传最近 16 条，新增鉴权分页接口 `GET /api/rooms/:id/wall-notes` 与 `PolaroidGalleryWall.tsx` 加载更早作品与主动删除；4）**P1-1 匿名漏斗口径修正**：移除续期重算建房、排除 OG 预览爬虫、次日回访限定建房后 20–48 小时、看板按 UTC+8 自然日补零并标注「观察中」；5）**P1-2 & P1-3 弱网一致性**：心愿/餐食/运动记录补齐 `requestId` 幂等、HTTP 写入失败自动回滚并弹出重试条、纯 HTTP 轮询按复合 `rev` 同步在线/专注/信件变化。已通过 `npm run test:upgrade` 全套 v2.10 SQLite 升级演练 + 26 项回归测试。

**v2.15 已于 2026-12-17 全量上线**。基于真实用户反馈完成 5 项体验大升级：1）「记忆」Tab 新增 `PolaroidGalleryWall.tsx` 图文拍立得纪念墙（直接渲染五子棋 11×11 获胜棋盘奖牌与涂鸦缩略图，一键出 3:4 奖状/明信片），画板钉子墙默认展示今日新鲜作品、隔天自动归档至记忆墙；2）`SyncQuizPanel.tsx` 底部常驻已保存的往期 5 连测记录，换套题随时回看答案；3）`SyncHoldOrb.tsx` 提到窗台首屏常驻（2 人房可见+支持先预览），`SyncBurstOverlay.tsx` 升级为 **烟花 / 流星雨 / 初雪** 3 种双人同步特效；4）`WindowsillStage.tsx` 窗景扩至 **青山 / 夕阳 / 月色湖畔 / 流星雨 / 城市 / 海边** 6 种一键胶囊选择，并新增反 KPI「每日窗台小花」；5）`WellnessCompanionCard.tsx` + `NookRoom.ts` 新增 **一起冥想**、**自选运动（羽毛球/普拉提等）** 与 10/15/20 分钟短时启动。

**v2.14 已于 2026-12-17 全量上线**。完成面向真实留存与转化的 4 项收口升级：1）`LandingView.tsx` 彻底分流老用户「欢迎回来」主舞台（优先展示在线/待回应/新纸条角落+列表）与新用户极简建房首屏；2）`MemoryTimeline.tsx` 升级真实故事短句+点击直达，`SyncQuizPanel.tsx` 战报顶部拎出最有趣的分歧/同频题并统一全站 30 秒承诺；3）新增 `close_room` 服务端真实关闭房间（「和平结束本次相遇」，双方温和结束页+7天自动清理）与破冰房一键转长期角落；4）在 `__feedback_inbox__` DO 新增 `daily_metrics` 匿名每日漏斗计数表（零 PII / 零迁移改动）并在 `/admin/feedback` 展示近 7 天转化率与 14 天趋势看板。已通过 `npm test` 全套 24 项回归验证。

**v2.13.5 已于 2026-12-17 全量上线**。1）**点击性能与加载提速**：`vite.config.ts` 合并 `lucide-react` 为 `vendor-icons` 消除 15+ 碎图标请求，全站弹窗替换 `<Suspense fallback={null}>` 为即时 `ModalLoadingFallback` 并在首页/房内空闲预取高频弹窗，`useNookSocket.ts` 新增房内互动 0ms 乐观更新；2）**修复发版卡 loading**：升级 `sw.js` 至 `twonook-static-v2` 清理旧缓存并禁止缓存 HTML 回退页，`main.tsx` 增加 `vite:preloadError` 自动刷新与 `AppErrorBoundary`，补齐老座位引导重试与 `JoinRoomView.tsx` 12 秒加载超时。

**v2.13.4 已于 2026-12-17 全量上线**。补齐 `v2.11` 之前存量老座位（`seat:${memberId}` 从未签发过）的一次性安全自动迁移：在旧版云端角落簿「重新检查座位 / 确认合并 / 立即同步 / 升级个人钥匙」及原设备直接进房时，服务端自动为未迁移老座位一次性签发首个 `seatToken` 并落盘，签发后立即进入 `v2.11+` 严格凭据模式，不影响任何 `v2.11+` 房间或已轮换座位；已通过 `npm run test:upgrade` 完整真 `v2.10` SQLite 升级演练与 24 项回归。

**v2.13.3 已于 2026-12-17 全量上线**。修复 Cloudflare Workers 生产环境 PBKDF2 `100,000` 次硬上限导致线上个人钥匙设置/升级/改密失败的问题（本地 `wrangler dev` 不卡此上限，已在 `scripts/personal-key.mjs` 增加静态守卫），并优化扫码恢复卡置顶预览与 48 位恢复码自动识别；已在线上 `https://twonook.com` 实测确认「设置个人钥匙 → 绑定房间 → 跨设备密码找回 → 回到原座位」全链路畅通。

**v2.13.2 已于 2026-12-17 12:54（北京时间）全量上线**。见[生产发布记录](04-deployment-and-ops.md#v2132-生产发布记录)。见[统一找回与修改旧版数字密码](10-personal-key-plan.md)。首页和房内主表单支持直接预览旧簿。只修改旧版数字密码无需合并。改密不撤销已授权设备和恢复码，也不会修改单房座位码或个人钥匙密码。

**v2.13.1 已于 2026-12-17 12:40（北京时间）全量上线**。见[生产发布记录](04-deployment-and-ops.md#v2131-生产发布记录)。见[旧簿升级与回座](10-personal-key-plan.md)。已绑定同一本旧角落簿的原设备打开首页后自动同步，新设备可以重新检查座位。没有可核验的凭证时继续保留单房应急验证。升级仍需用户设置个人密码，不自动将旧 PIN 升级为跨房授权。

**v2.13 已于 2026-12-17 12:24（北京时间）全量上线**。见[生产发布记录](04-deployment-and-ops.md#v213-生产发布记录)。详见[个人密码改造方案](10-personal-key-plan.md)。开启个人钥匙默认使用专属名和个人密码，找回过程自动确认普通设备。通行密钥和恢复卡保留为可选项。v2.12 用户需用原方式验证后补设密码。保留旧角落簿、单房四位座位码和所有已有房间。新增专属名索引复用 NookRoom 类，未变更 Wrangler 迁移。发布或回滚时请保留密码找回接口，避免没有备用方式的用户失去新设备入口。

**v2.12 已于 2026-12-17 11:58（北京时间）全量上线。** 见[生产发布记录](04-deployment-and-ops.md#v212-生产发布记录)。 先读[个人钥匙改造与验收](10-personal-key-plan.md)。用户在设置中自愿开启，保存恢复卡或添加通行密钥。原来的单房座位码只用于应急和补验。旧簿升级需本人确认。继续使用原 NookRoom 类与迁移，新增独立的个人身份和挑战对象。发布前已通过 `npm run test:upgrade`。如需回滚，应保留分设备座位验证能力。

**v2.11.2 已并入 v2.12**。从当前角落预览备份时检查座位，旧版备份引导补验个人钥匙。合并、回座和云端更新分别反馈，回座成功后可单独重试备份。见[恢复流程验收](09-improvement-plan.md#v2112-角落簿与座位恢复)。沿用现有 DO 和 SQLite 数据。

**v2.11.1 已于 2026-12-17 11:01（北京时间）全量上线**，已实现首页找回、窗台保存提醒、设置顶部个人钥匙、私人恢复卡和可选云端备份。见[回座流程与验收记录](09-improvement-plan.md#v2111-回座与个人恢复卡)。沿用 v2.11 身份协议。原座位码依然有效，无需重新建房。

**v2.11 已于 2026-12-17 10:44（北京时间）全量上线**，基线为 v2.10（a22c68a）。请先读[改造计划与验收记录](09-improvement-plan.md)。线上版本保持原有 Durable Object 类和迁移，变更了身份验证协议。

- 座位凭据与成员编号分离。恢复角落簿先看数量，确认后合并。旧设备可能需要本人 4 位座位码。
- 回访首屏入口、随机代号、入房重试、纸条确认和重试、五连测防连点、结果追问与举报回执已接入。
- 记忆时间线按需加载。时光卡完全在浏览器内生成，仅包含日期和事件类型。

- 系统设计与全栈架构：[docs/03-system-architecture.md](03-system-architecture.md)
- 本地开发、发布与运维：[docs/04-deployment-and-ops.md](04-deployment-and-ops.md)
- 系统扩展手册与演进路线：[docs/05-extension-and-roadmap.md](05-extension-and-roadmap.md)
- 视觉与交互设计系统：[docs/06-design-system.md](06-design-system.md)
- 核心架构决策与避坑清单：[docs/07-adrs-and-pitfalls.md](07-adrs-and-pitfalls.md)
- 换机冷启动与 AI 协作模板：[docs/08-new-machine-guide.md](08-new-machine-guide.md)

### 接手时先做的事

1. 在本地运行 `npm test`，覆盖构建、双端类型检查和独立浏览器会话。
2. 用 `npm run test:upgrade` 复跑 v2.10 本地副本升级演练。本次直接从 v2.10 切换，旧版提醒补丁未上线。请关注老用户回座反馈，详见[发布记录](04-deployment-and-ops.md)。仅有旧成员编号时无法验证归属。需要验证真实存量房和旧云端备份的迁移路径。
3. 在微信与 iOS Safari 真机验证进房、锁屏音频、长按保存与切后台重连。线上转化与延迟仍未测量。
