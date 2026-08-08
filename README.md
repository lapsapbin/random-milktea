# sipplz / random-milktea

sipplz 是一个移动端优先的小狗陪伴型饮品选择助手。它帮助两位亲近的用户在不反复比较菜单的情况下挑一杯饮品，也把选择过程做成一份轻量的小礼物。

当前版本：**V0.5.3 — Companion Voice Hotfix**

`sipplz.com` 当前运行已验证的 V0.5.3 production build；V0.5.2 继续保留为回滚基线，详见 [V0.5.3 Release Report](docs/v0.5.3_companion_voice_hotfix_release_report.md)。

[在线体验](https://sipplz.com) ·
[V0.5.3 Release Notes](docs/v0.5.3-release-notes.md) ·
[Final Release Audit](docs/final_release_audit_and_production_launch_report.md) ·
[Changelog](CHANGELOG.md)

## 产品定位

sipplz 不是商业级完整菜单数据库，也不是聊天机器人。它维护一个经过人工筛选的真实饮品池，并由 Chihuahua Companion 在首页、选择过程和结果页提供安静、自然的陪伴。

当前不维护实体蛋糕或独立甜品店。“给自己一点甜”包含星冰乐、果昔、奶油饮品、巧克力饮品等甜品感饮品，但不是实体甜点入口。

## 六个首页入口

- 醒醒脑袋
- 给自己一点甜
- 清爽一下
- 暖暖一杯
- 就想喝这家
- 小狗私藏

用户也可以使用“不想选，直接替我决定”的 surprise 流程。首次访问会显示一次非阻塞 Surprise 卡片。

## Catalog

当前 catalog 以 [`src/data/products.js`](src/data/products.js) 为 source of truth：

- 215 个商品；
- 210 个 available 商品；
- 5 个 pending validation 商品；
- 16 个拥有 available 商品的品牌；
- 11 项小狗私藏 curated whitelist；
- 0 个实体 cake；
- normalized brand + product name 重复为 0。

重要品牌包括：

- Starbucks（星巴克）
- 蜜雪冰城
- 喜茶
- 霸王茶姬
- 瑞幸咖啡
- 茉莉奶白
- 爷爷不泡茶
- 爆蔗
- 淡马茶坊
- Manner Coffee、奈雪的茶、茶百道等

商品价格、供应和配方可能随地区、门店及时间变化。未知的咖啡因、乳制品、糖度和温度 metadata 使用 `null` 或 `[]`，不会靠常识补全。

## 推荐结构

```text
catalog products
→ Memory adjustment
→ Feedback adjustment
→ homepage scope
→ selection-mode calibration
→ restrictions
→ existing weighted random
→ result
```

- Chihuahua Companion 只负责文案、GIF、动画和 aria presentation，不参与候选、权重或结果决定。
- selection-mode calibration 是对现有 `baseWeight` 的小范围入口校准，不是第二套推荐算法。
- `recommendation.js` 中的 weighted random、20% exploration、preference cap 和 recent-result multiplier 保持原实现。
- Memory 先于 Feedback，二者只做有界调整，不能绕过当前 restrictions。
- caffeine / dairy 使用保守三态语义：选择“不要咖啡因”或“不要奶”时，只有明确为 `false` 的商品可以通过；`null` 不被视为安全。

详细校准数据见
[Phase 4.4C Preference Weight Calibration Report](docs/v0.5.1_phase_4_4c_preference_weight_calibration_report.md)。

## 冷启动偏好

- 醒脑入口只给予 Starbucks 单一正向品牌 bonus，使其更常出现但不垄断。
- 清爽入口只给予蜜雪冰城适度品牌 bonus，其他清爽饮品保留探索机会。
- 给自己一点甜使用中性 seed，并校正 Starbucks SKU 数量集中。
- 暖暖一杯与品牌入口使用中性 seed；品牌入口不会重复添加用户已经主动选择的品牌 bonus。
- 小狗私藏的 11 项在空历史下等权；Memory 和 Feedback 仍可保留各自历史增量。
- surprise 继续使用已通过分布保护审计的 general seed。

## Chihuahua Companion

Companion 保持以下 presentation states：

`booting`、`idle`、`thinking`、`resultReady`、`celebrating`、`liked`、`supportive`、`gentleError`。

- 首页 Idle 使用 `/chihuahua/IMG_9232.GIF`；
- 首次有效 Idle 会依据浏览器本地时间使用 morning、afternoon、evening 或 lateNight 文案；
- 后续 Idle 回到普通 8 句文案池；
- Result Ready 有 7 句普通文案，并以 25% 概率使用 6 句 Light Teasing 文案；
- Light Teasing 复用 `resultReady`，没有新增 state；
- GIF 失败和 reduced-motion 都有安全 fallback。

## Personal Memory、Feedback 与 Supabase

- Supabase Anonymous Authentication 创建或恢复匿名身份；
- `public.selections` 保存用户确认的选择；
- `public.user_preferences` 保存可选的显式偏好；
- `public.selection_feedback` 保存 liked / disliked；
- RLS 限制用户只能访问自己的记录；
- Supabase 不可用时，本地选择流程仍能工作，云端操作显示安全 fallback。

V0.5.2 没有新增数据库 migration，不改变现有 selection history 或 feedback 数据。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| Frontend | Vite、Vanilla JavaScript、HTML、CSS、ES Modules |
| Recommendation | 本地 catalog、规则筛选、Memory / Feedback adapters、加权随机 |
| Authentication | Supabase Anonymous Authentication |
| Database | Supabase PostgreSQL + RLS |
| Testing | Node.js 内置 test runner |
| Deployment | 静态 `dist`，由 Nginx 或静态托管平台提供 |

生产依赖仅包含 `@supabase/supabase-js`。

## 项目结构

```text
public/chihuahua/                  本地 Chihuahua GIF
src/companion/                    Companion 状态、文案、presentation、view
src/data/products.js              Catalog source of truth
src/data/catalogValidation.js     Schema 与 normalized identity 校验
src/data/selectionModePreference.js
src/services/memoryAdapter.js
src/services/feedbackAdapter.js
src/services/selectionModeWeightAdapter.js
src/homeSelectionAdapter.js
src/recommendation.js             既有筛选与 weighted random
scripts/                          Catalog mapping 与确定性诊断
supabase/migrations/              selections、Memory、Feedback 与 RLS
tests/                            稳定的 Node 测试
docs/                             阶段报告、发布说明和部署 runbook
```

## 本地开发

要求 Node.js 20 或更高版本。

```bash
npm ci
cp .env.example .env
npm run dev
```

本地和构建环境使用：

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

只允许前端 publishable key。不要提交 `.env`，也不要把 `service_role` 或其他服务器密钥放入 `VITE_` 变量。

缺少 Supabase 配置时，应用保留本地推荐能力，但匿名身份、Memory、Feedback 和云端确认会进入 fallback。

## 数据库准备

现有 migration：

```text
supabase/migrations/create_selections_table.sql
supabase/migrations/20260727_create_personal_memory.sql
```

它们覆盖 selections、user_preferences、selection_feedback 和对应 RLS。V0.5.2 不需要新 migration。

## 测试与诊断

```bash
npm test
npm run build
node scripts/generateCatalogMapping.js
node scripts/analyzePreferenceCalibration.js
node scripts/analyzePreferenceCalibration.js --format json
```

测试覆盖 catalog、语义推断、restrictions、Memory、Feedback、Supabase service fallback、Companion、六入口、候选池安全、selection payload 和精确权重分布。

## 构建与部署

```bash
npm ci
npm test
npm run build
npm run preview
```

`dist` 是构建产物且不提交 Git。Nginx 的安全发布、备份和回滚步骤见
[V0.5.1 RC Nginx Deployment Runbook](docs/v0.5.1-rc.2-nginx-deployment-runbook.md)。

## 已知限制

- 商品价格、库存和配方不是实时数据；
- 5 个 pending 商品不会进入运行时推荐；
- 仍有大量 caffeine / dairy metadata 为 unknown，严格限制下候选池会明显缩小；
- Personal Memory 使用显式偏好和简单历史，不是机器学习；
- 匿名 session 会随浏览器数据清除而变化；
- 自动化测试覆盖核心逻辑，生产 Supabase 已完成隔离验证；真实 iPhone Safari 与 Nginx 发布路径仍是部署阶段的独立 gate；
- 仓库已有指向较早内容的 `v0.5.1-rc.1` 历史 tag；它保持不变，当前稳定回滚 tag 为 `v0.5.1-rc.2`。

## 发布状态

V0.5.2 已完成代码、推荐、Catalog、Supabase、响应式浏览器与 public production smoke。生产部署使用 audited application commit `ec97fa6ed03674e59f809dae2f2a8c85a1e5455a` 的 clean build；详细部署证据、独立验证和回滚路径见 Final Release Audit。
