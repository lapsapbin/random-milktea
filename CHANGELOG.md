# Changelog

本文件记录 `random-milktea` 的重要版本变化。版本发布前的候选改动保留在
`Unreleased`，创建正式 release 时再移动到对应版本。

## [Unreleased]

暂无待发布变更。

## [0.5.1-rc.1] - 2026-07-31

### Added

- 61 个 Starbucks 门店饮品；
- 茉莉奶白、爷爷不泡茶、爆蔗、淡马茶坊共 91 个商品；
- 集中的 catalog semantic inference；
- 可审计的 caffeine / dairy inference evidence；
- morning、afternoon、evening、lateNight 四段时间文案；
- 不新增 state 的 Light Teasing 文案池；
- preference calibration 精确诊断脚本和确定性测试。

### Changed

- 首页从七入口收敛为六入口；
- “给自己一点甜”接管 `dessert-drink`；
- 首页 Idle GIF 改为 `IMG_9232.GIF`；
- 各入口使用独立 seed preference；
- Wake / Fresh 分别进行 Starbucks / 蜜雪冰城冷启动品牌校准；
- Comfort 使用仅针对 Starbucks 的 SKU concentration correction；
- Brand mode 使用中性 seed，不重复添加已选择品牌 bonus；
- Dog favorites 11 项在空历史下冷启动等权。

### Removed

- “想吃点小幸福”入口；
- 实体 cake 商品；
- 满记甜品、古茗、本地甜品店、贡茶及其运行时商品；
- `cake` category。

### Fixed

- unknown caffeine / dairy 不再被当作安全的 `false`；
- 第一次时间文案不再被第二次 Idle 初始化覆盖；
- normalized brand + product name 去重；
- 品牌入口重复 brand bonus；
- SKU 数量导致的 Comfort Starbucks 品牌集中。

### Compatibility

- 无 Supabase schema migration；
- selection history 与 feedback 历史保留；
- `recommendation.js` 核心算法未修改；
- Memory → Feedback 顺序未修改；
- Companion 仍为 presentation-only。

## [0.5.0] - 2026-07-28

### Added

- Chihuahua companion layer；
- Companion state machine；
- Companion GIF presentation；
- Companion personality messages；
- Home experience redesign；
- Emotional selection entry copy。

### Compatibility

- Companion 仅响应 UI 生命周期事件，不参与推荐计算；
- 保留既有 recommendation pipeline、Personal Memory、Feedback Learning 和
  selection submission 行为；
- Companion 消息、GIF 或 View 失败时安全降级，不阻断主要用户流程；
- 保持 Vanilla JavaScript 与 Vite 架构，不引入 React 或 Vue。

## [0.3.0] - 2026-07-27

### Added

- 可跳过的匿名用户口味 onboarding；
- `public.user_preferences` 与 `public.selection_feedback` additive migration；
- 仅允许用户访问本人偏好、反馈和选择历史的 RLS policies；
- `memoryService` Personal Memory 数据访问层；
- 基于显式偏好与最近选择的有界 memory weight adapter；
- “我的口味”页面、最近选择列表和可解释趋势总结；
- Personal Memory 数据、RLS、fallback、UI presentation 和导航测试；
- 局域网 HTTP 移动浏览器可用的安全 UUID v4 fallback。

### Changed

- 应用启动后在匿名身份可用时加载用户偏好和最近选择；
- 推荐入口在原有筛选和加权逻辑前应用轻量 memory bonus；
- 当前限制条件继续保持最高优先级；
- 项目版本更新为 `0.3.0`。

### Security

- Memory 数据继续使用 Supabase Anonymous Authentication；
- 用户只能读取和修改自己的 preferences 与 feedback；
- feedback 写入额外校验关联 selection 属于当前用户；
- 客户端 UUID fallback 使用 `crypto.getRandomValues()`，不使用
  `Math.random()`。

### Compatibility

- 未配置或无法读取 Personal Memory 时完整回退到 V0.2.1 推荐行为；
- onboarding 可跳过，查询或保存失败不会阻断原推荐流程；
- 未修改商品数据或 `recommendation.js` 核心算法。

## [0.2.1] - 2026-07-27

### Release hardening

- 补充 V0.2.1 production release checklist；
- 增加 Vercel 与 Cloudflare Pages 双入口部署文档；
- 收紧测试扫描范围，只运行主项目 `tests/`；
- 完善环境变量、部署状态、安全边界和已知限制说明；
- 扩充 `.gitignore`，覆盖 Vercel、Cloudflare 和本地环境文件。
- 使用线上静态资源指纹确认 production 与 release build 一致。

## [0.2.0] - 2026-07-25

### Added

- 基于真实商品数据和 personal preference profile 的推荐系统；
- 目标与限制条件筛选、weighted random、reroll diversity 和 exploration；
- 可解释推荐理由；
- Supabase Anonymous Authentication；
- `public.selections` migration、RLS 和云端提交；
- 提交加载、重复点击防护、失败重试和成功确认；
- Vercel production deployment；
- Cloudflare Pages mirror deployment preparation；
- Node.js 内置测试覆盖推荐、认证、数据质量和提交服务。

### Security

- 前端只使用 Supabase publishable key；
- RLS 只允许 authenticated 用户插入自己的 selection；
- 不向普通前端用户开放 selections 全表读取、更新或删除；
- 生产诊断不包含匿名 user id、Supabase URL、key 或 payload。
