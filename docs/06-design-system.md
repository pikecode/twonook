# TwoNook 视觉与交互设计系统（Design System）

> 适用版本：`v2.10`｜对应样式源码：[src/web/index.css](../src/web/index.css)
> 本文档固化了三轮视觉与无障碍评审（Impeccable Audit）沉淀的设计令牌、3 级表面层级、排版、窗台 SVG 空间规范与移动端/微信端交互红线，确保后续新增任何界面或节日主题都保持高度统一的「温暖手绘编辑风（Warm Hand-Drawn Editorial Sanctuary）」。

---

## 1. 色彩系统与语义对比度令牌

TwoNook 采用**前景强调色（文字/图标）与实心按钮填充色（`-fill`）分离**的令牌体系，确保日间与夜间模式全部满足 WCAG AA 对比度（正文与主按钮均 `>= 4.5:1`，夜间 `>= 5.5:1`）。

### 日间模式（`:root` 暖纸张质感）

| Token | Hex / Value | 用途 |
| :--- | :--- | :--- |
| `--bg-paper` | `#F2ECE1` | 全局暖米白手工纸底色（与 `#FDFBF7` 舞台卡片拉开明显纵深） |
| `--bg-card` | `#FDFBF7` | 焦点舞台（`.nook-stage`）与独立任务卡片（`.nook-card`）底色，靠柔和投影托起而非生硬框套框 |
| `--bg-muted` | `#E9E1D3` | 次级胶囊、输入框、凹槽分段控件底色 |
| `--bg-subtle` | `#DFD5C3` | 更深一层浅米分割背景 |
| `--ink` | `#1F2220` | 主文字（柔炭黑，绝不用纯 `#000`） |
| `--ink-soft` | `#57534B` | 次级说明文字 |
| `--ink-faint` / `--placeholder` | `#615C54` / `#615C54` | 辅助时间、输入框占位符（保持 `opacity: 1`，在 `--bg-muted` 上达 `>= 4.8:1` WCAG AA） |
| `--sage` / `--sage-fill` / `--on-sage` | `#3D5B4D` / `#3D5B4D` / `#FCF9F4` | 鼠尾草绿主品牌色、在线态、主按钮填充与白字 |
| `--sage-soft` | `#E6EEE9` | 鼠尾草绿浅底高亮 |
| `--terracotta` / `--terracotta-fill` / `--on-terracotta` | `#9D5536` / `#9D5536` / `#FCF9F4` | 温暖陶土色、对方提醒/待跟进/节日高亮 |
| `--terracotta-soft` | `#F5E9E2` | 陶土色浅底高亮 |
| `--amber` / `--amber-soft` | `#8F642B` / `#F3E9D8` | 暖琥珀提示色（弱网、待拆封） |
| `--canvas-surface` | `#FAF6EF` | 同屏涂鸦画板纸张底色 |

### 夜间模式（`:root[data-theme="dark"]` 暮光暖灯）

| Token | Hex / Value | 说明 |
| :--- | :--- | :--- |
| `--bg-paper` / `--bg-card` / `--bg-muted` | `#191C1A` / `#242825` / `#2D322E` | 低蓝光暖炭 3 级底色，严禁使用冷黑/蓝紫暗黑风 |
| `--ink` / `--ink-soft` / `--ink-faint` | `#F2EDE3` / `#C2BBB0` / `#A49D91` | 暖象牙白阶梯字色 |
| `--sage` / `--sage-fill` / `--on-sage` | `#91B8A5` / `#416353` / `#F7F3EC` | **注意**：文字用亮绿 `#91B8A5`，实心按钮背景必须用 `--sage-fill`（`#416353`）配 `--on-sage`！ |
| `--terracotta` / `--terracotta-fill` / `--on-terracotta` | `#E2A07D` / `#A45B3A` / `#FCF9F4` | 同理，实心按钮必须用 `--terracotta-fill` 配 `--on-terracotta` |
| `--canvas-surface` | `#DDD5C7` | 夜间涂鸦画板使用护眼暖羊皮纸色，保证深色莫兰迪画笔清晰可见 |

> **铁律**：写新按钮时，只要是实心彩色按钮，一律使用 `backgroundColor: 'var(--sage-fill)'` + `color: 'var(--on-sage)'`（或 `var(--terracotta-fill)` + `var(--on-terracotta)`），禁止直接拿 `--sage` / `--terracotta` 当夜间按钮底色配白字。

---

## 2. 排版与字体策略

- **本地打包，零外部字体 CDN 阻塞**：通过 `@fontsource-variable/fraunces` 与 `@fontsource-variable/plus-jakarta-sans` 打包进 `dist/client/assets/*.woff2`，国内与微信端秒加载。
- **衬线编辑标题（`.font-serif-editorial`）**：`Fraunces Variable` + `Songti SC / Noto Serif SC`，用于品牌名、主标题、盲答题面、卡片大标题，营造杂志/手账温度。
- **正文无衬线**：`Plus Jakarta Sans Variable` + `PingFang SC / Hiragino Sans GB / Microsoft YaHei`。
- **移动端输入字号铁律**：所有 `<input>` 与 `<textarea>` 必须使用 `text-base sm:text-sm`（移动端 `16px`），彻底防止 iOS Safari 聚焦时强制放大页面。

---

## 3. 窗台 SVG 主舞台坐标系与避让规范

[WindowsillStage.tsx](../src/web/components/WindowsillStage.tsx) 使用固定 `viewBox="0 0 640 272"`（首页迷你窗台 [LandingWindowsillHero.tsx](../src/web/components/LandingWindowsillHero.tsx) 为 `640×240`）。新增任何窗台小物、窗外风景或节日装饰时，务必遵守以下分区坐标，防止在 `390px` 手机屏上与浮层胶囊重叠：

| 区域 | SVG 坐标范围 | 当前占用的元素 / 避让要求 |
| :--- | :--- | :--- |
| **左上浮层避让区** | `x: 16..240, y: 12..56` | 顶部左胶囊「记忆标本（如小小陶土盆）」覆盖区，不要在此处放重要细节 |
| **右上浮层避让区** | `x: 420..624, y: 12..56` | 顶部右胶囊「天色切换（随时间/晨光/夜空）」与静音按钮覆盖区 |
| **左下浮层避让区** | `x: 16..260, y: 218..264` | 底部左胶囊「窗景切换（山野/城市/海边）」与「节日开关（圣诞）」覆盖区；**不要在木窗台最左侧挂长物件** |
| **窗拱玻璃视口** | `M120 218 V110 C120 44 210 16 320 16 C430 16 520 44 520 110 V218 Z` | 窗外太阳/月亮、云、远山/城市/海面、雨丝、落叶、雪花、萤火虫、流星均裁切在 `#windowGlassClip` 内 |
| **窗拱装饰环** | `M126 98 ... 514 98` | 节日花环、彩灯、顶冠蝴蝶结（`cx=320, cy=26`） |
| **木质窗台台面** | `x: 44..596, y: 216..240` | 陶土盆栽（左 `x≈176`）、纸条（`x≈230`）、两杯热茶（中左 `x≈275`）、毛线球/小猫（中右 `x≈365`）、香薰/黑胶（`x≈430..480`）、台灯（`x≈496`）、迷你圣诞树（最右 `x≈562`）、圣诞袜（右侧台面下方 `x=522..540, y=231..261`） |

### SVG 互动规范
- 所有可点击 SVG `<g role="button" tabIndex={0}>` 必须加上 `className="cursor-pointer focus:outline-none"`，避免点击后浏览器在手绘元素外画出生硬蓝色矩形框；
- 涉及旋转或缩放的 SVG 动画元素必须配合 `transform-box: fill-box; transform-origin: center;`（已在 `index.css` 中定义），避免绕整个 SVG 原点 `(0,0)` 乱飞。

---

## 4. 组件与交互规范

### 4.1 布局与单手热区
- **移动端底部固定 4-Tab Dock × 桌面端双栏布局**：移动端底部固定 `窗台 / 一起玩 / 自律 / 记忆`（预留 `env(safe-area-inset-bottom)`）；桌面端（`lg:` 及以上）升级为「左栏固定窗台舞台（42%）+ 右栏顶部 4-Tab 与交互面板（58%）」双栏结构，窗台常驻可见且不拦腰截断导航。
- **1 人极简待客态与渐进披露**：1 人空房隐藏无对象的指尖微碰与留言条，只保留「干净窗台 + 唯一邀请/先埋悬念主卡 + 同听声音条」；窗台画布上仅留左上标本角标与右上单个 `窗景` 弹层按钮（`>= 36px`），心情状态点自己头像内联展开；「自律」采用「同屏专注钟 / 一起运动·饮食」单焦点 2 段切换；「单题翻牌」题目置顶、题库折叠收纳。
- **懒加载 + Tab 保活不丢草稿**：非首屏 3 个 Tab 首次点击时按需懒加载，加载后通过 CSS `hidden` 保持挂载（不卸载），防止切 Tab 时丢失未发出的盲答、纸条或画板草稿；切到「一起玩 / 自律 / 记忆」时，顶部窗台自动收折为紧凑双人状态条，点击随时展开。
- **触控最小热区**：主要交互按钮保持 `min-h-[40px]` 至 `min-h-[48px]`，移动端卡片圆角统一 `rounded-[20px]`（内嵌按钮 `rounded-xl` / `rounded-2xl` / `rounded-full`）。

### 4.2 弹窗与无障碍（`ModalDialog.tsx`）
- 全站所有弹窗与底部抽屉必须包裹在 [ModalDialog.tsx](../src/web/components/ModalDialog.tsx) 内：自动提供 `role="dialog"`、`aria-modal="true"`、`Esc` 关闭、背景滚动锁定、移动端底部抽屉安全区以及 `Tab / Shift+Tab` 键盘焦点陷阱。
- 所有装饰性图标加 `aria-hidden="true"`；状态切换按钮加 `aria-pressed`；动态吐司与状态提示加 `role="status"` + `aria-live="polite"`；全局尊重 `@media (prefers-reduced-motion: reduce)`。

### 4.3 渐进披露与防误触
- **渐进披露**：首屏「窗台」控制在约 1.3 屏内（默认单行折叠音轨栏、无留言条时轻量收敛）；「一起玩」采用统一 3+2 玩法网格；「自律」与「记忆」各自独立收纳专注钟、运动饮食、每日一签、清单与慢递信；
- **防误触二步确认**：删除角落记录、清空涂鸦画板、删除纸条墙、覆盖已有盲答题目等破坏性操作，一律采用内联两步确认（第一次点变警示色「再点确认」），不使用浏览器原生 `window.confirm()`；画板移动端默认需显式切入绘画模式或双指/边缘避让防误触。

### 4.4 全平台分享与微信 WebView 出图规范
- **拍立得 / 战报 / 明信片 / 邀请函**：统一输出 `1080×1440`（3:4 竖版高清 PNG），适配小红书、朋友圈、交友软件与微信预览；二维码邀请函底部醒目标注 `扫码 / 打开 twonook.com 输房号 #XXXX`，确保非微信环境或图片被遮码时仍能凭房号进入；
- **去平台化文案**：全站分享按钮与提示统一使用「发给 TA / 去聊天粘贴」及「无链接防屏蔽纯文字版」，不强制假设用户只在微信里聊天；
- **微信保存图片**：检测 `/MicroMessenger/i.test(navigator.userAgent)` 后隐藏无效的 `<a download>` 按钮，突出显示「长按图片即可保存到相册 / 转发给 TA」提示；
- **分享封面图**：OG 封面必须使用真 PNG（`public/og-card.png`，`1200×630`），微信与 QQ 分享卡片不渲染 SVG。
