# TwoNook 本地开发、发布上线与运维手册

> 当前线上版本为 `v2.29.0`｜发布记录更新于 2026-12-30
> 本文档覆盖新机器环境搭建、本地联调、Cloudflare 部署与域名绑定、线上管理后台使用以及常见排障步骤。

---

## 1. 环境要求与本地启动

### 1.1 前置依赖
- **Node.js**：推荐 `v20+`（当前实测环境为 `v22.18.0`）
- **Cloudflare 账号**：已安装并登录 `wrangler`（项目内已带 `wrangler` devDependency）

### 1.2 安装依赖（国内推荐镜像）
```bash
npm install --registry=https://registry.npmmirror.com --no-audit --no-fund
```

### 1.3 本地环境变量（`.dev.vars`）
项目根目录创建 `.dev.vars`（已加入 `.gitignore`，切勿提交至 Git）用于本地测试管理后台密钥：
```ini
FEEDBACK_ADMIN_KEY=你的本地测试密钥
```

### 1.4 启动本地开发 / 完整预览
```bash
# 方式 A：开发模式（推荐，同时启动 Vite 热更新前端 5173 + 本地 Worker & DO 8787）
npm run dev
# 访问 http://localhost:5173

# 方式 B：生产态完整预览（先构建前端 dist/client，再由 wrangler dev 统一托管）
npm run preview
# 访问 http://localhost:8787
```
> 提示：可用两个普通/无痕浏览器窗口同时打开同一个本地房间链接，完整实测双人实时同步、盲答翻牌、涂鸦与多角落红点提醒。

---

## 2. 首次部署与 Cloudflare 配置指南

如果你需要将 TwoNook 部署到新的 Cloudflare 账号或更换域名，按以下 4 步即可完成：

### 2.1 登录 Wrangler
```bash
npx wrangler login
```
浏览器完成 OAuth 授权后，可执行 `npx wrangler whoami` 确认当前账号 ID。

### 2.2 接入域名 DNS（Cloudflare）
1. 在 Cloudflare 控制台 → **Domains → Add domain → Connect an existing domain**，填入主域名（例如 `twonook.com`），选择 Free 计划；
2. 将 Cloudflare 分配的两条 Nameserver 填写到域名注册商处，等待状态变为 **Active**；
3. 检查 [wrangler.jsonc](../wrangler.jsonc) 中的自定义域路由配置（部署时 Wrangler 会自动签发 TLS 证书并配置 DNS 记录，无需手工建 A/CNAME）：
```jsonc
"routes": [
  { "pattern": "twonook.com", "custom_domain": true },
  { "pattern": "www.twonook.com", "custom_domain": true }
]
```

### 2.3 配置线上 Secret（意见收件箱密钥 & 邮箱验证码发信）
```bash
# 1. 意见收件箱管理员密钥（登录 /admin/feedback）
npx wrangler secret put FEEDBACK_ADMIN_KEY

# 2. Resend 免费层发信密钥（月 3,000 封免费，用于「邮箱 6 位验证码」防丢账号）
# 先在 https://resend.com 添加并验证 twonook.com 域名 DNS，再创建 API Key 写入：
npx wrangler secret put RESEND_API_KEY

# 可选：自定义发件人（默认 TwoNook <noreply@twonook.com>）
npx wrangler secret put EMAIL_FROM
```
> 说明：未配置 `RESEND_API_KEY` 时，`/api/key/capabilities` 自动返回 `emailEnabled: false`，前端平滑展示「无邮箱 · 暗号（含小朋友 3 词好记暗号）」；写入 `RESEND_API_KEY` 后无需重新部署，「邮箱 6 位验证码」立即自动亮起生效。

### 2.4 一键构建与发布
```bash
# 完整执行前端构建 + 双端 TypeScript 类型检查 + Cloudflare Workers 发布
npm run deploy
```
等价于：
```bash
npm run build && npx wrangler deploy
```

---

## 3. 日常迭代发布标准流水线（Checklist）

### v2.29.0 生产发布记录

2026-12-30 16:08（北京时间），业务提交 `9bdc16a` 已推送至 `main`。Worker `twonook` 从 `9f64335f-494c-4c8e-aa14-546bcd5912b6` 切换至 `6445b9c3-b67e-470a-8920-1142b3c0bd6a`，启动耗时 `19 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.29.0"`、`emailOtp: true`、`webPush: true`；双域名首页 `<title>` 为 `TwoNook — A quiet nook for two`、入口脚本均一致为 `/assets/index-ETPrRftA.js`、`/robots.txt` 返回 `HTTP/2 200`、缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build` 与 `npm run test:unit`（32/32）。

### v2.28.1 生产发布记录

2026-12-30 15:08（北京时间），业务提交 `a5bdfba` 已推送至 `main`。Worker `twonook` 从 `17e3958f-997e-419a-b446-4da21d93cf23` 切换至 `9f64335f-494c-4c8e-aa14-546bcd5912b6`，启动耗时 `26 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.28.1"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-ChxOVi21.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（32/32）及全套 `node scripts/regression.mjs`（含新增重开后空盘任一方自由开局校验）。

### v2.28.0 生产发布记录

2026-12-30 14:44（北京时间），业务提交 `f835679` 已推送至 `main`。Worker `twonook` 从 `ede57db3-2263-4f2a-91e5-7bd489e8dcc6` 切换至 `17e3958f-997e-419a-b446-4da21d93cf23`，启动耗时 `18 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动，`seat_devices:${id}`、`knock_rejoin_request`、`carry_seat:${id}` 均复用既有 KV 表零迁移热存储。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.28.0"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-BkPPTbkN.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（32/32，含新增多端共存与超限淘汰单测）及全套 `node scripts/regression.mjs`（含多端共存、一键退出其他设备、敲门放行回座、本人跨端直达接力 E2E 全链路验证）。

### v2.27.11 生产发布记录

2026-12-30 05:34（北京时间），业务提交 `873a93c` 已推送至 `main`。Worker `twonook` 从 `44844e10-3f9b-4246-b6ce-6ec4a21ed1db` 切换至 `ede57db3-2263-4f2a-91e5-7bd489e8dcc6`，启动耗时 `17 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动，`resetProposal` 直接复用既有 `gomoku` KV JSON 零迁移存储。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.11"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-BGWU8c-j.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（31/31）及全套 `node scripts/regression.mjs`（含新增双人五子棋防单方面清盘与互相同意重开 E2E 用例 `verifyGomokuMutualResetFlow`）。

### v2.27.10 生产发布记录

2026-12-29 21:03（北京时间），业务提交 `7ec0115` 已推送至 `main`。Worker `twonook` 从 `dbb54f3e-4131-4fb7-8bff-e57418b41825` 切换至 `44844e10-3f9b-4246-b6ce-6ec4a21ed1db`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.10"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-BZayFQmV.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（30/30）及全套 `node scripts/regression.mjs`（含 `quizFlow` 390×844 首屏高度检查）。

### v2.27.9 生产发布记录

2026-12-29 20:47（北京时间），业务提交 `04cb305` 已推送至 `main`。Worker `twonook` 从 `e78a70ba-e8b1-4eef-a3db-ec7aeb47ac18` 切换至 `dbb54f3e-4131-4fb7-8bff-e57418b41825`，启动耗时 `14 ms`，部署列表确认新版本承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.9"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-BbG9eU5r.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（30/30）及全套 `node scripts/regression.mjs`（含新增默认静音自愿加入共听与仅自己静音不打断对方 E2E 验证）。

### v2.27.8 生产发布记录

2026-12-29 18:38（北京时间），业务提交 `5305406` 已推送至 `main`。Worker `twonook` 从 `7c2e5dde-012f-4fc8-b7cc-97ad1f88a16a` 切换至 `e78a70ba-e8b1-4eef-a3db-ec7aeb47ac18`，启动耗时 `22 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.8"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-O5N6GDTC.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（30/30，含新增按氛围过滤与连局冷却单测）及全套 `node scripts/regression.mjs`。

### v2.27.7 生产发布记录

2026-12-29 17:01（北京时间），业务提交 `e784995` 已推送至 `main`。Worker `twonook` 从 `cfcbf5aa-2e69-4a41-a2df-acd9decf80b1` 切换至 `7c2e5dde-012f-4fc8-b7cc-97ad1f88a16a`，启动耗时 `15 ms`，承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动，`partner_rejoin_invite` / `partner_rejoin_approved` / `partner_rejoin_rejected` 均复用既有房内 KV 表热存储。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.7"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-DJhwU9zp.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（29/29）及全套 `node scripts/regression.mjs`（含 7 天有效期、撤销及进房前发起人同意/拒绝双路径测试）。

### v2.27.6 生产发布记录

2026-12-29 15:36（北京时间），业务提交 `4bf29f7` 已推送至 `main`。Worker `twonook` 从 `c2b4d5e6-11cf-4006-82bf-03aebf00316a` 切换至 `cfcbf5aa-2e69-4a41-a2df-acd9decf80b1`，启动耗时 `15 ms`，部署列表确认新版本承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动，`partner_rejoin_invite` 与 `last_rejoin_event` 复用既有房内 KV 表热存储。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.6"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-Cdm3SdVy.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（29/29）及全套 `node scripts/regression.mjs`（含新增 `verifyPartnerRejoinInviteFlow`）。

### v2.27.5 生产发布记录

2026-12-29 13:03（北京时间），业务提交 `39ba4b6` 已推送至 `main`。Worker `twonook` 从 `f87eb363-ed7d-4f1d-9c9d-fa2012b2b946` 切换至 `c2b4d5e6-11cf-4006-82bf-03aebf00316a`，启动耗时 `19 ms`，部署列表确认新版本承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动，`vibe_history` 直接复用既有房内 KV 表热存储。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.5"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-BAFy0URx.js`；缺失旧静态资源返回 `HTTP/2 404 + cache-control: no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（29/29）及全套 `node scripts/regression.mjs`（含新增 `verifyVibeUpgradeCeremony`）。

### v2.27.4 生产发布记录

2026-12-29 12:47（北京时间），业务提交 `c586e19` 与线上缺失资产 404 热修已推送至 `main`。Worker `twonook` 从 `c3f93e8e-eb22-4f8f-bf41-cedd4614989d` 切换至 `f87eb363-ed7d-4f1d-9c9d-fa2012b2b946`，启动耗时 `16 ms`，部署列表确认新版本承接 100% 流量。Durable Object 绑定及 `wrangler.jsonc` 迁移未改动；`assets.not_found_handling` 改为 `"none"` 并在 Worker 显式兜底，杜绝缺失旧 `/assets/*` 返回 `200 text/html` 叠加 `immutable` 缓存投毒。

双域名实测核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.4"`、`emailOtp: true`、`webPush: true`；双域名首页入口脚本均一致为 `/assets/index-RAgr7AHw.js`；`/sw.js` 已升级至 `twonook-static-v6`；缺失资源 `/assets/nonexistent-retired-test.js` 返回 `HTTP 404 + Cache-Control: no-store`；有效资源 `/assets/index-RAgr7AHw.js` 返回 `HTTP 200 text/javascript + immutable`；SPA 路由 `/admin/feedback` 返回 `HTTP 200 text/html + no-store`。发布前本地通过 `npm run build`、`npm run test:unit`（29/29）及全套 `node scripts/regression.mjs` 回归。

### v2.27.3 生产发布记录

2026-12-29 11:08（北京时间），业务提交 `387eedd`（含 `9e425c3` P0/P1 优化与 `96f0eae` P2 拆分及 BLOB 存储）已推送至 `main`。Worker `twonook` 从 `7933a363-a4ab-4e1f-b158-55450d8205e6` 切换至 `c3f93e8e-eb22-4f8f-bf41-cedd4614989d`，启动耗时 `17 ms`，部署列表确认新版本承接 100% 流量。Durable Object 类绑定及 `wrangler.jsonc` 迁移未改动（`sill_media.data_blob BLOB` 通过构造函数热迁移兼容增量生效）。

双域名只读核验通过：`https://twonook.com/api/health` 与 `https://www.twonook.com/api/health` 均返回 `version: "v2.27.3"`、`emailOtp: true`、`webPush: true`；两端首页及 `/r/*` 均返回 `Cache-Control: no-cache, no-store, must-revalidate`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Frame-Options: DENY`，入口脚本均与本地构建 `/assets/index-HcXss1a0.js` 一致。发布前本地已通过 `npm run build`、`npm run test:unit`（28/28）及完整 `node scripts/regression.mjs` 回归。

### v2.27.2 生产发布记录

2026-12-27 19:44（北京时间），业务提交 `ba5d02a` 已推送至 main。Worker `twonook` 从 `e9b98934-a845-44dd-bc40-82d7c3c2e2ba` 切换至 `7933a363-a4ab-4e1f-b158-55450d8205e6`。部署列表确认新版本承接 100% 流量。服务端业务代码、Durable Object 绑定及迁移未改动。

- 发布前通过 `npm run test:upgrade` 和 Wrangler 部署预检。构建、双端类型检查、25 项单测、升级回归及启动专项测试均通过。
- 发布后两个域名的 `/api/health` 均返回 `v2.27.2`。首页、`sw.js`、入口 `index-BjyT6UhJ.js`、样式、RoomView、JoinRoomView、React、图标、report、NookListContent 和 LandingView 共 11 个文件在两个域名上的 SHA-256 均与本地构建一致。
- 在全新 Chrome 会话中使用线上首页，设置 390×844 视口并禁用会话存储。延迟入口脚本超过 8 秒，页面显示重试按钮，放行脚本后正常打开，全程只导航一次。模拟后台预取房间组件失败后，已输入的测试昵称仍在。另以正常浏览器配置验证首次打开与 Service Worker 缓存命中后的首页加载。
- 仅核验线上公开页面与资源，未访问真实用户房间。原用户设备、微信内置浏览器和 iPhone 主屏模式仍未实机复核。详见 [启动与刷新约定](07-adrs-and-pitfalls.md#adr-19-区分等待和加载失败)。

### v2.27.1 生产发布记录

2026-12-27 19:17（北京时间），业务提交 `d705f97` 已推送至 main。Worker `twonook` 从 `037b4b68-2337-4701-ab8b-c57d8deeeeef` 切换至 `e9b98934-a845-44dd-bc40-82d7c3c2e2ba`。部署列表确认新版本承接 100% 流量，Durable Object 绑定及迁移未改动。

- 本地 `npm run test:upgrade` 已覆盖旧房、双端跨日切换、节日音乐停播和未完成回合保留。提交前再次通过构建、双端类型检查、25 项单测及 Wrangler 部署预检。
- 上线后，`twonook.com` 与 `www.twonook.com` 的 `/api/health` 均返回 `v2.27.1`。每个域名各核对 11 个文件，首页、服务工作线程、入口脚本 `index-Wjh9O9lK.js`、样式、窗台、翻牌、小猫、猜画、测验、出图和首页组件的 SHA-256 均与本地构建一致。
- 生产核验仅访问公开接口和静态资源。新年主题按北京时间在 1 月 4 日自动结束，已手动关闭装扮的角落保持关闭。详见 [节日规则](03-system-architecture.md#v2271-节日规则)。

### v2.27 生产发布记录

2026-12-27 18:37（北京时间），业务提交 `8aabbdd` 已推送至 main。Worker `twonook` 从 v2.26.5 的 `8129587d-c95f-46c8-8730-2e0de82badc5` 切换至 `037b4b68-2337-4701-ab8b-c57d8deeeeef`，部署列表确认新版本承接 100% 流量。Durable Object 绑定与迁移不变。

- 发布前通过 `npm run test:upgrade`（含构建、双端类型检查、22 项单测及升级回归）与 `npx wrangler deploy --dry-run`。
- 发布后 `twonook.com` 和 `www.twonook.com` 的 `/api/health` 均返回 `v2.27`，邮箱与推送配置均已启用。每个域名的首页、`sw.js`、`index-BrwFYnxP.js`、样式、LandingView、RoomView、SillVoiceModal、WellnessCompanionCard 与 CareCorner 共 9 个文件与本地构建的 SHA-256 一致。
- 无法确认设备归属的旧订阅需在本机重新开启。线上未发送测试邮件或推送，真机验收项及回退注意事项见 [改造与验收](18-v2.27-implementation.md)。

### v2.26.5 生产发布记录

2026-12-26 10:08（北京时间），Worker `twonook` 由 v2.26.4 的 `eec32c82-c9e1-49eb-b938-0c14b50e45f4` 切换至 `8129587d-c95f-46c8-8730-2e0de82badc5`（业务提交 `7665294`），承接 100% 流量。`wrangler.jsonc` 迁移未改动。

- 黑胶留声机新增 16 柱实时声波跳动、15s 线性进度条、黑胶旋转刻录态与手工定制试听进度条；保存后自动滚回顶部唱盘并高亮「已放到窗台留声机」提示与「刚录好」标签；窗台快捷栏升级显示「N 段 · 去听」。
- 发布前通过 `npm run build && npm run test:unit`（19/19 单测通过）；发布后核验 `https://twonook.com` 与 `https://www.twonook.com` `/api/health` 返回 `version: "v2.26.5"`，首页 HTML、入口脚本 `/assets/index-COHS8CNt.js`、`/assets/SillVoiceModal-ByqXqxIr.js`、`/assets/RoomView-CC4xcpS3.js` 与样式均与本地构建逐字节 SHA-256 一致。

### v2.26.4 生产发布记录

2026-12-26 10:01（北京时间），Worker `twonook` 由 v2.26.3 的 `be5e4db6-b7a6-4051-817c-1be43a692655` 切换至 `eec32c82-c9e1-49eb-b938-0c14b50e45f4`（业务提交 `c59a4b7`），承接 100% 流量。`wrangler.jsonc` 迁移未改动。

- 修复 iOS 17+ `navigator.audioSession.type = 'playback'` 阻塞 `getUserMedia` 麦克风录音的问题（录音时临时切为 `'play-and-record'` 并暂停背景 `<audio>`），拆分 `getUserMedia` 与 `MediaRecorder` 3 级回退并输出精确系统错误码，新增一键刷新使新权限生效按钮及 `ios_other_browser` 引导。
- 发布前通过 `npm run build && npm run test:unit`（19/19 单测通过）；发布后核验 `https://twonook.com` 与 `https://www.twonook.com` `/api/health` 返回 `version: "v2.26.4"`，首页 HTML、入口脚本 `/assets/index-Cmmo5Hyu.js`、`/assets/SillVoiceModal-ChO-pRJc.js`、`/assets/mediaPermissions-DKsuNdz_.js` 与 `/sw.js` 均与本地构建逐字节 SHA-256 一致。

### v2.26.3 生产发布记录

2026-12-26 09:50（北京时间），Worker `twonook` 由 v2.26.2 的 `cf136d08-8b06-470b-a6f5-ca14b37704cf` 切换至 `be5e4db6-b7a6-4051-817c-1be43a692655`（业务提交 `59b2d45`），承接 100% 流量。`wrangler.jsonc` 迁移未改动。

- 修复跨版切换瞬间 `vite:preloadError` 节流期内误调 `event.preventDefault()` 导致懒加载返回 `undefined`（`evaluating 'e.LandingView'`）的缺陷，并将 `reloadFreshPage`、`reloadToLatestVersion` 及错误页按钮升级为清理静态缓存 + 更新 SW + `?_r=` 穿透缓存重载。
- 发布前通过 `npm run build && npm run test:unit`（19/19 单测通过）；发布后核验 `https://twonook.com` 与 `https://www.twonook.com` `/api/health` 返回 `version: "v2.26.3"`，首页 HTML、入口脚本 `/assets/index-C3o5N14Q.js`、`/assets/LandingView-DudmfG4D.js`、样式与 `/sw.js` 均与本地构建逐字节 SHA-256 一致。

### v2.26.2 生产发布记录

2026-12-26 09:44（北京时间），Worker `twonook` 由 v2.26.1 的 `79713a05-8e18-4817-acba-30a9679f58d8` 切换至 `cf136d08-8b06-470b-a6f5-ca14b37704cf`（业务提交 `f7e5b4f`），承接 100% 流量。`wrangler.jsonc` 迁移未改动。

- 根因与修复：移除 `sw.js` v4 新增的 `navigate` 导航拦截（升至 `twonook-static-v5`，保留 Web Push）；`public/_headers` 与 `src/worker/index.ts` 对 `/`、`/r/*`、`/sw.js` 强制 `Cache-Control: no-cache, no-store, must-revalidate`；`index.html` 增加 6.5 秒启动自救看门狗与手动重连按钮（不触碰 `localStorage`）。
- 发布前通过 `npm run build && npm run test:unit`（Vite 构建 + 双端 TS 检查 + 19/19 单元测试）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","version":"v2.26.2","emailOtp":true,"webPush":true}`，`/`、`/r/smoke001`、`/sw.js` 均返回 `cache-control: no-cache, no-store, must-revalidate`，首页 HTML、入口脚本 `/assets/index-4-ZndADI.js`、样式 `/assets/index-B9QbODES.css`、`/sw.js` 与 `/manifest.webmanifest` 均与本地构建逐字节 SHA-256 一致。

### v2.26.1 生产发布记录

2026-12-26 09:34（北京时间），Worker `twonook` 由 v2.26 的 `fe651a70-e199-463b-8302-c9ef05b59efc` 切换至 `79713a05-8e18-4817-acba-30a9679f58d8`（业务提交 `495c8a1`），承接 100% 流量。`wrangler.jsonc` 迁移未改动。

- 发布前通过 `npm run build && npm run test:unit`（Vite 构建 + 双端 TS 检查 + 19/19 单元测试）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","version":"v2.26.1","emailOtp":true,"webPush":true}`，首页 HTML、入口脚本 `/assets/index-CUQc0nGv.js`、样式 `/assets/index-B9QbODES.css`、`/manifest.webmanifest` 与 `/sw.js` 均与本地构建逐字节一致。

### v2.26 生产发布记录

2026-12-26 09:29（北京时间），Worker `twonook` 由 v2.25.1 的 `c6144668-2f56-4b5c-9cc5-244c022beac0` 切换至 `fe651a70-e199-463b-8302-c9ef05b59efc`（业务提交 `c2c34d2`），承接 100% 流量。已通过 `wrangler secret put` 安全写入 `VAPID_PUBLIC_KEY` 与 `VAPID_PRIVATE_KEY`（未入库），`wrangler.jsonc` 中 `NookRoom` 迁移未改动。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 19/19 零依赖单测含 RFC 8291 `aes128gcm` 真实加密解密往返与 RFC 8292 VAPID ES256 验签 + 全量 38 项浏览器端到端回归含 Web Push 订阅/退订鉴权与 403 防护）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":true,"webPush":true}`，`/api/push/config` 返回 `enabled: true`（87 字符 P-256 公钥），首页 HTML、入口脚本 `/assets/index-JXKl2uN6.js`、样式 `/assets/index-WxwtKAMn.css`、`/manifest.webmanifest`、`/sw.js`（v4）、`/apple-touch-icon.png`、`/icon-192.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.25.1 生产发布记录

2026-12-26 09:06（北京时间），Worker `twonook` 由 v2.25 的 `913e251f-752d-4a4f-9c18-cc3a3315d3b4` 切换至 `c6144668-2f56-4b5c-9cc5-244c022beac0`（业务提交 `13ecfd2`），承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，纯前端体验增强。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 17/17 零依赖单测含 `mediaPermissions` + 全量 38 项浏览器端到端回归）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":true}`，首页 HTML、入口脚本 `/assets/index-CxRfUqDr.js`、样式 `/assets/index-DVa8kbMb.css`、`/manifest.webmanifest`、`/sw.js`、`/apple-touch-icon.png`、`/icon-192.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.25 生产发布记录

2026-12-26 08:53（北京时间），Worker `twonook` 由 v2.24 的 `92dfd8f6-7d8a-4d22-a64e-dfffe2b5c59c` 切换至 `913e251f-752d-4a4f-9c18-cc3a3315d3b4`（业务提交 `66939c2`），承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，构造函数零停机热迁移新增 `sill_media` 表，保留全部既有房间与历史数据。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 16/16 项零依赖单测 + 全套 38 项 Playwright/Wrangler 浏览器回归，含新增 `verifyV225DeepPresence` 覆盖黑胶留声机与此刻窗外实景照 `X-Seat-Token` 严格鉴权与 403 拦截、雨夜雾窗指尖同步、今晚交换一件小事服务端脱敏与双锁揭晓及 `390×844` 零横向溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":true}`，首页 HTML、入口脚本 `/assets/index-CcbXsCre.js`、样式 `/assets/index-g_a_-bnE.css`、`/manifest.webmanifest`、`/sw.js`、`/apple-touch-icon.png`、`/icon-192.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.24 生产发布记录

2026-12-25 10:57（北京时间），Worker `twonook` 发布生产版本 `92dfd8f6-7d8a-4d22-a64e-dfffe2b5c59c`（业务提交 `5fb22a5`），承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，保留全部现有房间、老功能数据与后端协议。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 15/15 项零依赖单测 + 全量 37 项 Playwright/Wrangler 浏览器回归，含黄金 3-Tab 架构、窗台内嵌专注钟、首页 4 核心氛围与单人摸猫/放烟花试玩预览、走廊隐藏及情侣 36 问/老数据礼物清单自动显形）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":true}`，首页 HTML、入口脚本 `/assets/index-BhfhDw_E.js`、样式 `/assets/index-B19mx3p2.css`、`/manifest.webmanifest`、`/sw.js`、`/apple-touch-icon.png`、`/icon-192.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.22 生产发布记录

2026-12-24 08:43:00（北京时间），Worker `twonook` 由 v2.21 的 `e4638101-a54e-4348-ba3a-67cf7bb20571` 切换至 `6cf86d52-7b8f-4f57-8b3d-098c1e76ca86`。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，保留全部现有房间、书信与历史数据。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 13/13 项零依赖单测 + 全套 37 项 Playwright/Wrangler 回归，含新增 `verifyLetterCorrespondenceReply` 覆盖即刻寄信、390×844 手机端回信 UI、来回提醒切换、慢递回信服务端脱敏、权限撤回与未拆封拦截）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":true}`，首页入口脚本 `/assets/index-DM4-tZkO.js`、样式 `/assets/index-BoJ8TCQt.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.21 生产发布记录

2026-12-23 19:51:10（北京时间），Worker `twonook` 由 v2.20 的 `04d6415f-f124-4ab5-9a86-3c185f56d0dd` 切换至 `e4638101-a54e-4348-ba3a-67cf7bb20571`（业务提交 `7ee402e`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，新增 `__key_email_<hash>` 索引与一次性 OTP 哈希复用既有 DO 存储，保留全部现有房间与历史个人钥匙/角落簿。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 12/12 项零依赖单测 + 全套 36 项 Playwright/Wrangler 回归，含新增 `verifyV221EmailOtpAndKidPassphrase` 覆盖邮箱 6 位验证码绑定/脱敏/防重放/5 次连错锁定/换机恢复，以及小朋友一键 3 词治愈暗号与 `390×844` 零横向溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 {"ok":true,"service":"twonook","emailOtp":false}`（待通过 `npx wrangler secret put RESEND_API_KEY` 激活后自动变为 `true`），首页入口脚本 `/assets/index-Dj-2MNxA.js`、样式 `/assets/index-B4gi_ZvR.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.20 生产发布记录

2026-12-23 19:07:00（北京时间），Worker `twonook` 由 v2.19 的 `f011b48e-c2f6-4162-981e-28d33c4a1433` 切换至 `04d6415f-f124-4ab5-9a86-3c185f56d0dd`（业务提交 `a95a413`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，秘密礼物清单、纪念日、见面交换仪式与 36 问状态均复用既有 `kv` 表热读写，保留全部现有房间与本地座位。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 12/12 项零依赖单测 + 全套 35 项 Playwright/Wrangler 回归，含新增 `verifyV220GiftsLove36Milestones` 覆盖服务端秘密礼物/36 问严格盲答脱敏、小事清单盲抽 1 份礼物、双人见面揭晓交换、全屏烟花画布尺寸及 `390×844` 零横向溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 ok`，首页入口脚本 `/assets/index-BQ1rAnH2.js`、样式 `/assets/index-DLQQZCin.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.19 生产发布记录

2026-12-23 18:10:48（北京时间），Worker `twonook` 由 v2.18 的 `57412e83-093e-49b6-a70c-6b66db04a54f` 切换至 `f011b48e-c2f6-4162-981e-28d33c4a1433`（业务提交 `fa384ca`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，新增统计表与列均由构造函数热迁移兼容创建，保留全部现有房间与本地座位。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 10/10 项零依赖单测 + 全套 34 项 Playwright/Wrangler 回归，含新增 `verifyV219MetricsAndRetention` 覆盖独立房间·日功能去重、分氛围统计、忙碌态小纸船轻喊与 `390×844` 慢递信 `.ics` 日历按钮零溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 ok`，首页入口脚本 `/assets/index-Db2W7ipO.js`、样式 `/assets/index-C2CLaLOO.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.18 生产发布记录

2026-12-23 16:47:13（北京时间），Worker `twonook` 由 v2.17 的 `ba5984d4-5878-457e-98ce-354f174dc641` 切换至 `57412e83-093e-49b6-a70c-6b66db04a54f`（业务提交 `439b126`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，保留全部现有房间与本地座位。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 9/9 项零依赖单测 + 全套 Playwright/Wrangler 回归，含新增 `verifyHonestPresenceAndFamily` 覆盖亲子氛围默认 5 连测、`active ↔ idle` 实时切换与 `rev` 更新、并肩小身影点击及 `390×844` 零溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 ok`，首页入口脚本 `/assets/index-BLcVTSlP.js`、样式 `/assets/index-Dxc-5Ees.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.17 生产发布记录

2026-12-23 16:03:07（北京时间），Worker `twonook` 由 v2.16.1 的 `6f4a5836-c922-4408-81e4-95943cab066d` 切换至 `ba5984d4-5878-457e-98ce-354f174dc641`（业务提交 `e40f513`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，保留全部现有房间与本地座位。

- 发布前通过 `npm test`（Vite 构建 + 双端 TypeScript 检查 + 7 项零依赖单测 + 全套 Playwright/Wrangler 回归，含新增 `verifySkySillPresence` 覆盖小纸船、窗景星光回响与 5 音风铃 `390×844` 零溢出）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 ok`，首页入口脚本 `/assets/index-DCBskmhw.js`、样式 `/assets/index-Dxc-5Ees.css`、`/sw.js`、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 共 7 项资源均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.16.1 生产发布记录

2026-12-23 14:30:40（北京时间），Worker `twonook` 由 v2.16 的 `0fb1a6b4-d550-489f-b42b-f2d99f91eafd` 切换至 `6f4a5836-c922-4408-81e4-95943cab066d`（业务提交 `9d0e404`）。Cloudflare 确认新版本承接 100% 流量。`wrangler.jsonc` 中 `NookRoom` 迁移未改动，保留全部现有房间与本地座位。

- 发布前通过 `npm run build`、`npm run test:unit`（7 项零依赖单测）与 `npm run test:upgrade`（32 项含真实 v2.10 SQLite 升级、加速 6 秒关房清理、`join` 4 位口令限流与 PNG PWA 图标检查）。
- 发布后核验 `https://twonook.com` 与 `https://www.twonook.com`：`/api/health` 均返回 `200 ok`，首页入口脚本 `/assets/index-C7jN3A3Y.js`、`/sw.js`（`twonook-static-v3`）、`/manifest.webmanifest`、`/apple-touch-icon.png`、`/icon-192.png`、`/icon-512.png` 均与本地 `dist/client/` 逐字节 SHA-256 一致；两域名空请求 `POST /api/vault/restore-alias` 均返回 `400`（无跨域 301 重定向）。
- 生产环境未对真实房间或用户凭据执行写入、关房或改密操作。

### v2.15.2 发布核对

上次核对的生产版本为 v2.15.1，2026-12-17 16:15:57（北京时间）部署，版本 ID 为 `a6f864c4-4c0a-417e-b640-ea95f3b8fd36`。新版本沿用现有 Durable Object 与迁移，索引按房间初始化。

1. 运行 `npm run test:upgrade`。检查 v2.10 原库、关房失败保留凭证、结束页停留时到期、跨页增删、重复提交和回访日期边界。
2. 核对 Git 提交和远端 main。发布后分别检查 Cloudflare 流量、两个域名的入口资源、更新日志版本以及健康检查。
3. 生产环境不对真实角落执行关房、改密或清理演练。不要回退到允许无证明签发座位的逻辑。
4. 等待旧任务自修复时，房间按需唤醒。此次没有遍历全部存量房间或批量操作用户数据。

### v2.13.2 生产发布记录

2026-12-17 12:54:07（北京时间），Worker `twonook` 由 `a792d82c-d946-4d99-b9c6-4c90e6be198d` 切换至 `051f9e3c-3ef0-4db3-b4dc-e1254115976b`，部署编号 `2a21f351-5b83-4f44-b830-bdb5814694c7`。Cloudflare 确认新版本承接 100% 流量。NookRoom 迁移未改动。

- 已通过 `npm run test:upgrade`、构建、双端类型检查和 Worker 打包预检。测试详情见[统一找回与改密](10-personal-key-plan.md)。
- 主域及 www 健康检查通过，入口资源 `/assets/index-B5jy5ulJ.js` 与本地构建逐字节一致。生产改密接口拒绝空请求。请从 [TwoNook 主域](https://twonook.com/) 使用找回功能。
- 使用生产前端及浏览器内模拟的旧簿响应，在中英文移动视口检查数字密码识别、预览和单独改密。未使用实际用户凭据。测试拦截了 Cloudflare 性能上报，业务请求单独计数。
- 如回退至 v2.13.1，旧数字密码仍通过旧簿入口找回。已修改的密码不会因版本回退而复原。

### v2.13.1 生产发布记录

2026-12-17 12:40:13（北京时间），Worker `twonook` 从 `05fd2436-6291-4d01-9f73-966168137e96` 切换到 `a792d82c-d946-4d99-b9c6-4c90e6be198d`，部署编号 `1fe92f28-63c4-4222-9ccc-202637e54158`。Cloudflare 确认承接 100% 流量。Wrangler 迁移未变化，无需批量改写数据。

- 本地升级回归、Vite 构建、双端类型检查及 Worker 预检通过。测试详情见[旧簿验收](10-personal-key-plan.md)。
- 主域与 www 的健康检查通过。首页入口 `/assets/index-BHg9RSnI.js` 与本地构建逐字节一致，页面显示 v2.13.1。
- Chrome 移动视口核对中英文找回、旧簿和单房入口。加载生产页面，在浏览器内模拟房间与旧簿响应，验证自动检查、重试及折叠的应急入口。未使用任何真实用户身份。真实旧簿需等待原设备连接后同步。
- 若回滚到 v2.13，个人密码与分设备授权仍可使用，旧簿缺少本次补齐能力。勿回滚到不支持个人密码的版本。

### v2.13 生产发布记录

2026-12-17 12:24:16（北京时间），Worker `twonook` 由 v2.12 的 `92a92f0d-7001-4012-922b-eda2dd6d61c1` 更新到 `05fd2436-6291-4d01-9f73-966168137e96`，部署编号 `080e020f-58ab-464b-9010-c395d215fb60`。Cloudflare 确认新版本承接 100% 流量。NookRoom 迁移配置未变。

- 通过本地升级回归，发布时再次完成 Vite 构建、Web 与 Worker 类型检查、Wrangler 打包预检。
- 主域名和 www 健康检查通过，首页入口 `/assets/index-CmSlPyyu.js` 与本地构建逐字节一致。
- Chrome 移动视口验证中英文找回表单、中文单房入口、可选恢复方式和旧版角落簿入口。空凭据被密码接口拒绝。生产检查未创建身份、未使用真实用户凭据、未进房。跨设备恢复在隔离环境完成验证。
- 如需回退，保留密码找回入口及 Worker 新接口。详见[个人密码方案](10-personal-key-plan.md)。

### v2.12 生产发布记录

2026-12-17 11:58:27（北京时间），Worker `twonook` 由 v2.11.1 的 `be4544fd-b448-4678-b99e-628c5c747fda` 更新到 `92a92f0d-7001-4012-922b-eda2dd6d61c1`，部署编号 `116a5527-c647-4a1f-a88e-1b0159e8f971`。Cloudflare 确认新版本承接 100% 流量。NookRoom 迁移配置未变。

- 隔离环境升级回归已通过。发布时重新完成 Vite 构建及 Web、Worker 类型检查。
- 主域名与 www 的健康检查通过，首页入口 `/assets/index-Bazk0HGc.js` 与本地构建逐字节一致。
- Chrome 390×844 视口核验了线上版本、个人钥匙、旧专属名及 8 位恢复码入口。通行密钥接口返回 twonook.com 的临时挑战并要求用户验证。未使用生产用户凭据，未进房或提交真实座位数据。
- 真机系统验证、扫码和长按保存尚未实测。若需回滚，保留新版分设备凭据验证能力。

### v2.11.1 生产发布记录

2026-12-17 11:01:45（北京时间），Cloudflare Worker `twonook` 已从 v2.11 切换到 `be4544fd-b448-4678-b99e-628c5c747fda`，部署编号 `fc417734-fd7a-454f-bf68-c5180fd1fbca`。Cloudflare 确认新版本承接 100% 流量。Worker 打包代码与 v2.11 一致，数据库迁移配置保持原样。

主域名与 www 健康检查通过，线上首页入口脚本与本地构建逐字节一致。Chrome 390×844 视口验证了 v2.11.1 版本号、首页「找回角落」及云端角落簿预览入口。验证未向线上房间提交数据，微信真机保存仍需实测。

### v2.11 生产发布记录

2026-12-17 10:44:46（北京时间），Cloudflare Worker `twonook` 已从 `b33fd2ce-717f-4a39-9359-96b2527093f0` 切换到 `111d578e-902e-4bf7-9452-b3bf58ddeedf`，部署编号 `98ff8fe8-b0bf-4964-9bb7-b66e5ef8e7a8`。Cloudflare 确认新版本承接 100% 流量。主域名和 www 的健康检查、首页入口脚本与构建产物比对通过。Chrome 移动端视口显示 v2.11，未发现页面脚本错误。

**与原计划的差异**　旧版提醒补丁仅在本地演练，线上没有提醒过渡期。优先关注旧设备无法回座的反馈。个人座位码和有效的新备份均缺失时，无法仅凭旧成员编号验证身份。

### v2.11 升级前的专项检查（原计划）

1. 在 v2.10 基线 a22c68a 的单独副本应用[保存提醒补丁](../scripts/v2.10-seat-notice.patch)。只适用于旧版，不能应用到 v2.11。先在旧版引导两人分别打开角落设置保存自己的 4 位座位码。个人座位码与共享房间口令用途不同。旧链接、旧备份和本机成员编号都可能缺少新凭据。未保存个人座位码的旧用户可能无法回座。原计划在完成线上过渡后全量发布。
2. 在隔离环境准备旧版房间、受口令保护的房间、旧版备份和休眠中的旧连接。切换后核对本人回座、新旧设备、云端重新备份、旧连接失效及历史内容不变。有用户无法安全迁移时先保留旧版过渡期。
3. 本地使用 Node 22、Chrome 和 `npm ci`，运行 `npm test`。可用 `CHROME_PATH` 指定 Chromium 可执行文件。运行 `npm run test:upgrade` 将额外从本地 Git 导出旧版，应用提醒补丁并构建，在临时目录用旧版写入带口令的房间、纸条和角落簿，再用候选版本验证同一份数据。需保留基线 Git 对象和 tar。
4. 前后端配套发布。若有异常，暂停切换并保留数据，优先修复兼容问题。回退包也需保留独立凭据校验，禁止回到仅凭公开编号认证的逻辑。保持 `wrangler.jsonc` 的 migrations 原样。

### 常规流程

每次代码改动上线前，建议严格按以下 4 步执行：

1. **构建与双端类型门禁**（强制零报错）：
   ```bash
   npm run build
   # 依次运行：vite build && tsc -p tsconfig.web.json --noEmit && tsc -p tsconfig.worker.json --noEmit
   ```
2. **关键能力验证**：
   - 如改动音轨：运行 PCM 合成脚本核对无 `NaN`、峰值 `< 0.90` 零削波、RMS 约 `0.17–0.22`；
   - 如改动房间交互/布局：用 `390×844`（手机竖屏）与 `1280×800`（桌面）检查无遮挡、无横向滚动条、输入框保持 `16px`。
3. **更新交接文档与提交 Git**：
   - 重要里程碑同步记录到 [docs/00-handoff-context.md](00-handoff-context.md)；
   - 提交代码：`git add -A && git commit -m "..." && git push origin main`。
4. **发布与线上探活**：
   ```bash
   # 在 macOS 或开启系统代理环境下，建议强制 IPv4 优先避免 OAuth Token 刷新时报 ECONNRESET
   NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler deploy
   ```
   部署完成后记录终端输出的 `Current Version ID`，并验证线上接口：
   ```bash
   # 如本机开启系统代理偶尔报 TLS 35，可加 --noproxy '*' 直连探测
   curl -s --noproxy '*' https://twonook.com/api/health
   # 预期返回：{"ok":true,"service":"twonook"}
   ```

---

## 4. 线上运维与数据管理

### 4.1 重新发布代码会丢失用户房间数据吗？
**不会。**
- 所有房间、成员、盲答历史、涂鸦纸条墙、留言条、慢递信、走廊窗台与用户反馈全部持久化在 Cloudflare Durable Objects 的内置 SQLite 存储中；
- 执行 `npx wrangler deploy` 只会更新 Worker 脚本与前端静态资源，**只要不修改 `wrangler.jsonc` 中的 `migrations` 删除 `NookRoom` 类，已有房间数据 100% 保留**；
- 唯一需要注意：微信内置浏览器、手机 Safari、PC 浏览器各自的 `localStorage` 互不共享，所以本地「我的角落」历史列表与当前登录座位按设备/浏览器独立保存；跨设备回到同一房间时，点开房内「找回我的座位」，输入个人座位码或恢复有效的角落簿。新链接 `#reclaim=verify` 和旧链接均只打开验证入口。

### 4.2 数据生命周期与存储控制
- **双人房间**：任何交互都会刷新 90 天过期 Alarm；超过 **90 天完全静默** 的房间会自动清理 SQLite 存储，避免冷数据无限堆积；
- 个人钥匙、旧角落簿与专属名索引各自闲置 180 天后清理。个人钥匙最多关联 100 个座位，旧角落簿最多保存 30 个房间，房间最多保存 36 份五连测战报。
- **亮灯走廊**：单条窗台最长存活 **24 小时**，被偶遇推门后立即删除，走廊同时展示上限 **24 扇**；
- **高频列表上限**：涂鸦纸条墙与角落留言条均自动保留最近 **12 条**，防止单房体积膨胀。

### 4.3 查看与管理用户反馈
1. 打开 `https://twonook.com/admin/feedback`；
2. 输入通过 `wrangler secret put FEEDBACK_ADMIN_KEY` 配置的密钥；
3. 支持按分类（功能建议 / 问题反馈 / 体验夸夸）筛选、查看用户自动附带的设备环境（如 `iOS · 微信`、`macOS · Chrome`）并归档删除已处理条目。

### 4.4 成本与容量参考（Cloudflare Workers Free / Paid）
- 静态 SPA 与字体由 Cloudflare Assets 边缘托管，零额外流量费；
- 音轨与拍立得纯前端生成，零服务端算力与 R2 存储费；
- 单对用户独占一个 DO，支持 WebSocket Hibernation 休眠计费；初期日活数千内可运行在极低/近零固定成本下，增长后平滑升级 Workers Paid（$5/月起步）即可支撑数万并发房间。

---

## 5. 常见问题排障速查

| 现象 | 原因 | 解决方法 |
| :--- | :--- | :--- |
| 微信内打不开或样式异常 | 多为国内网络波动、旧缓存或微信拦截非标准 HTTPS | 确认访问正式主域 `https://twonook.com`（Cloudflare 全球 Anycast），微信内已内置 HTTP/2 实时容灾通道，无需依赖 `wss://` 即可同步 |
| 微信内点击「保存图片」无反应 | 微信 WebView 屏蔽 `<a download>` | 已自动识别微信 UA 隐藏下载按钮，直接**长按拍立得图片 → 保存到手机**即可 |
| 手机锁屏后白噪音突然中断 | 旧版纯 Web Audio API 切后台即被系统挂起 | `v1.9` 起已切换为 WAV Blob + 持久化 `<audio>` + `MediaSession`；请确认手机未开启物理静音开关，并在页面内主动点按播放触发首次手势唤醒 |
| 同一房间 PC 与手机显示在线状态不一致 | 曾在不同标签页登录了不同成员，旧标签页覆盖本地座位 | 在房间右上角「设置 → 切换 / 重选座位」一键切回本人名字；`v1.8` 起已支持跨标签页 `storage` 实时对齐 |
| 终端执行 `git push` 报错 `failed to get: -25308` | 非交互终端无法解锁 macOS 钥匙串里的 GitHub 凭据 | 在你自己的本机 Terminal 中直接运行 `git push origin main`，或在弹窗输入钥匙串密码即可 |
| `wrangler deploy` 受代理或 IPv6 影响报 `ECONNRESET` | 本地代理或 IPv6 TLS 握手中断 `dash.cloudflare.com/oauth2/token` | 执行 `NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler deploy` 即可稳定发布 |
| 发布新版后用户浏览器仍缓存旧资源 | 静态 `/assets/*` 带内容哈希与 `immutable`，而 `index.html` 不缓存 | `public/sw.js` 仅缓存带哈希的 `/assets/*` 与图标，绝不缓存 HTML 或 `/api/*`，刷新页面即可立即生效 |
| 需要回滚到上一个线上版本 | 新版本出现意外问题 | 执行 `npx wrangler deployments list` 查看历史 Version ID，再运行 `npx wrangler rollback` 秒级回滚 |

### v2.12 本地发布准备

- 先执行 `npm run test:upgrade` 和 `npx wrangler deploy --dry-run`。本地访问使用 `http://localhost:8787`，开发脚本禁用 Wrangler 根据线上路由推断本地域名。Vite 代理保留浏览器 Host，避免通行密钥绑定错误来源。
- 生产入口继续使用 https://twonook.com 。通行密钥要求使用正确的站点来源。本机虚拟验证器结果无法覆盖 iOS、Android 和微信内置浏览器，真机需验证系统取消后改用卡片、扫码预览与长按保存。
- 若需停止新用户开通，可回退前端入口，保留新版 Worker 对分设备座位及新身份的处理。切勿清空 SQLite、修改 NookRoom 迁移或复制真实恢复码到工单。
- 本地验证详情见[个人钥匙验收](10-personal-key-plan.md)。

## v2.13 发布前检查

沿用 `NOOK_ROOMS` 与 `NookRoom`，无需新绑定、迁移或改写旧数据。运行 `npm run test:upgrade` 和 `npx wrangler deploy --dry-run`，再按常规流程发布。请勿用真实用户的专属名、个人密码、设备会话或卡片做冒烟测试。

发布后检查首页双语找回、旧版入口及静态资源版本。若回退界面，应保留支持个人密码的 Worker 和对应找回入口，确保仅设置了密码的用户仍可登录。v2.12 旧版 Worker 缺少新密码接口。


### v2.15.2 生产发布记录

2026-12-18，北京时间 21:53 发布。业务提交为 `000f5e9`，Cloudflare 版本为 `b3ddd71c-b66d-4578-992d-7078bf3e1fe4`。主域名和 www 的健康接口及入口脚本与本地构建比对通过。构建和完整升级回归已通过，现有 Durable Object 迁移未改动。


### v2.15.2 找回状态补丁

2026-12-18 23:12（北京时间）发布找回状态修正，业务提交为 `c2e0372`。Cloudflare 版本为 `8e56530c-2ca3-48c0-a9f7-8cb950ea320d`，承接 100% 流量。两个域名健康检查和入口构建文件比对通过。补丁保留 v2.15.2 版本号，数据库迁移未变化。

### v2.16 生产发布记录

2026-12-23，北京时间 13:10 发布，业务提交为 `1d8604e`。Cloudflare 版本为 `0fb1a6b4-d550-489f-b42b-f2d99f91eafd`，承接 100% 流量。主域名与 www 的健康检查、入口文件比对通过。构建及完整升级回归已通过，既有 Wrangler 迁移未变化。新功能见[每日陪伴与和好角落](15-shared-rituals.md)。
