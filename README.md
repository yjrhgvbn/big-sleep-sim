# 大睡理论 · 一格一年互动漫画 (Big Sleep Sim V5.0)

> AI 负责卷，人负责睡，把更好的身体留给更强的模型。  
> 填好你的存款、住处与理财方式，在 **55 幅全原创手绘漫画分镜** 与 **8 大荒诞平行世道** 里，测测你的家底够不够睡到 AI 养你那天！

## 核心特性（V5.0 漫画版）

- **55 幅「一格一画」原创手绘漫画**：涵盖 1 幅单行本封面 + 4 开局卧舱 + 4 世道风口 + 8 大平行世道 × 4 幕（32 幅）+ 6 大奇遇变身与秘境 + 8 大荒诞理财插曲，全套采用新孔版绘本水彩风格（Retina 864×648 WebP，单图 ~76 KB，翻格自动预加载）。
- **一格 = 睡过 1 整年 · 透明财务计算**：保留 5 万–300 万真实存款、4 大开局住处、4 大理财方式（大额存单 / 红利基金 / 科技热股 / 短线搏命）与实时可睡年数红章；每格清晰结算「理财收益 / 年生活开销 / 事件收支 / AI 降价潮」，动态 3–11 格直达结局。
- **竖滑条漫 × 单格翻页双模式**：默认微信 H5 顺手的「竖滑条漫」（随时上滑回看前格反差名场面），顶栏一键切换「单格翻页」（支持左右划卡选 A/B 与键盘快捷键）。
- **12 幅世界名画终局 + 9:16 单行本封面海报**：纯本地 `localStorage` 收藏 **12 名画终局 + 55 原画分镜画廊**，原生 Canvas 2D 导出 9:16 单行本封面图，内置一键「发朋友圈前打码真实存款」隐私开关。

## 本地开发

环境要求：Node.js `>= 20`（推荐 24）与 `pnpm`。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器
pnpm dev

# 3. 运行引擎单测与 55+12 原画内容静态门禁
pnpm test

# 4. 运行 800 局蒙特卡洛数值平衡仿真回归
BALANCE=1 pnpm test

# 5. 生产构建与本地预览
pnpm build
pnpm preview
```

## Cloudflare Pages 一键部署

本项目为纯前端静态站点（零后端、零数据库），已配置 `base: './'`，可直接托管于 Cloudflare Pages：

1. 将仓库推送至 GitHub / GitLab。
2. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
3. 选择本仓库并填写构建配置：
   - **Framework preset**: `Vite`
   - **Build command**: `pnpm build`
   - **Build output directory**: `dist`
   - **Environment variable**（可选）: `NODE_VERSION = 22`
4. 点击 **Save and Deploy**，数秒内完成全球 CDN 静态部署。

也可通过 Wrangler CLI 本地直接发布：

```bash
pnpm build
npx wrangler pages deploy dist --project-name big-sleep-sim
```

## 免责声明

本项目纯属娱乐与讽刺互动漫画，所有数值模型、分镜故事及结局均系虚构，不构成任何投资、理财或医疗建议。
