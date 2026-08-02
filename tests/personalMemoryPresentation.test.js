import assert from "node:assert/strict";
import test from "node:test";

import {
  buildPersonalMemoryViewModel,
  buildPreferenceItems,
  buildRecentSelectionItems,
  summarizeFeedbackPatterns,
  summarizeMemoryTrends,
} from "../src/personalMemoryPresentation.js";

const products = [
  {
    id: "peach-tea",
    name: "蜜桃果茶",
    brand: "测试茶铺",
    category: "fruit-tea",
    flavors: ["peach", "lemon"],
    goals: ["refreshing"],
    tags: ["fruit", "refreshing"],
    temperatures: ["iced"],
    sweetnessLevel: 2,
  },
  {
    id: "milk-tea",
    name: "经典奶茶",
    brand: "测试茶铺",
    category: "milk-tea",
    flavors: ["coconut"],
    goals: ["comfort"],
    tags: ["sweet"],
    temperatures: ["hot"],
    sweetnessLevel: 3,
  },
];

test("preferences are translated into user-facing memory items", () => {
  const items = buildPreferenceItems({
    preferred_categories: ["fruit-tea"],
    preferred_taste_profiles: ["refreshing"],
    preferred_sweetness_level: "low",
    preferred_temperature: "ice",
  });

  assert.deepEqual(
    items.map((item) => [item.label, item.value]),
    [
      ["喜欢", "果茶"],
      ["风格", "清爽"],
      ["糖度", "少糖"],
      ["温度", "冰"],
    ],
  );
});

test("missing preferences produce a friendly empty view state", () => {
  const viewModel = buildPersonalMemoryViewModel({
    preferences: null,
    recentSelections: [],
    products,
  });

  assert.equal(viewModel.hasPreferences, false);
  assert.deepEqual(viewModel.preferenceItems, []);
});

test("recent selections include product name, brand, and time", () => {
  const history = buildRecentSelectionItems(
    [
      {
        id: "selection-1",
        product_id: "peach-tea",
        product_name: "蜜桃果茶",
        brand: "测试茶铺",
        created_at: "2026-07-27T10:00:00.000Z",
      },
    ],
    products,
  );

  assert.equal(history.length, 1);
  assert.equal(history[0].name, "蜜桃果茶");
  assert.equal(history[0].brand, "测试茶铺");
  assert.notEqual(history[0].time, "时间未知");
});

test("missing history returns an empty fallback state", () => {
  const viewModel = buildPersonalMemoryViewModel({
    preferences: {},
    recentSelections: [],
    products,
  });

  assert.equal(viewModel.hasHistory, false);
  assert.deepEqual(viewModel.historyItems, []);
  assert.equal(viewModel.hasTrends, false);
});

test("trend summary uses explainable category, refreshing, and sugar rules", () => {
  const trends = summarizeMemoryTrends(
    [
      {
        product_id: "peach-tea",
        selected_goal: "refreshing",
        order_details: { default_order: "少糖 / 去冰" },
      },
      {
        product_id: "peach-tea",
        selected_goal: "refreshing",
        order_details: { default_order: "三分糖 / 少冰" },
      },
      {
        product_id: "milk-tea",
        selected_goal: "comfort",
        order_details: { default_order: "正常糖 / 热" },
      },
    ],
    products,
  );

  assert.deepEqual(trends, [
    "最近更常选择果茶（2 次）",
    "柠檬是最近出现最多的风味（2 次）",
    "最近更常选择冰饮（2 次）",
    "最近更常选择少糖（2 次）",
  ]);
});

test("unknown sweetness does not create a low-sugar memory trend", () => {
  const unknownProduct = {
    ...products[0],
    id: "unknown-sweetness",
    sweetnessLevel: null,
  };
  const trends = summarizeMemoryTrends(
    [
      {
        product_id: unknownProduct.id,
        selected_goal: "refreshing",
        order_details: { default_order: "" },
      },
    ],
    [unknownProduct],
  );

  assert.ok(trends.every((trend) => !/少糖|低甜|低糖/.test(trend)));
});

test("feedback summary separates liked and disliked patterns", () => {
  const summary = summarizeFeedbackPatterns([
    {
      sentiment: "liked",
      category: "fruit-tea",
      flavors: ["lemon"],
    },
    {
      sentiment: "liked",
      category: "fruit-tea",
      flavors: ["lemon"],
    },
    {
      sentiment: "disliked",
      category: "milk-tea",
      flavors: ["coconut"],
    },
  ]);

  assert.deepEqual(summary.likedCategories, ["fruit-tea"]);
  assert.deepEqual(summary.likedFlavors, ["lemon"]);
  assert.deepEqual(summary.dislikedCategories, ["milk-tea"]);
  assert.deepEqual(summary.dislikedFlavors, ["coconut"]);
});

test("enhanced memory view model exposes presentation collections", () => {
  const viewModel = buildPersonalMemoryViewModel({
    preferences: {
      preferred_categories: ["fruit-tea"],
    },
    recentSelections: [
      {
        id: "selection-1",
        product_id: "peach-tea",
        order_details: { default_order: "少糖 / 去冰" },
      },
      {
        id: "selection-2",
        product_id: "peach-tea",
        order_details: { default_order: "少糖 / 去冰" },
      },
    ],
    feedbackHistory: [
      {
        sentiment: "liked",
        category: "fruit-tea",
        flavors: ["lemon"],
      },
    ],
    products,
  });

  assert.equal(viewModel.preferences, viewModel.preferenceItems);
  assert.equal(viewModel.recentTrends, viewModel.trends);
  assert.equal(viewModel.history, viewModel.historyItems);
  assert.equal(viewModel.likedPatterns[0].label, "果茶");
  assert.equal(viewModel.hasFeedbackPatterns, true);
  assert.equal(viewModel.behaviorSummary, "基于最近 2 次选择和 1 次反馈");
});
