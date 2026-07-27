import assert from "node:assert/strict";
import test from "node:test";

import {
  buildPersonalMemoryViewModel,
  buildPreferenceItems,
  buildRecentSelectionItems,
  summarizeMemoryTrends,
} from "../src/personalMemoryPresentation.js";

const products = [
  {
    id: "peach-tea",
    name: "蜜桃果茶",
    brand: "测试茶铺",
    category: "fruit-tea",
    goals: ["refreshing"],
    tags: ["fruit", "refreshing"],
  },
  {
    id: "milk-tea",
    name: "经典奶茶",
    brand: "测试茶铺",
    category: "milk-tea",
    goals: ["comfort"],
    tags: ["sweet"],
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
    "最近更常选择果茶",
    "最近偏好清爽口味",
    "最近多次选择少糖饮品",
  ]);
});

