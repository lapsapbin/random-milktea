import assert from "node:assert/strict";
import test from "node:test";

import { validateProductCatalog } from "../src/data/catalogValidation.js";
import { products } from "../src/data/products.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getAvailableBrands,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

const retiredBrands = [
  "满记甜品",
  "古茗",
  "本地甜品店",
  "贡茶",
];

const retiredProductIds = [
  "mango-pomelo-sago",
  "guming-super-grape",
  "basque-cheesecake",
  "gongcha-oolong-milk-foam",
  "starbucks-blueberry-cheesecake",
  "nayuki-original-mille-crepe",
];

const futureBrands = [
  "茉莉奶白",
  "爷爷不泡茶",
  "爆蔗",
  "淡马茶坊",
];

test("Phase 4.3C cleanup remains intact after the four-store import", () => {
  const validation = validateProductCatalog(products);

  assert.equal(products.length, 215);
  assert.equal(
    products.filter((product) => product.available).length,
    210,
  );
  assert.equal(
    products.filter((product) => !product.available).length,
    5,
  );
  assert.equal(
    products.filter((product) => product.category === "cake").length,
    0,
  );
  assert.equal(validation.valid, true, validation.errors.join("\n"));
  assert.equal(
    validation.errors.filter((error) =>
      error.includes("duplicate normalized brand + product name"),
    ).length,
    0,
  );
});

test("retired stores and all six retired products are absent from runtime catalog", () => {
  const brands = getAvailableBrands(products);
  const surpriseIds = new Set(
    filterProducts(products, null, {}).map((product) => product.id),
  );

  for (const brand of retiredBrands) {
    assert.equal(
      products.filter((product) => product.brand === brand).length,
      0,
      brand,
    );
    assert.ok(!brands.includes(brand), `${brand}: brand selector`);
  }

  for (const productId of retiredProductIds) {
    assert.ok(
      !products.some((product) => product.id === productId),
      `${productId}: catalog`,
    );
    assert.ok(!surpriseIds.has(productId), `${productId}: surprise`);
  }
});

test("Starbucks screenshot drinks and puppy favorites survive cleanup", () => {
  const starbucksProducts = products.filter(
    (product) => product.brand === "星巴克",
  );
  const favoriteProducts = products.filter((product) =>
    DEVELOPER_FAVORITE_IDS.includes(product.id),
  );

  assert.equal(starbucksProducts.length, 61);
  assert.ok(starbucksProducts.every((product) => product.available));
  assert.equal(DEVELOPER_FAVORITE_IDS.length, 11);
  assert.equal(new Set(DEVELOPER_FAVORITE_IDS).size, 11);
  assert.equal(favoriteProducts.length, 11);
  assert.ok(favoriteProducts.every((product) => product.available));
});

test("registered canonical brands stay schema-valid and expose populated pools", () => {
  const existingBrands = getAvailableBrands(products);
  const template = products.find(
    (product) =>
      product.available && product.category === "fruit-tea",
  );

  for (const [index, brand] of futureBrands.entries()) {
    assert.ok(existingBrands.includes(brand), `${brand}: populated brand`);

    const futureProduct = {
      ...template,
      id: `future-brand-${index + 1}`,
      brand,
      name: `未来测试饮品 ${index + 1}`,
    };
    const validation = validateProductCatalog([futureProduct]);
    const brandsWithFutureProduct = getAvailableBrands([
      ...products,
      futureProduct,
    ]);
    const brandState = getHomeSelectionState(
      HOME_SELECTION_MODES.BRAND,
      { selectedBrand: brand },
    );
    const brandCandidates = filterProducts(
      scopeProductsForHomeSelection(
        [...products, futureProduct],
        brandState,
      ),
      null,
      {},
    );

    assert.equal(
      validation.valid,
      true,
      validation.errors.join("\n"),
    );
    assert.ok(brandsWithFutureProduct.includes(brand), brand);
    assert.ok(
      brandCandidates.some((product) => product.id === futureProduct.id),
      brand,
    );
    assert.ok(
      brandCandidates.every((product) => product.brand === brand),
      brand,
    );
  }
});

test("all available dessert drinks remain in the comfort entry", () => {
  const dessertDrinks = products.filter(
    (product) =>
      product.available && product.category === "dessert-drink",
  );
  const comfortState = getHomeSelectionState(
    HOME_SELECTION_MODES.GOAL_COMFORT,
  );
  const comfortIds = new Set(
    filterProducts(
      scopeProductsForHomeSelection(products, comfortState),
      comfortState.selectedGoal,
      {},
    ).map((product) => product.id),
  );

  assert.ok(dessertDrinks.length > 0);
  assert.ok(
    dessertDrinks.every((product) => comfortIds.has(product.id)),
  );
});
