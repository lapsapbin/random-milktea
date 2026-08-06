import assert from "node:assert/strict";
import test from "node:test";

import {
  adjustProductsWithMemory,
  createMemoryModifiers,
} from "../src/services/memoryAdapter.js";
import { filterProducts } from "../src/recommendation.js";

function createProduct(overrides = {}) {
  return {
    id: "test-product",
    name: "测试饮品",
    brand: "测试品牌",
    category: "fruit-tea",
    baseWeight: 6,
    available: true,
    goals: ["refreshing"],
    flavors: ["peach"],
    tags: ["fruit", "refreshing"],
    vibe: ["refreshing"],
    sweetnessLevel: 2,
    dairyLevel: 0,
    hasCaffeine: false,
    hasDairy: false,
    price: 18,
    temperatures: ["iced", "no-ice"],
    ...overrides,
  };
}

test("no memory returns the original products with V0.2.1 behavior", () => {
  const products = [
    createProduct({ id: "first" }),
    createProduct({ id: "second", category: "coffee" }),
  ];

  const adjusted = adjustProductsWithMemory(
    { preferences: null, recentSelections: [] },
    products,
  );

  assert.equal(adjusted, products);
  assert.equal(adjusted[0], products[0]);
  assert.equal(createMemoryModifiers(null, products), null);
});

test("explicit memory preferences add a small capped weight bonus", () => {
  const product = createProduct();
  const [adjusted] = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_taste_profiles: ["refreshing"],
        preferred_flavors: ["peach"],
        preferred_sweetness_level: "low",
        preferred_temperature: "ice",
      },
      recentSelections: [],
    },
    [product],
  );

  assert.ok(adjusted.baseWeight > product.baseWeight);
  assert.ok(adjusted.baseWeight <= product.baseWeight + 4);
  assert.equal(adjusted.memoryInfluence.explicitBonus, 3);
  assert.ok(
    adjusted.memoryInfluence.reasons.includes("记得你想多看看果茶"),
  );
  assert.equal(product.memoryInfluence, undefined);
  assert.equal(product.baseWeight, 6);
});

test("disliked flavors lower weight without removing the product", () => {
  const product = createProduct({
    flavors: ["coconut"],
    baseWeight: 3,
  });
  const adjustedProducts = adjustProductsWithMemory(
    {
      preferences: {
        disliked_flavors: ["coconut"],
      },
      recentSelections: [],
    },
    [product],
  );

  assert.equal(adjustedProducts.length, 1);
  assert.equal(adjustedProducts[0].baseWeight, 1);
  assert.equal(adjustedProducts[0].memoryInfluence.dislikePenalty, -2);
  assert.match(
    adjustedProducts[0].memoryInfluence.penalties[0],
    /降低优先级/,
  );
});

test("current restrictions remain higher priority than memory bonuses", () => {
  const dairyProduct = createProduct({
    id: "dairy-favorite",
    hasDairy: true,
    dairyLevel: 4,
    baseWeight: 20,
  });
  const safeProduct = createProduct({
    id: "dairy-free",
    flavors: ["lemon"],
  });
  const adjusted = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_flavors: ["peach"],
      },
      recentSelections: [],
    },
    [dairyProduct, safeProduct],
  );

  const candidates = filterProducts(adjusted, "refreshing", {
    noDairy: true,
  });

  assert.deepEqual(
    candidates.map((product) => product.id),
    ["dairy-free"],
  );
});

test("recent selections add only a lightweight history bonus", () => {
  const peachTea = createProduct({ id: "recent-peach" });
  const coffee = createProduct({
    id: "other-coffee",
    category: "coffee",
    flavors: [],
    goals: ["energy"],
    tags: ["energy"],
    vibe: ["focus"],
  });
  const adjusted = adjustProductsWithMemory(
    {
      preferences: null,
      recentSelections: [
        { product_id: "recent-peach" },
        { product_id: "recent-peach" },
      ],
    },
    [peachTea, coffee],
  );

  assert.ok(adjusted[0].memoryInfluence.recentBonus > 0);
  assert.ok(adjusted[0].memoryInfluence.recentBonus <= 1);
  assert.equal(adjusted[1].memoryInfluence.recentBonus, 0);
});

test("only finite sweetness values receive a low-sweetness memory bonus", () => {
  const sweetnessCases = [
    ["null", null, 0],
    ["undefined", undefined, 0],
    ["nan", Number.NaN, 0],
    ["infinity", Number.POSITIVE_INFINITY, 0],
    ["zero", 0, 0.5],
    ["one", 1, 0.5],
    ["two", 2, 0.5],
    ["three", 3, 0],
  ];
  const sourceProducts = sweetnessCases.map(([id, sweetnessLevel]) =>
    createProduct({
      id,
      category: "coffee",
      goals: ["energy"],
      flavors: [],
      tags: [],
      vibe: [],
      sweetnessLevel,
    }),
  );
  const adjusted = adjustProductsWithMemory(
    {
      preferences: {
        preferred_sweetness_level: "low",
      },
      recentSelections: [],
    },
    sourceProducts,
  );

  sweetnessCases.forEach(([id, , expectedBonus], index) => {
    const product = adjusted[index];
    assert.equal(product.id, id);
    assert.equal(
      product.memoryInfluence.explicitBonus,
      expectedBonus,
      id,
    );
    assert.equal(
      product.memoryInfluence.matchedFeatures.includes(
        "sweetness:low",
      ),
      expectedBonus > 0,
      id,
    );
    assert.ok(
      product.memoryInfluence.reasons.every(
        (reason) => !/低甜|少糖|低糖/.test(reason),
      ),
      id,
    );
  });
});

test("unknown sweetness does not suppress other memory features", () => {
  const product = createProduct({ sweetnessLevel: null });
  const [adjusted] = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_sweetness_level: "low",
      },
      recentSelections: [],
    },
    [product],
  );

  assert.equal(adjusted.memoryInfluence.explicitBonus, 1.5);
  assert.deepEqual(adjusted.memoryInfluence.matchedFeatures, [
    "fruit-tea",
  ]);
  assert.ok(
    adjusted.memoryInfluence.reasons.includes("记得你想多看看果茶"),
  );
});
