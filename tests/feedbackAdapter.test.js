import assert from "node:assert/strict";
import test from "node:test";

import {
  applyFeedbackToProducts,
  buildFeedbackProfile,
} from "../src/services/feedbackAdapter.js";

function createProduct(overrides = {}) {
  return {
    id: "lemon-tea",
    name: "手打柠檬茶",
    category: "fruit-tea",
    flavors: ["lemon"],
    goals: ["refreshing"],
    tags: ["refreshing"],
    vibe: ["refreshing"],
    sweetnessLevel: 2,
    dairyLevel: 0,
    baseWeight: 8,
    available: true,
    ...overrides,
  };
}

function createFeedback(sentiment, overrides = {}) {
  return {
    selection_id: `${sentiment}-selection`,
    sentiment,
    selection: {
      product_id: "lemon-tea",
      category: "fruit-tea",
      flavors: ["lemon"],
      tasteProfiles: ["refreshing"],
    },
    ...overrides,
  };
}

test("liked feedback adds a +3 weight bonus", () => {
  const product = createProduct();
  const profile = buildFeedbackProfile([
    createFeedback("liked"),
  ]);
  const [adjusted] = applyFeedbackToProducts([product], profile);

  assert.equal(profile.likedSignals.length, 1);
  assert.equal(profile.dislikedSignals.length, 0);
  assert.equal(adjusted.baseWeight, 11);
  assert.equal(adjusted.feedbackInfluence.likedBonus, 3);
});

test("disliked feedback applies -5 without removing the product", () => {
  const product = createProduct({ baseWeight: 3 });
  const profile = buildFeedbackProfile([
    createFeedback("disliked"),
  ]);
  const adjusted = applyFeedbackToProducts([product], profile);

  assert.equal(adjusted.length, 1);
  assert.equal(adjusted[0].baseWeight, 1);
  assert.equal(
    adjusted[0].feedbackInfluence.dislikedPenalty,
    -5,
  );
});

test("empty feedback keeps V0.3 product values unchanged", () => {
  const products = [
    createProduct(),
    createProduct({
      id: "milk-tea",
      category: "milk-tea",
      flavors: [],
    }),
  ];
  const profile = buildFeedbackProfile([]);
  const adjusted = applyFeedbackToProducts(products, profile);

  assert.deepEqual(profile, {
    likedSignals: [],
    dislikedSignals: [],
  });
  assert.deepEqual(adjusted, products);
});

test("feedback adjustment returns copies without mutating products", () => {
  const product = createProduct();
  const originalSnapshot = structuredClone(product);
  const profile = buildFeedbackProfile([
    createFeedback("liked"),
  ]);
  const [adjusted] = applyFeedbackToProducts([product], profile);

  assert.notEqual(adjusted, product);
  assert.deepEqual(product, originalSnapshot);
  assert.equal(product.feedbackInfluence, undefined);
  assert.equal(product.baseWeight, 8);
});

test("liked feedback bonus is capped at +4", () => {
  const product = createProduct();
  const profile = buildFeedbackProfile([
    createFeedback("liked", { selection_id: "selection-1" }),
    createFeedback("liked", { selection_id: "selection-2" }),
    createFeedback("liked", { selection_id: "selection-3" }),
  ]);
  const [adjusted] = applyFeedbackToProducts([product], profile);

  assert.equal(adjusted.baseWeight, 12);
  assert.equal(adjusted.feedbackInfluence.likedBonus, 4);
  assert.equal(adjusted.feedbackInfluence.bonusCapped, true);
});

test("explicit preference remains higher priority than feedback", () => {
  const explicitlyPreferred = createProduct({
    memoryInfluence: {
      explicitBonus: 3,
      dislikePenalty: 0,
    },
  });
  const dislikedProfile = buildFeedbackProfile([
    createFeedback("disliked"),
  ]);
  const [protectedProduct] = applyFeedbackToProducts(
    [explicitlyPreferred],
    dislikedProfile,
  );

  assert.equal(protectedProduct.baseWeight, 8);
  assert.equal(
    protectedProduct.feedbackInfluence.dislikedPenalty,
    0,
  );
  assert.equal(
    protectedProduct.feedbackInfluence.explicitPreferenceProtected,
    true,
  );
});
