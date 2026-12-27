# TwoNook (`twonook.com`)

> **A quiet nook for two — listen to rain, tap gently, play blind prompts, and grow a cozy windowsill together.**
> 两个人的安静角落：免下载发链接 3 秒进入，同听一场雨、指尖微碰、盲盒默契翻牌、同屏涂鸦、窗台慢递信，静静养一扇永不枯萎的治愈窗台。

## 项目状态

- **线上版本 v2.27.2**，于 2026-12-27 发布。弱网下保留正在进行的下载，后台预加载失败时保留当前输入。见[启动与刷新约定](docs/07-adrs-and-pitfalls.md#adr-19-区分等待和加载失败)和[生产发布记录](docs/04-deployment-and-ops.md#v2272-生产发布记录)。

- **历史版本 v2.16** 支持开签邀请、猜画揭晓与归档、开心储蓄罐、和好角落和自定义运动时长，见 [改造计划](docs/15-shared-rituals.md)。2026-12-23 已部署。

- **历史版本 v2.15.2** 已完成可靠性改造，见[九项实施与验证记录](docs/13-v2.15.2-reliability.md)。

- **线上地址**：`https://twonook.com`（已绑定 `twonook.com` / `www.twonook.com` 自定义域）
- **历史版本 v2.15.1**（2026-12-17，详见 [CHANGELOG.md](CHANGELOG.md) 与 [v2.15 评估与路线](docs/11-v2.15-assessment-and-roadmap.md)）：
  - **v2.15.1**：修复 `www` 域名找回请求失败并保护已有本机数据、收紧 pre-v2.11 旧座位迁发归属边界、停止纪念墙超 16 条删旧并新增分页加载、修正匿名漏斗口径、补齐弱网保存失败回滚重试与纯轮询一致性；
  - **v2.15**：记忆拍立得纪念墙、5 连测永久可回看、窗台烟花/流星雨/初雪 3 种同屏奇观、6 套窗景 + 每日窗台小花、一起冥想与自选运动，以及 0ms 乐观交互与全 Tab 预热；
  - **v2.14**：老用户欢迎回来首屏、有温度的回忆时间线、和平结束相遇与匿名漏斗看板；
  - **v2.12–v2.13.5**：免注册个人钥匙与多设备恢复、PBKDF2 100k 线上兼容修复、SW v2 防发版卡加载。
- **核心特性**：
  - **免下载 3 秒 1 对 1 开房 & 全平台跨渠道破冰**：支持首页「点亮新角落 / 输房号进入 / 找回角落」三种入口、先答 5 题再发悬念邀请、无链接防屏蔽纯文字房号口令（适配 Soul/探探/小红书/抖音/QQ/微信/短信）、随机代号免打字入座 + PWA 添加到主屏幕 + 中英双语 + 昼夜自适应主题 + **零免密顶号防护与免注册云端角落簿**；
  - **10 阶反 KPI 治愈窗台 & 4-Tab 极简陪伴（窗台 / 一起玩 / 自律 / 记忆）**：3 套同步窗景 + 全小物可点击互动 + 圣诞节日特别版装扮 + 第 1 天即活起来的共享小猫（喂小鱼干/换装/改名）+ 每日窗台一签 + **双人同时按住 3 秒流星烟花**；
  - **无声陪伴 & 一起自律健康**：**10 条**高辨识度纯前端合成音轨（细雨/海浪/柴火/圣诞八音盒《铃儿响叮当》/泉水叮咚/治愈颂钵/林风/暖粉噪/128 BPM 轻跑韵律/136 BPM 跳操节拍），支持**手机锁屏保活**、**13 种按关系场景动态适配的手绘指尖微碰**（含初见破冰礼貌挥手）、离线留言条、窗台慢递信、一起想做的小事清单，以及**同步运动陪伴（跑步/散步/骑行/健身跳操）与健康饮食互相监督打卡**；
  - **5 大双人互动玩法 & 防冷场破冰闭环**：**30 秒默契 5 连测**（9 套主题 45 题，含「👋 初见破冰 5 连测」、保留最近 36 份战报、测完自动给追问句 + `1080×1440` 默契战报拍立得）、**单题盲盒翻牌**（7 大题包共 **124 题**，全站总题库 **169 题**，含 3 阶破冰救场盲盒与「仅复制问题」纯文字模式）、**双人你画我猜**（独立空白画布 + 44 词库 + **《灵魂画手鉴定书》**）、**不限时 11×11 温柔五子棋**（获胜自动颁奖并钉上钉子板 + 奖状拍立得）与手机防误触自由涂鸦画板；
  - **极速加载与高可用架构**：Cloudflare Workers + Durable Objects（WebSocket Hibernation + 内置 SQLite + HTTP/2 弱网双通道容灾），叠加首帧零白屏启动壳、`/r/:id` 并行 API 预热、按需懒加载分包、`immutable` 长效缓存与轻量安全 Service Worker。

## 快速启动与部署

```bash
# 1. 安装依赖（国内推荐 npmmirror）
npm install --registry=https://registry.npmmirror.com --no-audit --no-fund

# 2. 开发模式（同时启动前端 Vite 5173 + 本地 Worker & Durable Objects 8787）
npm run dev

# 3. 生产态本地完整预览（先构建前端，再由 wrangler dev 统一托管于 8787）
npm run preview

# 4. 构建与双端类型检查门禁（每次提交前必跑）
npm run build

# 5. 隔离本地双会话回归，需 Chrome 或设置 CHROME_PATH
npm test

# 6. 发布前先完成 docs/04 的座位迁移演练
npm run deploy
```

## 完整文档索引（设计 / 架构 / 发布 / 扩展）

| 文档 | 核心内容 | 适用场景 |
| :--- | :--- | :--- |
| **[个人钥匙改造与验收](docs/10-personal-key-plan.md)** | v2.13 个人密码、设备管理与旧版迁移 | 恢复多个角落 |
| **[改造计划与验收记录](docs/09-improvement-plan.md)** | v2.11 发布记录、v2.11.1 个人恢复卡与回座指南 | 接手本次改造 |
| **[AGENTS.md](AGENTS.md)** | AI 协作规范、产品红线（反 KPI、零下载、全关系友好、移动端优先）与工程门禁 | 每次新开会话或提交代码前必读 |
| **[CHANGELOG.md](CHANGELOG.md)** | `v1.0` → `v2.11` 标准版本更新日志（与站内「最近更新」弹窗同步维护） | 快速回溯每次上线改动 |
| **[docs/00-handoff-context.md](docs/00-handoff-context.md)** | `v1.0` → `v2.11` 完整演进日志与当前上线状态 | 换机 / 开新窗口 10 秒恢复上下文 |
| **[docs/03-system-architecture.md](docs/03-system-architecture.md)** | **系统设计与全栈架构手册**（架构图、模块映射、WS+HTTP/2 双通道、SQLite 表、性能优化、音频 v2 与出图引擎） | 深入理解系统如何设计与运作 |
| **[docs/04-deployment-and-ops.md](docs/04-deployment-and-ops.md)** | **本地开发、发布上线与运维手册**（Cloudflare 域名与 Secret 配置、标准发布流水线、IPv4 代理排障与回滚） | 搭建环境、部署发布与线上运维 |
| **[docs/05-extension-and-roadmap.md](docs/05-extension-and-roadmap.md)** | **系统扩展开发指南与演进路线图**（新增音轨/节日主题/题包/窗台小物/数据库表手把手 Cookbook + 后续规划） | 二次开发与规划后续迭代 |
| **[docs/06-design-system.md](docs/06-design-system.md)** | **视觉与交互设计系统**（日夜高对比度令牌、4-Tab 规范、窗台 `640×272` SVG 安全坐标、无障碍弹窗与全平台交互红线） | 新增页面、按钮、弹窗或节日视觉必读 |
| **[docs/07-adrs-and-pitfalls.md](docs/07-adrs-and-pitfalls.md)** | **核心架构决策与避坑清单（16 条 ADR）**（双通道容灾、锁屏 WAV、防抢焦点、性能预热、零冲突破冰、跨平台房号与 3 级层级/待客态等） | 重构代码或排查 Bug 前必读 |
| **[docs/08-new-machine-guide.md](docs/08-new-machine-guide.md)** | **换机冷启动指南 & 与 AI 纯文档协作模板**（5 分钟拉起环境、账号清单、复制即用的 4 套 AI 沟通模板） | 换新电脑或新开窗口无缝衔接 |
| **[docs/02-product-blueprint.md](docs/02-product-blueprint.md)** | 初始立项产品蓝图与竞品洞察（早期设计基线） | 追溯产品最初的定位与取舍 |
| **[docs/01-domain-research.md](docs/01-domain-research.md)** | 域名调研与 `twonook.com` 选型记录 | 品牌与域名历史存档 |
