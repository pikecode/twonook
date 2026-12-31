# TwoNook 系统扩展开发指南与演进路线图

> 适用版本为 `v2.15.2`｜最后更新 2026-12-18
> 本文档提供**拿来就能改**的模块化扩展手册（Cookbook），并规划后续产品与技术演进方向。任何新功能扩展都必须遵守 [AGENTS.md](../AGENTS.md) 中的核心红线（反 KPI、零下载门槛、全关系友好、移动端优先）。

---

## 1. 高频功能扩展手册（Cookbook）

得益于 `src/shared/` 共享契约 + 单仓 TypeScript 严格校验，新增内容类或互动类功能通常只需改动 3–5 个文件，编译器会自动提示所有需要同步补全的开关分支。

### 1.1 新增一条环境白噪音或节日音乐（如「海浪」「夏日蝉鸣」「新年烟火」）

1. **类型注册**：在 [src/shared/protocol.ts](../src/shared/protocol.ts) 的 `SoundTrackId` 联合类型中增加新 ID（如 `'ocean'`）。
2. **双语元数据**：在 [src/shared/i18n.ts](../src/shared/i18n.ts) 的 `SOUND_TRACKS` 数组追加名称与中英文简介。
3. **后端白名单**：在 [src/worker/NookRoom.ts](../src/worker/NookRoom.ts) 的 `VALID_TRACKS` 集合中加入新 ID。
4. **PCM 合成器**：在 [src/web/lib/audioEngine.ts](../src/web/lib/audioEngine.ts) 中：
   - 新增 `synthXxxPcm(): StereoPcm`（16 秒 32kHz 立体声，建议 RMS 归一化至 `0.18–0.21`、峰值 `<= 0.85`、首尾 0.35s 交叉淡化实现无缝循环）；
   - 在 `generateTrackPcm()` 与 `TRACK_LABELS_ZH` 中补上对应分支。
5. **UI 图标与窗台氛围**：
   - 在 [src/web/components/QuietPresencePanel.tsx](../src/web/components/QuietPresencePanel.tsx) 的 `TRACK_ICONS` 补上 Lucide 图标；
   - 在 [src/web/components/WindowsillStage.tsx](../src/web/components/WindowsillStage.tsx) 的静音快捷胶囊文案映射（以及可选窗外动效）中补上对应分支。

> **验收命令**：用 Node + `esbuild` 跑一次 `audioEngine.playTrack('<id>', true)`，确认生成耗时 `< 600ms`、无 `NaN`、无削波，即可天然获得锁屏保活能力。

---

### 1.2 新增一个节日特别版主题（如「春节红灯笼」「中秋赏月」「七夕萤火」「跨年烟花」）

可直接复用 `v1.10` 圣诞节已经建好的 `FestiveThemeId` 全栈管道：

1. **主题枚举**：在 [src/shared/protocol.ts](../src/shared/protocol.ts) 扩展 `FestiveThemeId`（如 `'none' | 'christmas' | 'spring_festival' | 'mid_autumn'`）；若需要可点击节日物件，在 `SillPokeTarget` 中增加对应目标 ID（如 `'lantern'`）。
2. **服务端默认档期与校验**：在 [src/worker/NookRoom.ts](../src/worker/NookRoom.ts) 的 `VALID_FESTIVE`、`VALID_SILL_TARGETS` 中注册，并在 `buildSnapshotFor()` 按当前月份/日期设置默认节日主题（用户手工关闭后优先尊重 `kv` 中保存的 `festive_theme`）。
3. **窗台手绘装扮**：在 [src/web/components/WindowsillStage.tsx](../src/web/components/WindowsillStage.tsx) 增加对应节日 SVG 图层（遵循温暖手绘低饱和色调，**严禁刺眼高饱和荧光色**，并确保不遮挡左下角场景胶囊与底部文字）、以及对应 `poke` 轻提示气泡。
4. **节日题包与音乐**：按 `1.1` 新增一条节日八音盒/氛围音轨，按 `1.3` 新增 10–12 道节日限定盲答题包，即可组成一套完整的节日特别版！

---

### 1.3 新增盲盒翻牌题包或自定义题目

1. 在 [src/shared/protocol.ts](../src/shared/protocol.ts) 的 `PromptPackId` 注册新题包 ID。
2. 在 [src/worker/NookRoom.ts](../src/worker/NookRoom.ts) 的 `VALID_PACKS` 中加入该 ID。
3. 在 [src/shared/prompts.ts](../src/shared/prompts.ts) 的 `PROMPT_PACKS` 与 `PROMPTS` 中追加中英文题目；
   - 若希望做「免打字 3 秒快选」题型，只需给题目补上 `options: [{ id, zh, en }, ...]`，前端 [BlindPromptPanel.tsx](../src/web/components/BlindPromptPanel.tsx) 会自动切换为卡片快选 UI，并在双方选中同一项时自动触发「心有灵犀」庆祝提示。

---

### 1.4 新增窗台小物（阶段扩展）或窗外新风景

- **新增窗外风景**（如「樱花阳台」「雪夜木屋」）：
  1. 在 `protocol.ts` 扩展 `WindowSceneId`，在 `NookRoom.ts` 扩展 `VALID_SCENES`；
  2. 在 `WindowsillStage.tsx` 的 `SCENE_META` 与 `<g clipPath="url(#windowGlassClip)">` 风景分支中添加日/夜双态矢量背景。
- **新增窗台成长小物**：
  1. 在 [src/shared/windowsill.ts](../src/shared/windowsill.ts) 的 `WINDOWSILL_STAGES` 末尾追加新阶段（**切勿提高已有阶段的门槛，保持已解锁用户只增不减**）；
  2. 在 `WindowsillStage.tsx` 的木质窗台位置绘制新小物；若支持双端互动点击，在 `SillPokeTarget`、`RoomView.tsx` 与 `audioEngine.playGentleChime()` 中挂接专属音效与吐司提示。

---

### 1.5 新增涂鸦底图模板（如「五子棋」「连线画」「周计划涂鸦」）

1. 在 `protocol.ts` 扩展 `DoodleTemplateId`，在 `NookRoom.ts` 扩展 `VALID_DOODLE_TEMPLATES`；
2. 在 [src/web/components/DoodleWallPanel.tsx](../src/web/components/DoodleWallPanel.tsx) 的模板切换栏与透明画布底图 SVG 层中新增绘制规则；
3. 在 [src/web/lib/polaroidExport.ts](../src/web/lib/polaroidExport.ts) 的明信片导出函数中同步补上该底图网格，确保导出 PNG 与画板所见即所得。

---

### 1.6 新增全新业务模块 / 数据库表（零停机热迁移模式）

由于 Durable Objects SQLite 是按实例独立懒加载初始化的，新增存储表非常轻量：

1. **加表无需停机**：在 `NookRoom.ts` 构造函数的 `sql.exec(...)` 中直接增加 `CREATE TABLE IF NOT EXISTS <new_table> (...)`；若给老表加字段，用 `try { sql.exec('ALTER TABLE ... ADD COLUMN ...'); } catch {}` 幂等升级即可。
2. **房间级模块**：直接挂在 `NookRoom` 实例内，随房间快照 `RoomSnapshot` 下发，并通过 `handleClientMessage()` 处理 WS 与 HTTP/2 双通道写操作（一次实现，双通道同时生效）。
3. **全局索引级模块**（如广场、榜单、配置中心）：复用现有单例 DO 命名约定（例如 `env.NOOK_ROOMS.idFromName('__<feature>_registry__')`），无需在 `wrangler.jsonc` 新增 migration，即可立刻获得强一致 SQLite 存储。
4. **前端按需懒加载**：大体积视图、非首屏 Tab 与弹窗一律在 `App.tsx` / `RoomView.tsx` 中用 `React.lazy()` 拆分（`prompts.ts` 等题库在 `RoomView` 中保持动态 `import('@shared/prompts')`），保持首屏主包轻量。

---

## 2. 后续系统演进路线图

> **已完成里程碑（v2.0 – v2.10）**：免注册云端角落簿（别名+密码/恢复码）、第 1 天即活共享小猫、30 秒默契 5 连测与历史存档、独立画布你画我猜、11×11 温柔五子棋与钉子板奖牌、一起运动节拍陪伴与健康饮食打卡、4-Tab 极简布局、首帧零白屏与并行预热性能优化、「👋 初见破冰」全平台跨渠道破冰闭环，以及 3 级表面层级、1 人极简待客室与桌面左窗台双栏重塑均已正式上线。

v2.11 的实施进度见[改造计划](09-improvement-plan.md)。已加双会话回归和本地进房测量，线上采集、历史分页和系统提醒尚待验证。

### Phase 2：观测与持续回访（低成本高收益）
- **零 Cookie 访问统计与漏斗观测**：接入 Cloudflare Web Analytics（免弹窗、零隐私负担），观察「首页 → 建房/输房号 → 分享 → 对方进房 → 5 连测揭晓 → 二次访问」的真实转化率，指导文案与入口微调。
- **更多季节与天气主题包**：复用已建好的 `FestiveThemeId` 管道，按节气/节日低成本推出春节、樱花季、夏日萤火、中秋赏月等限定窗台装扮与题包。
- **PWA 桌面图标与 Web Push 轻提醒（可选开关）**：针对已添加到主屏幕的用户，允许用户主动开启「对方留言/翻牌拆封时轻轻提醒我」（默认关闭、零打扰，遵守反 KPI 原则）。

### Phase 3：互动玩法深化与共创生态
- **时光卡后续扩展**（本地已支持时间线、往年今日及仅含日期和事件的时光卡）：把两人在一个角落里翻过的牌、5 连测战报、赢下的五子棋奖牌、钉上墙的涂鸦与拆开的慢递信，自动汇总成一张「角落回忆录」长图（纯前端 Canvas 生成，天然强社交传播）。
- **用户投稿题库**：借助已有 `__feedback_inbox__` 管道，开放「投稿一道盲答/破冰题」，精选后署昵称收录进官方题库。

### Phase 4：规模化与可持续温和商业化（若流量起量）
- **保持核心永久免费**：3 秒开房、双人实时同步、基础窗台成长、10 条白噪音与运动节拍、核心题库与拍立得导出永远免费且无广告。
- **温柔的「咖啡赞赏 / 限定纪念外观」模式**：不设影响互动体验的付费墙，仅提供创作者赞赏（如「请窗台小猫喝杯热牛奶」）或一次性解锁的艺术家联名窗景/特殊拍立得相纸边框，避免破坏「安静角落」的克制氛围。
- **多区域存储与热房保护**：如果未来出现公开大厅或超大规模并发（十万级以上日活），可将 `__hallway_registry__` 拆分为按语言/时段分片的多个 DO 实例，避免单点热点；双人房本身因「1 房 1 DO」架构天然无需分库分表。

---

## 3. 架构演进守则（给未来的维护者）

1. **任何新增互动都应同时兼容「同时在线」与「错峰留言」**：不要假设双方时刻盯着屏幕，所有核心互动（微碰、纸条、盲答、涂鸦、慢递信）都应能在对方 3 小时后打开时自然衔接。
2. **协议变更先改 `src/shared/protocol.ts`**：保持前后端与 WS/HTTP2 双通道共享同一份类型定义，依赖 `npm run typecheck` 把不一致消灭在编译期。
3. **坚持零外部重依赖**：尽量用纯 Web API（Web Audio / Canvas 2D / SVG / CSS GPU 动画）与 Cloudflare 原生能力（Workers + DO SQLite），让整个项目始终维持「一条命令本地启动、十秒完成全球部署、几乎零运维负担」的优雅状态。

## v2.12–v2.13 扩展边界

个人身份由 `src/worker/personalKey.ts` 管理。新增恢复方式应继续使用先验证、再确认的流程，保持房间独立凭据。密码找回普通设备时由客户端自动兑换一次性票据。设备替换与覆盖旧簿须显式确认。客户端同步见 `src/web/lib/personalSync.ts`。扩展关联数量时同步评估 DO 存储、分批撤销与本地列表容量，保留显式失败反馈。

## v2.15.2 后续路线

先在微信和 iOS 真机验证断网重试、结束页停留与长列表导出。扩展纪念墙时保持单次分页上限和游标顺序，避免无关快照重复拉取历史。新互动应明确哪些操作必须确认、哪些重试需要去重。无需向用户公开内部统计分数。

## v2.30+ 候选留存主轴：窗台共养植物 × 植物标本册（PH/HN 发布后启动）

> **立项时间**：2026-12-31（保留在 2027-01-05 Product Hunt 与 Show HN 跑完首波海外验证后实施，不抢跑破坏 `v2.29.0` 线上稳定性）。

- **定位与核心价值**：为 TwoNook 补上最温和的「双人共同长期目标」——让两个人在不想打字也不想动脑玩游戏的安静日子里，有 3 秒即可完成的「我今天想到你了」微仪式，同时把现有听雨、专注、留言串成一条连贯主线。
- **反臃肿与反 KPI 设计原则**：
  1. **不新开 Tab、不加商店/金币/枯萎惩罚**：直接盘活窗台 SVG 上本来就有的陶土花盆（类似点击小猫 `Mochi` 打开轻量浮层，首屏零增重），绝不枯死、不设数字进度条。
  2. **共同选种 & 错峰接力生长**：提供 5～6 种全关系友好的诗意植物（洋甘菊 / 迷迭香 / 小柠檬树 / 晚香玉 / 玉露多肉等）；支持轻点花盆浇水留一句极短问候，并自然联动现有功能（听细雨 = 温柔淋雨、专注钟完成 = 午后阳光），双人错峰接力更有惊喜感，断访只暂停不倒退。
  3. **开花压标本闭环**：盛开后可一键压制成「双人窗台植物标本明信片（`1080×1440` 拍立得 PNG）」收进「记忆」画廊并支持分享，随后两人再挑下一粒种子开启下一季，形成永不枯竭的慢留存循环。
- **借势做产品瘦身**：实施 `v2.30` 时同步结合 Show HN / Product Hunt 真实评论与 `/admin/metrics` 留存数据，将低频冗余模块精简或收拢，让「共享窗台（共养植物 + 小猫）+ 3 分钟轻互动 + 慢陪伴」成为更聚焦的核心体验。
