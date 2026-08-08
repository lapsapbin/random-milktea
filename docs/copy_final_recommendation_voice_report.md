# Copy Final — “为什么推荐这杯”语句库收口

## 1. Scope

本轮只收口 recommendation result 之后的 Companion / Presentation copy：小狗陪用户看结果、介绍商品，并在确有 Memory 时说出记得的内容。没有重新设计推荐系统。

完成内容：

- 读取并核对 explanation generator、Catalog reasons、Memory reasons、formatter、Result fallback、Companion presentation，以及 Copy-B1 / Copy-B2 报告
- 将 54 条静态 Scene-like Catalog assignments 迁移为 Product Observation
- 将 155 个品牌式 generic assignments 从 `小狗先在{brand}看到这杯` 统一为 `小狗在菜单里先翻到这一杯`
- 将动态 brand reason 同步为同一条不带品牌名的 Menu Browsing copy
- 保留 3 条 explicit Memory 模板与 1 条 behavioural history 模板，未改变证据来源或优先级
- 清除 286 个 Catalog recommendation reason source 中的中文句号
- 收敛 reroll 与双风味组合 grammar
- 修复 24 条 Companion pool 中暗示小狗决定、挑选或判断结果的表达，保持消息池数量不变
- 新增 Copy Final 静态与确定性回归测试
- 人工复审 30 组完整 Result Companion + explanation 输出

明确未修改：

- weighted random、ranking、score、weight、exploration、reroll penalty、candidate safety
- selection mode calibration、brand correction、Dog favorites whitelist / probability
- 商品数量、ID、价格、availability、baseWeight、category、goals、flavors、tags 与限制 metadata
- Memory / Feedback 的加权、存储、读取与 selection payload
- Result DOM、CSS、交互、Supabase 与 package version

`src/recommendation.js` 的改动仅位于用户可见 explanation generator；同文件内的筛选、评分、排序和随机选择函数没有改动。

## 2. Existing State

Copy-B1 / Copy-B2 后的真实链路：

```text
product + resolved seed preference + rollCount
  → explainRecommendation() dynamic reasons

explicit Memory / recent selections
  → adjustProductsWithMemory()
  → product.memoryInfluence.reasons

main.renderResult()
  → reroll marker
  → Memory reasons
  → dynamic reasons
  → formatRecommendationExplanation()（最多两条 reason）
  → Catalog goal reason / default / description fallback
  → #result-reason
```

Copy Final 开始时：

| 项目 | 数量 / 状态 |
| --- | ---: |
| Runtime products | 215 |
| Catalog reason assignments | 286 |
| Reason keys | default 215 / refreshing 38 / comfort 15 / energy 11 / dessert 7 |
| Distinct Catalog source reasons | 138 |
| Specific product-observation assignments | 131 |
| Generic assignments | 155 |
| Generic displayed brand variants | 7 |
| Formatter 上限 | 2 reasons |
| Memory templates | 3 explicit + 1 recent-history |

主要遗留问题是：generic reason 像直接读取 brand 字段；54 条 static reason 仍以“适合、想喝、天气、需要”等方式替用户设定场景；Catalog source 仍普遍带 `。`；部分 Companion pool 暗示小狗参与挑选。

## 3. Implementation

### 修改文件

- `src/data/products.js`
  - 54 条 Scene-like reason 改成 Product Observation
  - bulk generic fallback 改成统一菜单翻阅句
  - 所有 Catalog reason source 移除中文句号
- `src/data/v051FourStoreProducts.js`
  - 91 个四店 generic fallback 改成统一菜单翻阅句
- `src/recommendation.js`
  - brand / unknown-tag reason 改成 brand-neutral Menu Browsing
  - category seed 改成 category-backed Product Observation
  - citrus wording 从“醒”收敛为“明显”
  - 不改变 evidence 产生顺序：flavor → category → tag → brand
- `src/recommendationPresentation.js`
  - reroll 改为 `小狗在菜单里又翻到一杯`
  - 两条 flavor reason 自然合并为 `这杯里有 A 和 B 风味`
  - 仍最多展示两条 reason，priority 不变
- `src/services/memoryAdapter.js`
  - 只读核对，无修改
- `src/companion/companionMessages.js`
  - 24 条 presentation copy 收回“替用户挑选”的暗示
  - state、selector、pool size 与 animation mapping 不变
- `index.html`
  - 首次 evidence 产生前的 neutral fallback 改为 `先一起看看这杯`
- `tests/copyFinalRecommendationVoice.test.js`
  - 新增 9 个 Copy Final hard-check tests
- 既有 Copy-B1 / Copy-B2 / recommendation / Companion / punctuation tests
  - 只同步新的 presentation contract

### Assignment 与数据结构

- products：215 → 215
- reason assignments：286 → 286
- 各 reason key 数量：完全不变
- generic assignments：155 → 155
- generic variants：7 个品牌化句子 → 1 个 brand-neutral 菜单句
- static Scene-like assignments：54 → 0
- Scene enum / schema：当前实现没有独立 Scene enum；保留原 goal-specific reason keys，只迁移 value copy

## 4. Voice System

### Product Observation — 主要底座

最终 131 个 specific assignments 均作为商品观察使用。描述只来自既有 name、category、flavors、tags、goals 与已验证 metadata，不补配方、不猜甜度、不承诺体验。

代表句：

- 茉莉茶香和乳香都在，整体比较柔和
- 葡萄果香和多肉口感都比较明显
- 黑糖香比较靠前，珍珠口感软糯
- 柠檬酸香和红茶感都很清楚
- 咖啡感和椰香都在，整体偏清爽

动态 category / flavor / tag reason 也属于商品观察；cold-start seed 只决定哪些已有 evidence 被说出，不再说用户“今天需要”什么。

### Memory — 有证据的 personalization

保持原有真实性边界：

| Evidence | 可见模板 | 边界 |
| --- | --- | --- |
| explicit category | `记得你想多看看${category}` | 用户主动保存后才出现 |
| explicit taste profile | `${profile}口感是你记下过的` | 用户主动保存后才出现 |
| explicit flavor | `${flavor}味也在你的小记录里` | 用户主动保存后才出现 |
| recent category history | `最近刚选过${category}` | 只陈述选过，不升级为喜欢 |

Memory calculation、bonus、priority 与 storage 均未修改。

### Menu Browsing — 少量 Companion presence

稳定使用两条：

- 首次 / generic：`小狗在菜单里先翻到这一杯`
- reroll：`小狗在菜单里又翻到一杯`

不再把 brand 插入 Companion sentence，也不写“小狗给你选了 / 挑好了 / 觉得你应该喝”。在 Catalog evidence 不足的 155 个 assignments 中，重复的诚实 fallback 优先于虚构商品信息。

### Scene Reason — 停用

本仓库没有独立 Scene category，因此没有新增 enum 或重构 schema。本轮将 54 条 active static Scene-like value 全部迁移成 Product Observation；原 goal-specific keys 继续存在，以保持兼容和 reason resolution 行为。

最终静态扫描中以下 framing 为 0：

`适合 / 想喝 / 想吃 / 需要 / 今天 / 时候 / 一刻 / 天气 / 慢慢喝 / 可以看看 / 可以选 / 可以考虑 / 满足感 / 合适 / 分享 / 长时间饮用`

未来如果要表达真实场景，应来自明确 Context / User Input，而不是 Catalog 静态脑补。

## 5. Before / After Examples

| 类型 | Before | After |
| --- | --- | --- |
| generic Catalog | 小狗先在星巴克看到这杯。 | 小狗在菜单里先翻到这一杯 |
| dynamic brand | 小狗在星巴克先翻到这杯 | 小狗在菜单里先翻到这一杯 |
| category seed | 今天可以看看清爽果茶 | 这杯整体偏清爽果茶 |
| category seed | 今天可以看看奶茶 | 这杯的奶茶感会更明显 |
| reroll | 小狗又翻了一杯，默认理由 | 小狗在菜单里又翻到一杯，默认理由 |
| two flavors | 这杯带一点桃子味，这杯带一点柠檬味 | 这杯里有桃子和柠檬风味 |
| static fallback | 小狗正在认真挑这一杯 | 先一起看看这杯 |
| 伯牙绝弦 default | 茶香柔和，适合想慢下来的一刻。 | 茉莉茶香和乳香都在，整体比较柔和 |
| 烤黑糖波波牛乳 comfort | 想喝一杯有分量的甜味时，黑糖和珍珠会很踏实。 | 黑糖香比较靠前，珍珠口感软糯 |
| 茉莉初雪 comfort | 奶香柔和，适合需要一点安稳感的时候。 | 奶香比较柔和，茉莉茶香也在 |
| 冰鲜柠檬水 refreshing | 只是想清清爽爽喝点东西时，柠檬水就很合适。 | 柠檬酸甜很直接，整体偏清爽 |
| 纯绿妍 refreshing | 不想喝甜饮时，一杯纯茶会很干净。 | 纯茶方向，绿茶感干净清楚 |
| 清爽芭乐提 default | 清爽果香很适合天气热或想换口味的时候。 | 白芭乐果香清爽，整体比较轻快 |
| 芒芒甘露 comfort | 想吃芒果甜品时，它能提供比较直接的满足感。 | 芒果风味比较靠前，甜品感也很明显 |
| Companion thinking | 小狗来挑一杯 | 小狗先在旁边等着 |
| Companion result | 小狗先挑到它了 | 结果出来啦，先看看它 |
| Companion supportive | 没关系，小狗重新挑 | 没关系，我们回菜单再看看 |

## 6. Validation

### Hard checks

新增的 `tests/copyFinalRecommendationVoice.test.js` 验证：

1. Catalog source 与 displayed recommendation copy 均不存在中文句号 `。`
2. static Catalog reason 不再使用 Scene-like framing
3. active explanation source 不包含 algorithm-report phrases
4. explanation 与 Companion pool 不包含小狗替用户决定的 forbidden phrases
5. explicit Memory 与 behavioural history 保持不同真实性边界
6. generic / cold-start browsing reason 不依赖品牌名
7. reroll 仍是菜单陪伴语气，不宣称推荐 ownership
8. evidence 产生前 fallback 保持 neutral
9. 215 products、286 assignments 与 reason key 结构不变

### Commands

| Command | Result |
| --- | --- |
| `npm ci` | 通过；仅有既有 allow-scripts warning |
| `npm test` | 296 / 296 passed，0 failed |
| `npm run build` | 通过；Vite 7.3.6，81 modules transformed |
| `node scripts/analyzePreferenceCalibration.js` | 通过，概率完全不变 |
| lint | `package.json` 当前没有 lint script |
| `git diff --check` | 通过 |

Calibration：

- Wake → Starbucks：47.31%
- Fresh → 蜜雪冰城：12.04%
- Comfort → Starbucks：30.94%
- Dog favorites：11 项各 1/11

## 7. Sample Output Review

以下 30 组均由当前 runtime formatter 确定性生成；展示 Companion Result message 与用户最终看到的 explanation。覆盖奶茶、果茶、咖啡、甜品饮、纯茶、热饮、冷饮、cold start、brand seed、Dog favorite、reroll、explicit Memory、history-only 与不同品牌。

| # | Scenario / Product | Companion | Final explanation |
| ---: | --- | --- | --- |
| 1 | 奶茶 / 伯牙绝弦 | 这杯怎么样呀 | 茉莉茶香和乳香都在，整体比较柔和 |
| 2 | 果茶 / 多肉葡萄 | 先一起看看这杯 | 葡萄果香明显，茶感和轻乳酪也在 |
| 3 | 咖啡 / 丝绒拿铁 | 看看这杯是什么味道 | 咖啡感清楚，奶香让口感柔和一些 |
| 4 | 甜品饮 / 芋泥牛奶 | 结果出来啦，先看看它 | 绵密芋泥让它更像一杯甜品饮 |
| 5 | 纯茶 / 纯绿妍 | 这杯已经在这里啦 | 纯茶方向，绿茶感干净清楚 |
| 6 | 热饮 / 热橙美式 | 先陪你看看这一杯 | 热橙风味明亮，咖啡感也在 |
| 7 | 冷饮 / 鲜切西瓜冰茶 | 我们一起看看它 | 西瓜味清爽直接，茶底也在 |
| 8 | 四店 generic / 茉莉奶白 | 这杯怎么样呀 | 小狗在菜单里先翻到这一杯 |
| 9 | Starbucks generic / 加浓全冰精萃美式 | 先一起看看这杯 | 小狗在菜单里先翻到这一杯 |
| 10 | Wake brand seed / 星巴克美式 | 看看这杯是什么味道 | 小狗在菜单里先翻到这一杯 |
| 11 | Fresh brand seed / 冰鲜柠檬水 | 结果出来啦，先看看它 | 小狗在菜单里先翻到这一杯 |
| 12 | Surprise / 白桃乌龙柠檬茶 | 这杯已经在这里啦 | 这杯里有桃子和柠檬风味 |
| 13 | Comfort category seed / 伯牙绝弦 | 先陪你看看这一杯 | 这杯的奶茶感会更明显 |
| 14 | Brand entry / 栀子奶白 | 我们一起看看它 | 小狗在菜单里先翻到这一杯 |
| 15 | Dog favorite specific / 橙 C 美式 | 这杯怎么样呀 | 橙子风味酸甜明亮，咖啡感也在 |
| 16 | Dog favorite generic / 轻芝多肉葡萄 | 先一起看看这杯 | 小狗在菜单里先翻到这一杯 |
| 17 | Reroll dynamic / 白桃乌龙柠檬茶 | 看看这杯是什么味道 | 小狗在菜单里又翻到一杯，这杯里有桃子和柠檬风味 |
| 18 | Reroll generic / 加浓全冰精萃美式 | 结果出来啦，先看看它 | 小狗在菜单里又翻到一杯 |
| 19 | LINLEE / 话梅柠檬茶 | 这杯已经在这里啦 | 话梅和柠檬酸香都比较明显，茶感也在 |
| 20 | 沪上阿姨 / 超鲜多肉葡萄金砖 | 先陪你看看这一杯 | 葡萄果香和多肉口感都比较明显 |
| 21 | 奈雪 / 霸气橙子 | 我们一起看看它 | 橙子果香清楚，整体比较轻快 |
| 22 | 茶百道 / 豆乳玉麒麟 | 这杯怎么样呀 | 豆乳香更明显，口感也比较厚实 |
| 23 | CoCo / 珍珠奶茶 | 先一起看看这杯 | 珍珠带来比较明显的咀嚼感 |
| 24 | Manner / 冰椰拿铁 | 看看这杯是什么味道 | 椰香让咖啡口感轻一些 |
| 25 | energy / 特浓鸭屎香手打柠檬茶 | 结果出来啦，先看看它 | 浓茶感和柠檬酸香都比较突出 |
| 26 | default / 特浓鸭屎香手打柠檬茶 | 这杯已经在这里啦 | 鸭屎香茶味更突出，柠檬酸香也很清楚 |
| 27 | Explicit Memory / 蜜桃四季春 | 先陪你看看这一杯 | 记得你想多看看果茶，清爽口感是你记下过的 |
| 28 | Behaviour history only / 蜜桃四季春 | 我们一起看看它 | 最近刚选过果茶 |
| 29 | Explicit Memory + history / 蜜桃四季春 | 这杯怎么样呀 | 记得你想多看看果茶，清爽口感是你记下过的 |
| 30 | Unknown positive tag / 冰鲜柠檬水 | 先一起看看这杯 | 小狗在菜单里先翻到这一杯 |

人工复审结论：30 组均保持同一只安静 Companion 的口吻；没有算法术语、心理判断、品牌字段硬塞、行为升级为偏好或小狗宣称推荐 ownership。双风味与 reroll 在首轮抽样中发现的重复 grammar 已做最小 formatter 修正。

## 8. Key Findings

1. Scene 并不是 schema category，而是散落在 54 个 goal-specific value 中；保留 key、迁移 value 即可完成停用，无需动推荐架构
2. 155 个 generic products 的根本限制是 evidence 不足；统一菜单句比按品牌造 7 个模板更自然、更诚实
3. 用户对“小狗在说话”的感知来自 Result Companion + explanation 的组合，不需要每条 Product Observation 都写“小狗”
4. explicit Memory 是当前唯一可安全使用“记得 / 小记录”的 personalization；recent history 仍只能陈述发生过的行为
5. 一条句子单看自然不代表组合自然；双风味与菜单 fallback 的重复正是在 30 组组合审阅中被发现
6. Companion presentation 中的“挑到 / 觉得 / 交给小狗”会模糊决策边界，即使它们不在 `#result-reason` 内也需要同步收口

## 9. Remaining Issues

需要 Fairy 继续凭语感判断、但不影响真实性或架构安全的点：

- `小狗在菜单里先翻到这一杯` 在 155 个 evidence-sparse assignments 中会高频重复；若要减少重复，前提应是未来补充可验证 Catalog evidence，而不是继续写 variation
- `这杯整体偏清爽果茶 / 这杯的奶茶感会更明显` 是 category-level observation，真实但相对泛；可由 Fairy 决定是否保留现有克制度
- `纯茶方向，绿茶感干净清楚`、`配料简单，绿茶感比较清楚` 等少数句子的口语节奏仍有主观空间
- Result Companion pool 与 Menu Browsing fallback 的组合已经避免明显重复，但随机组合的“轻 / 克制”程度仍可由 Fairy 做最终听感选择
- `index.html` 中“替你选好啦”等 app-level 任务文案不宣称是小狗决定，且不属于本轮 explanation library；若未来要统一全产品主体视角，应另开明确的全局 copy scope

## 10. Next Steps

真正必要的后续只剩：

1. Fairy 对下方 15 条最终文案 / 组合做最后语感取舍
2. 若确认文案，即可把 Copy Final 纳入 V0.5.2 release regression
3. 若希望减少 155 个 generic fallback 的重复，先建立独立、可验证的 Catalog evidence enrichment 任务；不要从商品名或常识猜配方

### Fairy 人工复核清单

| # | 最终文案 / 组合 | 建议检查点 |
| ---: | --- | --- |
| 1 | 这杯怎么样呀 / 茉莉茶香和乳香都在，整体比较柔和 | 首页核心奶茶语气是否足够自然 |
| 2 | 先一起看看这杯 / 葡萄果香明显，茶感和轻乳酪也在 | “也在”的口语感 |
| 3 | 看看这杯是什么味道 / 咖啡感清楚，奶香让口感柔和一些 | 咖啡 observation 是否太像测评 |
| 4 | 这杯已经在这里啦 / 纯茶方向，绿茶感干净清楚 | “纯茶方向”的自然度 |
| 5 | 先陪你看看这一杯 / 热橙风味明亮，咖啡感也在 | “也在”的克制度 |
| 6 | 这杯怎么样呀 / 小狗在菜单里先翻到这一杯 | Companion message 与 generic reason 的组合 |
| 7 | 看看这杯是什么味道 / 小狗在菜单里先翻到这一杯 | generic reason 的信息量是否可接受 |
| 8 | 这杯已经在这里啦 / 这杯里有桃子和柠檬风味 | 双风味 grammar |
| 9 | 先陪你看看这一杯 / 这杯的奶茶感会更明显 | category-level observation 是否太泛 |
| 10 | 结果出来啦，先看看它 / 小狗在菜单里又翻到一杯 | reroll action 的自然度 |
| 11 | 先陪你看看这一杯 / 记得你想多看看果茶，清爽口感是你记下过的 | 两条 explicit Memory 是否过密 |
| 12 | 我们一起看看它 / 最近刚选过果茶 | history-only 是否足够克制 |
| 13 | 这杯已经在这里啦 / 话梅和柠檬酸香都比较明显，茶感也在 | 长 observation 的口语节奏 |
| 14 | 先陪你看看这一杯 / 葡萄果香和多肉口感都比较明显 | “多肉口感”的自然度 |
| 15 | 结果出来啦，先看看它 / 浓茶感和柠檬酸香都比较突出 | energy goal 下不承诺提神是否仍有信息量 |

## Out of Scope / Future Work

- 推荐概率、排序、权重、探索率与 reroll penalty
- Memory / Feedback 学习逻辑
- 商品 ontology 或大规模商品池重建
- 缺少证据商品的配方核验
- LLM / AI recommendation layer
- 全站非 explanation 文案的主体视角重写

本轮没有 push、PR、merge 或 deploy。
