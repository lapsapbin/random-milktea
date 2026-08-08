# Initial Match Copy Polish — 上线前语感收口

日期：2026-08-09
分支：`feature/v0.5.2-gift-polish`
当前 HEAD：`e956a5238f711fb902782541fb5886d25aa18498`

## 1. Scope

本轮只润色 Initial Match Reason 与 category-level Product Observation 的用户可见字符串：

- Energy、Comfort、Refreshing、Hot、Brand、Dog Favorites 的 intent phrase
- 五类 category observation
- 动态 category reason 的同一套五类 observation
- 对应 copy regression tests

本轮没有改变：

- `getInitialMatchEvidence()` 的条件分支
- `causalEvidence` / `observationEvidence` 的生成逻辑
- formatter priority、reason priority、reroll 与 Surprise path
- candidate filtering、weight、ranking、weighted random、exploration、calibration、reroll penalty
- Memory / Feedback pipeline 或文案
- 商品 metadata、商品池、UI / CSS、Supabase
- Result Companion message、state、animation 或 selector

`src/companion/companionMessages.js` 本轮开始与结束的 SHA-256 均为 `c87ec9c221dc36febd9ec45776bf0b9683ac43f675bab81a5193f9fe91d0c004`。该文件相对 HEAD 的已有未提交 diff 来自上一轮 Copy Final，本轮没有再修改。

本轮实际修改文件：

- `src/initialMatchReason.js`：只改 intent / observation string
- `src/recommendation.js`：只改五个 category reason template string
- `src/data/products.js`：只改 bulk generic recommendation reason string
- `src/data/v051FourStoreProducts.js`：只改四店 generic recommendation reason string
- `tests/copyB1Explanation.test.js`
- `tests/copyB2CatalogReasons.test.js`
- `tests/copyFinalRecommendationVoice.test.js`
- `tests/initialMatchReasonLibrary.test.js`
- `tests/recommendation.test.js`
- `tests/uxHelpers.test.js`
- `tests/initialMatchCopyPolish.test.js`
- `docs/initial_match_copy_polish_report.md`

## 2. Visible Intent Audit

使用隔离本地环境和 `browser:control-in-app-browser` 实际读取运行页面，不只依据 internal mode 名称。首页六个卡片与品牌选择页显示如下：

| Visible UI intent | Supporting visible copy | Internal key | Explanation phrase |
| --- | --- | --- | --- |
| 醒醒脑袋 | 补充一点能量 | `goal-energy` / `energy` | `想找点精神的` |
| 给自己一点甜 | 给今天努力的你一点奖励 | `goal-comfort` / `comfort` | `想给自己一点甜` |
| 清爽一下 | 换杯清爽的，轻松一下吧 | `goal-refreshing` / `refreshing` | `想清爽一点的` |
| 暖暖一杯 | 给你递上一杯暖暖的 | `hot` | `想喝热一点的` |
| 就想喝这家 | 指定一家店，剩下交给我 | `brand` | `想喝{brand}的话` |
| 小狗私藏 | 这杯我很喜欢，也想让你试试看 | `developer-favorites` | `想看看小狗私藏的` |
| 完全不想选，直接替我决定 | 无商品方向输入 | `surprise` | 不生成 Initial Match |

品牌页进一步显示：

- label：`想喝这家`
- title：`今天惦记哪一家？`
- support：`你来指定店，我来替你挑这一杯`
- 16 个实际品牌按钮

因此 Brand phrase 使用 `想喝星巴克的话`，而不是上一轮的 `想喝星巴克的`。它忠于“想喝这家 / 指定店”的真实动作，也解决了 `想喝奈雪的茶的` 连续两个“的”的问题。

### 映射结论

- `想找点精神的` 是对“醒醒脑袋 / 补充一点能量”的自然转述，没有添加疲劳、工作或身体效果
- `想给自己一点甜` 直接来自 visible label，不是从 internal `comfort` 猜出“甜”
- `想清爽一点的` 保留“清爽一下”的语义，不添加天气场景
- `想喝热一点的` 只表达“暖暖一杯”的温度需求，不添加暖胃、养生或天冷
- Surprise 没有明确商品 intent，继续只讲商品本身

## 3. Copy Changes

### Initial Match intent

| Family | Before | After |
| --- | --- | --- |
| Energy | `想醒醒脑袋的` | `想找点精神的` |
| Comfort | `想喝点甜的` | `想给自己一点甜` |
| Refreshing | `想清爽一下的` | `想清爽一点的` |
| Hot | `想喝暖一点的` | `想喝热一点的` |
| Brand | `想喝${brand}的` | `想喝${brand}的话` |
| Dog Favorites | `想看看小狗私藏的` | 保持不变 |
| Surprise | 无 Initial Match | 保持不变 |

### Initial Match observation

| Evidence | Before | After |
| --- | --- | --- |
| Energy coffee category | `这杯是咖啡方向` | `这杯咖啡感会更明显` |
| Comfort sweet tag | `这杯甜味会更明显` | 保持不变 |
| Hot temperature | `这杯有热饮选项` | `这杯可以做热饮` |
| category fallback | `这杯是…方向` | 见第 5 节的自然化五类 contract |

代表性完整 Before / After：

| Before | After |
| --- | --- |
| `想醒醒脑袋的，这杯是咖啡方向` | `想找点精神的，这杯咖啡感会更明显` |
| `想醒醒脑袋的，这杯茶感会更明显` | `想找点精神的，这杯茶感会更明显` |
| `想清爽一下的，这杯柠檬酸香会更明显` | `想清爽一点的，这杯柠檬酸香会更明显` |
| `想喝点甜的，这杯甜味会更明显` | `想给自己一点甜，这杯甜味会更明显` |
| `想喝暖一点的，这杯有热饮选项` | `想喝热一点的，这杯可以做热饮` |
| `想喝奈雪的茶的，这杯是奶茶方向` | `想喝奈雪的茶的话，这杯偏奶茶一点` |
| `想看看小狗私藏的，这杯是果茶方向` | `想看看小狗私藏的，这杯偏果茶一点` |
| Surprise `这杯是咖啡方向` | Surprise `这杯偏咖啡一点` |

## 4. Comfort Audit

审计结论：当前 `comfort` 入口的 visible primary label 就是 `给自己一点甜`，因此在 Initial Match 中表达“甜”有真实用户输入支持，不属于 `internal goal → sweet` 的语义越权。

本轮仍做了两点收口：

1. 前半句从泛化的 `想喝点甜的` 改成直接映射 UI 的 `想给自己一点甜`
2. 后半句仍完全由商品 observation evidence 决定：
   - `tag:sweet` → `这杯甜味会更明显`
   - coffee + creamy evidence → `这杯咖啡感和奶香都在`
   - 证据不足时只用自然化 category observation

没有使用 visible subtitle 中的“努力 / 奖励”去推断用户状态，也没有说“今天辛苦”“需要安慰”或“应该奖励自己”。

## 5. Category Observation Polish

最终五类 category-level Product Observation：

| Category | Before | Final | Assignments |
| --- | --- | --- | ---: |
| fruit tea | `这杯是果茶方向` | `这杯偏果茶一点` | 49 |
| pure tea | `这杯是纯茶方向` | `这杯偏纯茶` | 5 |
| milk tea | `这杯是奶茶方向` | `这杯偏奶茶一点` | 17 |
| dessert drink | `这杯整体偏甜品感` | `这杯甜品感会明显一些` | 45 |
| coffee | `这杯是咖啡方向` | `这杯偏咖啡一点` | 39 |

总计仍为 155 assignments。五类 string 同时应用于：

- Initial Match 的保守 category observation
- dynamic seed category reason
- Starbucks / bulk catalog generic fallback
- 四店 catalog generic fallback

没有更改 reason key 数量、商品 category 或任何商品 metadata。

## 6. Explanation Samples

以下 30 组由当前 production functions 确定性生成。每组先检查商品确实位于对应 scope + goal candidate pool，再组合最终 Why Recommendation。

| # | Visible user intent | Internal selection evidence | Selected product | Final Why Recommendation |
| ---: | --- | --- | --- | --- |
| 1 | 醒醒脑袋 / 补充一点能量 | `goal:energy`、`category:coffee`、Starbucks seed | 星巴克 / 加浓全冰精萃美式 | 想找点精神的，这杯咖啡感会更明显 |
| 2 | 醒醒脑袋 / 补充一点能量 | `goal:energy`、`category:coffee`、Starbucks seed | 星巴克 / 馥芮白 | 想找点精神的，这杯咖啡感会更明显 |
| 3 | 醒醒脑袋 / 补充一点能量 | `goal:energy`、`tag:tea-forward` | 奈雪的茶 / 霸气橙子 | 想找点精神的，这杯茶感会更明显 |
| 4 | 醒醒脑袋 / 补充一点能量 | `goal:energy`、`tag:tea-forward` | 蜜雪冰城 / 蜜桃四季春 | 想找点精神的，这杯茶感会更明显 |
| 5 | 醒醒脑袋 / 补充一点能量 | `goal:energy`、`tag:tea-forward` | LINLEE邻里 / 鸭屎香手打柠檬茶 | 想找点精神的，这杯茶感会更明显 |
| 6 | 清爽一下 / 换杯清爽的 | `goal:refreshing`、`flavor:lemon`、Mixue seed | 蜜雪冰城 / 冰鲜柠檬水 | 想清爽一点的，这杯柠檬酸香会更明显 |
| 7 | 清爽一下 / 换杯清爽的 | `goal:refreshing`、`flavor:grape` | 喜茶 / 多肉葡萄 | 想清爽一点的，这杯葡萄果味会更明显 |
| 8 | 清爽一下 / 换杯清爽的 | `goal:refreshing`、`flavor:orange` | 奈雪的茶 / 霸气橙子 | 想清爽一点的，这杯橙子果味会更明显 |
| 9 | 清爽一下 / 换杯清爽的 | `goal:refreshing`、`category:pure-tea` | 霸王茶姬 / 花田乌龙 | 想清爽一点的，这杯偏纯茶 |
| 10 | 清爽一下 / 换杯清爽的 | `goal:refreshing`、`flavor:watermelon` | 沪上阿姨 / 西瓜杨枝甘露 | 想清爽一点的，这杯西瓜果味会更明显 |
| 11 | 给自己一点甜 | `goal:comfort`、`tag:sweet` | 喜茶 / 烤黑糖波波牛乳 | 想给自己一点甜，这杯甜味会更明显 |
| 12 | 给自己一点甜 | `goal:comfort`、`category:coffee`、`tag:creamy` | 星巴克 / 馥芮白 | 想给自己一点甜，这杯咖啡感和奶香都在 |
| 13 | 给自己一点甜 | `goal:comfort`、`category:milk-tea` | 奈雪的茶 / 茉莉初雪 | 想给自己一点甜，这杯偏奶茶一点 |
| 14 | 给自己一点甜 | `goal:comfort`、`tag:sweet` | 沪上阿姨 / 血糯米奶茶 | 想给自己一点甜，这杯甜味会更明显 |
| 15 | 暖暖一杯 | `temperature:hot` | 喜茶 / 纯绿妍 | 想喝热一点的，这杯可以做热饮 |
| 16 | 暖暖一杯 | `temperature:hot` | 霸王茶姬 / 伯牙绝弦 | 想喝热一点的，这杯可以做热饮 |
| 17 | 就想喝这家 → 星巴克 | `brand:星巴克`、`category:coffee` | 星巴克 / 加浓全冰精萃美式 | 想喝星巴克的话，这杯偏咖啡一点 |
| 18 | 就想喝这家 → 喜茶 | `brand:喜茶`、`category:fruit-tea` | 喜茶 / 多肉葡萄 | 想喝喜茶的话，这杯偏果茶一点 |
| 19 | 就想喝这家 → 奈雪的茶 | `brand:奈雪的茶`、`category:milk-tea` | 奈雪的茶 / 茉莉初雪 | 想喝奈雪的茶的话，这杯偏奶茶一点 |
| 20 | 就想喝这家 → 霸王茶姬 | `brand:霸王茶姬`、`category:milk-tea` | 霸王茶姬 / 伯牙绝弦 | 想喝霸王茶姬的话，这杯偏奶茶一点 |
| 21 | 就想喝这家 → 蜜雪冰城 | `brand:蜜雪冰城`、`category:fruit-tea` | 蜜雪冰城 / 冰鲜柠檬水 | 想喝蜜雪冰城的话，这杯偏果茶一点 |
| 22 | 小狗私藏 | exact whitelist、`category:coffee` | 瑞幸咖啡 / 橙 C 美式 | 想看看小狗私藏的，这杯偏咖啡一点 |
| 23 | 小狗私藏 | exact whitelist、`category:fruit-tea` | 喜茶 / 轻芝多肉葡萄 | 想看看小狗私藏的，这杯偏果茶一点 |
| 24 | 小狗私藏 | exact whitelist、`category:milk-tea` | 霸王茶姬 / 伯牙绝弦 | 想看看小狗私藏的，这杯偏奶茶一点 |
| 25 | 完全不想选，直接替我决定 | Surprise；无 current intent；positive seed features | LINLEE邻里 / 白桃乌龙柠檬茶 | 这杯里有桃子和柠檬风味 |
| 26 | 完全不想选，直接替我决定 | Surprise；无 current intent；Catalog fallback | 星巴克 / 加浓全冰精萃美式 | 这杯偏咖啡一点 |
| 27 | 完全不想选，直接替我决定 | Surprise；无 current intent；`tag:tea-forward` | 茉莉奶白 / 茉莉奶白 | 这杯的茶感更明显 |
| 28 | 清爽一下；reroll | 原 refreshing intent；`flavor:lemon`；reroll marker 不展示 | 蜜雪冰城 / 冰鲜柠檬水 | 想清爽一点的，这杯柠檬酸香会更明显 |
| 29 | 清爽一下；explicit Memory | explicit fruit-tea / refreshing / peach；本次 refreshing + peach | 蜜雪冰城 / 蜜桃四季春 | 记得你想多看看果茶，想清爽一点的，这杯桃子果味会更明显 |
| 30 | 清爽一下；history-only | recent fruit-tea event；本次 refreshing + peach | 蜜雪冰城 / 蜜桃四季春 | 最近刚选过果茶，想清爽一点的，这杯桃子果味会更明显 |

抽样结论：所有前半句均能回到同一行的真实 visible intent；Surprise 三组均没有补造 intent；Memory / history 保持原优先级与真实性边界。

## 7. Validation

### Copy regression

新增 `tests/initialMatchCopyPolish.test.js`，验证：

1. 六个 visible UI entry 与最终 explanation phrase 一一对应
2. Comfort 的“甜”直接来自 visible label
3. 五类 category observation 使用最终自然化 contract，仍为 155 assignments
4. Why copy 中不再出现 `想醒醒脑袋的`
5. Energy 使用 `想找点精神的`
6. Surprise 对全部 215 products 都不生成 Initial Match
7. 新 Initial / Product Observation 不含时间日志、算法报告、Scene、ownership 或中文句号
8. Companion file byte-stable

### Forbidden wording scan

| Scan | Result |
| --- | --- |
| Initial / category copy 中 `刚刚`、`刚才`、`刚选`、`刚点` | 0 |
| Why copy 中文句号 `。` | 0 |
| 算法报告词 | 0 |
| unsupported Scene inference | 0 |
| Companion ownership phrase | 0 |
| rigid `这杯是…方向` / `整体偏甜品感` | 0 active assignments |

Memory 明确冻结，因此既有 history sentence `最近刚选过果茶` 保持原值。它包含 `刚选` 字样，但不属于本轮新增 Initial / category copy；附件第 10 节明确要求不修改该 Memory example。`刚刚` 与 `刚才` 在完整 Why library 中仍为 0。

### Commands

| Command | Result |
| --- | --- |
| `npm ci` | 通过；23 packages installed；只有既有 allow-scripts warning |
| `npm test` | 311 / 311 passed，0 failed |
| `npm run build` | 通过；Vite 7.3.6，82 modules transformed |
| `node scripts/analyzePreferenceCalibration.js` | 通过；概率基线不变 |
| `git diff --check` | 通过 |
| lint | `package.json` 没有 lint script |

Calibration：

- Wake → Starbucks：47.31%
- Fresh → Mixue：12.04%
- Comfort → Starbucks：30.94%
- Dog Favorites：11 项各 1/11

## 8. Key Findings

1. Comfort 并不存在 `internal goal → sweet` 越权：真实按钮主标题已经明确说“给自己一点甜”
2. 品牌入口真实语义比首页单一标题更完整；品牌选择页的“想喝这家 / 你来指定店”支持 `想喝${brand}的话`
3. `偏果茶一点 / 偏奶茶一点 / 偏咖啡一点` 比“是某某方向”更像自然介绍，同时没有增强事实强度
4. `醒醒脑袋` 适合按钮，但放进 Why 会显得刻意；`想找点精神的` 保留意图并更自然
5. Surprise 继续只讲商品，是当前最诚实的处理
6. Memory + Initial Match 最长组合仍是语感密度最高的区域，但本轮没有越权重写 Memory 或 formatter

## 9. Remaining Subjective Copy Choices

以下只涉及 Fairy 最终语感，不影响真实性：

1. `想给自己一点甜，这杯甜味会更明显` 是否仍略有“甜”重复
2. `想清爽一点的，这杯偏纯茶` 是否需要更口语，但目前证据安全
3. `想喝热一点的，这杯可以做热饮` 是否稍显功能说明
4. `想喝奈雪的茶的话` 是否比 `想看看奈雪的话` 更符合品牌入口气质；当前版本更贴近真实 UI 的“想喝这家”
5. `这杯偏纯茶` 是否比 `这杯更偏纯茶` 更顺口
6. `这杯甜品感会明显一些` 的“会”是否需要保留
7. Memory + Initial Match 长句在 320px 下的最终听感

### Fairy 最终复核清单

| # | Copy |
| ---: | --- |
| 1 | 想找点精神的，这杯咖啡感会更明显 |
| 2 | 想找点精神的，这杯茶感会更明显 |
| 3 | 想清爽一点的，这杯柠檬酸香会更明显 |
| 4 | 想清爽一点的，这杯偏纯茶 |
| 5 | 想给自己一点甜，这杯甜味会更明显 |
| 6 | 想给自己一点甜，这杯咖啡感和奶香都在 |
| 7 | 想给自己一点甜，这杯偏奶茶一点 |
| 8 | 想喝热一点的，这杯可以做热饮 |
| 9 | 想喝星巴克的话，这杯偏咖啡一点 |
| 10 | 想喝奈雪的茶的话，这杯偏奶茶一点 |
| 11 | 想看看小狗私藏的，这杯偏果茶一点 |
| 12 | 这杯偏咖啡一点 |
| 13 | 这杯甜品感会明显一些 |
| 14 | 记得你想多看看果茶，想清爽一点的，这杯桃子果味会更明显 |
| 15 | 最近刚选过果茶，想清爽一点的，这杯桃子果味会更明显 |

## 10. Out of Scope

- 首页与品牌页本身的 visible copy，包括“剩下交给我 / 我来替你挑”
- Result Companion message pools 与 ownership 语感
- Memory history sentence `最近刚选过果茶`
- formatter priority 与两条 reason 上限
- Recommendation evidence adapter、selection provenance、weights、random、exploration 与 reroll penalty
- Comfort goal metadata 是否需要更细的产品级审计
- Product metadata enrichment、商品池、UI layout / CSS 与 Supabase

本轮未创建 commit、未 push、未创建 PR、未 merge、未 deploy。
