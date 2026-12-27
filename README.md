# 大睡理论模拟器 (Big Sleep Sim)

> AI 负责卷，人负责睡，把更好的身体留给更强的模型。  
> 测测你的存款在利息、通胀、随机黑天鹅与 AI 技术通缩的赛跑中，能撑到哪一年？

## 核心特性

- **静态理论睡龄锚点**：输入初始存款、躺平档位与理财风格，实时按季度复利与基线通胀算出理论惊醒年月。
- **季度快节奏推演**：按季度推进存款收益波动、睡眠健康消耗与 AI 奇点进度；跨过 25% / 50% / 75% 触发技术通缩自动降费。
- **梦中惊醒微抉择**：高密度荒诞现实与 AI 热梗事件，含二选一抉择、高波动赌狗分支与跨季度延时回调链。
- **8 大结局图鉴 & 体检诊断战报**：纯本地 `localStorage` 收集图鉴，原生 Canvas 2D 生成 9:16 脱敏体检报告图，微信内长按即可保存转发。

## 本地开发

环境要求：Node.js `>= 20`（推荐 24）与 `pnpm`。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器
pnpm dev

# 3. 运行数值引擎单元测试
pnpm test

# 4. 生产构建与预览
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
4. 点击 **Save and Deploy**，数秒内完成全球 CDN 静态部署；建议绑定自定义短域名以提升国内及微信内打开速度。

也可通过 Wrangler CLI 本地直接发布：

```bash
pnpm build
npx wrangler pages deploy dist --project-name big-sleep-sim
```

## 免责声明

本项目纯属娱乐与讽刺模拟，所有数值模型、事件文本及结局均系虚构，不构成任何投资、理财或医疗建议。
