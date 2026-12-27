# AGENTS.md — 《大睡理论》V5.0 漫画版项目开发协作规范

> **跨对话必读**：开始任何策划、重构或编码任务前，若仓库根目录存在本地记忆文件 `AGENTS.local.md` 或本地策划目录 `local_doc/`，请**优先读取**以衔接当前最新进度、已拍板架构结论与未完成待办。**默认协作约定**：每当讨论产生新的架构拍板、数值仿真结论或策划变更时，**默认直接同步写入 `local_doc/` 与 `AGENTS.local.md`，无需每次询问用户**。

---

## 一、项目概览与技术栈

- **产品定位**：《大睡理论》（Big Sleep Sim V5.0）——面向中文微信 H5 竖屏场景的「一格一年 · 一格一画」轻度互动漫画与 AI 时代生存模拟（纯前端静态站点，零后端、零数据库，支持 Cloudflare Pages 一键部署）。
- **核心技术栈**：React 19 + TypeScript 5.7 + Vite 6 + Tailwind CSS v4 + Vitest 3 + 55 幅定制 4:3 新孔版 WebP 分镜（`public/assets/panels/`）+ 12 幅世界名画终局（`public/assets/art/`）+ WebAudio 合成音效（`soundEngine`）+ Canvas 2D 9:16 单行本封面（`posterCanvas`）。
- **常用命令**（包管理器固定使用 `pnpm`）：
  - `pnpm dev`：本地开发预览
  - `pnpm test`：运行引擎单测与 55+12 原画内容静态 Lint 门禁
  - `BALANCE=1 pnpm test`：运行 800 局蒙特卡洛数值平衡仿真回归
  - `pnpm build`：`tsc -b && vite build` 类型检查与生产构建

---

## 二、核心目录结构

- `src/types/game.ts`：V5.0 极简领域类型（`ComicRunState`、`ComicPanelDef`、`PanelHistoryEntry`、`AnnualCashBreakdown`、`ReadingMode`、`LocalProgress` 等）
- `src/data/panels.ts`：全量 54 张可玩分镜 + 1 张封面（共 55 张）剧本与动态对白彩蛋覆写
- `src/data/endings.ts`：12 大名画终局元数据、形态/世道动态结语与 6 套随机人设
- `src/engine/presets.ts`：6 大住处（开局 4 + 秘境 2）、4 大理财方式、5 大存在形态、8 大平行世道与静态存款续航公式
- `src/engine/simulator.ts`：不可变「一格一年」推演器、跨局优先新图调度、分支预加载与 12 终局判定
- `src/engine/rng.ts`：确定性 PRNG（Mulberry32 + FNV-1a，禁止在模拟推演中使用裸 `Math.random()`）
- `src/engine/storage.ts`：本地 `localStorage` 进度、12 名画/55 原画收藏、阅读模式偏好与未完结漫画断点续看
- `src/components/`：`SetupScreen.tsx` / `ComicRunScreen.tsx` / `ResultScreen.tsx` / `EndingGalleryModal.tsx` / `PosterModal.tsx`
- `src/utils/`：`posterCanvas.ts` / `soundEngine.ts`
- `public/assets/panels/`：55 张 864×648 原创漫画分镜 WebP
- `public/assets/art/`：12 张 864×648 终局世界名画 WebP

---

## 三、开发铁律与风格约定

1. **单人极简原则（拒绝过度设计）**：
   - 保持清晰、直接、强类型的纯函数与声明式数据表；不引入重量级状态机框架、后端数据库或历史废弃兼容层。
2. **代码结构清晰且带完整中文注释**：
   - 核心类型字段、年化复利/通胀/降价潮结算公式、分镜调度与终局判定均需配有简洁准确的中文注释。
3. **内容创作、美术统一与去品牌化红线**：
   - 文风保持黑色幽默、荒诞犀利、无说教；**所有分镜 ID、标题、对白、旁白与选项严禁出现真实商业品牌或公众人物姓名**（如微信、抖音、字节、阿里、腾讯、DeepSeek、OpenAI、ChatGPT、Claude、Anthropic、Gemini、Google、Grok、xAI、Meta、Llama、Twitter/推特、马斯克、扎克伯格、英伟达、宇树、Manus、Cursor 等），统一使用讽刺别名。
   - **杜绝严格劣势伪二选一**：所有交互抉择格必须具备真实的存款 / 年耗 / 世道 / 形态 / 概率风险权衡。
   - **原画零遮挡与零画内文字**：新增或重绘分镜必须严格对齐 1 号主角形象与暖纸孔版画风，禁止画内乱码字、英文与气泡。
4. **微信 H5 竖屏与无障碍约束**：
   - 严守 `360×640` 与 `390×660` 零横向溢出；顶栏/底栏遵守安全区（`pt-safe` / `pb-safe`），触控热区 `>= 44px`，左右滑手势保留 `28px` 微信左边缘返回保护区，动效与音效尊重 `prefers-reduced-motion`。
   - 生产环境严禁暴露内部调试工具栏。
5. **改动验收门禁**：
   - 每次修改 `src/` 或原画资产后必须运行 `pnpm test`、`BALANCE=1 pnpm test` 与 `pnpm build` 确认零错误，验证 55+12 原画完整性、胜率分布与 8 世道 / 12 终局可达性。
