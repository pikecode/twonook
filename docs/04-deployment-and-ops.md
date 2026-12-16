# TwoNook 本地开发、发布上线与运维手册

> 适用版本：`v2.9.3`（`https://twonook.com`）｜最后更新：2026-12-16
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

### 2.3 配置线上 Secret（意见收件箱密钥）
```bash
npx wrangler secret put FEEDBACK_ADMIN_KEY
```
输入高强度随机口令即可生效，用于登录 `https://twonook.com/admin/feedback` 查看用户反馈。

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
- 唯一需要注意：微信内置浏览器、手机 Safari、PC 浏览器各自的 `localStorage` 互不共享，所以本地「我的角落」历史列表与当前登录座位按设备/浏览器独立保存；跨设备回到同一房间时，点开房内「找回我的座位」或使用设置页里的专属回归链接（`?reclaim=`）即可无损同步。

### 4.2 数据生命周期与存储控制
- **双人房间**：任何交互都会刷新 90 天过期 Alarm；超过 **90 天完全静默** 的房间会自动清理 SQLite 存储，避免冷数据无限堆积；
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
