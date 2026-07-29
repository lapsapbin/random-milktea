import assert from "node:assert/strict";
import test from "node:test";

import {
  enrichFeedbackHistory,
  loadEnrichedFeedbackHistory,
} from "../src/services/feedbackHistoryAdapter.js";
import { adjustProductsWithMemory } from "../src/services/memoryAdapter.js";
import { adjustProductsForRecommendation } from "../src/services/recommendationPipeline.js";

function createProduct(overrides = {}) {
  return {
    id: "lemon-tea",
    name: "手打柠檬茶",
    category: "fruit-tea",
    flavors: ["lemon"],
    tags: ["refreshing"],
    goals: ["refreshing"],
    vibe: ["refreshing"],
    sweetnessLevel: 2,
    dairyLevel: 0,
    baseWeight: 8,
    available: true,
    ...overrides,
  };
}

function createEnrichedFeedback(sentiment) {
  return {
    selectionId: `${sentiment}-selection`,
    productId: "lemon-tea",
    sentiment,
    category: "fruit-tea",
    flavors: ["lemon"],
    tags: ["refreshing"],
  };
}

test("feedback rows, selections, and products become enriched history", () => {
  const feedbackRows = [
    {
      selection_id: "selection-1",
      sentiment: "liked",
    },
  ];
  const selections = [
    {
      id: "selection-1",
      product_id: "lemon-tea",
    },
  ];
  const products = [createProduct()];

  const enriched = enrichFeedbackHistory(
    feedbackRows,
    selections,
    products,
  );

  assert.deepEqual(enriched, [
    {
      selectionId: "selection-1",
      productId: "lemon-tea",
      sentiment: "liked",
      category: "fruit-tea",
      flavors: ["lemon"],
      tags: ["refreshing"],
    },
  ]);
});

test("liked feedback changes weight after memory adjustment", () => {
  const product = createProduct();
  const [adjusted] = adjustProductsForRecommendation({
    products: [product],
    memory: { preferences: null, recentSelections: [] },
    feedbackHistory: [createEnrichedFeedback("liked")],
  });

  assert.equal(adjusted.baseWeight, 11);
  assert.equal(adjusted.feedbackInfluence.likedBonus, 3);
  assert.equal(product.baseWeight, 8);
});

test("disliked feedback lowers weight without deleting the product", () => {
  const product = createProduct({ baseWeight: 4 });
  const adjusted = adjustProductsForRecommendation({
    products: [product],
    memory: { preferences: null, recentSelections: [] },
    feedbackHistory: [createEnrichedFeedback("disliked")],
  });

  assert.equal(adjusted.length, 1);
  assert.equal(adjusted[0].baseWeight, 1);
  assert.equal(
    adjusted[0].feedbackInfluence.dislikedPenalty,
    -5,
  );
});

test("empty feedback is value-equivalent to the V0.3 memory path", () => {
  const products = [createProduct()];
  const memory = {
    preferences: {
      preferred_categories: ["fruit-tea"],
    },
    recentSelections: [],
  };
  const v03Products = adjustProductsWithMemory(memory, products);
  const integratedProducts = adjustProductsForRecommendation({
    products,
    memory,
    feedbackHistory: [],
  });

  assert.deepEqual(integratedProducts, v03Products);
  assert.notEqual(integratedProducts[0], products[0]);
});

test("feedback query failure falls back to empty history", async () => {
  const queryError = new Error("feedback unavailable");
  let reportedError = null;
  const history = await loadEnrichedFeedbackHistory({
    userId: "user-1",
    async getUserFeedbackHistory() {
      throw queryError;
    },
    selections: [],
    products: [createProduct()],
    onError(error) {
      reportedError = error;
    },
  });

  assert.deepEqual(history, []);
  assert.equal(reportedError, queryError);
});

test("explicit preference remains above conflicting feedback", () => {
  const product = createProduct();
  const memory = {
    preferences: {
      preferred_categories: ["fruit-tea"],
    },
    recentSelections: [],
  };
  const [memoryOnly] = adjustProductsWithMemory(memory, [product]);
  const [withFeedback] = adjustProductsForRecommendation({
    products: [product],
    memory,
    feedbackHistory: [createEnrichedFeedback("disliked")],
  });

  assert.equal(withFeedback.baseWeight, memoryOnly.baseWeight);
  assert.equal(withFeedback.memoryInfluence.explicitBonus, 1.5);
  assert.equal(withFeedback.feedbackInfluence.dislikedPenalty, 0);
  assert.equal(
    withFeedback.feedbackInfluence.explicitPreferenceProtected,
    true,
  );
});
