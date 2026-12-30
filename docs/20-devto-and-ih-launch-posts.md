# TwoNook (`twonook.com`) — Dev.to 技术长文与 Indie Hackers 首发帖（零养号门槛）

> **用途**：在 Reddit 与 Hacker News 新号养号期间，零门槛直接发布拿第一波海外开发者真实流量、体验反馈与高权重外链。
> **配图**：直接从仓库 `docs/assets/overseas-launch/` 上传：
> - Dev.to 封面图推荐：`docs/assets/overseas-launch/01-hero-windowsill.png`（正文架构段可插 `04-privacy-architecture.png`）
> - Indie Hackers 配图推荐：`docs/assets/overseas-launch/01-hero-windowsill.png` + `02-play-together.png`

---

## 1. Dev.to 技术首发帖（直接复制粘贴到 https://dev.to/new ）

- **Title**:
  ```text
  How I Built a Zero-Signup Cozy Room for Two on Cloudflare Durable Objects (with Zero MP3 Hosting)
  ```
- **Tags**（最多选 4 个）: `cloudflare`, `webdev`, `javascript`, `showdev`
- **Cover Image**: 上传 `docs/assets/overseas-launch/01-hero-windowsill.png`

### 正文（Markdown 原文直接粘贴）：

```markdown
Most apps for couples or close long-distance friends fail at the exact same two moments:

1. **Before minute one**: Both people have to install a 200MB app, verify phone numbers, and pair accounts. Half of your invites drop off right there.
2. **After week two**: Broken daily streaks, starving virtual pets, and "+5 XP" notifications turn a quiet relationship into a chore.

I wanted the opposite — **a quiet second room for two, beyond chat**, where you open a private link in 3 seconds and just hang out live or across time zones.

So I built [**TwoNook**](https://twonook.com) using React 19, Tailwind v4, and Cloudflare Workers + Durable Objects. Along the way, solving "zero-signup + real-time + cozy" led to four fun engineering decisions I want to share.

---

### 1. One Room = One Isolated Cloudflare Durable Object (SQLite + Hibernation)

Instead of a central multi-tenant database with room-level ACLs everywhere, every two-person room maps 1:1 to its own **Cloudflare Durable Object** backed by **SQLite storage** and the **WebSocket Hibernation API**.

Why this fits ephemeral two-person spaces so well:
- **Zero idle compute cost**: When both people close the tab (or sit idle across time zones), the WebSocket hibernates and the DO sleeps at virtually zero cost.
- **Natural data isolation**: Room A's messages, sketches, blind-quiz answers, and slow letters live inside Room A's own SQLite instance — no shared table means zero risk of cross-room query leaks.
- **Automatic cleanup**: Every room schedules a Durable Object Alarm. After 90 days of complete silence, the room wipes itself cleanly.
- **Server-side privacy masking**: For blind 5-question sync quizzes and future time-capsule letters, the DO strictly masks the partner's answer/content until both sides lock in (or the unlock timestamp arrives). The client literally never receives hidden data early.

---

### 2. HTTP/2 First Paint + Parallel WebSocket Upgrade + `rev` Polling Fallback

Real-time web apps often feel sluggish on mobile if the first screen waits for a WebSocket handshake — and break completely inside restrictive mobile WebViews or flaky networks.

TwoNook uses a dual-channel sync flow:
1. On `/r/:roomId`, an inline preload script kicks off an **HTTPS `/join` request** immediately over the browser's existing HTTP/2 connection so the windowsill snapshot paints in under a second.
2. In parallel, the client upgrades to `wss://` for sub-100ms live doodling, nudges, and Gomoku moves.
3. If `wss://` is blocked or drops, the client falls back seamlessly to lightweight polling keyed on a composite revision string (`rev`). If nothing changed, the server returns a ~91-byte no-op payload.

---

### 3. Lock-Screen Safe Ambient Audio — With Zero MP3 Files on Any CDN

A core part of TwoNook is listening to rain, a fireplace, ocean waves, or a singing bowl together by a shared windowsill.

Originally, I synthesized all ambient tracks live with the Web Audio API. It worked great on desktop — **and broke immediately on iOS Safari**. The moment a user locked their phone or switched apps, iOS suspended/interrupted the `AudioContext` and killed the sound.

Hosting 10 high-quality stereo loop MP3s wasn't ideal either (bandwidth, loop seam clicks, slow cold loads).

The fix that worked reliably across iOS Safari, Android, and desktop PWAs:
- Synthesize each ambient track **client-side offline into a seamless 32kHz stereo PCM WAV Blob** (shaped noise layers, dual-LFO rain/surf modulation, crackling fireplace impulses, resonant singing bowl harmonics).
- Feed the generated Blob URL into a **persistent HTML5 `<audio loop playsinline>` element** paired with the **`MediaSession` API**.

Now iOS treats the synthesized rain like real background media — it survives screen lock, shows clean lock-screen playback controls, costs zero CDN audio bandwidth, and uses a separate `AudioContext` + `DynamicsCompressorNode` only for short UI feedback chimes.

*(UX lesson we learned the hard way: ambient audio is now **silent by default / opt-in**. If your partner turns on rain, you see a quiet one-line bar — "Listening to rain · muted on your side · Listen together" — so a shared room never blasts sound unexpectedly in a meeting.)*

---

### 4. Solving "Lost My Seat" Without Forcing Accounts

"No signup" is magical on Day 1, and painful on Day 3 when someone switches from Safari to Chrome or clears browser storage and hits a full 2/2 room.

We solved this without adding a registration wall using four layered mechanisms:
1. **Up to 6 coexisting browsers per seat**: Each seat stores a rolling set of device tokens, so opening your room on desktop Chrome doesn't kick your phone out.
2. **1-tap "Knock on the door"**: If you land on a full room from a brand-new device, you don't need a password. Tap **Knock**, and your partner already inside gets a live bell banner to let you back into your seat in one tap — with **zero room data leaked** before they approve.
3. **5-minute personal carry link**: Grab a one-time `#carry=` link from Settings to move yourself seamlessly from one browser to another.
4. **Optional passwordless backup**: For long-term rooms, users can optionally bind a Passkey or Email OTP ("Personal Key") to sync their room list across devices.

---

### Try It in 3 Seconds (And Please Roast It)

You can open a private room in 3 seconds with zero signup here: **[https://twonook.com](https://twonook.com)**

*(Tip: click "Open a Nook", copy the invite link into an incognito window to test both sides live — try the 5-question blind sync quiz, async 11x11 Gomoku, or tap Mochi the windowsill cat.)*

I'm currently validating which parts of TwoNook actually make people come back on Day 2+ and which parts feel like clutter. If you try it, I'd genuinely love blunt developer feedback:
- Does the landing page explain what it is fast enough?
- Which feature felt genuinely cozy, and what would you cut?
```

---

## 2. Indie Hackers 首发帖（直接复制粘贴到 https://www.indiehackers.com/new-post ）

- **Group**: `Show IH`（或 `Landing Page Feedback`）
- **Title**:
  ```text
  I built a zero-signup "second room for two" on Cloudflare Durable Objects — would love blunt feedback before Product Hunt
  ```
- **Body**:

```markdown
Hey IH!

I just finished polishing the English version of **TwoNook** (https://twonook.com) — a free, no-download web space for long-distance couples and close friends who want a cozy place to hang out beyond texting.

### The problem I was trying to solve
Every couple/friend app we tried had the same friction:
- Both people had to download a heavy app and create accounts
- Daily streak counters and starving virtual pets turned relaxing together into an obligation

So I built TwoNook around three rules:
1. **3-second entry, no app or signup** — open a room, send one link, you're both at the same windowsill.
2. **Strictly anti-KPI** — your shared windowsill slowly grows hand-drawn keepsakes (a plant, warm lamp, tea mugs, a sill cat named Mochi) that never die or reset if you disappear for a week.
3. **Works live OR across time zones** — blind 5-question sync quizzes (answers stay hidden until both submit, with a 1080×1440 Polaroid recap), live doodle / Pictionary, async 11×11 Gomoku, opt-in browser-synthesized rain, and slow time-capsule letters.

### Tech stack (near-$0 fixed cost)
- **Frontend**: React 19 + Vite + Tailwind v4 PWA
- **Backend**: Cloudflare Workers + Durable Objects (1 room = 1 isolated SQLite DO with WebSocket Hibernation; idle rooms auto-clean after 90 quiet days)
- **Audio**: All 10 ambient soundscapes are synthesized client-side into 32kHz stereo WAV Blobs so iOS Safari keeps playing even when the screen locks — zero MP3 CDN costs.

### Where I need honest feedback
Because I've been iterating on this for a while, I'm worried I've added too many features and slightly diluted the "quiet corner" vibe.

Before I launch on Product Hunt next week, I'd really appreciate blunt feedback if you have 60 seconds to try https://twonook.com:
1. Is the value proposition obvious on the landing page?
2. Which 2–3 things feel genuinely special, and what feels like feature bloat I should cut or tuck away?

Thanks so much — happy to return feedback on your project too!
```
