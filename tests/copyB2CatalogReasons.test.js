import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
} from "../src/homeSelectionAdapter.js";
import {
  explainRecommendation,
  getRecommendationReason,
} from "../src/recommendation.js";
import { formatRecommendationExplanation } from "../src/recommendationPresentation.js";
import { createPreferenceCalibrationAnalysis } from "../scripts/analyzePreferenceCalibration.js";

const expectedReasonShapeHash =
  "0336c5d9d0f5f4eb42b74989cd75510b24c5c67805eaa8d8d0f3f5c05261be85";

function allReasonEntries() {
  return products.flatMap((product) =>
    Object.entries(product.recommendationReasons ?? {}).map(
      ([goal, reason]) => ({ product, goal, reason }),
    ),
  );
}

function getMode(analysis, selectionMode) {
  return analysis.modes.find(
    (mode) => mode.selectionMode === selectionMode,
  );
}

function getBrandProbability(mode, brand) {
  return (
    mode.after.brandProbabilities.find((entry) => entry.id === brand)
      ?.probability ?? 0
  );
}

test("Copy-B2 keeps 215 products and the exact recommendation reason key structure", () => {
  const reasonShape = products
    .map(
      (product) =>
        `${product.id}:${Object.keys(product.recommendationReasons ?? {})
          .sort()
          .join(",")}`,
    )
    .join("\n");
  const keyCounts = Object.fromEntries(
    Object.entries(
      allReasonEntries().reduce((counts, { goal }) => {
        counts[goal] = (counts[goal] ?? 0) + 1;
        return counts;
      }, {}),
    ).sort(),
  );

  assert.equal(products.length, 215);
  assert.equal(allReasonEntries().length, 286);
  assert.deepEqual(keyCounts, {
    comfort: 15,
    default: 215,
    dessert: 7,
    energy: 11,
    refreshing: 38,
  });
  assert.equal(
    createHash("sha256").update(reasonShape).digest("hex"),
    expectedReasonShapeHash,
  );
});

test("generic category observations remain exact and evidence-safe", () => {
  const safeGenericReasons = new Set([
    "这杯偏果茶一点",
    "这杯偏纯茶",
    "这杯偏奶茶一点",
    "这杯甜品感会明显一些",
    "这杯偏咖啡一点",
  ]);
  const genericEntries = allReasonEntries().filter(({ reason }) =>
    safeGenericReasons.has(reason),
  );

  assert.equal(genericEntries.length, 155);
  for (const { product, reason } of genericEntries) {
    const expected = {
      "fruit-tea": "这杯偏果茶一点",
      "pure-tea": "这杯偏纯茶",
      "milk-tea": "这杯偏奶茶一点",
      "dessert-drink": "这杯甜品感会明显一些",
      coffee: "这杯偏咖啡一点",
    }[product.category];
    assert.equal(reason, expected);
    assert.doesNotMatch(reason, /配方|奶感|甜度|健康|偏好|模型|概率/);
  }
});

test("Catalog reasons contain no algorithm or system language", () => {
  for (const { product, goal, reason } of allReasonEntries()) {
    assert.doesNotMatch(
      reason,
      /偏好|模型|概率|权重|候选|推荐机制|系统判断/,
      `${product.id}:${goal}`,
    );
  }
});

test("Catalog reasons contain no internal verification-note copy", () => {
  for (const { product, goal, reason } of allReasonEntries()) {
    assert.doesNotMatch(
      reason,
      /需要核实|需要确认|进一步确认|仍需确认|按门店版本|还需要核实/,
      `${product.id}:${goal}`,
    );
  }
});

test("Catalog reasons avoid removed price, health, and outcome overclaims", () => {
  for (const { product, goal, reason } of allReasonEntries()) {
    assert.doesNotMatch(
      reason,
      /钱包|没压力|预算|性价比|便宜|不会出错|少糖之后|不会太有负担|不会太腻|很健康|更健康|提提精神|打起精神|注意力.*回来|提神|进入状态|保持.*清醒/,
      `${product.id}:${goal}`,
    );
  }
});

test("all eleven Dog favorites resolve to safe displayed explanations", () => {
  assert.equal(DEVELOPER_FAVORITE_IDS.length, 11);

  for (const id of DEVELOPER_FAVORITE_IDS) {
    const product = products.find((candidate) => candidate.id === id);
    assert.ok(product, id);
    const sourceReason = getRecommendationReason(product, null);
    const displayedReason = formatRecommendationExplanation(
      { reasons: [] },
      sourceReason,
    );

    assert.ok(displayedReason);
    assert.doesNotMatch(
      displayedReason,
      /偏好|模型|概率|权重|候选|核实|确认|预算|钱包|不会太腻/,
      id,
    );
    assert.doesNotMatch(displayedReason, /[。.]+$/u, id);
  }
});

test("goal-specific reasons stay distinct, present, and aligned with their keys", () => {
  const multiReasonProducts = products.filter(
    (product) => Object.keys(product.recommendationReasons ?? {}).length > 1,
  );

  assert.equal(multiReasonProducts.length, 54);
  for (const product of multiReasonProducts) {
    const entries = Object.entries(product.recommendationReasons);
    assert.ok(entries.some(([goal]) => goal === "default"), product.id);
    assert.equal(
      new Set(entries.map(([, reason]) => reason)).size,
      entries.length,
      product.id,
    );
    for (const [goal, reason] of entries) {
      assert.ok(
        goal === "default" || product.goals.includes(goal),
        `${product.id}:${goal}`,
      );
      assert.ok(reason.trim(), `${product.id}:${goal}`);
    }
  }
});

test("every Catalog reason presents without a terminal full stop", () => {
  for (const { product, goal, reason } of allReasonEntries()) {
    const displayed = formatRecommendationExplanation(
      { reasons: [] },
      reason,
    );
    assert.doesNotMatch(displayed, /[。.]+$/u, `${product.id}:${goal}`);
  }
});

test("formatter still shows at most two reasons", () => {
  assert.equal(
    formatRecommendationExplanation(
      { reasons: ["第一条", "第二条", "第三条"] },
      "Catalog fallback。",
    ),
    "第一条，第二条",
  );
});

test("Copy-B1 dynamic explanation tone and priority do not regress", () => {
  const product = products.find(
    (candidate) =>
      candidate.id === "linlee-white-peach-oolong-lemon-tea",
  );
  const explanation = explainRecommendation(product, userPreference);

  assert.deepEqual(explanation.reasons.slice(0, 5), [
    "这杯带一点桃子味",
    "这杯带一点柠檬味",
    "这杯偏果茶一点",
    "这杯的果味更亮一点",
    "这杯走清爽方向",
  ]);
  assert.doesNotMatch(
    explanation.reasons.join(" "),
    /你喜欢|你偏好|符合你的偏好|品牌偏好/,
  );
});

test("Copy-only Catalog edits preserve exact calibrated probabilities", () => {
  const analysis = createPreferenceCalibrationAnalysis();
  const wake = getMode(analysis, HOME_SELECTION_MODES.GOAL_ENERGY);
  const fresh = getMode(
    analysis,
    HOME_SELECTION_MODES.GOAL_REFRESHING,
  );
  const comfort = getMode(
    analysis,
    HOME_SELECTION_MODES.GOAL_COMFORT,
  );
  const dog = getMode(
    analysis,
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  );

  assert.equal(getBrandProbability(wake, "星巴克"), 0.47308343);
  assert.equal(getBrandProbability(fresh, "蜜雪冰城"), 0.12040358);
  assert.equal(getBrandProbability(comfort, "星巴克"), 0.30938851);
  assert.equal(dog.after.productProbabilities.length, 11);
  assert.ok(
    dog.after.productProbabilities.every(
      ({ probability }) => probability === 0.09090909,
    ),
  );
});
