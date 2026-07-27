# random-milktea

一个移动端优先的个性化饮品与甜品推荐应用。用户只需选择当天的需求和不想要的条件，应用便会从真实商品数据中生成一项可解释、具有多样性的推荐，并将最终确认结果安全地保存到云端。

当前生产版本：**V0.2 — Anonymous Cloud Submission**

当前发布候选：**V0.2.1 — Release Hardening**

[在线体验](https://random-milktea.vercel.app) ·
[V0.2.1 Release Notes](docs/release-notes-v0.2.1.md) ·
[V0.2.1 Release Checklist](docs/release-checklist-v0.2.1.md) ·
[Changelog](CHANGELOG.md)

## 项目简介

`random-milktea` 解决的是一个很小但高频的问题：面对饮品和甜品菜单时，不必反复比较，也能快速获得一个符合当下需求的选择。

项目从一个静态页面流程逐步演进为完整的前端产品基线，包含真实商品数据、可解释的个性化推荐、匿名身份、云端提交、生产部署和自动化验证。整体坚持少依赖、模块职责清晰和初学者可读性优先。

## 用户场景

典型使用流程：

1. 用户选择“提神续命”“甜甜安慰”“清爽解渴”或“吃点蛋糕”等当日目标；
2. 用户可排除咖啡因、过甜、冰饮、乳制品或超过预算的商品；
3. 系统根据商品属性和 personal preference profile 生成推荐；
4. 用户查看推荐理由，也可以再次 Roll；
5. 用户确认选择后，应用使用匿名身份将记录保存至 Supabase。

整个流程不要求注册、邮箱或登录页面，适合手机浏览器和轻量决策场景。

## 核心功能

- 目标与限制条件筛选；
- 60 个饮品、咖啡和甜品商品数据；
- 基于分类、品牌、目标、风味、标签和奶感的个性化权重；
- preference bonus 上限，避免高度相关特征重复放大；
- weighted random、recent-result penalty 和轻量 exploration；
- 根据实际命中特征生成“为什么推荐它”；
- 空候选池提示和再次 Roll；
- Supabase Anonymous Authentication 自动创建或恢复匿名身份；
- `public.selections` 云端选择记录；
- 提交加载状态、重复点击防护、成功反馈和失败重试；
- Row Level Security 限制用户只能插入自己的记录；
- 不暴露身份或密钥的轻量生产诊断；
- 移动端优先布局和基础无障碍支持。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| Frontend | Vite、Vanilla JavaScript、HTML、CSS、ES Modules |
| Recommendation | 本地商品数据、规则筛选、个性化加权随机 |
| Authentication | Supabase Anonymous Authentication |
| Database | Supabase PostgreSQL、Row Level Security |
| Testing | Node.js 内置 test runner |
| Deployment | Vercel、Cloudflare Pages mirror |

生产依赖仅包含 `@supabase/supabase-js`。

## Architecture Overview

```mermaid
flowchart TD
    U["User"] --> F["Static Frontend<br/>Vercel / Cloudflare Pages"]
    F --> R["Recommendation Engine<br/>Filter + Personalized Weight + Diversity"]
    R --> F
    F --> A["Supabase Anonymous Auth"]
    A --> D["Supabase PostgreSQL<br/>public.selections"]
```

### Frontend

- Vite 负责本地开发与生产构建；
- Vanilla JavaScript 管理四个页面状态和用户交互；
- Recommendation Engine 在浏览器本地完成筛选、权重计算、随机选择和解释生成。

### Authentication

- 应用启动时检查现有 Supabase session；
- 没有 session 时自动执行 Anonymous Sign In；
- 匿名 `user.id` 只用于构建当前用户自己的选择记录。

### Database

- Supabase PostgreSQL 保存 `public.selections`；
- migration 位于 `supabase/migrations/create_selections_table.sql`；
- RLS 仅允许 authenticated 用户插入 `user_id = auth.uid()` 的记录；
- 当前版本不向前端开放记录的 SELECT、UPDATE 或 DELETE。

### Deployment

- 前端作为同一份 Vite 静态产物部署到 Vercel 和 Cloudflare Pages；
- Supabase URL 和前端 publishable key 由对应平台的构建环境注入；
- 当前不需要 `vercel.json` 或服务端运行时。

## 数据流

### 1. 应用初始化

```text
打开页面
→ 检查 Supabase session
→ 恢复或创建匿名用户
→ user id 保存到内存状态
→ 首页保持可用
```

认证失败不会让页面白屏。本地推荐仍可使用，云端保存会显示可重试错误提示。

### 2. 推荐生成

```text
目标 + 限制条件
→ filterProducts()
→ calculatePersonalizedWeight()
→ recent-result diversity multiplier
→ weighted random / exploration
→ 商品 + 个性化推荐理由
```

推荐计算完全在浏览器本地完成，不会把用户选择发送给外部推荐 API。

### 3. 选择提交

```text
点击“就这个”
→ 从 appState 与当前 product 构建 payload
→ selectionService.submitSelection()
→ Supabase insert
→ RLS 校验 user_id
→ 成功后进入确认页
```

提交期间按钮会禁用；服务层会复用同一个 in-flight Promise，避免快速连续点击产生重复记录。

## 推荐模型

当前 personal preference profile 是一份静态、可解释的配置，不是机器学习模型，也不会自动修改长期偏好。

```text
rawPreferenceBonus
= category bonus
+ brand bonus
+ goal bonuses
+ flavor bonuses
+ tag bonuses

cappedPreferenceBonus = min(rawPreferenceBonus, 20)

preferenceWeight
= baseWeight
+ cappedPreferenceBonus
+ dairyLevel × dairyPenaltyPerLevel

recommendationFinalWeight
= preferenceWeight × diversityMultiplier
```

- 最终权重始终为有限正数，最低为 `1`；
- 与上一轮相同的商品使用 `0.3` diversity multiplier；
- 候选商品不少于 3 个时，80% 使用个性化加权随机，20% 均匀探索；
- `storeOrderRules` 仅描述门店履约信息，不参与口味权重。

## 项目结构

```text
random-milktea/
├── public/
│   └── favicon.svg
├── src/
│   ├── auth/
│   │   └── anonymousAuth.js
│   ├── config/
│   │   └── supabaseClient.js
│   ├── data/
│   │   ├── products.js
│   │   └── userPreference.js
│   ├── services/
│   │   └── selectionService.js
│   ├── appState.js
│   ├── diagnostics.js
│   ├── recommendation.js
│   ├── recommendationPresentation.js
│   ├── submissionFeedback.js
│   ├── main.js
│   └── style.css
├── supabase/
│   └── migrations/
│       └── create_selections_table.sql
├── tests/
├── docs/
│   ├── cloudflare-pages-deployment.md
│   ├── release-checklist-v0.2.1.md
│   ├── release-notes-v0.2.1.md
│   └── release-notes-v0.2.md
├── index.html
├── .env.example
├── CHANGELOG.md
├── package.json
└── README.md
```

## 本地开发

环境要求：

- Node.js 20 或更高版本；
- npm；
- 已启用 Anonymous Sign In 的 Supabase 项目。

安装并启动：

```bash
npm install
cp .env.example .env
npm run dev
```

Vite 会在终端输出本地访问地址。

## 环境变量

本地 `.env`、Vercel Project Settings 和 Cloudflare Pages Production 环境中需要配置：

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

安全要求：

- 只使用 Supabase 前端 publishable key；
- 不要在前端使用 `service_role` key；
- 不要提交真实 `.env` 或 `.env.local`；
- `VITE_` 变量会进入浏览器构建产物，因此不应存放服务器密钥。

缺少配置时应用会保留本地推荐能力，但无法创建匿名身份或保存云端记录。

## 数据库准备

在对应 Supabase 项目中应用：

```text
supabase/migrations/create_selections_table.sql
```

同时确认：

- Anonymous Sign In 已启用；
- `public.selections` 已创建；
- Row Level Security 已启用；
- insert policy 要求 `user_id = auth.uid()`；
- 未向普通前端用户开放全表读取权限。

## 部署方式

项目使用同一份源码和 `dist` 构建产物支持两个静态托管入口：

- **Vercel**：当前主生产部署；
- **Cloudflare Pages**：面向可用性验证的镜像部署，不改变 Supabase、推荐引擎或用户流程。

两个入口都直接从浏览器访问同一个 Supabase 项目。部署平台不保存选择记录。

### Vercel deployment

生产地址：[https://random-milktea.vercel.app](https://random-milktea.vercel.app)

推荐 Vercel 配置：

```text
Framework Preset: Vite
Root Directory: Desktop/random_milktea
Install Command: npm install
Build Command: npm run build
Output Directory: dist
Production Branch: main
```

当前 Git repository 的应用位于 `Desktop/random_milktea` 子目录，因此从现有 repository 导入 Vercel 时需要保留上述 Root Directory。若项目未来迁移为独立 repository，应将 Root Directory 调整为项目根目录。

在 Vercel Production 环境添加两个 `VITE_SUPABASE_*` 变量后重新部署。Preview 环境需要验证云端提交时，也应配置对应变量。

### Cloudflare Pages mirror deployment

Cloudflare Pages 使用以下构建配置：

```text
Production branch: main
Root directory: Desktop/random_milktea
Build command: npm run build
Build output directory: dist
```

在 Pages 的 Production 环境配置：

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

详细的 GitHub 连接、环境配置和上线检查步骤见
[Cloudflare Pages Deployment Guide](docs/cloudflare-pages-deployment.md)。

Cloudflare Pages mirror 提供额外的静态访问入口，但不保证所有中国大陆运营商和地区的访问质量；上线后仍需使用真实网络进行 DNS、页面加载、Supabase Auth 和提交链路验证。

## 测试

运行全部自动化测试：

```bash
npm test
```

当前测试覆盖：

- Supabase client 与匿名 session 恢复；
- 商品数据结构和数据质量；
- 目标与限制条件筛选；
- 个性化权重、feature cap 和奶感惩罚；
- weighted random、exploration 和 previous-result diversity；
- 推荐解释与诊断数据；
- selection payload、错误抛出和重复提交防护。

生产构建验证：

```bash
npm run build
npm run preview
```

## 生产诊断

开发者可以在浏览器控制台读取：

```js
window.__RANDOM_MILKTEA_DIAGNOSTICS__
```

该快照只包含认证状态、提交状态、环境名称、hostname 和 Supabase 是否已配置，不包含匿名 user id、Supabase URL、publishable key、选择 payload 或原始错误对象。

## 商品数据说明

真实商品名称基于项目输入的门店菜单资料整理。价格、供应情况和配方可能因地区、门店、活动和时间变化。

当前数据仅用于项目演示与私人决策辅助，不代表品牌官方实时菜单。价格是示例值；`dairyLevel`、是否含乳制品和部分风味属性仍需持续人工核验。可信度较低的记录会使用 `dataConfidence` 和 `validationNotes` 标记。

## 当前限制

- personal preference profile 是静态配置，不会从历史行为自动学习；
- 前端暂不提供选择历史、反馈、修改或删除记录；
- 没有管理员后台和通知流程；
- 商品价格、库存与配方不是实时数据；
- 匿名身份依赖浏览器本地 session，清除浏览器数据后可能生成新身份；
- 当前只提交一项主杯选择，不会自动处理门店凑单或下单；
- 自动化测试以逻辑与服务层为主，尚未建立完整的端到端测试流水线。

## Future Roadmap

- **V0.2.1 — Release Hardening**：完成仓库卫生、发布清单和最终人工验收；
- **V0.3 — Selection Operations**：受保护的管理视图、状态更新和基础记录查询；
- **V0.4 — Feedback Loop**：显式喜欢/不喜欢反馈和可审计的偏好调整；
- **V0.5 — Data Maintenance**：商品可用性、价格与配方校验流程；
- **Later**：在隐私和可解释性前提下评估历史推荐质量与更完善的端到端测试。

路线图仅描述方向，不代表当前版本已经实现。
