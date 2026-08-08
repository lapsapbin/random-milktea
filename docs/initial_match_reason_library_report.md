# Initial Match Reason Library — 重建「为什么推荐这杯」的初始推荐解释

日期：2026-08-08
分支：`feature/v0.5.2-gift-polish`
审计基线 HEAD：`e956a5238f711fb902782541fb5886d25aa18498`

## 1. Scope

本轮只修改 Result 页 `#result-reason` 背后的 recommendation explanation / presentation path。目标是让「为什么推荐这杯」说明真实的本次选择路径与商品匹配，而不是继续使用 Companion presence 填充。

完成内容：

- 新建 Initial Match evidence adapter，覆盖 Energy、Refreshing、Comfort、Hot、Brand 与 Dog Favorites 六种显式入口
- 把“当前用户 intent”与商品已有 category / flavor / tag / temperature 特征组合成自然短句
- 明确分离 `causalEvidence` 与 `observationEvidence`，避免把商品字段本身误写成算法因果
- 将 155 个 Menu Browsing generic assignments 改为保守的 category Product Observation
- 移除 dynamic brand / unknown-tag 路径中的 Menu Browsing reason
- reroll 不再添加“又翻到一杯”，继续显示同一 intent 的真实理由
- formatter 在有 Memory 时稳定展示“一条真实 Memory + 一条本次 Initial Match”
- evidence 尚未生成前的 HTML 占位改为 neutral 状态说明
- 新增确定性 evidence、scope、Memory、reroll 与 hard-copy regression tests
- 对 30 组真实商品 / explanation 组合生成只读 trace

明确没有修改：

- Recommendation weight 数值、加分、校准、weighted random、ranking、candidate filtering、exploration rate、reroll penalty
- Dog Favorites whitelist / probability
- Memory / Feedback 权重、数据读取、存储与 selection payload
- 商品数量、ID、价格、availability、baseWeight、category、goals、flavors、tags、temperature 或限制 metadata
- 页面 DOM、CSS、Result Companion animation / state / selector
- `src/companion/companionMessages.js` 的本轮内容

本轮开始时记录的 `src/companion/companionMessages.js` SHA-256 为 `c87ec9c221dc36febd9ec45776bf0b9683ac43f675bab81a5193f9fe91d0c004`；完成后完全一致。仓库中该文件相对 HEAD 的既有未提交 diff 属于上一轮 Copy Final，本轮没有再改动。

## 2. Previous Problem

上一轮 Copy Final 正确完成了 Scene-like copy、句号、Memory truthfulness、品牌硬编码与 ownership 边界收口，但把下列句子作为 Why Recommendation generic fallback：

- `小狗在菜单里先翻到这一杯`
- reroll 时的 `小狗在菜单里又翻到一杯`

它们表达 Companion presence，却不含 recommendation information，无法回答“为什么是这杯”。修改前的真实规模为：

| 项目 | 数量 |
| --- | ---: |
| Runtime products | 215 |
| Recommendation reason assignments | 286 |
| Menu Browsing generic assignments | 155 |
| specific Product Observation assignments | 131 |

本轮后，active Why path 中 Menu Browsing reason 为 0；Companion 区域仍独立承担陪伴与 reaction，本轮未修改。

## 3. Recommendation Evidence Map

### 3.1 真实运行链路

```text
Catalog products
  ↓
Memory adjustment
  - explicit preference bonus
  - recent history bonus
  ↓
Feedback adjustment
  - liked / disliked weight delta
  ↓
Home selection scope
  - Hot: temperature includes hot
  - Brand: exact selected brand
  - Dog Favorites: exact 11-ID whitelist
  - Goal / Surprise: no pre-scope reduction
  ↓
Selection-mode calibration
  - Comfort: Starbucks catalog concentration correction
  - Dog Favorites: neutral base + preserved history delta
  ↓
Seed resolution
  - Energy: neutral seed + Starbucks brand bonus 2
  - Refreshing: neutral seed + Mixue brand bonus 8
  - Comfort / Hot / Brand / Dog: neutral seed
  - Surprise: static cold-start seed
  ↓
Candidate filtering
  - available
  - selectedGoal ∈ product.goals
  - active restrictions
  ↓
Weighted selection
  - baseWeight + capped preference feature bonus + dairy adjustment
  - 20% uniform exploration branch
  - previous product reroll multiplier 0.3
  ↓
Selected product
  ↓
Why presentation
  - explicit Memory / behavioural history reason
  - Initial Match from the actual selection path
  - seed-backed Product Observation
  - Catalog Product Observation fallback
  ↓
#result-reason
```

### 3.2 哪些因素是真实 recommendation evidence

| Factor | 是否改变推荐 | 本轮是否进入 Why | 处理 |
| --- | --- | --- | --- |
| selected goal | 是，过滤 candidate eligibility | 是 | Initial Match 的 `causalEvidence` |
| Hot entry | 是，先过滤到 hot-capable products | 是 | `想喝暖一点的，这杯有热饮选项` |
| Brand entry | 是，先过滤到 exact brand | 是 | 当前品牌 intent + category observation |
| Dog Favorites entry | 是，过滤到 11-ID whitelist | 是 | 私藏入口 intent + category observation |
| category / flavor / tag positive seed | 是，改变 normal weighted branch 的 weight | 是，但只作商品观察 | 只有 positive score 才生成，未知 tag 不泄漏 raw key |
| Energy Starbucks +2 | 是，改变 weight | 不说成品牌偏好 | goal eligibility + product observation 已提供安全因果；内部 calibration 不冒认用户偏好 |
| Fresh Mixue +8 | 是，改变 weight | 不说成品牌偏好 | 同上 |
| Comfort Starbucks factor | 是，改变 mode weight | 不进入用户可见解释 | 内部 SKU concentration correction |
| Memory explicit / history | 是，改变 baseWeight | 是 | explicit 与 history 使用不同 truth boundary |
| Feedback liked / disliked | 是，改变 baseWeight | 当前不进入 Why | 当前 adapter 没有 display reason contract |
| baseWeight | 是，改变 probability | 不进入 Why | Catalog ranking prior，不适合直接翻译为用户句子 |
| exploration branch | 是，20% 时绕过 weight 比例 | 不进入 Why | 当前 selection result 不保留 branch provenance |
| reroll penalty | 是，前一商品乘 0.3 | 不进入 Why | 不把内部多样性机制写成理由 |
| restrictions | 是，改变 eligibility | 当前不进入 Why | 安全约束，不作为商品赞美或用户心理判断 |

### 3.3 Item metadata 与 recommendation evidence 的边界

Initial Match evidence 对象明确拆成：

- `causalEvidence`：本次确实改变候选范围或 selection path 的 goal / temperature / brand / whitelist
- `observationEvidence`：用于描述被选中商品的真实 category / flavor / tag / temperature

例如 `Fresh → 冰鲜柠檬水`：

- 因果：`goal:refreshing` 让商品通过 goal filter
- 商品观察：`flavor:lemon`
- 用户显示：`想清爽一下的，这杯柠檬酸香会更明显`

`flavor:lemon` 单独存在时不会被误写成“你想喝柠檬”；只有当前明确 intent 与真实 selection path 同时存在，才组成 Initial Match。

## 4. Initial Match Reason Design

| Family | 真实因果 | Product Observation 来源 | 当前输出结构 |
| --- | --- | --- | --- |
| IM-ENERGY | `selectedGoal=energy` 且 product goals 含 energy | coffee category；pure-tea / tea-forward；否则 category | `想醒醒脑袋的，…` |
| IM-REFRESHING | `selectedGoal=refreshing` 且 product goals 含 refreshing | 已有 fruit flavor；light tag；否则 category | `想清爽一下的，…` |
| IM-COMFORT | `selectedGoal=comfort` 且 product goals 含 comfort | sweet tag；coffee + verified dairy tag；否则 category | `想喝点甜的，…` |
| IM-HOT | Hot scope 且 temperature 含 hot | temperature hot | `想喝暖一点的，这杯有热饮选项` |
| IM-BRAND | Brand scope 且 exact selected brand 相等 | category | `想喝{brand}的，…` |
| IM-DOG-FAVORITE | Product ID 在现有 11-ID whitelist | category | `想看看小狗私藏的，…` |
| Surprise | 没有 explicit current intent | 不生成 Initial Match | 进入 seed observation 或 Catalog fallback |

所有 family 先验证 causal condition；不满足时返回空 reason。新 copy 中没有 `刚刚`、中文句号、算法术语或 Menu Browsing。

## 5. Product Observation Role

Product Observation 回答“这杯本身是什么样”，Initial Match 回答“本次 intent 为什么能和这杯连起来”。两者可以融合成一句，但证据层保持分离。

当前 observation 优先使用：

1. 有明确 fruit flavor 时，说该 flavor
2. Energy 中的 coffee / pure-tea / tea-forward
3. Comfort 中的 sweet / creamy signal
4. 其他情况使用保守 category

155 个旧 generic assignments 现在使用五个 category Product Observation：

| Fallback | 数量 |
| --- | ---: |
| `这杯是果茶方向` | 49 |
| `这杯是纯茶方向` | 5 |
| `这杯是奶茶方向` | 17 |
| `这杯整体偏甜品感` | 45 |
| `这杯是咖啡方向` | 39 |

这些句子比 Menu Browsing 更有商品信息，但仍明确属于保守 observation；它们不会伪装成更细的配方、口感或本次因果。

## 6. Memory Role

Memory evidence 与文案边界保持不变：

| Evidence | 可见方式 | Truth boundary |
| --- | --- | --- |
| explicit category | `记得你想多看看果茶` | 用户主动保存 |
| explicit taste | `清爽口感是你记下过的` | 用户主动保存 |
| explicit flavor | `桃子味也在你的小记录里` | 用户主动保存 |
| recent history | `最近刚选过果茶` | 只陈述行为，不升级为喜欢 |

formatter 的最终顺序调整为：

1. reroll marker（仅内部，展示时移除）
2. 第一条 Memory reason
3. Initial Match
4. 剩余 Memory reasons
5. seed-backed Product Observations

展示仍最多两条。结果是：有显式 Memory 时显示“一条记忆 + 一条本次匹配”；无 Initial Match 的 Surprise 仍可显示两条真实 Memory / Product Observation。首发阶段由 Initial Match 解释这次输入，长期使用再由真实 Memory 增强 personalization。

## 7. Before / After

| Scenario | Before | After | 真实依据 |
| --- | --- | --- | --- |
| Energy / Starbucks generic | 小狗在菜单里先翻到这一杯 | 想醒醒脑袋的，这杯是咖啡方向 | energy goal eligibility + coffee category |
| Fresh / Mixue | 小狗在菜单里先翻到这一杯 | 想清爽一下的，这杯柠檬酸香会更明显 | refreshing goal eligibility + lemon flavor |
| Comfort / sweet milk tea | 小狗在菜单里先翻到这一杯 | 想喝点甜的，这杯甜味会更明显 | comfort goal eligibility + sweet tag |
| Hot | 小狗在菜单里先翻到这一杯 | 想喝暖一点的，这杯有热饮选项 | hot scope + temperature metadata |
| Brand / 奈雪 | 小狗在菜单里先翻到这一杯 | 想喝奈雪的茶的，这杯是奶茶方向 | exact brand scope + category |
| Dog favorite | 小狗在菜单里先翻到这一杯 | 想看看小狗私藏的，这杯是果茶方向 | exact whitelist scope + category |
| Reroll | 小狗在菜单里又翻到一杯 | 想清爽一下的，这杯柠檬酸香会更明显 | 当前 intent 不变；reroll action 留给 Companion layer |
| Surprise / no displayable seed evidence | 小狗在菜单里先翻到这一杯 | 这杯是咖啡方向 | 无 explicit intent；只给诚实 Product Observation |

## 8. Generic Fallback Audit

### 8.1 155 条旧 generic assignments 的去向

- Menu Browsing active assignments：155 → 0
- Category Product Observation assignments：0 → 155
- Product / reason key 结构：保持 215 products / 286 assignments

Initial Match 是运行时、path-dependent 的，不能把 155 条静态 assignment 虚构成一个互斥总数。按真实入口分别审计如下，计数之间会重叠：

| Selection path | 155 个 generic products 中可得到 Initial Match |
| --- | ---: |
| Energy | 67 |
| Refreshing | 65 |
| Comfort | 93 |
| Hot | 1 |
| Brand（以商品自己的真实品牌进入） | 155 |
| Dog Favorites | 4 |
| Surprise | 0 |

### 8.2 Surprise / cold-start 缺口

Surprise 没有当前用户 intent，因此本轮拒绝生成伪 Initial Match：

| Surprise generic 状态 | 数量 |
| --- | ---: |
| 有 positive seed feature，可显示 seed-backed Product Observation | 95 |
| 无 displayable seed evidence，只能使用 category fallback | 60 |
| 其中仅由 baseWeight / exploration 等内部机制仍可出现 | 60 |

这 60 条是当前真正的 evidence-insufficient scope。它们不是文案问题：现有 selection result 不保留 per-roll exploration provenance，Catalog 又没有足够的 verified product detail。继续写更丰富的理由会变成虚构，因此保留 category observation 并在 Future Work 记录数据瓶颈。

## 9. Explanation Trace

以下 30 组由当前 production functions 只读生成。每组先验证 selected product 确实位于 scope + goal-filtered candidate pool，再生成最终显示。

| # | User input / Selected product | Actual algorithm evidence | Generated explanation |
| ---: | --- | --- | --- |
| 1 | Wake / 星巴克·加浓全冰精萃美式 | goal energy；category coffee；Starbucks +2 仅为内部 calibration | 想醒醒脑袋的，这杯是咖啡方向 |
| 2 | Wake / 星巴克·馥芮白 | goal energy；category coffee；Starbucks +2 不冒认偏好 | 想醒醒脑袋的，这杯是咖啡方向 |
| 3 | Wake / 奈雪·霸气橙子 | goal energy；tag tea-forward | 想醒醒脑袋的，这杯茶感会更明显 |
| 4 | Wake / 蜜雪·蜜桃四季春 | goal energy；tag tea-forward | 想醒醒脑袋的，这杯茶感会更明显 |
| 5 | Wake / LINLEE·鸭屎香手打柠檬茶 | goal energy；tag tea-forward | 想醒醒脑袋的，这杯茶感会更明显 |
| 6 | Fresh / 蜜雪·冰鲜柠檬水 | goal refreshing；flavor lemon；Mixue +8 不冒认偏好 | 想清爽一下的，这杯柠檬酸香会更明显 |
| 7 | Fresh / 喜茶·多肉葡萄 | goal refreshing；flavor grape | 想清爽一下的，这杯葡萄果味会更明显 |
| 8 | Fresh / 奈雪·霸气橙子 | goal refreshing；flavor orange | 想清爽一下的，这杯橙子果味会更明显 |
| 9 | Fresh / 霸王茶姬·花田乌龙 | goal refreshing；category pure-tea | 想清爽一下的，这杯是纯茶方向 |
| 10 | Fresh / 沪上阿姨·西瓜杨枝甘露 | goal refreshing；flavor watermelon | 想清爽一下的，这杯西瓜果味会更明显 |
| 11 | Comfort / 喜茶·烤黑糖波波牛乳 | goal comfort；tag sweet | 想喝点甜的，这杯甜味会更明显 |
| 12 | Comfort / 星巴克·馥芮白 | goal comfort；category coffee + tag creamy | 想喝点甜的，这杯咖啡感和奶香都在 |
| 13 | Comfort / 奈雪·茉莉初雪 | goal comfort；category milk-tea | 想喝点甜的，这杯是奶茶方向 |
| 14 | Comfort / 沪上阿姨·血糯米奶茶 | goal comfort；tag sweet | 想喝点甜的，这杯甜味会更明显 |
| 15 | Hot / 喜茶·纯绿妍 | Hot scope；temperature hot | 想喝暖一点的，这杯有热饮选项 |
| 16 | Hot / 霸王茶姬·伯牙绝弦 | Hot scope；temperature hot | 想喝暖一点的，这杯有热饮选项 |
| 17 | Brand 星巴克 / 加浓全冰精萃美式 | exact brand scope；category coffee | 想喝星巴克的，这杯是咖啡方向 |
| 18 | Brand 喜茶 / 多肉葡萄 | exact brand scope；category fruit-tea | 想喝喜茶的，这杯是果茶方向 |
| 19 | Brand 奈雪 / 茉莉初雪 | exact brand scope；category milk-tea | 想喝奈雪的茶的，这杯是奶茶方向 |
| 20 | Brand 霸王茶姬 / 伯牙绝弦 | exact brand scope；category milk-tea | 想喝霸王茶姬的，这杯是奶茶方向 |
| 21 | Brand 蜜雪 / 冰鲜柠檬水 | exact brand scope；category fruit-tea | 想喝蜜雪冰城的，这杯是果茶方向 |
| 22 | Dog Favorite / 瑞幸·橙 C 美式 | exact Dog whitelist；category coffee | 想看看小狗私藏的，这杯是咖啡方向 |
| 23 | Dog Favorite / 喜茶·轻芝多肉葡萄 | exact Dog whitelist；category fruit-tea | 想看看小狗私藏的，这杯是果茶方向 |
| 24 | Dog Favorite / 霸王茶姬·伯牙绝弦 | exact Dog whitelist；category milk-tea | 想看看小狗私藏的，这杯是奶茶方向 |
| 25 | Surprise / LINLEE·白桃乌龙柠檬茶 | no current intent；positive flavor/category/tag/brand seed features | 这杯里有桃子和柠檬风味 |
| 26 | Surprise / 星巴克·加浓全冰精萃美式 | no current intent；no displayable positive seed feature | 这杯是咖啡方向 |
| 27 | Surprise / 茉莉奶白·茉莉奶白 | no current intent；positive tea-forward tag | 这杯的茶感更明显 |
| 28 | Reroll Fresh / 蜜雪·冰鲜柠檬水 | same refreshing goal；lemon flavor；reroll penalty internal only | 想清爽一下的，这杯柠檬酸香会更明显 |
| 29 | Explicit Memory + Fresh / 蜜桃四季春 | explicit fruit-tea memory；goal refreshing；flavor peach | 记得你想多看看果茶，想清爽一下的，这杯桃子果味会更明显 |
| 30 | History-only + Fresh / 蜜桃四季春 | recent category event；goal refreshing；flavor peach | 最近刚选过果茶，想清爽一下的，这杯桃子果味会更明显 |

全部 30 个 selected product 均通过对应 candidate eligibility 检查。trace 不写 Supabase，不修改真实用户数据，也没有把 internal bonus、probability、exploration 或 reroll multiplier放进用户 copy。

## 10. Validation

### Hard checks

新增 `tests/initialMatchReasonLibrary.test.js`，覆盖：

1. Companion message pool 当前基线 SHA-256 byte-stable
2. Energy / Fresh / Comfort 只有在真实 selected goal 与 product eligibility 同时成立时生成
3. Hot / Brand / Dog Favorite 只有在真实 scope condition 成立时生成
4. flavor / category / tag reason 可追溯到 positive seed weight evidence
5. Surprise 不伪造 current intent
6. reroll 保留当前 intent，不添加 Menu Browsing
7. explicit Memory 与 history-only 保持真实性边界
8. active Why copy 不含 Menu Browsing、`刚刚`、中文句号、算法报告或 unsupported Scene inference

### Commands

| Command | Result |
| --- | --- |
| `npm ci` | 通过；23 packages installed；仅有既有 allow-scripts warning |
| `npm test` | 304 / 304 passed，0 failed |
| `npm run build` | 通过；Vite 7.3.6，82 modules transformed |
| `node scripts/analyzePreferenceCalibration.js` | 通过；概率基线不变 |
| `git diff --check` | 通过 |
| lint | `package.json` 无 lint script |

Calibration regression：

- Wake → Starbucks：47.31%
- Fresh → Mixue：12.04%
- Comfort → Starbucks：30.94%
- Dog Favorites：11 项各 1/11

## 11. Key Findings

1. Why Recommendation 的最可靠首发证据不是长期画像，而是当前 selection path：goal、Hot、Brand 与 Dog Favorites 都能提供稳定因果
2. 商品 metadata 只能作为 Product Observation；只有先验证 selection path，才能和当前 intent 融合成 Initial Match
3. 155 条 generic assignment 并非全部“没有信息”：显式入口下可从 goal / brand / temperature / whitelist 还原真实依据；此前只是没有转成 copy
4. Surprise 是主要解释瓶颈：没有当前 intent，且 60 个 generic products 没有 displayable positive seed evidence
5. 当前 selection API 不返回“本次是否走 exploration”或选中时的 evidence snapshot，因此 Surprise 的 per-roll weight causality无法被 presentation 精确证明；本轮选择克制的 Product Observation
6. Memory 可以安全加强 personalization，但 history 仍只能陈述选过，不能升级为喜欢
7. Menu Browsing 适合 Companion presence，不适合 Why；从 active reason path 移除后，两层职责重新清楚

## 12. Out of Scope / Future Work

- Recommendation Engine 若未来需要严格解释每一次 weighted / exploration 选择，应返回只读 provenance（selected branch 与 contributing evidence）；本轮未改 selection architecture
- Feedback weight delta 当前没有对应的用户可见 evidence contract；本轮不新增，也不假装成 Memory
- 60 个 Surprise generic products 缺少 displayable causal evidence；未来只能通过 verified Catalog enrichment 或 provenance 改善，不能靠猜配方
- Comfort goal 的部分商品只有 goal assignment + category observation；若语感仍太泛，需要先审计 goal metadata 证据，而不是直接写更强的甜味承诺
- baseWeight、concentration correction、restrictions 与 reroll penalty 的产品策略是否应对用户解释，需要独立产品决策
- Companion Result message、pool、animation、selector 与全局 UI copy 均不在本轮范围

## 13. Next Steps

真正必要的下一步只有两项：

1. Fairy 人工复核下方 Initial Match 语感，重点判断 category-level fallback 是否足够自然
2. 若要消除 Surprise 的 60 条 evidence gap，先决定是补 verified product evidence，还是为 selection result 增加只读 provenance；在决策前不继续扩写理由

### Fairy 人工复核清单

| # | 最终文案 / 组合 | 建议检查点 |
| ---: | --- | --- |
| 1 | 想醒醒脑袋的，这杯是咖啡方向 | `醒醒脑袋` 是否与首页入口完全同声 |
| 2 | 想醒醒脑袋的，这杯茶感会更明显 | tea-forward 作为 Energy observation 是否自然 |
| 3 | 想清爽一下的，这杯柠檬酸香会更明显 | 最核心 Fresh 句的节奏 |
| 4 | 想清爽一下的，这杯葡萄果味会更明显 | `果味` 与既有 Catalog 语气是否一致 |
| 5 | 想清爽一下的，这杯是纯茶方向 | category-level fallback 是否太泛 |
| 6 | 想清爽一下的，这杯西瓜果味会更明显 | dessert-drink 的 flavor observation 是否合理 |
| 7 | 想喝点甜的，这杯甜味会更明显 | `甜` 的重复是否需要轻微收敛 |
| 8 | 想喝点甜的，这杯咖啡感和奶香都在 | Comfort coffee 的信息量与自然度 |
| 9 | 想喝点甜的，这杯是奶茶方向 | category-level fallback 是否足够回答 Why |
| 10 | 想喝暖一点的，这杯有热饮选项 | 功能性表达是否太像菜单说明 |
| 11 | 想喝星巴克的，这杯是咖啡方向 | Brand intent + category 的口语感 |
| 12 | 想喝奈雪的茶的，这杯是奶茶方向 | 连续两个“的”的节奏 |
| 13 | 想看看小狗私藏的，这杯是果茶方向 | Dog entry 是否仍严格停留在 selection path |
| 14 | 这杯是咖啡方向 | Surprise evidence-insufficient fallback 的信息量 |
| 15 | 这杯的茶感更明显 | Surprise seed observation 是否像商品观察而非偏好 |
| 16 | 记得你想多看看果茶，想清爽一下的，这杯桃子果味会更明显 | Memory + Initial Match 的长度与节奏 |
| 17 | 最近刚选过果茶，想清爽一下的，这杯桃子果味会更明显 | history-only 是否仍足够克制 |

本轮未创建 commit、未 push、未创建 PR、未 merge、未 deploy。
