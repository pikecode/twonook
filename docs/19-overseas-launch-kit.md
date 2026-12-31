# TwoNook (`twonook.com`) — 出海战略定位、海外首发文案与换机无缝衔接手册

> **最后更新**：2026-12-31 12:30（对应线上生产版本 **`v2.29.0`**，Worker `6445b9c3-b67e-470a-8920-1142b3c0bd6a`）
> **同步备份**：本手册已同时提交至 Git 仓库（`docs/19-overseas-launch-kit.md`、`docs/20-devto-and-ih-launch-posts.md`、`docs/05-extension-and-roadmap.md` + 4 张 `1270×760` 展图 `docs/assets/overseas-launch/`）与本地 Obsidian（`projects/TwoNook-出海战略定位与海外首发执行手册.md`）。

---

## 0.1 实时发布进度追踪（2026-12-31 Day 2 收官）

| 渠道 | 账号 | 当前状态 | 实测规则、链接与下一步 |
| :--- | :--- | :--- | :--- |
| **线上体检** | `twonook.com` | ✅ **v2.29.0 全绿 PASS** | 英文首页/3 秒开房/4 Tab/OG/SEO 均通过，0 中文残留、0 报错 |
| **Dev.to** | `@pikecode` | ✅ **已发布上线** | [已发技术长文](https://dev.to/pikecode/how-i-built-a-zero-signup-cozy-room-for-two-on-cloudflare-durable-objects-with-zero-mp3-hosting-1kjj)（选 `Some AI (AI-assisted)` 过审零门槛）；12-31 巡检 0 评论/0 赞，正常长尾收录中 |
| **X (Twitter)** | 已发布 | ✅ **已发布上线** | 已发首发图文帖（配 `01-hero-windowsill.png`）+ 挂 Product Hunt 预热链接自评 |
| **Product Hunt** | `@pikecode` | ✅ **已排期上线** | **周二 2027-01-05 12:01 AM PT（北京时间 16:01）** 正式发布，0 警告；公开预热页 `https://www.producthunt.com/products/twonook?launch=twonook` |
| **AlternativeTo** | 已提交 | ✅ **已入队并绑 4 竞品** | 待审页 `https://alternativeto.net/software/twonook/`（免费队）；已精准关联 **Paired / Widgetable / Between / Locket Widget** 4 个热门竞品 |
| **Uneed** | 已提交 | ✅ **免费队列已入队** | DR 77 免费排队档（`uneed.best/tool/twonook`），已传高清 500px Logo 与 3 张展图，自动排期免费上线 |
| **Peerlist** | `pikecode` | ⏭️ **已跳过** | Launchpad 强制要求上传政府证件（Gov-issued ID），性价比较低已主动跳过 |
| **Hacker News** | 已注册 | ⏳ **养号中（Day 2 ✅ · 累计 4 评）** | 12-30 手动 2 评（`51117176`、`51073518`）+ 12-31 手动 2 评（`51125566`、`51122603`）；继续每天纯手动 2 条纯文本评论（不用 Markdown `**`）约 3～5 天解锁 `Show HN` |
| **Indie Hackers** | `pikecode` | ⏳ **养号中（Day 1 ✅ · 累计 2 评）** | 12-31 手动发 2 条高质评论（设置页默认值教训 + Etsy 合规检查器分发）；检查 `new-post` 仍未解锁（正常，不买 IH+），明天再回 2 条即可解锁后发 `docs/20-devto-and-ih-launch-posts.md` |
| **Reddit** | `u/pikecode` | ⏳ **申诉等待中** | 12-30 因 0 天新号 + 代理 IP + 浏览器远程调试触发自动封禁，已提交 `reddit.com/appeal`（1～3 天看邮箱结果）；**红线：严禁再对 Reddit/HN 使用任何自动化或远程调试！** |

### 0.2 接下来怎么做（2027-01-01 Day 3 ～ 2027-01-06 行动清单）
- **每天固定 3 分钟（01-01 ～ 01-03）**：
  1. 巡检 **Dev.to / X / Reddit 申诉邮箱 / `/admin/feedback` / `/admin/metrics`**，有海外留言立刻回复；
  2. **Hacker News（纯手动，关闭远程调试）**：每天挑 2 条首页低评论工程/产品帖发纯文本干货评论（不带链接、不用 `**`），观察右上角 Karma 与 `Show HN` 解锁状态；
  3. **Indie Hackers（纯手动）**：在 `indiehackers.com/newest` 再回 2 条走心评论，点 `https://www.indiehackers.com/new-post` 检查解锁，一解锁立刻发 `docs/20-devto-and-ih-launch-posts.md` 第 2 节；
  4. **Reddit（看申诉邮件）**：若 `u/pikecode` 恢复，前 2 天纯手动点赞浏览，满 5 天且 Comment Karma ≥ 15 后按顺序发 `r/SideProject` → `r/LongDistance`（先私信版主）→ `r/InternetIsBeautiful`；若申诉被拒，则换干净稳定节点在手机官方 App 重建新号并前 48h 只浏览不评论。
- **可选加分项（01-05 PH 上线前）**：录一条 15～25 秒实屏演示短视频（英文开房 → 窗台细雨 → 拍小猫 Mochi → 5 连测/五子棋）补进 Product Hunt 展图位（同步发 X / Reels 一鱼两吃）。
- **大日子 1 · 解锁即发（预计 01-03 ～ 01-04，21:30 CST）**：纯手动发布 **Show HN**（标题 ≤ 80 字符、首评纯文本无 `**`）+ **Indie Hackers (`Show IH`)**，按极客反馈做一次小版本打磨。
- **大日子 2 · Product Hunt 正式发布（周二 2027-01-05 16:01 CST）**：提前 10 分钟检查预热页，上线后前 4 小时高频回复每条评论，并同步在 X 发上线提醒帖冲榜。
- **PH 后下一核心版本（`v2.30`）**：已归档至 `docs/05-extension-and-roadmap.md`——基于首波海外反馈与 `/admin/metrics` 数据，将**盘活窗台现有陶土花盆做成「双人共养植物 × 植物标本册」**作为核心留存主轴，并顺势精简低频冗余模块。

> ⚠️ **核心实测避坑红线（2026-12-30 踩坑固化）**：
> 1. **Reddit & Hacker News 严禁使用 `/browser` / Chrome 远程调试 / 自动化工具操作账号**：只让 AI 挑帖与拟稿，登录、点赞、发帖、评论必须由本人在关闭远程调试的普通浏览器或官方 App 内手动完成；
> 2. **Hacker News 评论与标题硬规则**：Title 严格 ≤ 80 字符；正文/首评不支持 Markdown `**bold**` 或反引号，发 Show HN 首评前务必转成纯文本段落；
> 3. **新号冷启动策略升级**：Dev.to、Product Hunt、X、免费产品目录站（Uneed / Peerlist / AlternativeTo）零养号门槛先行上线拿流量与外链，同步给 HN / Indie Hackers / Reddit 留足 3～5 天纯手动自然互动期。

---

## 0. 换电脑 / 开新对话窗口 · 一键无缝衔接提示词

当你换到另一台电脑或开启新 AI 对话窗口时，先执行 `git pull origin main`，然后**只需对新窗口 AI 说一句话**（或直接复制下面任意一段）：

- **极简版（推荐，直接记这一句）**：`读一下 docs 文件夹里的最新文档，接着推进 TwoNook 今天的出海任务。`
- **完整版**：
```text
请先按顺序阅读 AGENTS.md、docs/00-handoff-context.md 和 docs/19-overseas-launch-kit.md。
现在是 TwoNook 出海推进下一天，请基于 docs/19-overseas-launch-kit.md 的最新进度，帮我继续推进今天的海外例行任务（HN/IH 养号、查看反馈与 Reddit 申诉进展，以及备战 01-05 Product Hunt 上线）。
```

---

## 1. 产品定位重新评估与校准结论（2026-12-30 拍板）

### 1.1 为什么重新校准定位
- **现状痛点复盘**：截至 `v2.28.1`，TwoNook 已沉淀 20+ 功能模块，出现 4 个明显张力：①「3 秒免注册轻量入口」与「长期关系资产」在身份上拉扯；② 功能密度过高，略微稀释了「安静角落」的情绪感；③「全关系都能用」在传播上缺少靶心；④ 国内小红书等公域平台对 `.com` 网页外链严防死守，纯 Web 难以在公域直接导流。
- **战略拍板（选定方向 B：出海验证 `twonook.com`）**：
  - 坐拥 7 字母原生英文 `.com` 域名 + Cloudflare 全球边缘零固定成本架构 + 完整中英双语；
  - 海外 Reddit / Hacker News / Product Hunt / X / TikTok **零外链封杀**，且海外异地恋（LDR）与跨时区密友对「无下载、强隐私、反打卡焦虑」网页产品接受度极高；
  - **产品瘦身原则**：短期停止盲目横向加新玩法，先通过海外真实用户反馈与 `/admin/metrics` 留存数据，把高频前 3 根柱子打磨到极致、再精简冗余模块。

### 1.2 校准后的核心定位（Global Positioning）
- **一句话主定位**：**「微信聊天之外，你们俩的第二个安静小房间」** / ***A quiet second room for two — beyond chat.***
- **Product Hunt Tagline（59 字符）**：`A quiet second room for two — no app, no signup, no streaks`
- **两段式漏斗**：
  - **前 3 分钟（拉新钩子）**：极轻免下载互动页（5 连测盲答 / 你画我猜 / 慢下五子棋）——3 秒把第 2 个人零阻力拉进门；
  - **第 2 天起（留存护城河）**：反 KPI 错峰慢陪伴角落（治愈窗台 + 纸条留言 / 慢递信 / 语音黑胶 / 记忆墙）——无打卡焦虑、不催回复。
- **v2.27.5 → v2.29.0 已完成的出海前关键地基**：
  - `v2.27.8`：长期陪伴防重复出题 + 3 套老熟人 5 连测题库；
  - `v2.27.9`：窗外声音改为「默认静音、自愿加入共听（Opt-in）」；
  - `v2.27.10`：「一起玩」3 列全露出桌面托盘整理；
  - `v2.27.11` & `v2.28.1`：五子棋对局中双人同意重开 + 空盘自由开局不锁先手；
  - `v2.28.0`：四层彻底解决「找回座位」（单座位最多 6 端共存不互踢 + 满员页一键敲门放行 + 5 分钟本人跨端直达 + 个人钥匙静默 0 点击进房）；
  - `v2.29.0`：全站英文门面原生化（`index.html`、`manifest.webmanifest`、全新英文 `1200×630` `og-card.png`、中英智能动态 `/r/:roomId` OG、英文默认小猫名 `Mochi`、双语五子棋奖杯墙、`robots.txt` + `sitemap.xml`）。

---

## 2. 海外首发 4 张英文展图（`1270×760`，已入库）

换电脑后执行 `git pull` 即可直接在 `docs/assets/overseas-launch/` 目录拿到，直接上传 Product Hunt / Reddit / X：
1. `docs/assets/overseas-launch/01-hero-windowsill.png` — 主定位：*A quiet second room for two, beyond chat.*
2. `docs/assets/overseas-launch/02-play-together.png` — 玩法：5 连测盲答 / 错峰五子棋 / 你画我猜
3. `docs/assets/overseas-launch/03-slow-presence.png` — 陪伴：默认静音雨声 / 慢递信 / 语音黑胶
4. `docs/assets/overseas-launch/04-privacy-architecture.png` — 架构与隐私：单房隔离 DO / 多端共存与敲门回座 / 纯前端 PCM 锁屏音频

---

## 3. Reddit 新手 0→1 注册、养号防封与发帖清单

> **Reddit 是什么**：全球英文版的「贴吧 + 豆瓣小组 + 知乎」，按垂直兴趣分版块（`r/` 开头）。允许光明正大放 `.com` 链接，零粉丝也能凭内容赞（Upvote）冲上首页，但极其反感硬广和刚注册就贴链接。

### 3.1 注册与防封 checklist
- [ ] 打开 `https://www.reddit.com`，用常用 Gmail / Google 账号或正规邮箱注册（勿用临时邮箱）；
- [ ] 用户名起得像真实开发者/个人（如 `peak_builds`），**不要**叫 `TwoNookOfficial` 这种广告名；
- [ ] 固定使用同一个稳定海外网络节点，不要短时间频繁切换多国 IP（防触发 Shadowban 隐形限流）。

### 3.2 3～5 天轻养号（每天 3 分钟，攒够 Comment Karma ≥ 15～20）
- [ ] 加入 4 个目标版块：`r/SideProject`、`r/webdev`（或 `r/Cloudflare`）、`r/LongDistance`、`r/InternetIsBeautiful`；
- [ ] 每天把排序切到 `New` 或 `Rising`，挑 3～4 条新帖发**真诚、具体、不带任何链接**的英文短评：
  - 示例（`r/SideProject`）：`Clean UI! Love that you didn't put a login wall right on the landing page — tried it on mobile and it loaded super fast.`
  - 示例（`r/LongDistance`）：`This is so sweet. Little low-pressure routines honestly make the distance feel way lighter.`
- [ ] 养号期**绝不在评论里夹带 `twonook.com`**；等右上角个人主页 **Comment Karma ≥ 15** 且注册满 3～5 天后再发带链接的首帖。

### 3.3 发帖与防删规则
- **最快今晚就能做的第一站（无需养号）**：注册 **Hacker News**（`https://news.ycombinator.com`），北京时间 **21:30** 直接提交下方 **Show HN** + 立刻贴首评，马上能拿到第一波海外真实反馈！
- **Reddit 首帖（养号满 3～5 天后）**：先发 `r/SideProject`（选 `Text` 类型 + Flair `Feedback` / `I Made This` + 插入 `01-hero-windowsill.png`），最佳时间北京时间 **21:30～23:30**；发完后黄金 2 小时盯评论区真诚回复。
- **`r/LongDistance` 必做动作**：发帖前先点版块右侧栏底部 **Message the mods** 礼貌报备，拿到同意再发（100% 防删）：
  > `Hi mods! I built a completely free, no-signup web app (twonook.com) for two people to listen to rain, play async Gomoku, and send slow letters across time zones — zero ads or paywalls. Would it be okay to share it with r/LongDistance for feedback?`
- **`r/InternetIsBeautiful`**：最后冲（选 `Link` 类型直接填 `https://twonook.com`），前两站改完老外挑出的小毛病后再上。
- **红线**：绝不用小号给自己点赞（同 IP/设备互赞会被秒封）。

---

## 4. 调整后的海外发布节奏表（结合 2026 实测新号规则）

| Day | Channel | Goal | Best Time (UTC / US ET / Beijing) |
| :--- | :--- | :--- | :--- |
| **Day 0 (12-30 已完成/进行中)** | **Dev.to（已发布）+ Product Hunt 建页排期 + X / 目录站** | 零养号门槛立刻拿首波海外流量与高权重外链 | 随时上线 |
| **Day 1–4** | **HN + Indie Hackers + Reddit 纯手动轻养号** | 关闭远程调试，每天纯手动 2 条真诚评论攒 Karma 解锁发帖权限 | 任意时间 |
| **Day 5** | **Hacker News (`Show HN`) + Indie Hackers (`Show IH`)** | 解锁后主攻极客与独立开发者社区（纯文本首评） | 13:30 UTC · 09:30 ET · 21:30 CST |
| **Day 6–7** | **Reddit `r/SideProject` → `r/LongDistance`** | 账号解封/养稳满 5 天后发布；`r/LongDistance` 必先私信版主报备 | 14:00 UTC · 10:00 ET · 22:00 CST |
| **Day 9** | **Reddit `r/InternetIsBeautiful`** | 冲大众爆款流量（免费免登录小众神站） | 14:00 UTC · 10:00 ET · 22:00 CST |
| **Day 11 (Tue)** | **Product Hunt 正式大发布** | 4 张 `1270×760` 展图 + Maker 首评冲榜 | 07:01 UTC · 00:01 PT · 15:01 CST |

---

## 1. Hacker News — `Show HN` (Copy & Paste Ready)

**Title**:
```text
Show HN: TwoNook – A quiet, no-signup room for two on Cloudflare Durable Objects
```

**URL**:
```text
https://twonook.com
```

**First Comment (post immediately after submitting!)**:
```text
Hi HN! I built TwoNook (https://twonook.com) because I wanted a cozy place to hang out with someone close when texting feels too dry and a video call feels too heavy — without forcing either of us to install a 200MB app, create an account, or maintain stressful daily streaks.

You open a room in 3 seconds, send the link, and share a private windowsill:
- **Anti-KPI windowsill**: As you interact, small hand-drawn items (a potted plant, warm lamp, tea mugs, a sill cat named Mochi) appear over time and never die or reset if you miss a day.
- **Play live or async**: Blind 5-round sync quizzes (answers stay server-masked until both lock in), live Pictionary / doodle wall with client-side 1080×1440 Polaroid export, and 11×11 async Gomoku (no clock, mutual consent required to reset mid-game).
- **Quiet presence**: Opt-in ambient rain/fireplace/ocean sounds (silent by default so it never blasts unexpectedly), gentle nudges, and slow time-capsule letters.

A few technical details HN might find interesting:
1. **1 room = 1 isolated Cloudflare Durable Object (SQLite + WebSocket Hibernation)**. Idle rooms hibernate at zero compute cost and auto-delete via DO Alarm after 90 quiet days.
2. **HTTP/2 fallback + WebSocket**: Clients join over HTTPS first for sub-second first paint, upgrade to `wss://` in parallel, and fall back to composite-revision (`rev`) polling automatically behind restrictive mobile networks/WebViews.
3. **Lock-screen safe ambient audio with zero CDN MP3s**: All 10 ambient tracks (rain, fireplace, forest wind, stream, singing bowl, etc.) are synthesized client-side into 32kHz stereo PCM WAV Blobs and played via a persistent `<audio loop>` element + `MediaSession` API so iOS Safari doesn't kill the audio on screen lock.
4. **Zero-signup seat recovery**: Each seat supports up to 6 coexisting browsers (so switching between Safari, Chrome, and Home Screen doesn't kick your other browser out), plus 1-tap "knock to ask your partner inside to let you back in" and optional passwordless Email OTP / Passkey backup.

Would love any honest feedback on the UX, latency, or what feels redundant vs. essential!
```

---

## 2. Reddit Posts (Tailored to Each Subreddit's Culture)

### 2A. `r/LongDistance` (Authentic Story — Zero Marketing Tone)

> ⚠️ Note: Check `r/LongDistance` rules on self-promo before posting (some mods prefer a quick modmail approval first; it takes 2 minutes and guarantees your post stays up!).

**Title**:
```text
I built a free, no-download cozy web room for two (for days when texting feels dry and video calls feel tiring)
```

**Body**:
```text
My favorite part of being close to someone isn't always talking non-stop — it's just quietly being in the same room together.

When we tried typical couple apps, we bounced off them fast: both people had to download a heavy app, sign up with phone numbers, and then got guilt-tripped by broken streaks or starving virtual pets whenever life got busy.

So I made a tiny free web app called **TwoNook** (https://twonook.com). No app download, no account required — you just open a room and send your partner the link.

What we actually use it for:
- **Async 11×11 Gomoku**: Make a move before work, let your partner reply hours later across time zones.
- **Blind 5-question sync quizzes & doodle guessing**: Neither of you can see the other's answer until both submit, then it flips open together (and makes a cute Polaroid recap).
- **Opt-in rain by the window**: Silent by default so it never interrupts music/calls, tap "Listen" if you want to share rain or fireplace sounds while studying/working.
- **Slow letters & a sill that never wilts**: Leave a letter that unlocks in 3/7/30 days, or a quick note on the windowsill. Zero streaks, zero punishment if you disappear for a week.

It's completely free (runs on Cloudflare's free/edge tier) and private — each room is isolated and auto-cleans after 90 days of inactivity. If any LDR couples try it out, I'd genuinely love to hear what feels cozy and what feels cluttered!
```

### 2B. `r/InternetIsBeautiful` (Short, Direct, Zero-Friction Hook)

> ⚠️ `r/InternetIsBeautiful` strictly requires: direct URL submission (`https://twonook.com`), free, no login required, works immediately!

**Title**:
```text
TwoNook — A quiet, no-signup web room for two to listen to rain, play async Gomoku, doodle live, and grow a windowsill that never wilts
```

**Link**: `https://twonook.com`

### 2C. `r/SideProject` (Indie Maker Angle)

**Title**:
```text
I built TwoNook — a zero-signup, anti-streak "second room for two" on Cloudflare Durable Objects (with client-side synthesized rain & async games)
```

**Body**:
```text
Hey r/SideProject! After getting tired of couple/friend apps that force downloads and punish missed daily streaks, I built **TwoNook** (https://twonook.com).

The idea: **a quiet second room for two, beyond chat.**
- Open a private room in 3 seconds — no app install, no registration wall.
- Play live or async across time zones: blind 5-round sync quizzes, Pictionary, 11×11 Gomoku, shared doodle wall, slow time-capsule letters, and opt-in ambient rain synthesized right in the browser (0 external audio hosting).
- Built with React 19 + Tailwind v4 + Cloudflare Workers & Durable Objects (each room is its own SQLite DO that hibernates when idle).

I just finished polishing the English version and multi-browser seat recovery (including a "knock on the door so your partner inside can let you back in" flow).

Roast my landing page, onboarding, or feature density — I'd rather hear what to cut than what to add!
```

---

## 3. Product Hunt Launch Package

- **Product Name**: `TwoNook`
- **Tagline (59 chars)**: `A quiet second room for two — no app, no signup, no streaks`
- **Topics**: `Social` · `Productivity` · `Design Tools` · `Games` · `Web App`
- **Short Description (246 chars)**:
  ```text
  TwoNook is a private, no-download web room for two. Share one link to grow a cozy windowsill that never wilts, listen to opt-in rain together, play blind sync quizzes & async Gomoku, doodle live, and send slow letters — with zero streak anxiety.
  ```
- **Gallery Slides (`1270×760`)**: 已存入仓库 `docs/assets/overseas-launch/01-hero-windowsill.png` ～ `04-privacy-architecture.png` — 换任何电脑 `git pull` 即可直接上传 Product Hunt / X / Reddit！
- **First Maker Comment**:
  ```text
  Hey Product Hunt! 👋

  I built TwoNook for a very specific moment: when you want to feel close to someone (a long-distance partner, a best friend in another city, or someone you just met), but texting feels flat, video calls feel exhausting, and "streak" apps turn friendship into a daily chore.

  Three design rules we refused to break:
  1. **3-second entry, zero download wall.** One link in iMessage, WhatsApp, or Discord — your partner clicks and they're in.
  2. **Strictly anti-KPI.** No broken-streak guilt, no dying virtual pets, no "+10 XP" badges. Your windowsill only grows gentler over time.
  3. **Works live AND across time zones.** Play a move of Gomoku before bed, lock in 5 blind quiz answers, sketch a mystery word, or seal a slow letter for next month.

  Under the hood, every room runs in its own isolated Cloudflare Durable Object with SQLite + WebSocket Hibernation, and all 10 ambient soundscapes are synthesized directly in your browser into lock-screen-safe WAV audio.

  Try opening a nook in 3 seconds at https://twonook.com (no signup needed!) — I'd love your honest thoughts on what felt magical and what we should simplify next. 🌿
  ```

---

## 4. X (Twitter) Launch Thread & 15s TikTok / Reels Script

### X Launch Post (Single Punchy Post + `01-hero-windowsill.png`)
```text
Texting gets dry. Video calls get tiring. Streak apps feel like homework.

So I built TwoNook — a quiet second room for two in your browser.

• No app download, no signup (3s link)
• Opt-in rain by a cozy windowsill that never wilts
• Blind 5-Q sync quizzes, live doodle & async Gomoku
• Slow time-capsule letters

Try it free: https://twonook.com
```

### 15-Second TikTok / Instagram Reels Video Script (Screen Recording)
- **0–3s (Hook)**: Screen shows a dry chat ("wyd" / "nm u") → cuts to `twonook.com` arched window opening with soft rain audio. Text overlay: *"POV: you're tired of dry texts & broken streaks"*
- **3–8s (Magic moment)**: Tap a 5-round blind sync quiz card → flips open to reveal both answers + match score Polaroid. Text overlay: *"No app download. Just send one link."*
- **8–12s (Cozy depth)**: Tap Mochi the sill cat (purrs!) → place one stone in async Gomoku → seal a slow letter. Text overlay: *"Play live or across time zones. Zero streak guilt."*
- **12–15s (CTA)**: Clean shot of the glowing night windowsill. Text overlay: *"Free in your browser → twonook.com"*
