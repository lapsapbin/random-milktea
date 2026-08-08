import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { products } from "../src/data/products.js";
import { resolveSeedPreferenceForSelectionMode } from "../src/data/selectionModePreference.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import {
  getInitialMatchEvidence,
  getInitialMatchReason,
} from "../src/initialMatchReason.js";
import {
  explainPersonalizedWeight,
  explainRecommendation,
  filterProducts,
  getRecommendationReason,
} from "../src/recommendation.js";
import {
  buildRecommendationReasonList,
  formatRecommendationExplanation,
} from "../src/recommendationPresentation.js";
import { adjustProductsWithMemory } from "../src/services/memoryAdapter.js";

const COMPANION_MESSAGES_BASELINE_SHA256 =
  "c87ec9c221dc36febd9ec45776bf0b9683ac43f675bab81a5193f9fe91d0c004";
const MENU_BROWSING_PATTERN = /小狗.*(?:菜单|翻到|翻了一杯)|先看看这杯/u;
const ALGORITHM_REPORT_PATTERN =
  /根据你的选择|根据你的偏好|系统判断|算法认为|权重更高|匹配度|当前 seed|当前 goal|category match|flavor score|recommendation score/u;
const UNSUPPORTED_SCENE_PATTERN =
  /今天很累|天气热|工作辛苦|想慢下来|需要安慰|奖励自己/u;

function findProduct(id) {
  const product = products.find((candidate) => candidate.id === id);
  assert.ok(product, `missing product: ${id}`);
  return product;
}

function contextFor(selectionMode, selectedBrand = null) {
  return getHomeSelectionState(selectionMode, { selectedBrand });
}

function renderWhyReason({
  product,
  selectionMode,
  selectedBrand = null,
  memoryReasons = [],
  rollCount = 0,
}) {
  const context = contextFor(selectionMode, selectedBrand);
  const seed = resolveSeedPreferenceForSelectionMode({ selectionMode });
  const dynamic = explainRecommendation(product, seed, { rollCount });
  const initialMatchReason = getInitialMatchReason(product, context);
  const reasons = buildRecommendationReasonList({
    dynamicReasons: dynamic.reasons,
    memoryReasons,
    initialMatchReason,
  });

  return formatRecommendationExplanation(
    { reasons },
    getRecommendationReason(product, context.selectedGoal),
  );
}

test("this phase keeps the Companion message pool byte-stable", async () => {
  const source = await readFile(
    new URL("../src/companion/companionMessages.js", import.meta.url),
  );
  const digest = createHash("sha256").update(source).digest("hex");

  assert.equal(digest, COMPANION_MESSAGES_BASELINE_SHA256);
});

test("goal Initial Match reasons require the real selected goal and product eligibility", () => {
  const cases = [
    {
      mode: HOME_SELECTION_MODES.GOAL_ENERGY,
      goal: "energy",
      product: findProduct("starbucks-extra-concentrated-full-ice-americano"),
      reason: "想找点精神的，这杯咖啡感会更明显",
      causalEvidence: ["goal:energy"],
      observationEvidence: ["category:coffee"],
    },
    {
      mode: HOME_SELECTION_MODES.GOAL_REFRESHING,
      goal: "refreshing",
      product: findProduct("mixue-fresh-lemonade"),
      reason: "想清爽一点的，这杯柠檬酸香会更明显",
      causalEvidence: ["goal:refreshing"],
      observationEvidence: ["flavor:lemon"],
    },
    {
      mode: HOME_SELECTION_MODES.GOAL_COMFORT,
      goal: "comfort",
      product: findProduct("heytea-roasted-brown-sugar-bobo-milk"),
      reason: "想给自己一点甜，这杯甜味会更明显",
      causalEvidence: ["goal:comfort"],
      observationEvidence: ["tag:sweet"],
    },
  ];

  for (const {
    mode,
    goal,
    product,
    reason,
    causalEvidence,
    observationEvidence,
  } of cases) {
    const scoped = scopeProductsForHomeSelection(products, contextFor(mode));
    const candidates = filterProducts(scoped, goal, {});
    assert.ok(candidates.some((candidate) => candidate.id === product.id));

    const match = getInitialMatchEvidence(product, {
      selectionMode: mode,
      selectedGoal: goal,
    });
    assert.equal(match?.reason, reason);
    assert.deepEqual(match?.causalEvidence, causalEvidence);
    assert.deepEqual(match?.observationEvidence, observationEvidence);
  }

  assert.equal(
    getInitialMatchEvidence(findProduct("mixue-fresh-lemonade"), {
      selectionMode: HOME_SELECTION_MODES.GOAL_ENERGY,
      selectedGoal: "energy",
    }),
    null,
  );
});

test("temperature, brand, and Dog-favorite reasons require their real scoped path", () => {
  const hotProduct = findProduct("heytea-pure-green-tea");
  const coldOnlyProduct = findProduct("mixue-fresh-lemonade");
  const brandProduct = findProduct("nayuki-jasmine-milk-tea");
  const favoriteProduct = findProduct(DEVELOPER_FAVORITE_IDS[0]);

  assert.equal(
    getInitialMatchReason(hotProduct, contextFor(HOME_SELECTION_MODES.HOT)),
    "想喝热一点的，这杯可以做热饮",
  );
  assert.equal(
    getInitialMatchReason(coldOnlyProduct, contextFor(HOME_SELECTION_MODES.HOT)),
    "",
  );
  assert.ok(
    scopeProductsForHomeSelection(
      products,
      contextFor(HOME_SELECTION_MODES.HOT),
    ).every((product) => product.temperatures.includes("hot")),
  );

  assert.equal(
    getInitialMatchReason(
      brandProduct,
      contextFor(HOME_SELECTION_MODES.BRAND, "奈雪的茶"),
    ),
    "想喝奈雪的茶的话，这杯偏奶茶一点",
  );
  assert.equal(
    getInitialMatchReason(
      brandProduct,
      contextFor(HOME_SELECTION_MODES.BRAND, "喜茶"),
    ),
    "",
  );
  assert.ok(
    scopeProductsForHomeSelection(
      products,
      contextFor(HOME_SELECTION_MODES.BRAND, "奈雪的茶"),
    ).every((product) => product.brand === "奈雪的茶"),
  );

  assert.match(
    getInitialMatchReason(
      favoriteProduct,
      contextFor(HOME_SELECTION_MODES.DEVELOPER_FAVORITES),
    ),
    /^想看看小狗私藏的，/u,
  );
  assert.equal(
    getInitialMatchReason(
      findProduct("mixue-fresh-lemonade"),
      contextFor(HOME_SELECTION_MODES.DEVELOPER_FAVORITES),
    ),
    "",
  );
});

test("flavor, category, and tag explanations trace to positive seed weight evidence", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const weight = explainPersonalizedWeight(product, userPreference);
  const explanation = explainRecommendation(product, userPreference);

  assert.ok(weight.flavorBonus > 0);
  assert.ok(weight.categoryBonus > 0);
  assert.ok(weight.tagBonus > 0);
  assert.ok(explanation.matchedFeatures.includes("peach"));
  assert.ok(explanation.matchedFeatures.includes("fruit-tea"));
  assert.ok(explanation.matchedFeatures.includes("fruit"));
  assert.ok(explanation.reasons.includes("这杯带一点桃子味"));
  assert.ok(explanation.reasons.includes("这杯偏果茶一点"));
  assert.ok(explanation.reasons.includes("这杯的果味更亮一点"));
});

test("Surprise cold start claims no current intent and uses only seed-backed observations", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const selectionMode = HOME_SELECTION_MODES.SURPRISE;
  const context = contextFor(selectionMode);
  const seed = resolveSeedPreferenceForSelectionMode({ selectionMode });
  const weight = explainPersonalizedWeight(product, seed);
  const explanation = explainRecommendation(product, seed);

  assert.equal(getInitialMatchReason(product, context), "");
  assert.ok(weight.flavorBonus > 0);
  assert.equal(
    formatRecommendationExplanation(
      { reasons: explanation.reasons },
      getRecommendationReason(product, null),
    ),
    "这杯里有桃子和柠檬风味",
  );
});

test("reroll preserves current intent evidence and adds no menu-browsing reason", () => {
  const product = findProduct("mixue-fresh-lemonade");
  const first = renderWhyReason({
    product,
    selectionMode: HOME_SELECTION_MODES.GOAL_REFRESHING,
  });
  const reroll = renderWhyReason({
    product,
    selectionMode: HOME_SELECTION_MODES.GOAL_REFRESHING,
    rollCount: 1,
  });

  assert.equal(first, "想清爽一点的，这杯柠檬酸香会更明显");
  assert.equal(reroll, first);
  assert.doesNotMatch(reroll, MENU_BROWSING_PATTERN);
});

test("explicit Memory leads one current Initial Match while history stays behavioural", () => {
  const target = findProduct("mixue-peach-four-seasons-spring");
  const explicit = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_taste_profiles: ["refreshing"],
        preferred_flavors: ["peach"],
      },
      recentSelections: [],
    },
    products,
  ).find((product) => product.id === target.id);
  const historyOnly = adjustProductsWithMemory(
    {
      preferences: null,
      recentSelections: [{ product_id: target.id }],
    },
    products,
  ).find((product) => product.id === target.id);
  const initialMatchReason = getInitialMatchReason(target, {
    selectionMode: HOME_SELECTION_MODES.GOAL_REFRESHING,
    selectedGoal: "refreshing",
  });

  const explicitList = buildRecommendationReasonList({
    memoryReasons: explicit.memoryInfluence.reasons,
    initialMatchReason,
  });
  assert.equal(
    formatRecommendationExplanation({ reasons: explicitList }, "安全理由"),
    "记得你想多看看果茶，想清爽一点的，这杯桃子果味会更明显",
  );

  const historyList = buildRecommendationReasonList({
    memoryReasons: historyOnly.memoryInfluence.reasons,
    initialMatchReason,
  });
  const historyDisplayed = formatRecommendationExplanation(
    { reasons: historyList },
    "安全理由",
  );
  assert.match(historyDisplayed, /^最近刚选过果茶，想清爽一点的/u);
  assert.doesNotMatch(historyDisplayed, /喜欢|最爱|偏好|记得|记下/u);
});

test("all active Why copy excludes browsing, system-log, punctuation, and scene leakage", () => {
  const catalogReasons = products.flatMap((product) =>
    Object.values(product.recommendationReasons ?? {}),
  );
  const initialReasons = products.flatMap((product) =>
    [
      contextFor(HOME_SELECTION_MODES.GOAL_ENERGY),
      contextFor(HOME_SELECTION_MODES.GOAL_COMFORT),
      contextFor(HOME_SELECTION_MODES.GOAL_REFRESHING),
      contextFor(HOME_SELECTION_MODES.HOT),
      contextFor(HOME_SELECTION_MODES.BRAND, product.brand),
      contextFor(HOME_SELECTION_MODES.DEVELOPER_FAVORITES),
    ]
      .map((context) => getInitialMatchReason(product, context))
      .filter(Boolean),
  );
  const dynamicReasons = products.flatMap(
    (product) => explainRecommendation(product, userPreference).reasons,
  );
  const activeCopy = [...catalogReasons, ...initialReasons, ...dynamicReasons].join(
    "\n",
  );

  assert.doesNotMatch(activeCopy, MENU_BROWSING_PATTERN);
  assert.doesNotMatch(activeCopy, /刚刚/u);
  assert.doesNotMatch(activeCopy, /。/u);
  assert.doesNotMatch(activeCopy, ALGORITHM_REPORT_PATTERN);
  assert.doesNotMatch(activeCopy, UNSUPPORTED_SCENE_PATTERN);
});
