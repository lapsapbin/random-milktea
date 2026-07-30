import { writeFile } from "node:fs/promises";

import { validateProductCatalog } from "../src/data/catalogValidation.js";
import {
  catalogSemanticEvidenceById,
  products,
} from "../src/data/products.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

const outputUrl = new URL(
  "../docs/v0.5.1_catalog_product_mapping.md",
  import.meta.url,
);
const favoriteIds = new Set(DEVELOPER_FAVORITE_IDS);
const phase42Ids = new Set([
  "luckin-coconut-latte-original",
  "luckin-jasmine-latte",
  "luckin-orange-c-americano",
  "manner-americano",
  "manner-orange-jasmine-iced-americano",
  "manner-hot-orange-americano",
]);
const phase43NewCuratedIds = new Set([
  "heytea-light-cheese-grape",
  "heytea-full-grapefruit",
  "heytea-triple-matcha",
  "chagee-gui-fu-lan-xiang",
]);
const phase43UpdatedIds = new Set([
  "starbucks-flat-white",
  "heytea-white-guava-refreshing-tea",
  "heytea-grape-cheese",
  "heytea-mango-pomelo",
  "heytea-coconut-mango",
  "heytea-pulpy-mango",
  "chagee-boya-juexian",
]);
const phase44BIdPattern = /^(molly|yeye|baozhe|danma)-/;

function escapeCell(value) {
  return String(value ?? "—")
    .replaceAll("|", "\\|")
    .replaceAll("\n", "<br>");
}

function formatArray(value) {
  return Array.isArray(value) && value.length > 0
    ? value.join(", ")
    : "[]";
}

function formatNullable(value) {
  return value === null || value === undefined ? "null" : String(value);
}

function getSource(product) {
  if (phase44BIdPattern.test(product.id)) {
    return "Phase 4.4B four-store manifest import";
  }
  if (phase42Ids.has(product.id)) return "Phase 4.2 screenshot import";
  if (product.brand === "星巴克") {
    return product.id === "starbucks-flat-white"
      ? "既有 catalog / Phase 4.3 Starbucks update"
      : "Phase 4.3 Starbucks bulk seed";
  }
  if (phase43NewCuratedIds.has(product.id)) {
    return "Phase 4.3 curated seed";
  }
  if (phase43UpdatedIds.has(product.id)) {
    return "既有 catalog / Phase 4.3 curated update";
  }
  return "既有 catalog";
}

function getPools(product) {
  if (!product.available) {
    return "无普通入口（pending validation）";
  }

  const pools = [];

  if (product.goals.includes("energy")) pools.push("醒醒脑袋");
  if (product.goals.includes("comfort")) pools.push("给自己一点甜");
  if (product.goals.includes("refreshing")) pools.push("清爽一下");
  if (product.temperatures.includes("hot")) pools.push("暖暖一杯");
  pools.push("就想喝这家");
  if (favoriteIds.has(product.id)) pools.push("小狗私藏");
  pools.push("surprise");

  return pools.join(", ");
}

function countCandidates(mode) {
  const state = getHomeSelectionState(mode);
  return filterProducts(
    scopeProductsForHomeSelection(products, state),
    state.selectedGoal,
    {},
  ).length;
}

const validation = validateProductCatalog(products);
const sortedProducts = [...products].sort(
  (left, right) =>
    left.brand.localeCompare(right.brand, "zh-CN") ||
    left.category.localeCompare(right.category, "en") ||
    left.name.localeCompare(right.name, "zh-CN"),
);
const availableCount = products.filter((product) => product.available).length;
const pendingCount = products.filter((product) => !product.available).length;
const cakeCount = products.filter(
  (product) => product.category === "cake",
).length;
const noOrdinaryEntryCount = products.filter(
  (product) => !product.available,
).length;
const normalizedDuplicateCount = validation.errors.filter((error) =>
  error.includes("duplicate normalized brand + product name"),
).length;
const categoryCounts = Map.groupBy(products, (product) => product.category);
const brandCounts = Map.groupBy(products, (product) => product.brand);
const semanticEvidence = Object.values(catalogSemanticEvidenceById);

function countSemanticValue(field, value) {
  return products.filter((product) => product[field] === value).length;
}

function getSemanticEvidence(product, field) {
  return catalogSemanticEvidenceById[product.id]?.[field]?.evidence ?? "unknown";
}

function countRestrictedCandidates(restrictions) {
  return filterProducts(products, null, restrictions).length;
}

const lines = [
  "# V0.5.1 Catalog Product Mapping",
  "",
  "该文件由 `scripts/generateCatalogMapping.js` 从当前 `products` export 生成。首页池使用 Phase 4.3C 最终六入口规则；不可用商品不会进入 brand 或 surprise。",
  "",
  "## 汇总",
  "",
  `- 商品总数：**${products.length}**`,
  `- Available：**${availableCount}**`,
  `- Pending validation：**${pendingCount}**`,
  `- Cake category：**${cakeCount}**`,
  `- 小狗私藏：**${DEVELOPER_FAVORITE_IDS.length}**`,
  `- 无普通入口：**${noOrdinaryEntryCount}**（全部为 pending validation）`,
  `- Normalized 重复：**${normalizedDuplicateCount}**`,
  `- hasCaffeine：true **${countSemanticValue("hasCaffeine", true)}** / false **${countSemanticValue("hasCaffeine", false)}** / null **${countSemanticValue("hasCaffeine", null)}**`,
  `- hasDairy：true **${countSemanticValue("hasDairy", true)}** / false **${countSemanticValue("hasDairy", false)}** / null **${countSemanticValue("hasDairy", null)}**`,
  `- Comfort goal：**${products.filter((product) => product.goals.includes("comfort")).length}**`,
  `- Phase 4.4A 推断：caffeine **${semanticEvidence.filter((entry) => entry.caffeine.inferred).length}** / dairy **${semanticEvidence.filter((entry) => entry.dairy.inferred).length}** / comfort **${semanticEvidence.filter((entry) => entry.comfort.inferred).length}**`,
  `- 不要咖啡因候选：**${countRestrictedCandidates({ noCaffeine: true })}**`,
  `- 不要奶候选：**${countRestrictedCandidates({ noDairy: true })}**`,
  `- 双限制候选：**${countRestrictedCandidates({ noCaffeine: true, noDairy: true })}**`,
  "",
  "### Category 数量",
  "",
  "| Category | 数量 |",
  "| --- | ---: |",
  ...[...categoryCounts.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "en"))
    .map(([category, entries]) => `| \`${category}\` | ${entries.length} |`),
  "",
  "### 首页入口候选数量",
  "",
  "| 首页池 | 候选数 |",
  "| --- | ---: |",
  `| 醒醒脑袋 | ${countCandidates(HOME_SELECTION_MODES.GOAL_ENERGY)} |`,
  `| 给自己一点甜 | ${countCandidates(HOME_SELECTION_MODES.GOAL_COMFORT)} |`,
  `| 清爽一下 | ${countCandidates(HOME_SELECTION_MODES.GOAL_REFRESHING)} |`,
  `| 暖暖一杯 | ${countCandidates(HOME_SELECTION_MODES.HOT)} |`,
  `| 就想喝这家 | ${availableCount} |`,
  `| 小狗私藏 | ${countCandidates(HOME_SELECTION_MODES.DEVELOPER_FAVORITES)} |`,
  `| surprise | ${countCandidates(HOME_SELECTION_MODES.SURPRISE)} |`,
  "",
  "### 品牌数量",
  "",
  "| Brand | 商品数 | Available |",
  "| --- | ---: | ---: |",
  ...[...brandCounts.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "zh-CN"))
    .map(
      ([brand, entries]) =>
        `| ${escapeCell(brand)} | ${entries.length} | ${
          entries.filter((product) => product.available).length
        } |`,
    ),
  "",
  "### Phase 4.4B 品牌入口",
  "",
  "- 当前没有 brand allowlist 或独立 brand registry；品牌选择器从 available 商品动态生成。",
  "- `茉莉奶白`、`爷爷不泡茶`、`爆蔗`、`淡马茶坊` 已导入 available 商品，因此会自动出现在“就想喝这家”。",
  "",
  "## 全商品逐项映射",
  "",
  "| Product ID | Brand | Name | Price | Category | Goals | 从当前规则推导出的首页池 | hasCaffeine | Caffeine inference evidence | hasDairy | Dairy inference evidence | SweetnessLevel | Comfort inference evidence | Temperatures | Flavors | Tags | Available | BaseWeight | 小狗私藏 | Validation notes | 数据来源 / 录入阶段 |",
  "| --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- | --- | --- |",
  ...sortedProducts.map(
    (product) =>
      `| \`${escapeCell(product.id)}\` | ${escapeCell(
        product.brand,
      )} | ${escapeCell(product.name)} | ${product.price} | \`${
        product.category
      }\` | ${escapeCell(formatArray(product.goals))} | ${escapeCell(
        getPools(product),
      )} | ${escapeCell(formatNullable(product.hasCaffeine))} | ${escapeCell(
        getSemanticEvidence(product, "caffeine"),
      )} | ${escapeCell(formatNullable(product.hasDairy))} | ${escapeCell(
        getSemanticEvidence(product, "dairy"),
      )} | ${escapeCell(formatNullable(product.sweetnessLevel))} | ${escapeCell(
        getSemanticEvidence(product, "comfort"),
      )} | ${escapeCell(formatArray(product.temperatures))} | ${escapeCell(
        formatArray(product.flavors),
      )} | ${escapeCell(formatArray(product.tags))} | ${
        product.available
      } | ${product.baseWeight} | ${
        favoriteIds.has(product.id) ? "是" : "否"
      } | ${escapeCell(product.validationNotes ?? "—")} | ${escapeCell(
        getSource(product),
      )} |`,
  ),
  "",
  "## 映射说明",
  "",
  "- `dessert` goal 继续作为内部 metadata 保留，但当前没有独立首页入口。",
  "- Available `dessert-drink` 均包含 `comfort`，因此可以进入“给自己一点甜”。",
  "- 实体 cake 商品已经物理退役，当前 catalog 不再接受 `category: cake`；历史兼容代码和历史记录不受影响。",
  "- `goal-cake` 只作为旧状态兼容输入存在，会回退到 `goal-comfort`；当前 UI 不会生成它。",
  "- Brand 池和 surprise 均以 `available` 为前提。",
  "- `hasCaffeine`、`hasDairy` 与 `comfort` evidence 仅用于 Phase 4.4A 语义审计，不参与权重计算。",
  "- `explicit` 表示原 catalog 已有明确值或 goal；关键词、category、tag、flavor 证据来自集中式纯函数推断；`unknown` 保持待人工确认。",
];

await writeFile(outputUrl, `${lines.join("\n")}\n`, "utf8");
