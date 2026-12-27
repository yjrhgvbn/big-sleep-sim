# AGENTS.md — 《大睡理论模拟器》项目开发协作规范

> **跨对话必读**：开始任何策划、重构或编码任务前，若仓库根目录存在本地记忆文件 `AGENTS.local.md` 或本地策划目录 `local_doc/`，请**优先读取**以衔接当前最新进度、已拍板架构结论与未完成待办。**默认协作约定**：每当讨论产生新的架构拍板、数值仿真结论或策划变更时，**默认直接同步写入 `local_doc/` 与 `AGENTS.local.md`，无需每次询问用户**。

---

## 一、项目概览与技术栈

- **产品定位**：《大睡理论模拟器》（Big Sleep Sim）——面向中文微信 H5 竖屏场景的黑色幽默 AI 时代生存模拟与叙事肉鸽（纯前端静态站点，零后端、零数据库，支持 Cloudflare Pages 一键部署）。
- **核心技术栈**：React 19 + TypeScript 5.7 + Vite 6 + Tailwind CSS v4 + Vitest 3 + 纯程序化 SVG 舞台（`DoodleStage`）+ WebAudio 合成音效（`soundEngine`）+ Canvas 2D 海报（`posterCanvas`）。
- **常用命令**（包管理器固定使用 `pnpm`）：
  - `pnpm dev`：本地开发预览
  - `pnpm test`：运行引擎与内容静态 Lint 单元测试
  - `BALANCE=1 pnpm test`：运行蒙特卡洛数值平衡仿真回归
  - `pnpm build`：`tsc -b && vite build` 类型检查与生产构建

---

## 二、核心目录结构

- `src/types/game.ts`：核心领域类型（`SimState`、`GameEvent`、`ActiveArc`、`ActiveBuff`、`PendingStep`、`EndingRule` 等）
- `src/data/defineArc.ts`：强类型多幕分支主线构造器（含 `NoInfer<TNodeKey>` 编译期防断链校验）
- `src/data/events/`：基础事件分池（`finance.ts` / `life.ts` / `aiMeme.ts` / `deflation.ts` / `fomo.ts`）
- `src/data/arcs/`：大主线剧本目录
- `src/data/endings.ts`：结局元数据与文案
- `src/engine/simulator.ts`：不可变单季推演器、三阶段事件调度、声明式 `ENDING_RULES`
- `src/engine/presets.ts`：居住档位/地点、理财姿态、通胀与通缩参数
- `src/engine/rng.ts`：确定性 PRNG（Mulberry32 + FNV-1a，禁止在模拟推演中使用裸 `Math.random()`）
- `src/engine/storage.ts`：本地 `localStorage` 进度、图鉴与残局快照读写
- `src/components/`：`SetupScreen.tsx` / `SimScreen.tsx` / `DreamCardDeck.tsx` / `DoodleStage.tsx` / `ResultScreen.tsx` / `EndingGalleryModal.tsx` / `PosterModal.tsx`

---

## 三、开发铁律与风格约定

1. **单人极简原则（拒绝过度设计）**：
   - 面向个人开发者维护，优先清晰、直接、强类型的纯函数与声明式数据表；不引入重量级状态机框架、本地数据库或无谓的旧版存档兼容负担。
2. **代码结构清晰且带完整中文注释**：
   - 核心类型字段、数值结算公式、事件调度权重与状态流转均需配有简洁准确的中文注释，方便日后快速回看与调参。
3. **内容创作与去品牌化红线**：
   - 文风保持黑色幽默、荒诞犀利、无说教；**所有事件 ID、标题、正文与选项严禁出现真实商业品牌或公众人物姓名**（如微信、抖音、字节、阿里、腾讯、DeepSeek、OpenAI、ChatGPT、Claude、Anthropic、Gemini、Google、Grok、xAI、Meta、Llama、马斯克、扎克伯格、英伟达、宇树、Manus、Cursor 等），统一使用一目了然的讽刺别名。
   - **杜绝严格劣势伪二选一**：所有互动抉择卡必须存在真实的资源 / 睡眠 / 曝光 / 世界指数 / 概率风险权衡；肉身描写事件需做好非碳基存在形态隔离，防止穿帮。
4. **信息呈现与小白可读性铁律（极简沉浸，拒绝信息堆砌）**：
   - **清晰明了优先于信息全面**：始终以首次打开的微信 H5 普通小白视角审视界面，**不要想着信息越多越好**，用户不需要看到全部底层状态、暗轴数值或系统细节；不重复展示同一份信息，不渲染“暂无/未触发”类空壳占位区块。
   - **选前克制（方案 A 极简沉浸）**：选项按钮不平铺涨跌图标密码（如 `💰↑ 💤↓ 📣↑`），划卡/悬停时仅点亮顶部受影响指标的微光（不剧透涨跌），按钮上只对「赌局/翻车风险」和「不可逆搬家/换理财」给出极简软提示，让玩家真正读故事而非扫图标做算术。
   - **主线与伏笔去剧透、去任务味**：舞台与抽屉不展示精确伏笔倒计时（`⏳ X季后`）、不提前暴露剧透式主线全名或 `/5幕` 任务分母；仅以金边与「时代大事 / 个人奇遇」提供仪式感，在爆发时用具体「前情回响」兑现因果惊喜。
   - **全站大白话 + 状态可懂**：拒绝晦涩金融/极客黑话，凡面向玩家展示的状态标签（Buff/负面状态）都应附简短人话效果说明；结算页聚焦「主结局 + 战绩 + 归宿 + 分享」，压缩冗余层级。
5. **微信 H5 竖屏与无障碍约束**：
   - 严守 `390×660` 竖屏视口预算，不轻易在主舞台外增加新的常驻信息行；
   - 顶栏/底栏遵守安全区（`pt-safe` / `pb-safe`），可交互热区尽量 `>= 44px`，动效与音效需尊重 `prefers-reduced-motion`；
   - 生产环境严禁暴露内部调试工具栏（调试开关必须门控在 `import.meta.env.DEV` 或显式 URL debug 参数后）。
6. **改动验收门禁**：
   - 每次修改 `src/` 代码后必须运行 `pnpm test` 与 `pnpm build` 确认零错误；涉及事件池、数值公式或概率调整时必须补跑 `BALANCE=1 pnpm test` 验证胜率分布、结局可达性与无死锁。
