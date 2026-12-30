# TwoNook (`twonook.com`) — Overseas Launch Kit (Reddit · Show HN · Product Hunt · X)

> **Core Global Positioning**
> - **One-line pitch**: *A quiet second room for two — beyond chat.*
> - **Tagline (≤ 60 chars for PH)**: `A quiet second room for two — no app, no signup, no streaks` (59 chars)
> - **Who it’s for**: Long-distance couples (LDR), close friends in different cities/time zones, and anyone tired of noisy streak-anxiety apps (Widgetable / Buni / SumOne) or awkward video calls.
> - **Core moat**: 3-second link-only entry, zero app download, zero mandatory registration, anti-KPI windowsill that never wilts, works live OR async across time zones.

---

## Recommended Launch Sequence (7-Day Playbook)

| Day | Channel | Goal | Best Time (UTC / US ET / Beijing) |
| :--- | :--- | :--- | :--- |
| **Day 1 (Tue)** | **Reddit `r/SideProject`** | Soft launch, gather first 10 honest critiques & catch edge cases | 14:00 UTC · 10:00 ET · 22:00 CST |
| **Day 2 (Wed)** | **Hacker News (`Show HN`)** | High-signal tech audience (loves Cloudflare DO + zero-signup + PCM audio) | 13:30 UTC · 09:30 ET · 21:30 CST |
| **Day 4 (Fri)** | **Reddit `r/LongDistance`** | Core target users (LDR couples) — authentic story, zero hard sell | 15:00 UTC · 11:00 ET · 23:00 CST |
| **Day 6 (Sun)** | **Reddit `r/InternetIsBeautiful`** | High-virality consumer web discovery (must be free, no login wall!) | 14:00 UTC · 10:00 ET · 22:00 CST |
| **Day 8 (Tue)** | **Product Hunt** | Official launch day with 4 gallery slides (`1270×760`) + Maker Comment | 07:01 UTC · 00:01 PT · 15:01 CST |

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
- **Gallery Slides (`1270×760`)**: Generated in your conversation artifacts folder (`launch-slides/01..04.png`) — ready to upload directly to Product Hunt!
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
