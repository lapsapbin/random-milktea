import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizeCatalogProduct,
  validateProductCatalog,
} from "../src/data/catalogValidation.js";
import { products } from "../src/data/products.js";
import { filterProducts } from "../src/recommendation.js";

const importedProductExpectations = new Map([
  [
    "luckin-coconut-latte-original",
    {
      name: "生椰拿铁（首创）",
      brand: "瑞幸咖啡",
      temperatures: [],
      flavors: ["coconut"],
    },
  ],
  [
    "luckin-jasmine-latte",
    {
      name: "茉莉花香拿铁",
      brand: "瑞幸咖啡",
      temperatures: [],
      flavors: ["jasmine"],
    },
  ],
  [
    "luckin-orange-c-americano",
    {
      name: "橙 C 美式（首创）",
      brand: "瑞幸咖啡",
      temperatures: [],
      flavors: ["orange"],
    },
  ],
  [
    "manner-americano",
    {
      name: "美式咖啡",
      brand: "Manner Coffee",
      temperatures: [],
      flavors: [],
    },
  ],
  [
    "manner-orange-jasmine-iced-americano",
    {
      name: "冰橙茉莉美式",
      brand: "Manner Coffee",
      temperatures: ["iced"],
      flavors: ["orange", "jasmine"],
    },
  ],
  [
    "manner-hot-orange-americano",
    {
      name: "热橙美式",
      brand: "Manner Coffee",
      temperatures: ["hot"],
      flavors: ["orange"],
    },
  ],
]);

test("Phase 4.2 imports the six approved products with unique normalized ids", () => {
  assert.equal(products.length, 124);

  for (const [id, expectation] of importedProductExpectations) {
    const matches = products.filter((product) => product.id === id);

    assert.equal(matches.length, 1, `${id}: expected one catalog entry`);
    assert.equal(matches[0].name, expectation.name);
    assert.equal(matches[0].brand, expectation.brand);
    assert.equal(matches[0].category, "coffee");
    assert.deepEqual(matches[0].temperatures, expectation.temperatures);
    assert.deepEqual(matches[0].flavors, expectation.flavors);
  }
});

test("approved imports gain only evidence-backed restriction semantics", () => {
  const importedProducts = products.filter((product) =>
    importedProductExpectations.has(product.id),
  );
  const availableProducts = filterProducts(products, null, {});
  const activatedProduct = importedProducts.find(
    (product) => product.id === "luckin-orange-c-americano",
  );

  assert.equal(importedProducts.length, 6);

  for (const product of importedProducts) {
    assert.equal(product.hasCaffeine, true, `${product.id}: caffeine`);
    assert.equal(product.hasDairy, null, `${product.id}: dairy`);
    assert.equal(product.sweetnessLevel, null, `${product.id}: sweetness`);
    assert.equal(product.dairyLevel, null, `${product.id}: dairyLevel`);
    assert.equal(product.dataConfidence, "low", `${product.id}: confidence`);
    assert.ok(product.validationNotes, `${product.id}: validation notes`);
  }

  assert.equal(activatedProduct.available, true);
  assert.deepEqual(activatedProduct.goals, [
    "energy",
    "refreshing",
    "comfort",
  ]);
  assert.ok(availableProducts.includes(activatedProduct));
  assert.ok(
    importedProducts
      .filter((product) => product !== activatedProduct)
      .every((product) => !product.available),
  );
});

test("temperature metadata comes only from an explicit ice or hot product name", () => {
  for (const [id, expectation] of importedProductExpectations) {
    const product = products.find((item) => item.id === id);

    assert.deepEqual(product.temperatures, expectation.temperatures);
  }
});

test("the complete exported catalog passes catalog validation", () => {
  const result = validateProductCatalog(products);

  assert.equal(result.valid, true, result.errors.join("\n"));
  assert.deepEqual(result.errors, []);

  for (const id of importedProductExpectations.keys()) {
    assert.ok(
      result.warnings.some((warning) => warning.startsWith(`${id}:`)),
      `${id}: expected an unknown metadata warning`,
    );
  }
});

test("catalog validation requires an entry mapping for available unknown metadata", () => {
  const importedProduct = products.find((product) =>
    importedProductExpectations.has(product.id),
  );
  const invalidProduct = {
    ...importedProduct,
    id: "invalid-enabled-unknown-product",
    available: true,
    goals: [],
  };
  const result = validateProductCatalog([invalidProduct]);

  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        "available products with unknown restriction metadata need at least one goal mapping",
      ),
    ),
  );
});

test("catalog validation rejects duplicate ids and unsupported enum values", () => {
  const source = products.find((product) => product.available);
  const invalidCategory = {
    ...source,
    category: "new-category",
  };
  const result = validateProductCatalog([source, invalidCategory]);

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("duplicate id")));
  assert.ok(
    result.errors.some((error) => error.includes("unsupported category")),
  );
});

test("catalog validation retires cake while keeping dessert drinks valid", () => {
  const source = products.find(
    (product) => product.category === "dessert-drink",
  );
  const validDessertDrink = {
    ...source,
    id: "future-dessert-drink",
    name: "未来甜品饮",
  };
  const retiredCake = {
    ...source,
    id: "retired-cake",
    name: "退役实体蛋糕",
    category: "cake",
  };

  assert.equal(validateProductCatalog([validDessertDrink]).valid, true);
  assert.ok(
    validateProductCatalog([retiredCake]).errors.some((error) =>
      error.includes('unsupported category "cake"'),
    ),
  );
});

test("normalization supplies arrays and null unknowns without inventing values", () => {
  const normalized = normalizeCatalogProduct({
    id: "normalization-example",
  });

  assert.deepEqual(normalized.goals, []);
  assert.deepEqual(normalized.vibe, []);
  assert.deepEqual(normalized.temperatures, []);
  assert.deepEqual(normalized.flavors, []);
  assert.deepEqual(normalized.tags, []);
  assert.equal(normalized.hasCaffeine, null);
  assert.equal(normalized.hasDairy, null);
  assert.equal(normalized.sweetnessLevel, null);
  assert.equal(normalized.dairyLevel, null);
});
