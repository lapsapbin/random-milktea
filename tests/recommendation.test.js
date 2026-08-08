import assert from "node:assert/strict";
import test from "node:test";

import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  calculatePersonalizedWeight,
  calculateRecommendationScore,
  explainPersonalizedWeight,
  explainRecommendation,
  filterProducts,
  pickWeightedRandom,
  rankRecommendationCandidates,
} from "../src/recommendation.js";

function findProduct(id) {
  const product = products.find((item) => item.id === id);
  assert.ok(product, `Missing test product: ${id}`);
  return product;
}

function createSeededRandom(initialState = 123456789) {
  let state = initialState;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function createCalibrationProduct(overrides) {
  return {
    id: "calibration-product",
    name: "校准商品",
    brand: "测试品牌",
    category: "fruit-tea",
    goals: [],
    flavors: [],
    tags: [],
    dairyLevel: 0,
    baseWeight: 6,
    ...overrides,
  };
}

test("peach fruit teas have more personalized weight than a rich milk drink", () => {
  const whitePeachTea = findProduct("linlee-white-peach-oolong-lemon-tea");
  const peachFourSeasons = findProduct("mixue-peach-four-seasons-spring");
  const richMilkDrink = findProduct("heytea-roasted-brown-sugar-bobo-milk");

  const milkWeight = calculatePersonalizedWeight(richMilkDrink, userPreference);

  assert.ok(
    calculatePersonalizedWeight(whitePeachTea, userPreference) > milkWeight,
  );
  assert.ok(
    calculatePersonalizedWeight(peachFourSeasons, userPreference) > milkWeight,
  );
});

test("dairy level applies a clear penalty to otherwise similar products", () => {
  const baseProduct = {
    id: "dairy-test",
    category: "fruit-tea",
    brand: "测试品牌",
    goals: ["refreshing"],
    flavors: [],
    tags: [],
    baseWeight: 10,
  };
  const noDairyWeight = calculatePersonalizedWeight(
    { ...baseProduct, dairyLevel: 0 },
    userPreference,
  );
  const highDairyWeight = calculatePersonalizedWeight(
    { ...baseProduct, dairyLevel: 4 },
    userPreference,
  );

  assert.equal(noDairyWeight - highDairyWeight, 8);
  assert.ok(highDairyWeight < noDairyWeight);
});

test("fruit tea receives the configured category bonus", () => {
  const product = findProduct("linlee-signature-handmade-lemon-tea");
  const explanation = explainPersonalizedWeight(product, userPreference);

  assert.equal(explanation.categoryBonus, 6);
});

test("unknown products always keep a finite weight of at least one", () => {
  const unknownProduct = {
    id: "unknown-product",
    category: "unknown",
    brand: "unknown",
    goals: [],
    flavors: [],
    tags: [],
    dairyLevel: 5,
    baseWeight: 1,
  };
  const weight = calculatePersonalizedWeight(unknownProduct, userPreference);

  assert.ok(Number.isFinite(weight));
  assert.ok(weight >= 1);
});

test("low-sugar filtering requires known finite sweetness metadata", () => {
  const sweetnessCases = [
    ["null", null, false],
    ["undefined", undefined, false],
    ["nan", Number.NaN, false],
    ["infinity", Number.POSITIVE_INFINITY, false],
    ["zero", 0, true],
    ["one", 1, true],
    ["two", 2, true],
    ["three", 3, false],
  ];
  const candidates = sweetnessCases.map(
    ([id, sweetnessLevel]) => ({
      id,
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      hasDairy: false,
      sweetnessLevel,
      temperatures: ["iced", "no-ice"],
      price: 18,
    }),
  );
  const retainedIds = new Set(
    filterProducts(candidates, "refreshing", {
      lowSugar: true,
    }).map((product) => product.id),
  );

  sweetnessCases.forEach(([id, , shouldRemain]) => {
    assert.equal(retainedIds.has(id), shouldRemain, id);
  });
});

test("legacy noIce filtering remains available below the hidden UI", () => {
  const candidates = [
    {
      id: "supports-no-ice",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      hasDairy: false,
      sweetnessLevel: 1,
      temperatures: ["iced", "no-ice"],
      price: 18,
    },
    {
      id: "temperature-unknown",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      hasDairy: false,
      sweetnessLevel: 1,
      temperatures: [],
      price: 18,
    },
  ];

  assert.deepEqual(
    filterProducts(candidates, "refreshing", {
      noIce: true,
    }).map((product) => product.id),
    ["supports-no-ice"],
  );
});

test("high-weight peach fruit tea appears more often than a rich milk drink", () => {
  const highWeightProduct = findProduct(
    "linlee-white-peach-oolong-lemon-tea",
  );
  const lowWeightProduct = findProduct(
    "heytea-roasted-brown-sugar-bobo-milk",
  );
  const neutralWeightProduct = findProduct("starbucks-americano");
  const candidates = [
    highWeightProduct,
    lowWeightProduct,
    neutralWeightProduct,
  ];
  const sampleWithSeed = () => {
    const seededRandom = createSeededRandom(20260801);
    const branchDraws = [];
    const counts = Object.fromEntries(
      candidates.map((product) => [product.id, 0]),
    );
    let randomCallCount = 0;
    const random = () => {
      const value = seededRandom();
      if (randomCallCount % 2 === 0) branchDraws.push(value);
      randomCallCount += 1;
      return value;
    };

    for (let sample = 0; sample < 2000; sample += 1) {
      const selected = pickWeightedRandom(
        candidates,
        null,
        userPreference,
        { random },
      );
      counts[selected.id] += 1;
    }

    return { branchDraws, counts };
  };

  const firstRun = sampleWithSeed();
  const secondRun = sampleWithSeed();

  assert.deepEqual(firstRun, secondRun);
  assert.ok(firstRun.branchDraws.some((value) => value < 0.2));
  assert.ok(firstRun.branchDraws.some((value) => value >= 0.2));
  assert.ok(
    firstRun.counts[highWeightProduct.id] >
      firstRun.counts[lowWeightProduct.id] * 5,
  );
});

test("recent recommendation penalty prevents a top item from repeating every time", () => {
  const candidates = [
    findProduct("linlee-white-peach-oolong-lemon-tea"),
    findProduct("mixue-peach-four-seasons-spring"),
    findProduct("heytea-grape-cheese"),
  ];
  const seededRandom = createSeededRandom();
  let repeatedTopProduct = 0;

  for (let sample = 0; sample < 1000; sample += 1) {
    const selected = pickWeightedRandom(
      candidates,
      candidates[0].id,
      userPreference,
      { random: seededRandom },
    );
    if (selected.id === candidates[0].id) repeatedTopProduct += 1;
  }

  assert.ok(repeatedTopProduct > 0);
  assert.ok(repeatedTopProduct < 1000);
});

test("a single candidate remains selectable after a reroll", () => {
  const onlyProduct = findProduct("linlee-white-peach-oolong-lemon-tea");

  assert.equal(
    pickWeightedRandom(
      [onlyProduct],
      onlyProduct.id,
      userPreference,
    ).id,
    onlyProduct.id,
  );
});

test("uniform exploration can select a low-weight item from a larger pool", () => {
  const candidates = [
    findProduct("linlee-white-peach-oolong-lemon-tea"),
    findProduct("mixue-peach-four-seasons-spring"),
    findProduct("heytea-grape-cheese"),
    findProduct("heytea-roasted-brown-sugar-bobo-milk"),
  ];
  const randomValues = [0.1, 0.99];
  const selected = pickWeightedRandom(
    candidates,
    null,
    userPreference,
    { random: () => randomValues.shift() ?? 0 },
  );

  assert.equal(selected.id, "heytea-roasted-brown-sugar-bobo-milk");
});

test("uniform exploration remains active with exactly three candidates", () => {
  const candidates = [
    createCalibrationProduct({ id: "three-peach", flavors: ["peach"] }),
    createCalibrationProduct({ id: "three-grape", flavors: ["grape"] }),
    createCalibrationProduct({
      id: "three-rich-milk",
      category: "milk-tea",
      tags: ["rich-dairy"],
      dairyLevel: 4,
    }),
  ];
  const randomValues = [0.1, 0.99];
  const selected = pickWeightedRandom(
    candidates,
    null,
    userPreference,
    { random: () => randomValues.shift() ?? 0 },
  );

  assert.equal(selected.id, "three-rich-milk");
});

test("recommendation explanation reflects matched preferences and rerolls", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const explanation = explainRecommendation(product, userPreference, {
    rollCount: 1,
  });

  assert.ok(explanation.reasons.includes("换个口味看看"));
  assert.ok(explanation.reasons.includes("这杯带一点桃子味"));
  assert.ok(explanation.reasons.includes("这杯偏果茶一点"));
  assert.ok(explanation.matchedFeatures.includes("LINLEE邻里"));
  assert.doesNotMatch(explanation.reasons.join(" "), /菜单|小狗/);
  assert.ok(explanation.matchedFeatures.includes("peach"));
  assert.ok(explanation.matchedFeatures.includes("fruit-tea"));
  assert.ok(explanation.matchedFeatures.includes("refreshing"));
  assert.deepEqual(explanation.penalties, ["none"]);
});

test("recommendation score applies the diversity multiplier safely", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const regularScore = calculateRecommendationScore(
    product,
    userPreference,
  );
  const repeatedScore = calculateRecommendationScore(
    product,
    userPreference,
    { previousResultId: product.id },
  );

  assert.equal(regularScore.diversityMultiplier, 1);
  assert.equal(repeatedScore.diversityMultiplier, 0.3);
  assert.equal(
    repeatedScore.finalWeight,
    regularScore.preferenceWeight * 0.3,
  );
});

test("calibrated distribution keeps peach first without monopolizing results", () => {
  const candidates = [
    createCalibrationProduct({
      id: "calibration-peach",
      name: "桃子果茶",
      flavors: ["peach"],
      tags: ["fruit"],
    }),
    createCalibrationProduct({
      id: "calibration-lemon",
      name: "柠檬果茶",
      flavors: ["lemon"],
      tags: ["fruit"],
    }),
    createCalibrationProduct({
      id: "calibration-grape",
      name: "葡萄果茶",
      flavors: ["grape"],
      tags: ["fruit"],
    }),
    createCalibrationProduct({
      id: "calibration-rich-milk",
      name: "浓乳饮品",
      category: "milk-tea",
      flavors: [],
      tags: ["creamy", "rich-dairy"],
      dairyLevel: 4,
      baseWeight: 8,
    }),
  ];
  const random = createSeededRandom(20260725);
  const counts = Object.fromEntries(
    candidates.map((product) => [product.id, 0]),
  );
  const sampleCount = 4000;

  for (let sample = 0; sample < sampleCount; sample += 1) {
    const selected = pickWeightedRandom(
      candidates,
      null,
      userPreference,
      { random },
    );
    counts[selected.id] += 1;
  }

  assert.ok(counts["calibration-peach"] > counts["calibration-lemon"]);
  assert.ok(counts["calibration-peach"] > counts["calibration-grape"]);
  assert.ok(counts["calibration-peach"] < sampleCount * 0.6);
  assert.ok(counts["calibration-lemon"] > sampleCount * 0.15);
  assert.ok(counts["calibration-rich-milk"] > 0);
});

test("preference feature bonus is capped before dairy penalty", () => {
  const overloadedProduct = createCalibrationProduct({
    id: "overloaded-features",
    brand: "喜茶",
    goals: ["refreshing", "comfort"],
    flavors: ["peach", "grape", "lemon", "orange"],
    tags: ["fruit", "refreshing", "tea-forward", "light", "citrus", "peach"],
    dairyLevel: 2,
    baseWeight: 6,
  });
  const explanation = explainPersonalizedWeight(
    overloadedProduct,
    userPreference,
  );

  assert.ok(explanation.rawPreferenceBonus > 20);
  assert.equal(explanation.cappedPreferenceBonus, 20);
  assert.equal(explanation.dairyPenalty, -4);
  assert.equal(explanation.finalWeight, 22);
});

test("continuous rerolls do not repeat the same product indefinitely", () => {
  const candidates = [
    createCalibrationProduct({
      id: "reroll-peach",
      flavors: ["peach"],
    }),
    createCalibrationProduct({
      id: "reroll-lemon",
      flavors: ["lemon"],
    }),
    createCalibrationProduct({
      id: "reroll-grape",
      flavors: ["grape"],
    }),
  ];
  const random = createSeededRandom(410);
  let previousResultId = null;
  let currentStreak = 0;
  let longestStreak = 0;

  for (let roll = 0; roll < 500; roll += 1) {
    const selected = pickWeightedRandom(
      candidates,
      previousResultId,
      userPreference,
      { random },
    );
    currentStreak =
      selected.id === previousResultId ? currentStreak + 1 : 1;
    longestStreak = Math.max(longestStreak, currentStreak);
    previousResultId = selected.id;
  }

  assert.ok(longestStreak < 10);
});

test("weight explanation exposes complete calibration details", () => {
  const product = findProduct("linlee-white-peach-oolong-lemon-tea");
  const explanation = explainPersonalizedWeight(product, userPreference);

  assert.deepEqual(
    Object.keys(explanation),
    [
      "productId",
      "baseWeight",
      "rawPreferenceBonus",
      "cappedPreferenceBonus",
      "categoryBonus",
      "brandBonus",
      "goalBonus",
      "flavorBonus",
      "tagBonus",
      "dairyPenalty",
      "finalWeight",
    ],
  );
  assert.ok(explanation.rawPreferenceBonus >= explanation.cappedPreferenceBonus);
  assert.ok(explanation.cappedPreferenceBonus <= 20);
});

test("candidate ranking returns a sorted top ten with matched features", () => {
  const ranking = rankRecommendationCandidates(
    products,
    userPreference,
  );

  assert.equal(ranking.length, 10);
  assert.ok(
    ranking.every(
      (entry) =>
        entry.productName &&
        Number.isFinite(entry.finalWeight) &&
        Array.isArray(entry.matchedFeatures),
    ),
  );
  assert.ok(
    ranking.every(
      (entry, index) =>
        index === 0 || ranking[index - 1].finalWeight >= entry.finalWeight,
    ),
  );
});

test("product data satisfies the Stage 3B schema and quality rules", () => {
  const allowedFlavors = new Set([
    "peach",
    "lemon",
    "orange",
    "grape",
    "mango",
    "guava",
    "watermelon",
    "plum",
    "rose",
    "coconut",
    "oolong",
    "jasmine",
    "green-tea",
    "black-tea",
    "duck-shit-aroma",
    "passion-fruit",
    "pomegranate",
    "wampee",
  ]);
  const allowedTags = new Set([
    "fruit",
    "refreshing",
    "tea-forward",
    "light",
    "sweet",
    "creamy",
    "heavy-milk",
    "rich-dairy",
    "citrus",
    "peach",
    "large-size",
  ]);
  const allowedConfidence = new Set(["high", "medium", "low"]);
  const ids = new Set();

  for (const product of products) {
    assert.ok(!ids.has(product.id), `Duplicate id: ${product.id}`);
    ids.add(product.id);
    assert.equal(typeof product.price, "number", `${product.id}: price`);
    assert.ok(
      (Number.isInteger(product.dairyLevel) &&
        product.dairyLevel >= 0 &&
        product.dairyLevel <= 5) ||
        product.dairyLevel === null,
      `${product.id}: dairyLevel`,
    );
    assert.ok(Array.isArray(product.flavors), `${product.id}: flavors`);
    assert.ok(Array.isArray(product.tags), `${product.id}: tags`);
    assert.ok(
      product.flavors.every((flavor) => allowedFlavors.has(flavor)),
      `${product.id}: flavor`,
    );
    assert.ok(
      product.tags.every((tag) => allowedTags.has(tag)),
      `${product.id}: tag`,
    );
    assert.ok(
      allowedConfidence.has(product.dataConfidence),
      `${product.id}: dataConfidence`,
    );
    assert.ok(product.baseWeight > 0, `${product.id}: baseWeight`);
    assert.ok(
      product.recommendationReasons.default,
      `${product.id}: recommendationReasons.default`,
    );
    assert.equal(
      typeof product.storeOrderRules,
      "object",
      `${product.id}: storeOrderRules`,
    );
    assert.equal(
      typeof product.storeOrderRules.recommendedQuantity,
      "number",
      `${product.id}: recommendedQuantity`,
    );
    assert.equal(
      typeof product.storeOrderRules.requiresBundle,
      "boolean",
      `${product.id}: requiresBundle`,
    );
    const finalWeight = calculatePersonalizedWeight(product, userPreference);
    assert.ok(Number.isFinite(finalWeight), `${product.id}: finite weight`);
    assert.ok(finalWeight >= 1, `${product.id}: minimum weight`);
    const recommendationScore = calculateRecommendationScore(
      product,
      userPreference,
      { previousResultId: product.id },
    );
    assert.ok(
      Number.isFinite(recommendationScore.finalWeight),
      `${product.id}: finite recommendation score`,
    );
    assert.ok(
      recommendationScore.finalWeight > 0,
      `${product.id}: positive recommendation score`,
    );
  }
});

test("same-name products from different brands use different ids", () => {
  const productsByName = new Map();

  for (const product of products) {
    const sameNameProducts = productsByName.get(product.name) ?? [];
    sameNameProducts.push(product);
    productsByName.set(product.name, sameNameProducts);
  }

  for (const sameNameProducts of productsByName.values()) {
    if (sameNameProducts.length < 2) continue;

    const ids = new Set(sameNameProducts.map((product) => product.id));
    const brands = new Set(sameNameProducts.map((product) => product.brand));
    assert.equal(ids.size, sameNameProducts.length);
    assert.ok(brands.size > 1);
  }
});

test("all user-provided real brand products are present", () => {
  const expectedProducts = {
    蜜雪冰城: [
      "冰鲜柠檬水",
      "棒打鲜橙",
      "蜜桃四季春",
      "柠檬红茶",
      "香柠红茶",
      "柠檬绿茶",
      "香柠绿茶",
    ],
    喜茶: [
      "清爽芭乐提（白芭乐）",
      "多肉葡萄（首创）",
      "芒芒甘露（首创）",
      "椰椰芒芒",
      "鸭喜香轻柠茶（超大杯）",
      "绿妍轻柠茶（超大杯）",
      "多肉芒芒",
    ],
    沪上阿姨: [
      "仙仙玫瑰青提",
      "超鲜多肉葡萄金砖",
      "清爽芭乐提",
      "西瓜杨枝甘露",
      "杨枝甘露经典版",
      "杨枝甘露清爽版",
      "好大一桶水果茶（1L）",
      "鲜切西瓜冰茶",
    ],
    LINLEE邻里: [
      "话梅柠檬茶",
      "鸭屎香手打柠檬茶",
      "招牌手打柠檬茶",
      "茉莉绿研手打柠檬茶",
      "白桃乌龙柠檬茶",
      "招牌特浓手打柠檬茶",
      "特浓鸭屎香手打柠檬茶",
      "招牌泰绿柠檬茶",
      "特价有料杨枝甘露",
      "超有料杨枝甘露",
      "黄皮冰柠茶（秋之盐）",
      "百香果柠檬茶",
      "百香果双响炮",
      "红石榴冰柠茶",
    ],
  };

  for (const [brand, names] of Object.entries(expectedProducts)) {
    for (const name of names) {
      assert.ok(
        products.some(
          (product) => product.brand === brand && product.name === name,
        ),
        `Missing product: ${brand} · ${name}`,
      );
    }
  }
});

test("Heytea receives the updated brand preference", () => {
  const product = findProduct("heytea-white-guava-refreshing-tea");
  const explanation = explainPersonalizedWeight(product, userPreference);

  assert.equal(userPreference.brandPreference.喜茶, 6);
  assert.equal(explanation.brandBonus, 6);
});

test("store order rules are metadata and do not affect preference weight", () => {
  const product = findProduct("mixue-peach-four-seasons-spring");
  const originalWeight = calculatePersonalizedWeight(product, userPreference);
  const changedRulesProduct = {
    ...product,
    storeOrderRules: {
      minimumOrderAmount: 999,
      recommendedQuantity: 99,
      requiresBundle: false,
      note: "test-only",
    },
  };

  assert.equal(
    calculatePersonalizedWeight(changedRulesProduct, userPreference),
    originalWeight,
  );
});

test("Mixue products share the bundle metadata without leaving the pool", () => {
  const mixueProducts = products.filter(
    (product) => product.brand === "蜜雪冰城",
  );

  assert.ok(mixueProducts.length > 0);
  for (const product of mixueProducts) {
    assert.deepEqual(product.storeOrderRules, {
      minimumOrderAmount: 20,
      recommendedQuantity: 3,
      requiresBundle: true,
      note: "门店可能需要凑单，当前推荐只代表主杯选择。",
    });
    assert.ok(calculatePersonalizedWeight(product, userPreference) >= 1);
  }
});
