export { APP_VERSION } from './version';

export interface ChangelogRelease {
  version: string;
  date: string;
  titleZh: string;
  titleEn: string;
  itemsZh: string[];
  itemsEn: string[];
}

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    version: 'v2.29.0',
    date: '2026-12-30',
    titleZh: '全球化门面与英文体验全面原生化（出海就绪）',
    titleEn: 'Global-ready English storefront, dynamic link previews & native polish',
    itemsZh: [
      '升级全站 SEO、社交分享卡片（全新 1200×630 暖调手绘英文封面 `og-card.png`）、PWA 安装名与搜索引擎基础文件（`robots.txt` / `sitemap.xml`），让海外用户在 Reddit / Product Hunt / iMessage / Discord 看到原生英文卡片，中文浏览器首帧依然保持中文。',
      '升级 `/r/:roomId` 房间分享动态预览，按房主昵称与浏览器语言智能输出地道英文或中文悬念标题；同步完善英文模式下的默认小猫名（Mochi）、五子棋奖杯墙双语文案、锁屏音频署名与跨浏览器文案。',
    ],
    itemsEn: [
      'Upgraded global SEO, social share cards (new 1200×630 hand-drawn editorial og-card.png), PWA manifest, robots.txt, and sitemap.xml for crisp English previews across Reddit, Product Hunt, iMessage, and Discord.',
      'Smart bilingual dynamic OG previews for /r/:roomId invite links, native English default cat name (Mochi), bilingual Gomoku trophy captions, clean lock-screen audio metadata, and localized cross-browser copy.',
    ],
  },
  {
    version: 'v2.28.1',
    date: '2026-12-30',
    titleZh: '五子棋空盘自由开局，不再锁定必须由某一方先手',
    titleEn: 'Gomoku empty board now lets either player make the first move',
    itemsZh: [
      '取消了五子棋空盘（尤其是第 2 局及重开后）必须等指定某一方先落子的限制：只要棋盘为空，双方谁先点棋盘谁就自然执青玉开局，落定第 1 子后再一人一步交替对弈，更契合错峰慢下。',
      '同步柔和了空盘时的玩家卡片与按钮文案（「再来一局」），不再把空盘标成「等待对方落子」。',
    ],
    itemsEn: [
      'Removed forced first-mover locking on empty Gomoku boards (including rematches and resets): either player can tap any intersection to open freely, and alternating turns begin right after move 1.',
      'Softened empty-board player cards and button copy (“Play again”) so neither player feels blocked on a blank board.',
    ],
  },
  {
    version: 'v2.28.0',
    date: '2026-12-30',
    titleZh: '彻底解决「回不到原座位」：微信/浏览器多端共存 + 一键敲门放行 + 跨端直达',
    titleEn: 'Seamless seat return: multi-browser coexistence, 1-tap knock & seat transfer',
    itemsZh: [
      '彻底消灭「微信 ↔ Safari 互踢死循环」：每个座位现在支持多环境同时在线（微信、Safari、桌面主屏幕、电脑等最多 6 个环境共存），在新浏览器认主后原浏览器绝不掉线；随时可在「设置 → 我的与外观」一键退出其他所有设备。',
      '新增满员页最省心入口「敲门请房内 TA 放我回座」：换微信或新浏览器进不去时，不用记座位码、不用绑邮箱，直接点一下敲门（可附一句话），房内的 TA 顶部实时收到提醒并点一下「同意放行」，1 秒自动滑回原座位。',
      '新增本人「把我的座位带去别的浏览器」5 分钟专属直达链接（位于「分享」与「设置 → 我的与外观」），粘贴到 Safari / 微信 / 电脑即可 0 点击无缝入座；同时升级「个人钥匙」为打开房号链接时自动静默 0 点击回座。',
    ],
    itemsEn: [
      'Eliminated the WeChat <-> Safari kick-out loop: each seat now remembers up to 6 coexisting browsers/devices without signing out older ones, with an instant “Sign out others” switch in Settings.',
      'Added 1-tap “Knock to return to my seat” on full nooks: no seat code or email needed—knock once with an optional note, your partner inside taps Approve, and your browser enters automatically.',
      'Added a 5-minute private “Carry my seat to another browser” link (0-click transfer without kicking out your current browser), plus silent 0-click seat recovery when signed in with a Personal Key.',
    ],
  },
  {
    version: 'v2.27.11',
    date: '2026-12-30',
    titleZh: '修复五子棋中途可随意重开，改为双方同意制',
    titleEn: 'Gomoku mid-game restart now requires both players to agree',
    itemsZh: [
      '修复五子棋对局进行中任一方都能单方面清空棋盘的问题：双人对弈中途点「申请重开」只会向对方发出重开请求，只有对方点击「同意重开」才会清盘并换手开新局；对方点「继续下完」或任一方继续落子都会保持当前棋局不变。',
      '已分胜负/平局后的「换手再来」、单人房或先手刚落第 1 子仍保留一键直接重开体验；同时在服务端与前端同步强校验，彻底防止误触或单方面悔盘。',
    ],
    itemsEn: [
      'Fixed unilateral mid-game board wipes in Gomoku: requesting a restart mid-game now sends a proposal to your partner, and the board only resets if they tap “Agree & restart” (tapping “Keep playing” or placing the next stone continues the game intact).',
      'Post-game rematches, solo boards, and the opener’s first move remain instant one-tap resets, with strict server-side enforcement.',
    ],
  },
  {
    version: 'v2.27.10',
    date: '2026-12-29',
    titleZh: '「一起玩」界面清爽整理，全玩法一眼看全',
    titleEn: 'Cleaner Play tabletop — all activities visible at a glance',
    itemsZh: [
      '将「一起玩」顶部原本会横向截断的 6 个零散胶囊整合为清爽的 3 列统一托盘，手机竖屏一眼看全 5 连测、单题翻牌、36 问、你画我猜、五子棋与自由画板，再也不用盲滑找玩法。',
      '移除了 5 连测底部重复渲染的第二份历史记录卡片，把「往期战报」收为 1 行轻折叠条；同时统一了「单题翻牌」题库与自己出题的顶栏样式，让当前正在玩的主卡片更聚焦。',
    ],
    itemsEn: [
      'Replaced the clipped horizontal Play pill strip with a unified 3-column tray so every game and partner-waiting dot is visible at a glance on mobile.',
      'Removed the duplicate 5-round history card, tucked past reports into a clean single-row disclosure, and unified the Blind Prompt toolbar so the active game takes center stage.',
    ],
  },
  {
    version: 'v2.27.9',
    date: '2026-12-29',
    titleZh: '窗外声音改版为默认静音、自愿加入共听',
    titleEn: 'Opt-in ambient soundscape — silent by default',
    itemsZh: [
      '把「窗外声音」瘦身为极轻的单行氛围条，日常空闲时温柔退居「指尖微碰」与「角落留言条」下方，让窗台首屏更清爽。',
      '彻底取消强制自动外放：对方点亮雨声/海浪时，你这边默认保持安静不打扰，只轻柔提示「TA 正在听 · 本机静音中」；想听时点「一起听」以柔和 45% 音量加入（并记住你的音量偏好），点「仅自己静音」只关自己、绝不打断对方。',
    ],
    itemsEn: [
      'Streamlined ambient sound into a whisper-light single-row strip tucked calmly below Nudges & Notes when idle for an airy home screen.',
      'No more unexpected autoplay: when your partner turns on rain or ocean sounds, your device stays silent until you tap “Listen” (at a gentle 45% saved volume), and “Mute me” silences only your device without stopping theirs.',
    ],
  },
  {
    version: 'v2.27.8',
    date: '2026-12-29',
    titleZh: '长期陪伴不重复出题，新增 3 套老熟人 5 连测题库',
    titleEn: 'Smarter anti-repeat quiz rotation & 3 new long-term packs',
    itemsZh: [
      '修复相处久了仍反复推荐「初见破冰 5 连测」或抽到重复老题的问题：非破冰/亲子氛围房间自动将破冰与亲子题库移出自动推荐和随机盲抽池，并按永久记录的已答题集合识别已探索题包，不再因历史战报上限失忆。',
      '全套探索完后改为「智能轮换盲抽」（自动避开最近几局刚答过的题，绝不连续撞题）并引导去「单题翻牌」自己出题；同步新增 3 套老熟人 5 连测题库（「老熟人生活细节」「情绪与和好节奏」「未来小约定」，+15 道全新题）。',
    ],
    itemsEn: [
      'Fixed long-term nooks repeatedly seeing “Icebreaker” or duplicate quizzes: non-icebreaker/non-family rooms now exclude mismatched packs from recommendations and random mixes, and track completion permanently via seen question IDs.',
      'Added cooldown-protected shuffle rotation once all packs are explored plus 3 new long-term 5-round packs (“Everyday Quirks”, “Moods & Making Up”, and “Little Future Plans”, +15 fresh bilingual questions).',
    ],
  },
  {
    version: 'v2.27.7',
    date: '2026-12-29',
    titleZh: '回座链接升级 7 天有效，新增进房前二次同意把关',
    titleEn: '7-day seat-return links & optional two-step issuer approval',
    itemsZh: [
      '「带 TA 回到原座位」一次性回座链接的有效期从 15 分钟放宽至 7 天（依然单次有效、发起人可随时撤销或重新生成），异地开会、睡觉、跨时区都从容回座。',
      '新增「进房前需我点同意（加一层把关）」可选项：开启后，对方点开链接不会直接看到历史记录，必须等发起人在房内顶部提醒条亲手点「同意回座」才会自动放行；若发现非本人，可一键「拒绝并撤销」。',
    ],
    itemsEn: [
      'Extended one-time partner seat-return links from 15 minutes to 7 days (still single-use and revocable anytime) so sleep, meetings, and time zones never interrupt returning.',
      'Added an optional “Require my approval before entering” toggle: applicants wait cleanly without seeing room history until the issuer taps Approve in-room, or Reject & revoke in one tap.',
    ],
  },
  {
    version: 'v2.27.6',
    date: '2026-12-29',
    titleZh: '带 TA 一键回座：15 分钟一次性回座链接',
    titleEn: 'One-time partner seat-return links (zero seat code needed)',
    itemsZh: [
      '换手机、清缓存或忘了 4 位座位码回不去原座位时，房内任一方只需点右上角「分享」或「设置 → 本角落与分享」，即可生成一条 15 分钟有效、仅限点击一次的专属回座链接发给对方。',
      '对方点开确认即可 1 秒回到原座位（即使角落已锁定或设有口令），旧设备登录自动失效、所有画作留言与窗台成长完整保留；发起方可随时撤销链接，误点自己发出的链接也会自动保护本机座位不被覆盖。',
    ],
    itemsEn: [
      'When your partner switches phones or forgets their 4-digit seat code, tap Share or Settings inside the nook to generate a 15-minute one-time return link for them.',
      'Once they tap to confirm, they return straight to their original seat with all memories intact while older sessions sign out automatically. Links can be revoked anytime and protect against self-opening.',
    ],
  },
  {
    version: 'v2.27.5',
    date: '2026-12-29',
    titleZh: '角落关系升级仪式与时光里程碑',
    titleEn: 'Gentle relationship upgrade ceremony & timeline milestones',
    itemsZh: [
      '从「初见破冰」毕业升级或在情侣、闺蜜死党、陪伴搭子、亲子、自由角落间切换关系氛围时，双方实时收到温柔风铃与顶栏纪念提示，房间内所有历史作品、留言与窗台成长完整保留。',
      '每次关系阶段的升级与氛围转换都会自动沉淀到「记忆 · 我们的时光」里程碑里，导出纪念卡片时保持隐私安全文案。',
    ],
    itemsEn: [
      'When graduating from Icebreaker or switching between Couple, Besties, Study Buddies, Parent & Kid, and Just Us, both members receive a gentle chime and live celebration toast while keeping all history and windowsill growth intact.',
      'Every relationship transition is automatically recorded as a milestone in Memory Timeline with privacy-safe labels for exported cards.',
    ],
  },
  {
    version: 'v2.27.4',
    date: '2026-12-29',
    titleZh: '弱网打开更稳，留言与窗台留声/实景照轻联动',
    titleEn: 'Steadier loading on flaky networks & sill media shortcuts',
    itemsZh: [
      '全面加固页面加载稳定性：路由分包断网自动原地重试、重试保留有效静态缓存、Service Worker 与建连/轮询全链路补齐超时防卡死，微信内进房动态 OG 查询加 1.5 秒熔断不阻塞打开。',
      '在「角落留言条」旁新增留声机与此刻的窗外快捷图标，保持窗台实体摆件仪式感的同时顺手可录可拍。',
      '对方留了新语音或新窗外实景照时，房内顶部提示条与首页角落列表自动提醒，一点直达。',
    ],
    itemsEn: [
      'Hardened page loading stability: automatic in-place retries for lazy route chunks, preserved valid asset cache on retries, full timeouts across SW/join/polling, and a 1.5s circuit breaker on crawler OG lookups.',
      'Added quiet Voice Vinyl and Outside View shortcuts right beside Sill Notes while keeping their tangible windowsill modals intact.',
      'Unheard partner voice vinyls and new windowsill photos now surface in the room action banner and home nook list for one-tap opening.',
    ],
  },
  {
    version: 'v2.27.3',
    date: '2026-12-29',
    titleZh: '打开更轻快，窗台同步更省心',
    titleEn: 'Faster first load & smoother windowsill sync',
    itemsZh: [
      '大幅精简首屏与进房脚本体积（入口脚本减小约 61%，出图与全屏微碰动画按需加载），弱网进房更快。',
      '实景拍立得弱网加载失败时新增「点击重试」按钮，同时优化语音与照片的二进制存储与服务端响应速度。',
      '补齐全局安全响应头、接口请求体上限及推送/邮件超时保护，旧数据与所有角落 100% 兼容。',
    ],
    itemsEn: [
      'Trimmed initial entry and room bundles (entry JS ~61% smaller gzip, with Polaroid export and full-stage nudge animations loaded on demand) for faster opening on slow networks.',
      'Added one-tap retry when live windowsill photos fail to load on flaky connections, and switched new voice/photo media to compact binary storage.',
      'Added HTTP security headers, API payload limits, and outbound timeouts for Web Push and OTP email delivery with full backwards compatibility.',
    ],
  },
  {
    version: 'v2.27.2',
    date: '2026-12-27',
    titleZh: '慢网下也可以等窗台打开',
    titleEn: 'A gentler start on slow connections',
    itemsZh: [
      '下载较慢或后台预加载失败时，不再自动刷新打断加载和输入。首页或进房等待较久时，可以继续等待或重试，进房时也可以返回首页。',
    ],
    itemsEn: [
      'Slow downloads and failed background preloads no longer interrupt your typing. Wait or retry if the home or room page takes longer than usual, or go back home while opening a nook.',
    ],
  },
  {
    version: 'v2.27.1',
    date: '2026-12-27',
    titleZh: '一起点亮新年的窗台',
    titleEn: 'A window for the new year',
    itemsZh: [
      '12 月 26 日到 1 月 3 日，窗台挂上新年彩旗。可以邀对方来，或一起按住放烟花。在「窗景」里可以关掉装扮。',
      '一起玩里多了新年默契 5 连测、新年小纸条和猜画词。1 月 4 日回到日常，以前的答案和画都还在。',
    ],
    itemsEn: [
      'From Dec 26 to Jan 3 (UTC+8), invite someone to your New Year window or hold together for fireworks. Turn off the decorations under View.',
      'Try New Year in Five, New Year notes and seasonal drawing words. On Jan 4 the regular selection returns. Your answers and drawings stay.',
    ],
  },
  {
    version: 'v2.27',
    date: '2026-12-27',
    titleZh: '找回自律和开心储蓄罐，安心管理设备提醒',
    titleEn: 'Routine and Happy Jar return, with alerts per device',
    itemsZh: [
      '窗台显示今天一起在线的时间。收到开签邀请，点一下就能到签条。',
      '自律里可以专注、设置 60 分钟或自定义运动、记录饮食。记忆里可以存开心、一起想和好的办法。',
      '录音授权可以取消。离屏提醒按设备管理，旧设备可能需要重新开启。找回角落可选邮箱或专属名，查更新失败时可以重试。',
    ],
    itemsEn: [
      'See time online together today and jump to a fortune invitation from the top of your nook.',
      'Find focus, 60-minute and custom workouts, and meals in Routine. Save happy moments and reconnect in Memory.',
      'Cancel pending microphone access and manage alerts per device. Older devices may need to opt in again. Recover by email or name and retry failed update checks.',
    ],
  },
  {
    version: 'v2.26.5',
    date: '2026-12-26',
    titleZh: '黑胶留声机录音交互升级：实时声波跳动 × 存完直达回听',
    titleEn: 'Voice Vinyl UX Polish: Live Waveform & Clear Saved Playback',
    itemsZh: [
      '录音时新增 16 柱实时音量声波跳动、红点脉冲、15 秒线性进度条与顶部黑胶旋转刻录态，一眼确认正在清晰收音。',
      '录完后升级手工定制试听进度条；点击「放到窗台留声机」后自动滚回顶部唱盘并高亮「已放到窗台留声机」提示与「刚录好」标签，窗台快捷入口同步展示「N 段 · 去听」不再找不到去处。',
    ],
    itemsEn: [
      'Adds a live 16-bar mic waveform meter, pulsing indicator, 15s progress bar, and spinning recording vinyl so you always know it is actively recording.',
      'Replaces the raw draft player with a custom preview bar, auto-scrolls back to the turntable with a clear saved banner + “Just saved” highlight, and updates the sill quick bar to show “N · Play”.',
    ],
  },
  {
    version: 'v2.26.4',
    date: '2026-12-26',
    titleZh: '修复 iPhone 浏览器已允许麦克风但黑胶留声机仍无法录音问题',
    titleEn: 'Fix iOS Microphone Recording After AudioSession Playback Mode',
    itemsZh: [
      '修复 iOS 17+ Safari 在开启白噪音/音效后 `navigator.audioSession.type = "playback"` 阻塞麦克风录音的问题：点击录音时自动切至 `play-and-record` 并暂停背景音轨，录完自动无缝恢复。',
      '将 `MediaRecorder` 初始化与权限申请解耦并增加 3 级参数回退（兼容 iOS `audio/mp4`），精确展示系统错误码，并在引导卡新增「刷新当前页使权限生效」与 iOS 第三方浏览器指引。',
    ],
    itemsEn: [
      'Switches iOS `navigator.audioSession.type` from `playback` to `play-and-record` during voice vinyl recording and pauses background audio so iOS 17+ never blocks `getUserMedia`.',
      'Separates `getUserMedia` from `MediaRecorder` construction with 3-tier Safari-safe fallbacks, shows diagnostic error tags, and adds a 1-tap refresh button after changing browser permissions.',
    ],
  },
  {
    version: 'v2.26.3',
    date: '2026-12-26',
    titleZh: '修复发版切换瞬间懒加载报错（e.LandingView）并升级强刷策略',
    titleEn: 'Fix Stale-Chunk Lazy Import Error & Cache-Busting Reloads',
    itemsZh: [
      '修复 `vite:preloadError` 在节流窗口内仍调用 `preventDefault()` 导致懒加载返回 `undefined` 并触发 `evaluating e.LandingView` 的隐藏缺陷。',
      '升级「重新加载页面」「返回首页」与「立即更新」为清理静态缓存 + 触发 SW 更新 + 带 `?_r=` 穿透缓存重载（始终保留本机角落记录）。',
    ],
    itemsEn: [
      'Fixes a bug where `vite:preloadError` called `preventDefault()` while throttled, causing lazy imports to resolve to `undefined` (`e.LandingView`).',
      'Upgrades reload & update actions to clear static caches, update SW registrations, and navigate with a cache-busting query param (never touching localStorage).',
    ],
  },
  {
    version: 'v2.26.2',
    date: '2026-12-26',
    titleZh: '紧急修复 iPhone 主屏 PWA 退出重进卡在「正在点亮」问题',
    titleEn: 'Hotfix: Fix iOS Home Screen PWA Boot Hang After Updates',
    itemsZh: [
      'Service Worker 升级至 v5 并彻底取消对 HTML 导航请求的拦截，修复 iOS Safari 独立主屏 PWA 退出重进时因旧版缓存 HTML 指向已过期脚本导致卡在「正在点亮窗台」的问题（完整保留离屏 Web Push 推送能力）。',
      '为首页与房间 HTML 响应头补充 `no-cache, no-store, must-revalidate`，并在启动壳内置 6.5 秒自救看门狗与一键「重新点亮窗台」按钮（安全刷新绝不丢失本机角落记录）。',
    ],
    itemsEn: [
      'Upgrades Service Worker to v5 and stops intercepting HTML navigations, fixing iOS standalone PWA boot hangs after deployments while preserving Web Push alerts.',
      'Adds strict `no-store` headers for HTML routes plus a 6.5s boot watchdog with automatic cache-busting self-recovery (never touches localStorage).',
    ],
  },
  {
    version: 'v2.26.1',
    date: '2026-12-26',
    titleZh: '主屏 PWA 自动检测新版提示 × 一键手动刷新入口',
    titleEn: 'PWA Auto Update Banner & One-Tap Manual Reload',
    itemsZh: [
      '切回前台自动静默比对线上版本：iPhone 主屏幕 PWA 长期后台保活后发现新版时，顶部温柔浮出「立即更新 / 稍后」提示条，绝不打断正在写的文字或涂鸦。',
      '房间「设置 → 我的与外观」与首页「最近更新」弹窗新增「检查更新」与「刷新页面」按钮，解决主屏无地址栏时无法手动刷新的问题。',
    ],
    itemsEn: [
      'Quietly checks for newer releases when returning from background and shows a gentle “Refresh now / Later” top bar without interrupting drafts.',
      'Adds “Check updates” and “Reload” controls inside Room Settings and What’s New for standalone Home Screen PWAs without an address bar.',
    ],
  },
  {
    version: 'v2.26',
    date: '2026-12-26',
    titleZh: 'PWA 完整体验 × 零成本离屏温柔提醒（Web Push）',
    titleEn: 'Complete PWA Polish & Opt-in Off-Screen Gentle Alerts (Web Push)',
    itemsZh: [
      '新增默认关闭、完全自愿的「离屏温柔提醒（Web Push）」：基于纯标准 Web Crypto（RFC 8291/8292）零外部依赖实现，支持 iPhone 主屏 PWA（苹果 APNs）、Mac/Windows 与安卓浏览器；只在对方离线或暂离且产生真实动态（留纸条、录留声、贴窗外照、寄书信、今晚小事、等你揭晓）时发脱敏轻提醒，绝不发系统催打卡，点击通知直达对应角落。',
      '启动首帧全局捕获 `beforeinstallprompt`，房间设置页新增「放到手机桌面」与「离屏温柔提醒」常驻入口，并针对微信 iOS/安卓、iOS Safari 与桌面浏览器提供专属 2 步引导。',
      'Service Worker 升级至 v4（支持离屏推送、点击直达、桌面角标同步及彻底断网温柔提示页，仍绝不缓存旧版 HTML）并规范 `manifest.webmanifest` 图标声明。',
    ],
    itemsEn: [
      'Opt-in off-screen Web Push alerts (off by default, zero third-party SDKs): notifies you gently on iOS Home Screen PWA, desktop, or Android only when your +1 leaves a note, voice vinyl, live sill photo, letter, or exchange—never streak nags.',
      'Captures `beforeinstallprompt` immediately on boot, adds permanent Home Screen & Alert controls in Room Settings, and tailors steps for WeChat WebViews, Safari, and Chrome.',
      'Upgrades Service Worker to v4 with push/click handlers, badge sync, and a warm offline fallback page without ever caching stale SPA HTML.',
    ],
  },
  {
    version: 'v2.25.1',
    date: '2026-12-26',
    titleZh: '录音与拍照权限智能引导 × 零死胡同兜底',
    titleEn: 'Smart Mic & Camera Permission Guides + Fallback Uploads',
    itemsZh: [
      '窗台黑胶留声机新增自动预检麦克风权限状态：若浏览器已拦截麦克风，自动按当前环境（微信 iPhone/安卓、iOS Safari、手机/桌面浏览器）展示精准 2 步开启路径、一键「重新检测并录音」与复制链接去浏览器打开；同时新增「导入手机短语音」兜底，不卡死在麦克风权限。',
      '「此刻的窗外」实景拍立得拆分为「直接拍一张（后置相机）」与「从相册选一张（无需相机权限）」双按钮，并附带分设备相机/相册权限开启指引。',
    ],
    itemsEn: [
      'Voice Vinyl now checks microphone permission status and shows device-specific 2-step guides (WeChat iOS/Android, iOS Safari, mobile/desktop browsers) with instant retry plus a short-audio file upload fallback.',
      'Outside-My-Window Polaroids now split “Take Photo” and permission-free “From Album” buttons, paired with tailored camera permission tips.',
    ],
  },
  {
    version: 'v2.25',
    date: '2026-12-26',
    titleZh: '深度陪伴三部曲：窗台黑胶留声机 × 此刻窗外实景 × 雨夜雾窗与今晚小事',
    titleEn: 'Deeper Presence: Voice Vinyl, Outside-My-Window Polaroids, Fogged Glass & Daily Exchange',
    itemsZh: [
      '赋予窗台真实温度（第 1 天即常驻）：点击左侧「迷你黑胶唱机」可录下 15 秒以内的真实声音（晚安/雨声/问候，自动保留最新 3 张），点击右侧「拍立得相框」可贴上此刻窗外的实景照片（自动压成复古 4:3 拍立得，保留最新 4 张），零新增主 Tab，全部严格仅本房成员可见。',
      '物理同屏触感「雨夜雾窗」：轻点窗台顶部「雾窗」按钮，窗玻璃浮起柔和水雾，双方可用指尖在玻璃上实时哈气划字（22 秒后慢慢重新起雾）；当两人同时按下玻璃、指尖光点靠近贴合时，绽放暖光共鸣与轻柔铃声。',
      '「今晚交换一件小事」每日真实情绪交付：每天自然轮换一句温柔日常引子（零打卡焦虑），双方各自写下 1–2 句真实一天并选心情标签，服务端严格封存至双方都写完后同时温柔拆开，支持贴暖心回应与回看一起走过的夜晚。',
    ],
    itemsEn: [
      'Real warmth on Day-1 sill props: tap the mini vinyl player to leave a 15s real voice note (latest 3 kept), or tap the Polaroid frame to pin a quiet photo of your real sky or tea (latest 4 kept)—zero extra tabs, strictly private to your two seats.',
      'Fogged-window co-presence: toggle “Fog” on the sill to trace fingertip strokes across steamed glass in real time (fades back gently after 22s); when both fingertips meet across the glass, a warm chime and glow ripple together.',
      'Tonight’s Quiet Exchange: one low-pressure daily check-in (zero streaks)—both partners seal 1–2 honest lines from their day (strictly masked server-side) and reveal them together once both share.',
    ],
  },
  {
    version: 'v2.24',
    date: '2026-12-25',
    titleZh: '精品化大减法：回归黄金 3-Tab × 单人零门槛窗台初体验',
    titleEn: 'Curated 3-Tab Streamline & Instant Solo Windowsill Preview',
    itemsZh: [
      '房内导航由 4-Tab 收口为更清爽舒展的「窗台 / 一起玩 / 记忆」黄金 3-Tab：移除出戏的运动饮食打卡页与原生态和好表单，把「同屏专注钟」自然归位到窗台声音卡片内，听雨专注合二为一。',
      '首页隐藏陌生人公开走廊并收敛为 4 种核心氛围；首屏活窗台新增「摸摸打盹小猫」与「放烟花」试玩，一个人逛进来也能 5 秒感受到治愈氛围。',
      '窗台环境音回归 8 条纯粹立体声白噪音、心情收拢为 5 项轻情绪、「今日窗台一签」默认收成轻巧单行条；「一起玩」的 36 问与「记忆」的礼物/纪念日仅在情侣或已有数据时自然显形，并将「窗台书信」与「拍立得纪念墙」置顶为记忆画册主角（老房间数据 100% 无损保留）。',
    ],
    itemsEn: [
      'Streamlined rooms from 4 tabs back to a calm 3-Tab rhythm (Nook / Play / Memory): retired workout/meal logging and raw care form from the main surface while tucking Quiet Focus directly inside the Soundscape card.',
      'Removed the public hallway from the landing page and focused on 4 core vibes; visitors can now pet the napping cat and preview fullscreen fireworks right on the landing windowsill without creating a room first.',
      'Focused ambience to 8 pure soundscapes, 5 calm moods, and a single-row collapsible Daily Fortune; Memories now leads with Letters & the Polaroid Wall while keeping Love 36 and Gift Wishlist contextual for couples or existing rooms (100% backward-compatible).',
    ],
  },
  {
    version: 'v2.23.1',
    date: '2026-12-24',
    titleZh: '圣诞限定「送个苹果 × 一起吃平安果」：隔空分吃一颗平安果',
    titleEn: 'Christmas Peace Apple: send and share an apple bite by bite',
    itemsZh: [
      '开启「圣诞装扮」时（12 月默认开启），指尖微碰栏第一位自动出现「🍎 送个苹果」，送出后会落在两人窗台的小圣诞树旁。',
      '轻点窗台上的平安果即可咬第一口（苹果会露出缺口，把另一半甜留给对方），等 TA 也点一下就能一起分吃完，弹出温柔祝福。',
    ],
    itemsEn: [
      'When Christmas theme is active (default in December), “Peace apple” appears first in your gentle nudge row and places a glossy apple on your sill.',
      'Tap the apple on the sill to take the first bite (saving the second half for your +1) until both of you finish sharing it together.',
    ],
  },
  {
    version: 'v2.23',
    date: '2026-12-24',
    titleZh: '生活轻报备 × 纪念日推门惊喜 × 日历与桌面直达',
    titleEn: 'Life check-in moods, anniversary auto-celebration & Home Screen shortcut',
    itemsZh: [
      '新增「生活轻报备」状态标签：在「听雨/发呆/正在忙/有点困」之外，新增「刚到家 / 在路上 / 快没电了 / 准备睡了」4 个无监控感日常状态，推门就能看到对方的当下节奏。',
      '纪念日推门自动放烟花 + 纪念卡导出 + 系统日历提醒：特殊日子当天推门进角落会自动绽放一轮烟花并支持导出 3:4《特别纪念日拍立得》；「记忆」Tab 内的纪念日支持一键写入手机/电脑 `.ics` 日历。',
      '升级「我们的时光」双人志筛选（全部 / 书信 / 画与棋 / 默契），并在有共同回忆后提供轻巧不打扰的「放到桌面」快捷引导与 PWA 桌面角标提示。',
    ],
    itemsEn: [
      '4 new everyday check-in moods: “Got home”, “On the way”, “Low battery”, and “Turning in” alongside classic moods—warm daily context with zero tracking.',
      'Anniversary auto-celebration, keepsake Polaroid & Calendar export: special days trigger a gentle welcome firework on entry, export a 3:4 Anniversary Keepsake card, and save recurring `.ics` reminders.',
      'Category filters (All / Letters / Art & Games / Quizzes) in Memory Timeline plus a quiet Home Screen shortcut guide and PWA icon badge.',
    ],
  },
  {
    version: 'v2.22',
    date: '2026-12-24',
    titleZh: '窗台书信支持回信：见字如晤、一封接一封的通信感',
    titleEn: 'Letter replies & correspondence: write back whenever a letter arrives',
    itemsZh: [
      '收到信以后可以直接「写一封回信」：拆开来信或慢递信后，可直接在信笺下方续写回信，一封接一封串联成完整的书信往来（带邮戳与「致对方」称呼），最多支持 30 封往来通信。',
      '支持「即刻寄出」与「慢递寄出」自由选择：新信与回信既可以马上送到对方窗台，也可以约定 1 小时 / 明天 / 3 天 / 7 天后送达；在路上的慢递回信由服务端严格保密，到期自动拆封。',
      '像真实邮筒一样交替提醒：收到对方的新信或回信时，窗台火漆信封与顶部提示条会温柔亮起，你回完信后自然熄灭、轮到对方窗台亮起。',
    ],
    itemsEn: [
      'Reply after receiving any letter: once a letter or time capsule arrives, write back directly underneath in a postmarked correspondence thread (up to 30 letters back and forth).',
      'Choose instant or slow-mail delivery: send new letters and replies right away or schedule them for later (1h / tomorrow / 3d / 7d); slow replies stay server-sealed until arrival.',
      'Mailbox-flag attention: the glowing sill envelope and top prompt gently light up whenever a new letter or reply awaits you, then pass to your +1 once you write back.',
    ],
  },
  {
    version: 'v2.21',
    date: '2026-12-23',
    titleZh: '防丢账号大简化：邮箱 6 位验证码 · 小朋友 3 词好记暗号',
    titleEn: 'Simpler backup account: 6-digit email code & kid-friendly 3-word phrase',
    itemsZh: [
      '全新「邮箱 6 位验证码」防丢找回：输入邮箱收 6 位数字验证码即可备份或换手机一键找回所有角落，不用再背长密码或存恢复卡截图；服务端仅存邮箱哈希与 10 分钟一次性验证码。',
      '照顾没有邮箱的用户（如小朋友）：支持「无邮箱 · 设暗号」并内置「换一组好记暗号」一键生成 3 词治愈暗号（如 橘猫-热茶-星星），口令门槛降为更易记的 8 字以上，配合 5 次连错锁 15 分钟安全保护。',
      '清晰划清「个人防丢账号（仅自己用）」与「进房门锁（需告诉对方）」，同时 100% 静默兼容所有旧版密码、旧版角落簿与单房座位码。',
    ],
    itemsEn: [
      'New 6-digit Email Verification Code backup & recovery: enter your email, receive a 6-digit code, and recover all your nooks on any device without remembering passwords.',
      'Kid-friendly & no-email option: 1-tap 3-word cozy passphrase generator (e.g. sunny-cat-star) with a friendlier 8+ char threshold and 5-attempt lockout protection.',
      'Clear separation between your private Backup Account and the shareable Room Entry Lock, while staying 100% compatible with legacy books and passkeys.',
    ],
  },
  {
    version: 'v2.20',
    date: '2026-12-23',
    titleZh: '全屏烟花流星 · 秘密礼物清单与纪念日交换 · 爱人问答 36 问 · 阶段陪伴惊喜',
    titleEn: 'Fullscreen fireworks & meteors, secret gift wishlist, 36 Questions & companion milestones',
    itemsZh: [
      '全屏烟花与流星雨视觉升级：烟花多波次在整屏绽放、流星雨铺满整屏并叠加柔和夜幕微光，日间模式下无需向上翻页也能一眼沉浸观赏。',
      '秘密礼物清单与纪念日见面交换：双方偷偷写下心愿礼物（服务端严格保密，揭晓前对方不可见）；每完成一条「一起想做的小事」，受益方即可盲抽对方 1 份心愿；到达相识满月/生日/情人节等纪念日可放全屏烟花并双方同步确认揭晓清单、线下见面交换礼物。',
      '心理学经典「爱人问答 36 问」：按 3 阶 × 12 题渐进开启，采用服务端盲答双锁机制，点亮 36 颗星光网格并支持一键生成 3:4《36 问星光纪念卡》长图。',
      '反 KPI 阶段陪伴惊喜：核心玩法第一天即开放，随相伴 7 天 / 30 天 / 90 天自然解锁秘密礼物、纪念日交换仪式与三月长情徽章（永不掉级、不惩罚；填写你们真实的相识日即可立刻点亮对应阶段）。',
    ],
    itemsEn: [
      'Fullscreen fireworks & meteors: multi-wave bursts and full-viewport meteor trails with a soft twilight veil so every celebration shines clearly in both light and dark modes without scrolling.',
      'Secret Gift Wishlist & Anniversary Exchange: privately jot down gift wishes (strictly server-masked until revealed); completing a shared bucket-list item lets you blind-draw 1 wish, and special anniversaries trigger fireworks plus a 2-person in-person gift exchange reveal.',
      'Classic 36 Questions (3 stages × 12): server-masked blind answers reveal together across a 36-star constellation grid, with 1-tap 3:4 keepsake card export.',
      'Anti-KPI Companion Milestones: core activities open on Day 1 while 7d / 30d / 90d milestones gently unlock secret gifts, exchange rituals, and the 3-Month Deep Bond emblem — never resets, and setting your real met date unlocks matching stages right away.',
    ],
  },
  {
    version: 'v2.19',
    date: '2026-12-23',
    titleZh: '慢递信日历提醒 · 忙时温柔纸船提醒 · 数据聚焦看板',
    titleEn: 'Time-capsule calendar reminders, gentle away nudges & focus metrics',
    itemsZh: [
      '慢递信新增「添加到日历提醒」：一键导出系统日历文件（.ics），到点自动温柔提醒并附带房间直达链接，不用担心网页沉底忘记拆封。',
      '对方处于「忙别的事去了」或暂离时，留下留言条后可一键复制自然真人口吻的小纸船提醒，温柔不打扰。',
      '当角落里已有珍贵画作或慢递信时，个人钥匙提示会更贴合当下回忆，提醒留好跨设备防丢钥匙。',
    ],
    itemsEn: [
      'Time capsules now include a 1-tap “Add calendar reminder” (.ics) export with a direct room link and 15-minute gentle reminder.',
      'When your partner is stepped away or offline, leaving a note offers a natural 1-tap paper-boat nudge to share.',
      'Personal key reminders now adapt gently once your nook holds keepsake drawings or sealed time capsules.',
    ],
  },
  {
    version: 'v2.18',
    date: '2026-12-23',
    titleZh: '真实在场 3 档状态 · 🏡 亲子角落 · 并肩星光小身影',
    titleEn: 'Honest 3-tier presence, Parent & Kid nook & growing sill silhouettes',
    itemsZh: [
      '真实在场 3 档状态：区分「此刻正在窗台」「开着角落 · 忙别的事去了」与「暂离留灯」，切去后台或闲置 3 分钟自动切换，告别“显示在线却没反应”的失落感。',
      '新增「🏡 亲子角落」私密氛围：配备零尴尬亲子微碰、16 道不说教的亲子心里话盲答题与「亲子默契 5 连测」，让忙碌父母每天 15 分钟也能和孩子轻松画画下棋聊小事。',
      '窗边并肩星光小身影：2 人角落初遇时像两团微光轮廓，随彼此共同陪伴一点点变得清晰、牵起手并点亮头顶小星，只增不减、不打分、零压力。',
    ],
    itemsEn: [
      'Honest 3-tier presence: distinguishes “Right here with you”, “Window open · stepped away” (auto-switches on background tab or 3 min idle), and gentle away status.',
      'New private “🏡 Parent & Kid” vibe with gentle nudges, 16 non-preachy heart-to-heart prompts, and a 5-round Parent & Kid Sync quiz for cozy 15-minute daily check-ins.',
      'Growing Starlight Companions on the sill: two faint outlines gradually brighten, join hands, and share a star through mutual warmth — never scored, never fades.',
    ],
  },
  {
    version: 'v2.17',
    date: '2026-12-23',
    titleZh: '窗台纸船留痕 · 并肩星光回响 · 五声风铃合奏',
    titleEn: 'Paper boat traces, sky starlight echoes & pentatonic wind chimes',
    itemsZh: [
      '窗台具象化留痕：对方留下未读留言条时，窗台会停一只轻摇的手绘小纸船；慢递信到期会亮起火漆小信封，今日签邀请会垂下小签条，推门一眼可见、轻点直达。',
      '双人并肩微光与窗景星光回响：两人同时在线时，窗拱内泛起温柔流萤与暖光；轻点窗外天空会在指尖荡开同步星光涟漪与清澈呼唤泛音。',
      '不会弹错的五声风铃合奏：轻点窗台右上角音符（或玻璃风铃）展开宫商角徵羽 5 枚风铃片，闭眼随手点都和谐治愈，两人在线时实时合奏。',
    ],
    itemsEn: [
      'Tangible sill traces: an unread partner note arrives as a gently rocking origami paper boat, an unlocked time capsule glows as a wax-sealed envelope, and a fortune invite hangs as a soft slip.',
      'Side-by-side presence glow & sky echoes: when both of you are here, soft fireflies and warm light fill the window; tap open sky anywhere to send a synced starlight ripple and gentle harmonic call.',
      'Zero-wrong-note pentatonic wind chimes: open the collapsible 5-note chime bar (C/D/E/G/A) to play soothing harmonies solo or duet live across both windows.',
    ],
  },
  {
    version: 'v2.16.1',
    date: '2026-12-23',
    titleZh: '更稳的口令防护 · 桌面图标与锁屏封面 · 切回秒连与轻快加载',
    titleEn: 'Stronger passcode protection, native icons, instant resume & lighter loading',
    itemsZh: [
      '为 4 位房间口令进房补齐防暴力猜解限流，同时为公开走廊与反馈收件箱增加匿名防刷保护。',
      '补齐 PNG 桌面图标与锁屏播放封面（iOS 添加到主屏幕与锁屏控制条显示更清晰）。',
      '手机切回前台或恢复网络时立刻重建实时连接，不再苦等退避倒计时；区分页面更新与真实异常提示。',
      '环境音合成器改为按需加载并增加内存自动回收，进房组件按需分包，首屏加载更轻更快。',
    ],
    itemsEn: [
      'Added brute-force rate limiting to 4-digit room passcode joins, plus anonymous anti-spam throttling for public hallway windows and feedback.',
      'Added PNG Apple Touch, PWA, and MediaSession lock-screen icons for crisp home-screen and lock-screen artwork.',
      'Resuming from background or regaining connectivity now reconnects WebSocket immediately, and unexpected errors show clear recovery options instead of assuming an update.',
      'Loaded ambient PCM track synthesis on demand with bounded LRU memory cleanup and lazy-loaded join/burst views for a lighter initial room bundle.',
    ],
  },
  {
    version:'v2.16',date:'2026-12-23',
    titleZh:'喊你开签 · 开心储蓄罐 · 一起缓一缓',titleEn:'Fortune invitations, a happy jar and a gentle reset',
    itemsZh:[
      '今日一签可以喊对方来拆，也可分享房间邀请。',
      '你画我猜支持结束揭晓，猜中的画自动保存在记忆纪念墙。',
      '开心片段存进储蓄罐，双方自愿加入后先说欣赏，再分享一个希望改变的点，随时可以暂停。',
      '今日窗台每天换新，记录双方在线的陪伴时长，历史成长和作品保留。',
      '运动增加一小时和 5–180 分钟自定义时长。'
    ],
    itemsEn:[
      'Invite your partner to open today’s fortune or share your room link.',
      'End a drawing round to reveal the answer. Correctly guessed drawings go to Memory.',
      'Save happy moments and ideas. Join voluntarily, share appreciation, then one desired change. Pause anytime.',
      'A fresh windowsill each day with time together. Growth and memories stay.',
      'Choose one hour or a custom workout duration from 5 to 180 minutes.'
    ],
  },
  {
    version: 'v2.15.2',
    date: '2026-12-18',
    titleZh: '安心关闭角落 · 完整回看纪念墙',
    titleEn: 'Reliable closure and a more consistent memory wall',
    itemsZh: [
      '找回角落时，重新检查不再混用旧报告和网络错误。个人钥匙验证失败会正确提示，并可返回查看已找回的角落。',
      '确认角落已关闭后才移除本机座位。即使对方停留在结束页，房间仍按关闭时间在七天后清理。',
      '翻看旧画时，新作品不会挤掉已加载的记录。删除失败时仍可查看和导出原作。',
      '网络不稳时，重试勾选心愿不会把它取消。找回旧簿时，缺少有效凭证的角落需单独验证。',
    ],
    itemsEn: [
      'Your local seat stays until closure is confirmed. The seven-day cleanup still runs if the other person leaves the end screen open.',
      'New drawings no longer displace earlier works while browsing. You can still view and export a work if deletion fails.',
      'Retrying a completed wish keeps it complete. Older nooks without valid seat credentials require individual verification.',
    ],
  },
  {
    version: 'v2.15.1',
    date: '2026-12-17',
    titleZh: '可靠回座 · 作品完整留存分页 · 弱网回滚重试与 www 兼容',
    titleEn: 'Reliable Seat Recovery, Full Keepsake Pagination, Weak-Net Rollback & www Fix',
    itemsZh: [
      '修复通过 www.twonook.com 访问时找回/提交请求失败的问题：无本地记录自动无感跳回主域名，有旧记录则温和引导云端同步后再切换，不丢数据。',
      '拍立得纪念墙不再在超过 16 张时删除早期作品，完整保留所有涂鸦与五子棋奖牌并支持按页加载回看与高清导出。',
      '收紧旧版本座位首次签发凭据的安全校验，并补齐弱网下保存失败自动回滚与一键重试、防重复提交以及纯轮询状态同步。',
    ],
    itemsEn: [
      'Fixed www.twonook.com form/recovery failures: empty browsers redirect cleanly to twonook.com while existing www users stay working with a gentle sync prompt.',
      'Stopped pruning Polaroid Wall works past 16 items — every sketch & Gomoku medal is preserved with paginated loading and 3:4 PNG export.',
      'Tightened legacy seat token issuance trust checks, added weak-network rollback + retry banners with idempotent retries, and fixed HTTP polling rev updates.',
    ],
  },
  {
    version: 'v2.15',
    date: '2026-12-17',
    titleZh: '拍立得纪念墙 · 烟花流星初雪 · 夕阳月色窗景 · 冥想与自选运动',
    titleEn: 'Polaroid Wall, Fireworks/Meteors/Snow, Sunset & Moon Views, Meditate & Custom Move',
    itemsZh: [
      '「记忆」Tab 新增拍立得纪念墙，直接展示五子棋获胜棋盘奖牌与涂鸦画作缩略图，轻点保存 3:4 奖状/拍立得；自由画板钉子墙只留今天新鲜画作，隔天自动归档至记忆墙。',
      '默契 5 连测底部常驻已保存的往期记录，换套题随时回看每一轮完整 5 题答案。',
      '「一起放烟花」提到窗台显眼位并新增「一起看流星」「一起看下雪」与单人预览；窗景扩至青山/夕阳/月色湖畔/流星雨/城市/海边，并新增每日窗台小花。',
      '一起运动新增「一起冥想」与「自选运动（羽毛球/普拉提等）」，支持 10/15/20 分钟轻启动。',
    ],
    itemsEn: [
      'Added a visual Polaroid Wall in Memory displaying Gomoku medal boards & drawings with 1-tap 3:4 export; the canvas Pin Wall stays fresh with today’s notes while older ones archive to Memory.',
      'Saved 5-Q Sync rounds now remain accessible at all times so switching packs never hides past answers.',
      'Promoted shared spectacles onto the main windowsill with Fireworks, Meteor Shower & First Snow (plus preview), expanded synced scenes to Hills, Sunset, Moon Lake, Meteors, City & Coast, and added a quiet daily sill bloom.',
      'Added Meditate Together, Custom Activities (e.g. Badminton, Pilates) and shorter 10/15/20m durations.',
    ],
  },
  {
    version: 'v2.14',
    date: '2026-12-17',
    titleZh: '老用户回家首屏 · 有温度的时光轴 · 和平结束相遇',
    titleEn: 'Welcome-Back Home, Living Memory Timeline & Gentle Closure',
    itemsZh: [
      '老用户回首页首屏直达「欢迎回来」主舞台，优先展示对方在线、新纸条或待翻牌的角落，新建与找回收进下方轻量切换条。',
      '「我们的时光」回忆时间线升级为真实故事短句（含合拍亮点、画作、慢递信等待天数）并支持点击直达；五连测战报顶部直出最有趣的 1 道同频或分歧题。',
      '在「设置 → 角落与隐私」新增「和平结束本次相遇（关闭此角落）」与破冰房「转为长期安静角落」，让每一次相遇都有体面的开始与收尾。',
    ],
    itemsEn: [
      'Returning visitors now see a dedicated Welcome-Back hero surfacing live partner status, fresh notes and pending prompts above the fold.',
      'Memory Timeline now tells real moments (quiz matches, drawings, slow-letter wait days) with tap-to-jump links; 5-Q Sync reports highlight the best match or contrast up front.',
      'Added gentle encounter closure (close nook cleanly for both sides) and one-tap promotion from Icebreaker to a long-term nook.',
    ],
  },
  {
    version: 'v2.13.5',
    date: '2026-12-17',
    titleZh: '点击零延迟响应 · 修复发版后卡在加载中',
    titleEn: 'Instant Tap Response & Fixed Post-Update Loading',
    itemsZh: [
      '合并图标分包、为空闲时预取高频弹窗并补齐加载反馈，消除点击设置/个人钥匙/分享时的延迟空白感；房内开关台灯、心情、窗景、背景音、点赞与心愿单等支持 0ms 本地瞬时响应。',
      '升级 Service Worker 缓存策略（v2）自动清理旧缓存，新增发版分包失效自动刷新与弱网加载超时重试。',
    ],
    itemsEn: [
      'Consolidated icon chunks, added idle modal prefetch and instant loading feedback, and enabled 0ms optimistic UI for lamp, mood, scene, soundscape, likes and bucket actions.',
      'Upgraded Service Worker cache (v2) to purge stale entries, added automatic reload on stale chunk errors, and added room lookup timeouts.',
    ],
  },
  {
    version: 'v2.13.4',
    date: '2026-12-17',
    titleZh: '老房间一次性自动迁移 · 找回所有旧角落',
    titleEn: 'One-Time Migration for Pre-v2.11 Nooks',
    itemsZh: [
      '为 v2.11 之前创建且尚未签发座位凭据的老角落补齐一次性自动迁移：点击「重新检查座位」「确认合并」或「升级为个人钥匙」即可一次性找回所有老角落。',
      '原设备直接打开旧角落也能自动补齐座位凭据；完成首次迁移后即刻锁定为 v2.11+ 严格凭据校验，保障后续安全。',
    ],
    itemsEn: [
      'Added one-time automatic seat credential migration for pre-v2.11 nooks that never had a seat token: tap Check seat again, Merge, or Upgrade to Personal Key to recover all older nooks.',
      'Opening a pre-v2.11 nook directly on the original device also migrates once automatically, then permanently enforces v2.11+ seat token verification.',
    ],
  },
  {
    version: 'v2.13.3',
    date: '2026-12-17',
    titleZh: '修复线上个人钥匙设置与密码找回 · 扫码恢复卡直达预览',
    titleEn: 'Fixed Live Personal Key Password Setup & Direct QR Card Preview',
    itemsZh: [
      '修复 Cloudflare Workers 生产环境 PBKDF2 迭代上限（100,000）导致线上设置个人密码、旧簿升级个人钥匙及修改密码报「验证未通过」的问题。',
      '扫码个人恢复卡打开时直接置顶预览按钮，且在主输入框直接粘贴 48 位备用恢复码也能自动识别预览。',
    ],
    itemsEn: [
      'Fixed production Cloudflare Workers PBKDF2 iteration ceiling (100,000) that caused password setup, upgrades and password changes to fail live.',
      'Scanning a personal recovery QR card now foregrounds the preview button directly, and pasting a 48-char recovery code into the main form is auto-detected.',
    ],
  },
  {
    version: 'v2.13.2',
    date: '2026-12-17',
    titleZh: '旧版数字密码也能直接找回',
    titleEn: 'One recovery form for passwords and PINs',
    itemsZh: [
      '在「找回我的所有角落」填写专属名和原来的 4–6 位数字密码，就能预览旧角落簿。确认后才会合并。',
      '预览和管理旧角落簿时都能修改数字密码。单房座位码仍在「仅找回一个角落」里使用。',
    ],
    itemsEn: [
      'Enter your personal name and previous 4–6 digit PIN in Recover my nooks. Preview your book before merging.',
      'Change your PIN while previewing or managing your previous book. Use Recover just one nook for a seat code.',
    ],
  },
  {
    version: 'v2.13.1',
    date: '2026-12-17',
    titleZh: '旧角落簿也能自动找回座位',
    titleEn: 'Recover seats from your previous Nook Book',
    itemsZh: [
      '合并或升级旧角落簿时，自动核对本机和云端的座位。当前座位验证通过后直接回到角落。',
      '可以查看哪些角落还需要处理。原设备打开首页同步后，在新设备点「重新检查座位」即可再试。',
      '单房应急验证默认收起，需要时仍能用原来的四位座位码。',
    ],
    itemsEn: [
      'Merging or upgrading a previous book checks seats on this device and in the cloud. Verified seats let you return directly.',
      'See which nooks still need attention. Open Home on your original device, then check again here.',
      'Single-seat verification stays available when you need your four-digit code.',
    ],
  },
  {
    version: 'v2.13',
    date: '2026-12-17',
    titleZh: '记住一组专属名和密码',
    titleEn: 'One name and password for your nooks',
    itemsZh: [
      '开启个人钥匙后，换设备输入专属名和个人密码，就能找回所有已关联的有效座位。',
      '通行密钥和恢复卡改为可选。已有个人钥匙可在设置中补设密码，原来的找回方式继续有效。',
      '只想回到一个角落？在首页「找回角落」里选择「仅找回一个角落」，使用原来的 4 位座位码。',
    ],
    itemsEn: [
      'Set up a personal name and password to recover all valid linked seats on another device.',
      'Passkeys and recovery cards are optional. Add a password to your existing key in Settings and keep your previous recovery options.',
      'To return to one nook with its four-digit seat code, choose Recover, then Recover just one nook.',
    ],
  },
  {
    version: 'v2.12',
    date: '2026-12-17',
    titleZh: '一把钥匙，找回我的角落',
    titleEn: 'One key for your nooks',
    itemsZh: [
      '在设置里开启个人钥匙，私密保存一张恢复卡。以后新加入的角落会自动关联，无需逐个记住座位码。',
      '换设备时，从首页「找回角落」使用通行密钥或备用恢复码，一次找回已关联的有效座位。',
      '可以查看和退出其他设备，也可以更换恢复卡。旧角落簿可主动升级，4 位座位码仍可单独找回一个角落。',
    ],
    itemsEn: [
      'Set up your key in Settings and save a private recovery card. New nooks link automatically.',
      'Choose Recover on a new device. A passkey or backup code restores your linked seats together.',
      'Sign out other devices or replace a card. Upgrade an older book or use a four-digit seat code for just one nook.',
    ],
  },
  {
    version: 'v2.11.2',
    date: '2026-12-17',
    titleZh: '换设备前，先看看座位备份',
    titleEn: 'Check your seat before switching devices',
    itemsZh: [
      '打开房间里的云端角落簿，就能检查座位能否直接恢复。找回时，合并前也能看到是否需要个人钥匙。',
      '合并和回座时都有进度提示。用个人钥匙回座后，已绑定的角落簿会更新备份。如果断网，可以留在角落里重试。',
    ],
    itemsEn: [
      'Open Nook Book in your nook to check your seat backup. Before merging, see whether you’ll need your personal key.',
      'Follow the merge and return steps. Using your key updates your linked backup. If the connection drops, retry from inside your nook.',
    ],
  },
  {
    version: 'v2.11.1',
    date: '2026-12-17',
    titleZh: '给自己留一把钥匙',
    titleEn: 'Keep a key for your next visit',
    itemsZh: [
      '在窗台上相处一会儿后，你会看到一条可以稍后再看的提醒。打开设置就能找到个人钥匙，也可以开启免注册云端备份。',
      '在设置里生成个人恢复卡，私下保存房号和钥匙。换设备时从首页「找回角落」回到自己的座位。',
    ],
    itemsEn: [
      'After you settle in, a gentle reminder points to your personal key at the top of Settings. You can also opt in to cloud backup without signing up.',
      'Save a private recovery card with your room code and key. Choose Recover on the homepage to return on a new device.',
    ],
  },
  {
    version: 'v2.11',
    date: '2026-12-17',
    titleZh: '更安心地回到角落，回看我们的时光',
    titleEn: 'Come back safely and look back on your time together',
    itemsZh: [
      '首页可以直接回到上次的角落。创建和加入时都可以随个代号，五连测揭晓后就能接着聊。',
      '回座凭据已更新。旧设备可能需要输入个人座位码，请妥善保存。恢复角落簿时，先看数量，再决定是否合并。',
      '纸条送达前会保留草稿。现在还可以在「记忆」里回看共同经历，保存一张只记录日期与事件类型的时光卡。',
    ],
    itemsEn: [
      'Return to your last nook from Home, pick a random name when hosting or joining, and keep talking after a quiz.',
      'Older devices may need your personal seat code. Keep it safe. You can review the size of a backup before merging it.',
      'Notes keep their drafts until delivery is confirmed. Memories now includes a timeline and a card with dates and event types only.',
    ],
  },
  {
    version: 'v2.10',
    date: '2026-12-17',
    titleZh: '视觉层次与首屏秩序重塑：3 级纸面纵深 · 极简 1 人待客室 · 桌面双栏布局',
    titleEn: 'Visual Hierarchy & Calm Layout Overhaul: 3-Tier Depth, Solo Waiting Room & Desktop Split',
    itemsZh: [
      '全新 3 级表面层级与首页大减法：拉开暖纸底面、焦点舞台卡片与凹槽控件纵深，移除冗余 3 步框与重复入口，手机 390×844 首屏一眼锁定「留一个两人角落 →」主按钮',
      '极简 1 人待客室 & 2 人窗台秩序：1 人空房隐藏对着空气的微碰与留言，聚焦唯一邀请/先答 5 题动作与试听细雨；2 人房将「同听窗外声音」紧贴窗台下方、微碰收成单行轻胶囊，并把「今日一签」与双人在线烟花请回窗台',
      '窗台去 HUD 与 4-Tab 全面减负：窗台浮层收进单个「窗景」弹层、心情收进点头像展开；桌面端升级左窗台固定 + 右侧 Tab 双栏布局；单题翻牌题目置顶、5 连测与自律按需展开，全站微字号与对比度达标',
    ],
    itemsEn: [
      '3-tier editorial depth & Landing distill: clearer paper-vs-card elevation, compact 1-row vibes, zero nested boxes, and above-the-fold primary CTA on 390×844 mobile',
      'Calm Solo Waiting Room & 2-person Home order: solo rooms hide empty-room nudges/notes until your +1 arrives; 2-person rooms elevate Soundscape right below the sill, streamline Nudges into light pills, and bring Daily Fortune & live fireworks home',
      'De-cluttered Windowsill & 4-Tab polish: unified “View” decor drawer, desktop sticky-windowsill split layout, top-first Blind Prompt cards, segmented Routine tab, and WCAG AA contrast & legible typography across all screens',
    ],
  },
  {
    version: 'v2.9.3',
    date: '2026-12-16',
    titleZh: '全平台跨渠道破冰：首页输房号进房 · 防屏蔽无链接纯文字口令 · 仅复制问题',
    titleEn: 'Cross-Platform Sharing: Home Room-Code Entry, Anti-Block No-Link Text & Copy Q',
    itemsZh: [
      '首页首屏新增「🔑 输房号进入」切换入口：支持手输 8 位房号或整段粘贴对方发来的文字，自动识别房号 3 秒进房（适配小红书/Soul/探探/抖音/QQ/短信）',
      '新增「复制防屏蔽纯文字版（无链接 · 输房号进）」：不含 http/https，彻底绕开交友软件与私信的外链/二维码拦截',
      '全站分享文案与二维码海报去除「微信」强绑定，改为全渠道通用表达并在海报醒目标注房号；单题盲盒新增「仅复制问题」方便直接借题破冰',
    ],
    itemsEn: [
      'Added above-the-fold “Enter Room Code” tab on Landing supporting 8-char codes or pasted whole messages for non-WeChat apps',
      'Added 1-tap “No-Link Room Code Text” share option with zero URLs so dating apps and DMs never block or hide your invite',
      'De-coupled sharing copy & QR card footer from WeChat-only wording, and added 1-tap “Copy Question Only” on blind prompts',
    ],
  },
  {
    version: 'v2.9.2',
    date: '2026-12-16',
    titleZh: '交友软件异步破冰闭环：先答 5 题发悬念 · 破冰二维码图 · 一键随代号',
    titleEn: 'Async Icebreaker Funnel: Lock 5 Picks First, Quiz QR Card & Random Alias',
    itemsZh: [
      '「先答 5 题再发邀请」异步破冰：建完初见破冰房优先引导花 20 秒封存 5 题答案，对方哪怕晚点点开也能当场 20 秒揭晓合拍度，无需同时在线',
      '交友软件专属「破冰二维码图」：支持一键生成测试风二维码图（标注「免下载免注册 · 不留手机号」），发图绕开外链限制且更有安全感',
      '受邀推门页升级实时剧透与防戒备背书：展示「已封存 5 道破冰题」动态 OG 与横幅、新增「🎲 随个代号」免打字入座，并附透明隐私安心条',
    ],
    itemsEn: [
      'Async icebreaker flow: solo hosts in Icebreaker rooms are guided to seal 5 quick picks first (20s) so their match can reveal scores anytime',
      'Dedicated Icebreaker QR Card image with clear “no download / no signup / no phone” trust badges — ideal for dating apps that block raw links',
      'Upgraded Guest Join page & OG previews with live “5 picks sealed” teaser, 1-tap Random Alias button, and transparent privacy reassurance',
    ],
  },
  {
    version: 'v2.9.1',
    date: '2026-12-16',
    titleZh: '破冰防冷场续聊闭环：3 阶救场盲盒 · 测完自动给追问句',
    titleEn: 'Anti-Stall Icebreaker Loop: 3-Tier Rescue Topics & Quiz Follow-Ups',
    itemsZh: [
      '解决「交友/刚加微信聊几句就没话了」：破冰卡内置「🌿 轻松开场 / ✨ 了解彼此 / 🔥 微微升温」3 阶救场话题盲抽（破冰题库扩充至 24 题，全站达 169 题）',
      '5 连测出战报后，自动根据你们选同或选异的答案生成一句自然追问句，支持一键复制发微信或直接抽 1 张深度盲盒题接着聊',
      '建房按钮、微信链接预览 OG 卡片与新朋友推门页全面区分「初见破冰」与「熟人角落」，发给刚认识的人零防备、不尴尬',
    ],
    itemsEn: [
      'Built an anti-stall 3-tier rescue topic drawer (Light / Deeper / Spark) expanding icebreaker prompts to 24 cards (169 total)',
      '5-Round Sync reports now auto-generate a personalized follow-up conversation line based on your answers, with 1-tap copy or deeper prompt draw',
      'Tailored Landing CTA, WeChat OG preview cards & Join page copy for Icebreaker rooms so new friends step in comfortably',
    ],
  },
  {
    version: 'v2.9',
    date: '2026-12-16',
    titleZh: '全新「初见破冰」氛围：新朋友 30 秒不尬聊，熟了随时升级',
    titleEn: 'New “Icebreaker” Vibe: Zero-Awkward 30s First-Meet Flow',
    itemsZh: [
      '新增第 5 种相处氛围「👋 初见破冰」（亮灯偶遇走廊默认自动套用），与熟人模式零冲突',
      '破冰专属零社死微碰：自动切换为「打个招呼 / 递杯咖啡 / 递杯奶茶 / 击个掌 / 加油打气 / 辛苦啦」，新增手绘挥手动画',
      '新增第 9 套 5 连测题包「👋 初见破冰 5 连测」（全站题库达 161 题）与专属破冰微信邀请话术',
      '破冰房内置轻巧「3 步破冰引导卡」，完成后可一键升级为陪伴搭子 / 闺蜜 / 情侣 / 自由角落（设置页也可随时切换氛围）',
    ],
    itemsEn: [
      'Added “👋 Icebreaker” relationship vibe (default for Hallway encounters) — zero conflict with familiar modes',
      'Polite, boundary-friendly nudges (Say hi / Coffee / Boba / High five / Cheer / Rest) with custom waving-hand animation',
      'Added “👋 First-Meet 5-Round Icebreaker” quiz pack (now 9 packs / 161 total prompts) & tailored invite copy',
      'Added a gentle 3-step Icebreaker Flow Card that lets you graduate to Buddies / Besties / Couple in 1 tap',
    ],
  },
  {
    version: 'v2.8.1',
    date: '2026-12-16',
    titleZh: '收尾精修：云端已同步安心标识 · 五子棋与运动一键喊人',
    titleEn: 'Finishing Polish: Cloud Sync Status & 1-Tap WeChat Callouts',
    itemsZh: [
      '首页与房间设置中直观显示「云端已同步（别名：xxx）」安心标识，换手机前心里更有底',
      '五子棋落子/赢奖牌与一起运动开练新增「复制一句去微信喊 TA」快捷话术，错峰互动更丝滑',
      '同步更新手机端首页底部介绍文案，与桌面端保持完全一致',
    ],
    itemsEn: [
      'Added a reassuring “Cloud Synced (Alias)” status badge on Home and inside Room Settings',
      'Added 1-tap shareable chat callouts for Gomoku moves/wins and live co-workout sessions',
      'Synced mobile landing footer copy with desktop to reflect all latest features',
    ],
  },
  {
    version: 'v2.8',
    date: '2026-12-16',
    titleZh: '全站极速加载优化：秒出窗台 · 二次打开近乎瞬开',
    titleEn: 'Speed Upgrade: Instant First Paint & Near-Instant Repeat Loads',
    itemsZh: [
      '首屏零白屏：HTML 内联暖米白/暗夜底色与呼吸窗台图标，打开瞬间告别白屏等待',
      '进房接口提前并行预热：点开房间链接不等 JS 下完即后台并行拉取房间数据，砍掉整整一轮串行等待',
      '深度按需分包：房间主包体积直降 54%（156 道题库、画板、五子棋、运动与出图引擎全部按需加载）',
      '补齐静态资源 1 年不可变缓存头与轻量安全 Service Worker，二次回到角落近乎 0.2 秒秒开',
    ],
    itemsEn: [
      'Instant first paint with inline warm/dark theme shell — zero white-screen flash',
      'Early parallel room API preload starts fetching room state before JS even finishes downloading',
      'Cut RoomView initial bundle by 54% via lazy-loaded tabs, prompts, canvas & Polaroid exporter',
      'Added 1-year immutable asset headers and a lightweight static Service Worker for near-instant repeat opens',
    ],
  },
  {
    version: 'v2.7.1',
    date: '2026-12-16',
    titleZh: '细节精修：更纯粹的重逢首屏 · 5 连测一键开玩',
    titleEn: 'Polish Pass: Calmer Reunion Screen & 1-Tap Quiz Start',
    itemsZh: [
      '把「云端备份与个人钥匙」轻柔收归「记忆」页底部，朋友刚推门进来不再被工程提示打断氛围',
      '1 人房精简重复邀请入口，只保留正中一张清爽连线引导卡，窗台右侧改为温柔的「留给 TA 的座位」',
      '「一起玩 → 5 连测」顶部新增按房间氛围自动推荐的「马上开始第 1 题 →」快捷开局卡，告别选择困难',
      '修复手机端对方状态文字「刚刚活跃 · 正在…」截断问题，并让窗台四角小胶囊更轻巧通透',
    ],
    itemsEn: [
      'Moved the cloud backup & seat key reminder calmly to the Memory tab so fresh reunions stay uninterrupted',
      'Removed duplicate invite buttons in solo rooms — one clean connection card takes center stage',
      'Added a 1-tap vibe-matched “Start Q1 Now →” hero card at the top of 5-Round Sync',
      'Fixed partner status truncation on mobile and lightened windowsill corner badges for extra breathing room',
    ],
  },
  {
    version: 'v2.7',
    date: '2026-12-16',
    titleZh: '全新 4 场景清爽布局 · 3 秒连线更清晰',
    titleEn: 'Clear 4-Tab Layout & Effortless 3-Second Connection Guide',
    itemsZh: [
      '首屏大幅瘦身 65%（从 6 屏精简为 1.3 屏），底部升级为「窗台 / 一起玩 / 自律 / 记忆」4 个清晰场景，不再眼花缭乱',
      '1 人房新增「把链接发给 TA，3 秒同屏连线」引导卡，首页新增 ①开角落→②发链接→③TA 3秒入座 提示，新手一看就懂怎么连线',
      '双人房顶部新增 1 条动态行动建议（对方答完题/正在画/轮到你下棋时一键直达），「同听窗外声音」默认收起为 1 行快捷条',
      '「一起玩」整合为统一 5 合一切换栏（5 连测 / 单题翻牌 / 你画我猜 / 五子棋 / 自由画板），所有功能零丢失',
    ],
    itemsEn: [
      'Slimmed the main room screen by 65% into 4 clear tabs: Nook / Play / Routine / Memory',
      'Added a clear 3-step connection guide on the home page & solo room card so new users know exactly how to invite and connect',
      'Added a dynamic 1-line next-action banner when paired and collapsed the 10-track soundscape into a compact 1-row quick bar',
      'Unified all 5 games into one clean Play hub with zero features removed',
    ],
  },
  {
    version: 'v2.6',
    date: '2026-12-16',
    titleZh: '五子棋荣誉奖牌自动钉上钉子板 · 5 连测战报显眼永久存档',
    titleEn: 'Gomoku Victory Medals on Note Wall · Prominent 5-Round Quiz Archive',
    itemsZh: [
      '五子棋获胜自动颁发 6 款轮换奖牌与趣味奖品（金色暖阳奖牌、热奶茶兑换券、小猫认证勋章等），并连同决胜棋盘缩略图自动钉在下方「窗台纸条墙 · 钉子板」留念',
      '支持一键导出 3:4《TwoNook 五子棋荣誉奖牌》高清拍立得证书，发群晒战绩更带感',
      '30 秒默契 5 连测在答题卡顶部与紧下方显眼展示「已保存的 5 连测答案与战报」（最多 36 份），支持上一份/下一份自由翻看，换下一套题再也不丢历史 5 题答案',
    ],
    itemsEn: [
      'Winning Gomoku awards 6 rotating medals & cozy prizes and automatically pins a trophy card with the winning 11×11 board onto the Note Wall below',
      'Export any pinned Gomoku medal as a crisp 3:4 Polaroid certificate PNG',
      'Surfaced Saved 5-Round Quiz Answers & Reports prominently right below the quiz card (up to 36 archived reports) with prev/next browsing across pack switches',
    ],
  },
  {
    version: 'v2.5',
    date: '2026-12-16',
    titleZh: '一起运动 + 韵律节拍 · 健康饮食互监督',
    titleEn: 'Move Together + Rhythm Beats · Healthy Meal Check-Ins',
    itemsZh: [
      '新增「一起运动 · 健康饮食」模块：支持一起慢跑、散步、健身跳操、骑行与拉伸同步开练及共同运动足迹夸夸',
      '新增 2 条锁屏可播立体声韵律音乐：「轻跑韵律 128 BPM」与「跳操节拍 136 BPM」，开练自动伴奏',
      '新增「今日饮食监督」：零热量焦虑记录三餐与饮水，对方可一键夸「🥗 很健康」或温柔提醒「💧 记得喝水」',
    ],
    itemsEn: [
      'New “Move & Eat Well” companion: synced jog, walk, aerobics, cycling & stretch timers + shared workout log',
      'Added 2 lock-screen-resilient stereo workout grooves: 128 BPM Jog Groove & 136 BPM Cardio Beat',
      'Added guilt-free Healthy Meal check-ins with 1-tap “Healthy!” praise and “Hydrate” reminders',
    ],
  },
  {
    version: 'v2.4',
    date: '2026-12-16',
    titleZh: '站内更新日志上线',
    titleEn: 'In-App What’s New Log',
    itemsZh: [
      '首页底部与房间设置新增「最近更新」入口，随时一眼查看新上线的好玩功能',
      '新版本仅亮起轻柔小圆点，看过即消隐，不强弹打扰',
    ],
    itemsEn: [
      'Added a quiet “What’s New” log in the home footer and room settings',
      'Subtle unread dot clears after one peek — zero intrusive popups',
    ],
  },
  {
    version: 'v2.3',
    date: '2026-12-16',
    titleZh: '默契题库扩至 156 题 · 永久去重与战报档案',
    titleEn: '156 Sync Prompts · Zero-Repeat & Report Archive',
    itemsZh: [
      '「30 秒默契 5 连测」扩充至 8 套主题（新增吃货灵魂、旅行搭子、审美同频、奇奇怪怪脑洞）+「随机盲抽 5 道全新题」',
      '已测过的 5 连测题包自动标分并归档，点击直接回看战报与导出拍立得，不再重复覆盖',
      '「单题盲盒翻牌」升级全量永久去重，每包卡片直接显示已完成进度',
    ],
    itemsEn: [
      'Expanded 5-Round Sync Quizzes to 8 themed packs (40 Qs) + a zero-repeat Random 5 Mix',
      'Completed packs save your match reports & Polaroids so tapping them reviews instead of overwriting',
      'Single Blind Flip now tracks permanent deduplication with per-pack progress badges',
    ],
  },
  {
    version: 'v2.2',
    date: '2026-12-16',
    titleZh: '场景化指尖微碰 & 海浪拍岸音轨',
    titleEn: 'Vibe-Tailored Nudges & Ocean Waves',
    itemsZh: [
      '「指尖微碰」扩充至 12 种手绘动画并按房间氛围自动切换：情侣有「亲一下 / 揉揉肩 / 摸摸头」，闺蜜有「递杯奶茶 / 有瓜速来 / 击个掌」，搭子有「递杯咖啡 / 加油打气」',
      '新增第 8 条立体声环境音「海浪拍岸」，支持手机锁屏后台持续播放',
    ],
    itemsEn: [
      '12 hand-drawn gentle nudges tailored by room vibe (Little Kiss, Shoulder Rub, Boba Treat, Spill the Tea, Warm Coffee & more)',
      'Added stereo Ocean Waves soundscape with lock-screen background playback',
    ],
  },
  {
    version: 'v2.1',
    date: '2026-12-16',
    titleZh: '先玩再甩链接 · 灵魂画手鉴定书 · 3 秒同频烟花',
    titleEn: 'Play-First Invites · Art Verdict · 3s Shared Fireworks',
    itemsZh: [
      '首页新增「先测 5 题默契 / 先画一笔给 TA 猜」直通车，对方点开邀请页直接看到悬念提示',
      '你画我猜猜中后可一键生成爆笑《灵魂画手鉴定书》3:4 拍立得（含离谱猜词实录与印章评级）',
      '新增「双人同时按住 3 秒」同频共振彩蛋，两人一起按住屏幕绽放满屏流星烟花',
      '新增「一起想做的小事清单」长期愿望档案，窗台小猫也会说每日俏皮话啦',
    ],
    itemsEn: [
      'Play-first landing shortcuts let you finish a quiz or sketch before sharing a suspenseful invite link',
      'Masterpiece Verdict 3:4 Polaroid for Pictionary featuring the drawing, funniest wrong guesses & critic stamp',
      'Hold together for 3 seconds to launch shared fireworks & meteors across both screens',
      'Added Our Little Bucket List & witty daily sill cat bubbles',
    ],
  },
  {
    version: 'v2.0',
    date: '2026-12-16',
    titleZh: '双人游乐大升级 · 双画布隔离 & 滑动防误触',
    titleEn: 'Co-op Games · Isolated Canvases & Scroll Guard',
    itemsZh: [
      '上线 30 秒默契 5 连测、双人你画我猜、11×11 不限时温柔五子棋、首日窗台小猫换装喂鱼与今日窗台一签',
      '「自由画板」与「你画我猜」彻底双画布隔离互不清空，手机端新增滑动防误触保护层',
    ],
    itemsEn: [
      'Launched 30s 5-Round Quiz, Co-op Pictionary, async 11×11 Gomoku, Day-1 sill cat wardrobe & daily fortune',
      'Completely isolated Free Doodle & Pictionary canvases with mobile touch scroll-safe protection',
    ],
  },
  {
    version: 'v1.10 – v1.13',
    date: '2026-12-15',
    titleZh: '云端角落簿 · 零免密防顶号 · 圣诞特别版',
    titleEn: 'Cloud Nook Book · Seat Security · Holiday Edition',
    itemsZh: [
      '新增免注册「云端角落簿」（专属名 + 密码 / 相册二维码备份卡），换手机或清缓存也能一键找回全部角落',
      '上线 4 位个人钥匙防顶号与满员房对外脱敏保护，推出圣诞窗台装扮与《铃儿响叮当》八音盒',
    ],
    itemsEn: [
      'Added zero-signup Cloud Nook Book (memorable Name + PIN & QR backup card) to sync across devices',
      'Hardened seat security with 4-digit personal keys, sealed full-room privacy & launched Christmas edition',
    ],
  },
];
