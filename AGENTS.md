# TwoNook (`twonook.com`) — AI 协作与工程规范

> 换新机器或开新对话窗口时，先阅读本文件与 `docs/00-handoff-context.md`，即可 10 秒恢复 TwoNook 全部产品原则、实时架构约束与开发进度。

## 1. 品牌与产品红线（必须严格遵守）

- **核心定位**：`A quiet nook for two.` / `两个人的安静角落`。
- **绝对反 KPI（差异化护城河）**：**严禁**引入“断签惩罚”“火花熄灭”“一天不喂宠物饿死/生病”等焦虑打卡机制。所有窗台成长只增不减，主打零负罪感的温柔陪伴。
- **零下载 3 秒开房**：用户 A 创建房间 → 分享链接 → 用户 B 点开输入昵称即可 3 秒进入实时互动，**禁止强制手机号注册或跳转 App Store 下载墙**。
- **不限情侣，全关系友好**：视觉采用温暖治愈手绘编辑风（暖米白 / 柔和陶土 / 鼠尾草绿 / 暮光暖灯），**避免甜腻荧光粉红恋爱风**；题库与氛围默认覆盖「情侣 / 闺蜜 / 暧昧破冰 / 陪伴搭子」。
- **移动端优先**：默认按手机竖屏单手操作设计；所有 `<input>` / `<textarea>` 在移动端保持 `16px`（`text-base sm:text-sm`）防止 iOS Safari 聚焦自动放大。

## 2. 技术栈与架构约束

- **前端**：轻量 SPA + PWA（Vite + React + TypeScript + Tailwind CSS v4，支持 `manifest.webmanifest` 添加到主屏幕），中英双语切换（EN / 中文）。
- **实时双人同步**：**Cloudflare Workers + Durable Objects（WebSocket Hibernation API + 内置 SQLite Storage）**：
  - 每个房间（`roomId`）映射到唯一 Durable Object 实例；
  - WebSocket 实时广播：在线状态、指尖微碰波纹、同步环境白噪音、同屏专注钟、盲答提交与同时翻牌、实时涂鸦笔画、窗台解锁物件；
  - 闲置房间自动休眠，依托 Cloudflare 免费额度实现近乎零固定运维成本。
- **音频与出图**：
  - 实时白噪音复用纯 Web Audio API 合成方案（经 RMS 归一化至 `-12 dBFS` + `DynamicsCompressorNode` 防削波 + Safari `audioSession.type = 'playback'` 兼容），零音频文件流量费；
  - 双人默契翻牌卡 / 涂鸦拍立得均由纯客户端 Canvas 2D 绘制 `1080×1440`（3:4）高清 PNG，零服务端渲染成本。

## 3. 工程门禁与文档维护

- 每次改动提交前，执行前端构建与 Worker 类型检查，确认零报错。
- 国内网络 `npm install` 若缓慢，使用 `npm install --registry=https://registry.npmmirror.com --no-audit --no-fund`。
- 每完成一次重要里程碑，必须同步更新 `docs/00-handoff-context.md`。
