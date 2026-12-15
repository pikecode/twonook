# TwoNook (`twonook.com`)

> **A quiet nook for two — listen to rain, tap gently, play blind prompts, and grow a cozy windowsill together.**
> 两个人的安静角落：免下载发链接 3 秒进入，同听一场雨、指尖微碰、盲盒默契翻牌、同屏涂鸦，一起养一扇永不枯萎的治愈窗台。

## 项目状态

- **阶段**：MVP v1.0 开发完成并已通过构建、双端类型检查与本地真实 WebSocket 双人同步测试（待部署上线）
- **创建时间**：2026-12-15
- **选定主域名**：`twonook.com`（已注册 ✅）
- **产品形态**：中英双语 Web / PWA（微信发链接 3 秒进房，0 下载门槛，支持添加到手机主屏幕）
- **架构**：Cloudflare Workers + Durable Objects（WebSocket Hibernation API + 内置 SQLite，单仓一体化部署）

## 快速启动与部署

```bash
# 安装依赖（国内推荐 npmmirror）
npm install --registry=https://registry.npmmirror.com --no-audit --no-fund

# 本地完整预览（同时启动 Worker + Durable Objects + 已构建前端，支持双标签页实测实时同步）
npm run preview

# 开发模式（一条命令同时启动本地 Worker + Durable Objects 与前端热更新）
npm run dev          # 前端 http://localhost:5173 + 后端 http://127.0.0.1:8787

# 构建与类型检查门禁
npm run build

# 一键部署至 Cloudflare Workers
npm run deploy
```

## 文档索引（新窗口 / 换机无缝衔接必读）

1. **[AGENTS.md](AGENTS.md)**：项目级 AI 协作规范、产品红线（反 KPI、零下载门槛、全人群友好）、实时房间架构约束。
2. **[docs/00-handoff-context.md](docs/00-handoff-context.md)**：10 秒恢复项目背景、当前进展与下一步排期。
3. **[docs/01-domain-research.md](docs/01-domain-research.md)**：2026-12-15 实测 169 个 `.com` 候选词与 20 个双重验证可注册清单。
4. **[docs/02-product-blueprint.md](docs/02-product-blueprint.md)**：完整产品蓝图、共享治愈窗台成长系统、三大实时互动玩法与 Durable Objects 技术方案。
