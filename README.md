# TwoNook (`twonook.com`)

> **A quiet nook for two — listen to rain, tap gently, play blind prompts, and grow a cozy windowsill together.**
> 两个人的安静角落：免下载发链接 3 秒进入，同听一场雨、指尖微碰、盲盒默契翻牌、同屏涂鸦、窗台慢递信，静静养一扇永不枯萎的治愈窗台。

## 项目状态

- **线上地址**：`https://twonook.com`（已绑定 `twonook.com` / `www.twonook.com` 自定义域）
- **当前版本**：**v2.7.1 已正式上线**（2026-12-16，详见 [CHANGELOG.md](CHANGELOG.md)）
- **核心特性**：
  - **免下载 3 秒 1 对 1 开房 & 「先玩再甩链接」悬念开局** + PWA 添加到主屏幕 + 中英双语 + 昼夜自适应主题 + **零免密顶号防护与免注册云端角落簿**；
  - **10 阶反 KPI 治愈窗台 & 第 1 天即活起来的共享小猫**（3 套同步窗景 + 全小物可点击互动 + 圣诞节日特别版装扮 + 共享小猫喂小鱼干/换装/改名/俏皮气泡 + 每日窗台一签 + **双人同时按住 3 秒流星烟花**）；
  - **无声陪伴与长期沉淀**：7 条高辨识度纯前端合成音轨（细雨/柴火/泉水叮咚/治愈颂钵/林风/暖粉噪/圣诞八音盒《铃儿响叮当》），支持**手机锁屏保活**、4 套手绘指尖微碰动画、离线留言条、窗台慢递信（时间胶囊）与 **「一起想做的小事清单」**；
  - **双人互动游戏与病毒出图**：**30 秒默契 5 连测**（零打字快选 + `1080×1440` 默契度报告拍立得）、**双人你画我猜**（独立空白画布 + 44 词库 + **《灵魂画手鉴定书》**爆笑长图）、**不限时 11×11 温柔五子棋**、7 大题包共 **116 道**双语盲答题、手机防误触同屏涂鸦画板与二维码邀请函导出；
  - **多角落智能跟进 & 亮灯窗台走廊**：支持 1 人管理多个 1 对 1 角落（待跟进排序、筛选、未读留言摘要与房内顶部未读徽章），以及首页 24 小时异步偶遇走廊；
  - **架构**：Cloudflare Workers + Durable Objects（WebSocket Hibernation + 内置 SQLite + HTTP/2 微信弱网双通道容灾），单仓一体化部署。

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

# 5. 一键构建并部署至 Cloudflare Workers (twonook.com)
npm run deploy
```

## 完整文档索引（设计 / 架构 / 发布 / 扩展）

| 文档 | 核心内容 | 适用场景 |
| :--- | :--- | :--- |
| **[AGENTS.md](AGENTS.md)** | AI 协作规范、产品红线（反 KPI、零下载、全关系友好、移动端优先）与工程门禁 | 每次新开会话或提交代码前必读 |
| **[CHANGELOG.md](CHANGELOG.md)** | `v1.0` → `v2.7.1` 标准版本更新日志（与站内「最近更新」弹窗同步维护） | 快速回溯每次上线改动 |
| **[docs/00-handoff-context.md](docs/00-handoff-context.md)** | v1.0 → v2.7.1 完整演进日志与当前上线状态 | 换机 / 开新窗口 10 秒恢复上下文 |
| **[docs/03-system-architecture.md](docs/03-system-architecture.md)** | **系统设计与全栈架构手册**（架构图、模块映射、WS+HTTP/2 双通道、9 张 SQLite 表、API 契约、音频 v2 与出图引擎） | 深入理解系统如何设计与运作 |
| **[docs/04-deployment-and-ops.md](docs/04-deployment-and-ops.md)** | **本地开发、发布上线与运维手册**（Cloudflare 域名与 Secret 配置、标准发布流水线、反馈后台、数据持久化与排障） | 搭建环境、部署发布与线上运维 |
| **[docs/05-extension-and-roadmap.md](docs/05-extension-and-roadmap.md)** | **系统扩展开发指南与演进路线图**（新增音轨/节日主题/题包/窗台小物/数据库表手把手 Cookbook + Phase 2–4 规划） | 二次开发与规划后续迭代 |
| **[docs/06-design-system.md](docs/06-design-system.md)** | **视觉与交互设计系统**（日夜高对比度令牌、排版、窗台 `640×272` SVG 安全坐标、无障碍弹窗与微信交互红线） | 新增页面、按钮、弹窗或节日视觉必读 |
| **[docs/07-adrs-and-pitfalls.md](docs/07-adrs-and-pitfalls.md)** | **核心架构决策与避坑清单（10 条 ADR）**（双通道容灾、锁屏 WAV、防抢焦点、跨标签页座位同步等为什么这样写） | 重构代码或排查 Bug 前必读 |
| **[docs/08-new-machine-guide.md](docs/08-new-machine-guide.md)** | **换机冷启动指南 & 与 AI 纯文档协作模板**（5 分钟拉起环境、账号清单、复制即用的 4 套 AI 沟通模板） | 换新电脑或新开窗口无缝衔接 |
| **[docs/02-product-blueprint.md](docs/02-product-blueprint.md)** | 初始立项产品蓝图与竞品洞察（早期设计基线） | 追溯产品最初的定位与取舍 |
| **[docs/01-domain-research.md](docs/01-domain-research.md)** | 域名调研与 `twonook.com` 选型记录 | 品牌与域名历史存档 |
