import assert from "node:assert/strict";
import test from "node:test";

import { HOME_SELECTION_MODES } from "../src/homeSelectionAdapter.js";
import { products } from "../src/data/products.js";
import { resolveSeedPreferenceForSelectionMode } from "../src/data/selectionModePreference.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  calculatePersonalizedWeight,
  explainRecommendation,
  getRecommendationReason,
} from "../src/recommendation.js";
import { formatRecommendationExplanation } from "../src/recommendationPresentation.js";
import { getInitialMatchReason } from "../src/initialMatchReason.js";
import { adjustProductsWithMemory } from "../src/services/memoryAdapter.js";

function findProduct(id) {
  const product = products.find((candidate) => candidate.id === id);
  assert.ok(product, `missing product: ${id}`);
  return product;
}

test("cold-start flavor, category, tags, and brand avoid preference overclaims", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const explanation = explainRecommendation(product, userPreference);

  assert.equal(explanation.reasons[0], "这杯带一点桃子味");
  assert.equal(explanation.reasons[1], "这杯带一点柠檬味");
  assert.ok(explanation.reasons.includes("这杯偏果茶一点"));
  assert.ok(explanation.reasons.includes("这杯的果味更亮一点"));
  assert.ok(explanation.matchedFeatures.includes("LINLEE邻里"));
  assert.doesNotMatch(explanation.reasons.join(" "), /菜单|小狗/);
  assert.doesNotMatch(
    explanation.reasons.join(" "),
    /你喜欢|你偏好|符合你的偏好|品牌偏好/,
  );
});

test("Wake Starbucks and Fresh Mixue use current-intent Initial Match copy", () => {
  const cases = [
    [
      HOME_SELECTION_MODES.GOAL_ENERGY,
      "starbucks-americano",
      "energy",
      "想找点精神的，这杯咖啡感会更明显",
    ],
    [
      HOME_SELECTION_MODES.GOAL_REFRESHING,
      "mixue-fresh-lemonade",
      "refreshing",
      "想清爽一点的，这杯柠檬酸香会更明显",
    ],
  ];

  for (const [selectionMode, productId, selectedGoal, expected] of cases) {
    const product = findProduct(productId);
    const explanation = explainRecommendation(
      product,
      resolveSeedPreferenceForSelectionMode({ selectionMode }),
    );
    assert.equal(
      getInitialMatchReason(product, { selectionMode, selectedGoal }),
      expected,
    );
    assert.deepEqual(explanation.reasons, []);
    assert.doesNotMatch(expected, /品牌偏好|你喜欢|菜单|刚刚/);
  }
});

test("explicit Memory sounds remembered while recent history only says selected", () => {
  const target = findProduct("mixue-peach-four-seasons-spring");
  const adjusted = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_taste_profiles: ["refreshing"],
        preferred_flavors: ["peach"],
        preferred_sweetness_level: "any",
        preferred_temperature: "any",
      },
      recentSelections: [{ product_id: target.id }],
    },
    products,
  ).find((product) => product.id === target.id);

  assert.deepEqual(adjusted.memoryInfluence.reasons, [
    "记得你想多看看果茶",
    "清爽口感是你记下过的",
    "桃子味也在你的小记录里",
    "最近刚选过果茶",
  ]);
  assert.doesNotMatch(adjusted.memoryInfluence.reasons.at(-1), /喜欢|偏好|总喝|爱喝/);
});

test("unknown positive tags use a safe sentence without exposing the raw key", () => {
  const product = {
    ...findProduct("mixue-fresh-lemonade"),
    tags: ["internal-secret-tag"],
  };
  const explanation = explainRecommendation(product, {
    tagPreference: { "internal-secret-tag": 1 },
  });

  assert.deepEqual(explanation.reasons, []);
  assert.deepEqual(explanation.matchedFeatures, ["internal-secret-tag"]);
});

test("formatter preserves priority, shows at most two reasons, and joins rerolls naturally", () => {
  const reasons = ["第一条", "第二条", "第三条"];

  assert.equal(
    formatRecommendationExplanation({ reasons }, "默认理由。"),
    "第一条，第二条",
  );
  assert.equal(
    formatRecommendationExplanation(
      { reasons: ["换个口味看看", ...reasons] },
      "默认理由。",
    ),
    "第一条，第二条",
  );
  assert.equal(
    formatRecommendationExplanation(
      { reasons: ["换个口味看看"] },
      "默认理由。",
    ),
    "默认理由",
  );
  assert.equal(
    formatRecommendationExplanation(
      { reasons: ["换个口味看看"] },
      "这杯偏咖啡一点",
    ),
    "这杯偏咖啡一点",
  );
  assert.doesNotMatch(
    formatRecommendationExplanation(
      { reasons: ["换个口味看看"] },
      "默认理由。",
    ),
    /看看。|。/,
  );
});

test("generator reason order stays flavor, category, then tags while brand remains matched evidence", () => {
  const explanation = explainRecommendation(
    findProduct("linlee-white-peach-oolong-lemon-tea"),
    userPreference,
  );

  assert.deepEqual(explanation.reasons.slice(0, 5), [
    "这杯带一点桃子味",
    "这杯带一点柠檬味",
    "这杯偏果茶一点",
    "这杯的果味更亮一点",
    "这杯走清爽方向",
  ]);
  assert.ok(explanation.matchedFeatures.includes("LINLEE邻里"));
  assert.doesNotMatch(explanation.reasons.join(" "), /菜单|小狗/);
});

test("four-store and Starbucks generic fallbacks stay evidence-safe", () => {
  const fourStore = findProduct("molly-jasmine-milk-white");
  const starbucks = findProduct("starbucks-extra-concentrated-full-ice-americano");

  assert.equal(
    getRecommendationReason(fourStore, null),
    "这杯偏奶茶一点",
  );
  assert.equal(
    getRecommendationReason(starbucks, null),
    "这杯偏咖啡一点",
  );
  assert.doesNotMatch(
    `${getRecommendationReason(fourStore, null)} ${getRecommendationReason(starbucks, null)}`,
    /配方|奶感|甜度|提供一种不同的菜单选择/,
  );
});

test("core Catalog fixes remove algorithm and overclaim phrases without changing size", () => {
  const allReasons = products.flatMap((product) =>
    Object.values(product.recommendationReasons ?? {}),
  );

  assert.equal(products.length, 215);
  assert.ok(allReasons.every((reason) => !reason.includes("提供一种不同的菜单选择")));
  assert.ok(allReasons.every((reason) => !reason.includes("偏好模型")));
  assert.ok(allReasons.every((reason) => !reason.includes("符合你的偏好")));
  assert.ok(allReasons.every((reason) => !reason.includes("不会给钱包")));
  assert.ok(allReasons.every((reason) => !reason.includes("价格也没有压力")));
  assert.ok(allReasons.every((reason) => !reason.includes("不会出错")));
  assert.ok(allReasons.every((reason) => !reason.includes("少糖之后")));
  assert.ok(allReasons.every((reason) => !reason.includes("预算不高")));
});

test("explanation wording remains irrelevant to recommendation weight", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const copyOnlyVariant = {
    ...product,
    recommendationReasons: { default: "完全不同的展示文案。" },
  };

  assert.equal(
    calculatePersonalizedWeight(copyOnlyVariant, userPreference),
    calculatePersonalizedWeight(product, userPreference),
  );
});
