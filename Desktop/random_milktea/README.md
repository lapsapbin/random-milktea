# random-milktea

一个移动端优先的轻量选择工具：根据当天的感觉和简单限制条件，帮用户决定喝什么或吃什么。

当前版本：**V0.2 Stage 2**

## 当前已完成

- Vite + Vanilla JavaScript 项目基线
- 首页、限制条件页、推荐结果页、确认页四个静态页面状态
- 不依赖路由库的基础页面切换
- 原生 checkbox 限制条件与简单内存状态
- 基于目标和限制条件的真实商品筛选
- 使用基础权重与 personal preference profile 的加权随机推荐
- 最近结果降权和轻量探索机制
- 根据实际命中特征生成推荐解释
- 空候选提示、再次 Roll 的等待反馈
- 防重复点击的模拟选择提交
- 按目标选择推荐理由，并记录 Roll 次数
- 60 个覆盖饮品与甜品类别的示例商品
- 为未来推荐优化预留 `vibe` 氛围标签
- 为商品补充奶感、风味、标签和数据可信度字段
- 为门店起送和凑单信息预留 `storeOrderRules`
- Supabase JavaScript client 与环境配置
- 自动恢复或创建 Supabase 匿名身份
- Supabase PostgreSQL `selections` migration
- 匿名用户选择记录云端提交
- 只允许用户写入自己记录的 Row Level Security
- 云端认证不可用时保留完整本地推荐流程
- 使用 Node 内置测试验证权重趋势和数据质量
- 独立商品数据、推荐逻辑与提交服务
- 375px–430px 手机尺寸优先的响应式样式

## 当前未实现

- 管理后台和管理员权限
- 用户历史记录
- 推荐反馈与偏好学习
- 登录页面和非匿名登录
- 外部图片、真实库存和价格同步
- 完整自动化测试体系

## 技术栈

- Vite
- Vanilla JavaScript
- HTML
- CSS
- ES Modules
- Supabase JavaScript client
- Supabase Anonymous Authentication
- Supabase PostgreSQL
- Supabase Row Level Security

生产依赖仅包含 Supabase JavaScript client。

## 匿名身份

应用启动时会先检查浏览器中是否已有 Supabase session。已有 session 时恢复原匿名用户；没有 session 时调用 Anonymous Sign In 创建匿名身份，并将 `user.id` 保存到内存中的 `appState.auth.userId`。

该过程不需要登录页面、邮箱或用户输入。认证失败不会阻断页面：应用会在控制台说明云端暂不可用，并继续提供本地推荐和 mock 确认流程。

匿名用户点击“就这个”时，当前商品、目标、限制条件、推荐模式和 Roll 次数会写入 `public.selections`。只有插入成功后才会进入确认页。

本阶段不提供记录查询、修改或删除能力。

## 云端选择记录

数据库 migration 位于：

```text
supabase/migrations/create_selections_table.sql
```

在对应 Supabase 项目中应用该 migration 后，前端才可以真正写入记录。migration 会创建 `public.selections`、启用 Row Level Security，并只允许已认证用户插入 `user_id` 等于自身 `auth.uid()` 的记录。

当前前端不会读取新记录。为保持 insert-only 权限，客户端在提交前生成记录 UUID，执行纯 insert 后返回同一份记录，不会追加查询。

## 环境配置

复制 `.env.example` 为本地 `.env`，然后填写：

```text
VITE_SUPABASE_URL=你的项目 URL
VITE_SUPABASE_PUBLISHABLE_KEY=你的前端 publishable key
```

`.env` 与 `.env.local` 已被 Git 忽略。源码和环境变量模板均不包含真实项目连接信息。

## 个性化推荐

当前版本使用一份静态的 `personal preference profile`，描述 target user 对分类、风味、品牌、目标、标签和奶感的偏好。它不是机器学习，也不会根据使用记录自动变化。

每件商品的推荐权重按以下公式计算：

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
```

所有匹配的 goal、flavor 和 tag 分值仍会累加，但正向偏好加成最高为 `20`，避免高度相关的风味与标签重复放大。奶感惩罚在上限之外独立生效，最终权重最低为 `1`。商品不会因为不符合偏好而被永久删除；`previousResultId` 会在下一次推荐中降低同一商品的多样性分数。

Stage 4 在个性化权重之上增加多样性分数：

```text
recommendationFinalWeight
= preferenceWeight
× diversityMultiplier
```

当商品与 `previousResultId` 相同时，`diversityMultiplier` 默认为 `0.3`。这会明显减少立即重复，同时保留少量再次出现的可能；如果候选池只有一个，仍会正常返回。

当候选商品不少于 3 个时：

- 80% 使用个性化加权随机；
- 20% 从候选池均匀探索。

推荐解释由实际命中的分类、品牌、风味、标签和奶感动态生成。再次 Roll 时会补充“换个口味看看”，但不会向用户展示具体分数或算法参数。

开发阶段可使用 `rankRecommendationCandidates()` 查看权重最高的 10 个候选项及其命中特征；该诊断信息不会进入页面 UI。

## 商品数据说明

本阶段新增的真实商品名称来自用户提供的门店菜单截图。商品价格、供应情况和配方可能随地区、门店、活动和时间变化。

当前数据仅用于项目演示与私人决策辅助，不代表任何品牌的官方实时菜单。价格为示例值；`dairyLevel`、是否含乳制品及部分风味属性仍需要持续人工核验。无法从商品名称合理确认的属性会使用保守估计，并标记为 `dataConfidence: "low"` 和 `validationNotes`。

新增的合法风味值包括：

- `passion-fruit`：百香果
- `pomegranate`：石榴
- `wampee`：黄皮

## 门店履约 metadata

`storeOrderRules` 只描述未来可能使用的门店起送与凑单信息，不参与饮品个性化权重计算。

蜜雪冰城商品当前统一记录 `minimumOrderAmount: 20`、`recommendedQuantity: 3` 和 `requiresBundle: true`。这不表示应用会自动选择三杯或生成真实订单：当前版本仍然只让 target user 确认一个主杯，实际凑单由人工处理。

## 本地启动

```bash
npm install
npm run dev
npm test
```

终端显示本地地址后，在浏览器中打开即可。

## 生产构建

```bash
npm run build
npm run preview
```

构建产物会生成在 `dist/` 目录中。

## 文件结构

```text
random-milktea/
├── public/
│   └── favicon.svg
├── src/
│   ├── data/
│   │   ├── products.js
│   │   └── userPreference.js
│   ├── auth/
│   │   └── anonymousAuth.js
│   ├── config/
│   │   └── supabaseClient.js
│   ├── services/
│   │   └── selectionService.js
│   ├── appState.js
│   ├── recommendation.js
│   ├── main.js
│   └── style.css
├── tests/
│   ├── anonymousAuth.test.js
│   ├── selectionService.test.js
│   └── recommendation.test.js
├── supabase/
│   └── migrations/
│       └── create_selections_table.sql
├── index.html
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 后续路线

V0.2 Stage 3 将进行安全加固和部署准备，包括生产环境变量核验、migration 应用检查和匿名提交限流方案评估。
