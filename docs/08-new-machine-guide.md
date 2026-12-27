# TwoNook 换机冷启动指南 & 与 AI 纯文档协作模板

## v2.27 验收入口

使用 Node 22 和 Chrome 执行 `npm run test:upgrade`。脚本只给临时 Worker 副本插入模拟时钟，检查 10 分钟静置快照、专注结束、慢递信到期和跨日更新，生产 Worker 不接受测试时钟。当前交接及真机清单见 [改造验收](18-v2.27-implementation.md)。

> 适用版本为 `v2.15.2`｜最后更新 2026-12-18
> 换一台全新电脑后，无需翻找任何历史聊天记录，按本指南 **5 分钟即可拉起完整开发与发布环境**，并直接用文档与新窗口 AI 无缝继续迭代。

---

## 1. 外部账号与非敏感资产清单

> **安全原则**：本清单仅记录非敏感标识；**严禁**将任何密码、API Token 或 `FEEDBACK_ADMIN_KEY` 明文写入 Git 仓库（请统一存放在你的 1Password / 密码管理器中）。

| 资产 | 值 / 入口 | 说明 |
| :--- | :--- | :--- |
| **GitHub 仓库** | `https://github.com/pikecode/twonook.git`（主分支 `main`） | 源码与全套文档唯一真源 |
| **正式域名** | `https://twonook.com` / `https://www.twonook.com` | Cloudflare DNS + Workers Custom Domain |
| **Cloudflare Account ID** | `70335435a41779c443ec5af4ac20c2da` | Workers + Durable Objects 宿主账号 |
| **Worker 名称** | `twonook`（配置在 [wrangler.jsonc](../wrangler.jsonc)） | 单仓一体化静态资源 + 边缘后端 |
| **管理后台入口** | `https://twonook.com/admin/feedback` | 使用 Cloudflare Secret `FEEDBACK_ADMIN_KEY` 登录查看意见 |
| **本地 Secret 模板** | [.dev.vars.example](../.dev.vars.example) | 换机后复制为 `.dev.vars` 并填入本地测试密钥 |

---

## 2. 新电脑 5 分钟冷启动步骤

```bash
# 1. 确认已安装 Node.js >= 20 与 Git
node -v && git --version

# 2. 克隆代码仓库
git clone https://github.com/pikecode/twonook.git
cd twonook

# 3. 安装依赖（国内网络推荐 npmmirror）
npm install --registry=https://registry.npmmirror.com --no-audit --no-fund

# 4. 创建本地开发环境变量（仅本地调试 /admin/feedback 用，不会被 Git 提交）
cp .dev.vars.example .dev.vars
# 按需编辑 .dev.vars 填入你自定义的本地测试口令

# 5. 登录 Cloudflare（浏览器授权，用于部署线上）
npx wrangler login
npx wrangler whoami   # 核对 Account ID 为 70335435a41779c443ec5af4ac20c2da

# 6. 验证构建与本地启动
npm run build         # 必须零报错
npm run dev           # 打开 http://localhost:5173 即可双窗口联调
```

> **若换机后忘记线上的 `FEEDBACK_ADMIN_KEY`**：随时执行 `npx wrangler secret put FEEDBACK_ADMIN_KEY` 重置一个新密钥即可，不影响线上任何房间和历史反馈数据。

---

### 换机后验证候选版本

安装 Node 22 与 Chrome，运行 `npm ci` 和 `npm test`。使用其他 Chromium 时可设置 `CHROME_PATH`。脚本启用临时 Wrangler 存储和独立 Chrome 会话，结束时清理。需要截图时先创建目录并设置 `TWONOOK_SHOTS=.impeccable`。所有测试均使用合成房间，请勿把真实座位码写入脚本。

## 3. 只用文档与新窗口 AI 沟通的黄金模板

换新电脑后打开一个新的 AI 编程会话，**直接复制以下对应模板发给 AI**，AI 会自动按正确顺序读完项目文档并继承全部产品原则与防坑红线：

### 模板 A：首次恢复上下文 / 新开功能开发
```text
请先按顺序阅读 AGENTS.md、docs/00-handoff-context.md、docs/03-system-architecture.md 和 docs/07-adrs-and-pitfalls.md。
如涉及前端视觉或扩展功能，再阅读 docs/06-design-system.md 与 docs/05-extension-and-roadmap.md。

确认上下文后，请帮我实现以下新需求：
【在这里写你的需求描述】

要求：
1. 严格遵守 AGENTS.md 中的反 KPI、零下载、全关系友好、移动端优先和防踩坑红线；
2. 改动完成后执行 npm run build 确保构建和双端类型检查零报错，并在 390×844 移动端下验证效果；
3. 完成后同步更新 docs/00-handoff-context.md，提交本地 Git 并用 npx wrangler deploy 发布上线。
```

### 模板 B：新增节日特别版（如春节 / 七夕 / 中秋 / 跨年）
```text
请先阅读 AGENTS.md、docs/05-extension-and-roadmap.md（第 1.1、1.2、1.3 节）和 docs/06-design-system.md（第 3 节窗台 SVG 坐标系）。
参考 v1.10 圣诞特别版的实现，为 TwoNook 新增一个【春节 / 中秋 / 七夕】特别版：
- 窗台装扮：【描述想要的节日手绘小物】
- 节日音乐：【描述想要的八音盒/氛围音轨，保持锁屏保活与叠音】
- 节日题库：【10–12 道双语盲答题主题】
完成后跑 npm run build、验证 PCM 声学无削波、手机 390×844 截图验收、更新 docs/00-handoff-context.md 并部署上线。
```

### 模板 C：排查线上 Bug
```text
请先阅读 AGENTS.md、docs/03-system-architecture.md、docs/04-deployment-and-ops.md 和 docs/07-adrs-and-pitfalls.md。
我在线上 https://twonook.com 遇到如下问题：
- 使用设备与浏览器：【例如 iOS 微信 / iOS Safari / PC Chrome】
- 复现步骤与现象：【描述具体现象或贴截图】
请先定位根因，确认不破坏双通道容灾、锁屏保活与多标签页座位同步后修复，跑通 npm run build 并部署验证。
```

### 模板 D：只做一次发布 / 回滚 / 文档同步
```text
请先阅读 docs/04-deployment-and-ops.md 第 3 节。
请帮我检查当前改动，执行 npm run build 门禁、更新 docs/00-handoff-context.md、提交 Git 并部署到 https://twonook.com，最后探测 /api/health 确认线上正常。
```

---

## 4. 换机前的唯一动作提醒（当前旧电脑）

在离开当前电脑前，只需在本机终端运行一次：
```bash
git status
git push origin main
```
确认终端显示 `Everything up-to-date`（把最新代码与完整文档全部推上 GitHub），之后在任何新电脑上 `git clone` 都是 100% 完整的最新状态。
> **部署小贴士**：在新 macOS 电脑上如果开启系统代理导致 `npx wrangler deploy` 报 `ECONNRESET`，加上 `NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler deploy` 即可稳定发布。

## 个人钥匙验证

使用 Node.js 22、项目锁文件和 Chrome。运行 `npm run test:upgrade` 可在独立临时目录完成 v2.10 旧库升级，并通过 Chrome 虚拟验证器检查 v2.12 多设备找回。启动本地页面时使用 localhost。同一台机器上的开发环境和正式站使用不同的通行密钥。

v2.13 的同一套测试还覆盖个人密码设置、旧身份补设、修改密码、错误限流、跨设备找回、冲突保护与中断恢复。测试使用本地临时密钥和房间。不要将真实用户凭据写入测试数据、截图或日志。

v2.13.1 在 `scripts/regression.mjs` 中加入 `verifyLegacyRepair`。它用独立浏览器和 11 个临时角落检查旧簿自动补齐、空凭证升级保护、网络重试与密码回座。使用 `TWONOOK_SHOTS=.impeccable npm run test:upgrade` 可在本地查看测试界面。截图可能包含临时恢复码，禁止提交。

v2.13.2 的 `unifiedRecovery` 回归使用隔离的旧簿和临时凭据。测试覆盖主入口分流、取消合并、修改前后凭据、原座位和失败限流。线上冒烟验证使用浏览器内模拟响应检查改密表单，禁止向真实用户的旧簿发送测试改密请求。

## v2.15.2 本地验收

使用 Node.js 22.18 或更新的 Node 22 版本及本机 Chrome，运行 `npm run test:upgrade`。脚本导入共享时间规则，并在临时目录构建 v2.10 和隔离的六秒清理副本。副本只连接本机，结束后清理。不要修改正式七天常量。桌面及移动端均检查关房错误提示与座位保留。

## v2.16 每日陪伴验收

`scripts/regression.mjs` 的 `sharedRituals` 检查开签邀请、猜画答案在揭晓前对猜方隐藏、主动揭晓不计成功、猜中只归档一次且保留画笔、60 分钟与三小时上限、和好流程同意与先欣赏后提期望、暂停保留开心片段。共享 reducer 检查去重和跨天时长。浏览器覆盖中文手机和英文窄屏。
