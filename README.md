# random-milktea

一个移动端优先、由 Chihuahua 陪用户选择饮品与甜品的轻量产品。用户可以
从七个有情绪感的首页入口出发，在小狗的陪伴下获得一项可解释、具有多样性
的推荐，并将最终确认结果安全地保存到云端。

当前生产版本：**V0.2.1 — Release Hardening**

当前发布候选：**V0.5.0 — Chihuahua Companion**

[在线体验](https://sipplz.com) ·
[Personal Memory Architecture](docs/personal-memory.md) ·
[V0.5 Summary](docs/v0.5-summary.md) ·
[V0.5 Release Checklist](docs/v0.5-release-checklist.md) ·
[Changelog](CHANGELOG.md)

## 项目简介

`random-milktea` 解决的是一个很小但高频的问题：面对饮品和甜品菜单时，
不必反复比较，也能在一个有陪伴感的轻量流程中获得符合当下需求的选择。

V0.5 将产品从“随机饮品推荐工具”进一步演进为“陪用户选一杯的小伙伴”。
产品包含真实商品数据、可解释的个性化推荐、匿名身份、云端提交、Personal
Memory、Feedback Learning，以及完全独立的 Chihuahua Companion
presentation layer。没有 Memory、Feedback 或 Companion 时，原推荐流程
仍然可以安全运行。

## 用户场景

典型使用流程：

1. 用户从“醒醒脑袋”“给自己一点甜”“清爽一下”“想吃点小幸福”等七个
   首页入口选择当下感觉；
2. 用户可排除咖啡因、过甜、冰饮、乳制品或超过预算的商品；
3. 系统根据商品属性、personal preference profile 和可用的 Personal Memory 生成推荐；
4. 用户查看推荐理由，也可以再次 Roll；
5. 用户确认选择后，应用使用匿名身份将记录保存至 Supabase。

首次访问时可以选择填写口味偏好，也可以直接跳过。整个流程不要求注册、邮箱或登录页面，适合手机浏览器和轻量决策场景。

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
- 可跳过的 Personal Memory onboarding；
- `public.user_preferences` 长期显式偏好；
- 最近选择历史与非 AI 趋势总结；
- 有上限、可解释且不会绕过限制条件的 Memory 权重修正；
- 喜欢 / 不喜欢反馈及安全 fallback；
- “我的口味”移动端页面；
- 独立 Chihuahua Companion 状态机、Controller、Presentation 与 View；
- 本地 Chihuahua GIF、暖心短句与 reduced-motion 支持；
- 七个情绪化首页入口；
- 提交加载状态、重复点击防护、成功反馈和失败重试；
- Row Level Security 限制用户只能访问自己的记录；
- 不暴露身份或密钥的轻量生产诊断；
- 移动端优先布局和基础无障碍支持。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| Frontend | Vite、Vanilla JavaScript、HTML、CSS、ES Modules |
| Recommendation | 本地商品数据、规则筛选、Memory adapter、个性化加权随机 |
| Authentication | Supabase Anonymous Authentication |
| Database | Supabase PostgreSQL：selections、user_preferences、selection_feedback |
| Testing | Node.js 内置 test runner |
| Deployment | Tencent Cloud VPS + Nginx；Vercel、Cloudflare Pages mirror |

生产依赖仅包含 `@supabase/supabase-js`。

## Architecture Overview

```mermaid
flowchart TD
    U["User"] --> F["Vite + Vanilla JavaScript Frontend"]
    F --> M["Personal Memory UI"]
    F --> R["Recommendation Engine<br/>Memory Adapter + Filter + Weighted Random"]
    R --> F
    F -. "UI events only" .-> C["Chihuahua Companion<br/>Presentation Layer"]
    F --> A["Supabase Anonymous Auth"]
    A --> S["memoryService / selectionService"]
    S --> D["Supabase PostgreSQL<br/>selections + user_preferences + selection_feedback"]
    D --> S
    S --> M
```

### Frontend

- Vite 负责本地开发与生产构建；
- Vanilla JavaScript 管理首页、onboarding、Memory、限制、结果和确认状态；
- Recommendation Engine 在浏览器本地完成 Memory 修正、筛选、权重计算、随机选择和解释生成；
- Companion Controller 只接收 UI 生命周期事件并输出 presentation model；
- Memory 不可用时直接使用 V0.2.1 商品和权重路径。

## Companion Experience

Chihuahua is a presentation layer companion. It reacts to user actions but
does not influence recommendation logic.

首页、推荐结果和选择确认页面通过独立的 Companion View 展示小狗 GIF、暖心
短句、轻量动画与 accessibility 文本。Roll 开始、结果生成、确认选择以及
喜欢 / 不喜欢反馈只会触发 Companion 状态变化，不会改变候选商品、排序、
权重或 selection payload。

Companion 层由以下模块组成：

- `companionMachine.js`：管理 idle、thinking、result、celebrating 和安全
  fallback 状态；
- `companionController.js`：把 UI 生命周期事件映射到状态机事件；
- `companionPresentation.js`：组合 GIF、消息、动画和 accessibility 文本；
- `companionView.js`：在现有页面生命周期中安全渲染 presentation model。

Companion 模块出现异常、GIF 缺失或用户启用 reduced motion 时，主要推荐、
Memory、Feedback 和提交流程仍保持可用。

### Authentication

- 应用启动时检查现有 Supabase session；
- 没有 session 时自动执行 Anonymous Sign In；
- 匿名 `user.id` 用于隔离当前用户自己的选择、偏好与反馈。

### Database

- `public.selections` 保存已确认选择，并允许用户插入及读取本人记录；
- `public.user_preferences` 每名匿名用户保存一行显式长期偏好；
- `public.selection_feedback` 预留每次选择的 liked/disliked 反馈；
- migrations 位于 `supabase/migrations/`；
- RLS 要求所有 Memory 记录的 `user_id = auth.uid()`；
- 不向普通前端用户开放其他用户的数据或 DELETE 权限。

### Deployment

- `sipplz.com` 由 Tencent Cloud VPS 上的 Nginx 提供 HTTPS 静态站点；
- 同一份 Vite 静态产物也可部署到 Vercel 和 Cloudflare Pages 作为镜像；
- Supabase URL 和前端 publishable key 由对应平台的构建环境注入；
- 当前不需要 `vercel.json` 或服务端运行时。

## 数据流

### 1. 应用初始化

```text
打开页面
→ 检查 Supabase session
→ 恢复或创建匿名用户
→ user id 保存到内存状态
→ 通过 memoryService 加载 preferences 与 recent selections
→ 首页保持可用
```

认证或 Memory 查询失败不会让页面白屏。本地推荐仍可使用，云端保存会显示可重试错误提示。

### 2. 推荐生成

```text
商品数据 + 可用 Personal Memory
→ memoryAdapter 临时调整 baseWeight
→ 目标 + 限制条件
→ filterProducts()
→ calculatePersonalizedWeight()
→ recent-result diversity multiplier
→ weighted random / exploration
→ 商品 + 个性化推荐理由
```

推荐计算完全在浏览器本地完成，不会把用户选择发送给外部推荐 API。

### 3. Personal Memory

```text
user_preferences + recent selections
→ memoryService
→ appState.memory
→ memoryAdapter / “我的口味”页面
```

Memory 只提供有上限的权重调整，不作为硬过滤。当前 goal 与 restrictions
始终优先。详细设计见
[Personal Memory Architecture](docs/personal-memory.md)。

### 4. 选择提交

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

推荐系统由静态 personal preference profile 和用户主动保存的 Personal
Memory 共同组成，不是机器学习模型，也不会自动修改长期偏好。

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

- Memory 显式偏好最多增加 `+3`，最近历史最多增加 `+1`；
- disliked flavors 只降低权重，不会删除商品；
- 最终权重始终为有限正数，最低为 `1`；
- 与上一轮相同的商品使用 `0.3` diversity multiplier；
- 候选商品不少于 3 个时，80% 使用个性化加权随机，20% 均匀探索；
- `storeOrderRules` 仅描述门店履约信息，不参与口味权重。

## 项目结构

```text
random-milktea/
├── public/
│   ├── chihuahua/
│   └── favicon.svg
├── src/
│   ├── auth/
│   │   └── anonymousAuth.js
│   ├── companion/
│   │   ├── companionAssets.js
│   │   ├── companionController.js
│   │   ├── companionMachine.js
│   │   ├── companionMessages.js
│   │   ├── companionPresentation.js
│   │   └── companionView.js
│   ├── config/
│   │   └── supabaseClient.js
│   ├── data/
│   │   ├── products.js
│   │   └── userPreference.js
│   ├── services/
│   │   ├── feedbackAdapter.js
│   │   ├── feedbackHistoryAdapter.js
│   │   ├── feedbackService.js
│   │   ├── memoryAdapter.js
│   │   ├── memoryService.js
│   │   ├── recommendationPipeline.js
│   │   └── selectionService.js
│   ├── appState.js
│   ├── design-tokens.css
│   ├── diagnostics.js
│   ├── homeSelectionAdapter.js
│   ├── onboarding.js
│   ├── pageNavigation.js
│   ├── personalMemoryPresentation.js
│   ├── recommendation.js
│   ├── recommendationPresentation.js
│   ├── submissionFeedback.js
│   ├── main.js
│   └── style.css
├── supabase/
│   └── migrations/
│       ├── create_selections_table.sql
│       └── 20260727_create_personal_memory.sql
├── tests/
├── docs/
│   ├── cloudflare-pages-deployment.md
│   ├── personal-memory.md
│   ├── v0.5-release-checklist.md
│   └── v0.5-summary.md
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
supabase/migrations/20260727_create_personal_memory.sql
```

同时确认：

- Anonymous Sign In 已启用；
- 三张表与 updated-at triggers 已创建；
- 新表和 selections 的本人读取 policy 已启用；
- preferences、feedback 和 history 只能由所属用户访问；
- 不向普通前端用户开放其他用户记录或 DELETE 权限。

## 部署方式

项目使用同一份源码和 `dist` 构建产物支持主生产入口及静态镜像：

- **Tencent Cloud VPS + Nginx**：`https://sipplz.com` 当前主生产部署；
- **Vercel**：保留的静态镜像；
- **Cloudflare Pages**：面向可用性验证的静态镜像。

所有入口都直接从浏览器访问同一个 Supabase 项目。部署平台不保存选择记录。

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
- selection payload、错误抛出和重复提交防护；
- Personal Memory migration、RLS 和 service fallback；
- onboarding 保存、跳过和草稿保留；
- Memory 权重上限、dislike 降权与 restrictions 优先级；
- Feedback Learning adjustment、历史 enrichment 与失败 fallback；
- 用户可见偏好、历史、趋势与页面导航；
- Companion 状态、消息、Controller、View、GIF fallback 与 reduced motion；
- 七个首页入口、selection mode mapping 与最终文案；
- 移动端安全 UUID fallback。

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

- Personal Memory 只使用显式偏好和简单历史计数，不会自动学习或永久修改权重；
- 没有管理员后台和通知流程；
- 商品价格、库存与配方不是实时数据；
- 匿名身份依赖浏览器本地 session，清除浏览器数据后可能生成新身份；
- 当前只提交一项主杯选择，不会自动处理门店凑单或下单；
- Companion 只提供展示与情绪反馈，不理解对话，也不决定推荐结果；
- 自动化测试以逻辑与服务层为主，尚未建立完整的端到端测试流水线。

## Future Roadmap

- **V0.2.1 — Release Hardening**：完成仓库卫生、发布清单和最终人工验收；
- **V0.3.0 — Personal Memory**：匿名口味 onboarding、Memory 数据层、轻量推荐影响、本人历史和可见 Memory 页面；
- **V0.4 — Feedback Learning**：显式喜欢/不喜欢反馈和可审计的偏好调整；
- **V0.5 — Chihuahua Companion**：独立 Companion layer、GIF、人格消息和陪伴型首页体验；
- **Later**：商品维护、真实设备验证，以及更完善的端到端测试。

路线图仅描述方向，不代表当前版本已经实现。
