import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { validateProductCatalog } from "../src/data/catalogValidation.js";
import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

const expectedFavoriteIds = [
  "luckin-orange-c-americano",
  "heytea-white-guava-refreshing-tea",
  "heytea-grape-cheese",
  "heytea-light-cheese-grape",
  "heytea-mango-pomelo",
  "heytea-coconut-mango",
  "heytea-pulpy-mango",
  "heytea-full-grapefruit",
  "heytea-triple-matcha",
  "chagee-boya-juexian",
  "chagee-gui-fu-lan-xiang",
];

test("bulk seed produces 130 valid records with normalized identities", () => {
  const validation = validateProductCatalog(products);

  assert.equal(products.length, 130);
  assert.equal(products.filter((product) => product.available).length, 122);
  assert.equal(validation.valid, true, validation.errors.join("\n"));
  assert.deepEqual(validation.errors, []);
});

test("Starbucks transcription resolves to 61 screenshot products", () => {
  const starbucksProducts = products.filter(
    (product) => product.brand === "星巴克",
  );
  const screenshotProducts = starbucksProducts.filter(
    (product) => product.id !== "starbucks-blueberry-cheesecake",
  );

  assert.equal(starbucksProducts.length, 62);
  assert.equal(screenshotProducts.length, 61);
  assert.equal(
    screenshotProducts.filter(
      (product) => product.id === "starbucks-flat-white",
    ).length,
    1,
  );
  assert.ok(
    screenshotProducts.some(
      (product) => product.name === "星巴克馥芮白®",
    ),
  );
  assert.ok(
    screenshotProducts.some(
      (product) => product.name === "金烘焦糖玛奇朵",
    ),
  );
  assert.ok(
    screenshotProducts.some(
      (product) => product.name === "金烘香草风味巴旦木拿铁",
    ),
  );
});

test("new Starbucks metadata stays unknown and temperature is name-backed", () => {
  const newStarbucksProducts = products.filter(
    (product) =>
      product.brand === "星巴克" &&
      !["starbucks-flat-white", "starbucks-blueberry-cheesecake"].includes(
        product.id,
      ),
  );
  const explicitIcedName = /冰|冷萃|冰震|星冰乐/;

  assert.equal(newStarbucksProducts.length, 60);

  for (const product of newStarbucksProducts) {
    assert.equal(product.hasCaffeine, null, `${product.id}: caffeine`);
    assert.equal(product.hasDairy, null, `${product.id}: dairy`);
    assert.equal(product.sweetnessLevel, null, `${product.id}: sweetness`);
    assert.equal(product.dairyLevel, null, `${product.id}: dairyLevel`);
    assert.equal(product.available, true, `${product.id}: available`);
    assert.equal(product.baseWeight, 7, `${product.id}: neutral baseWeight`);
    assert.ok(product.goals.length > 0, `${product.id}: entry mapping`);

    if (explicitIcedName.test(product.name)) {
      assert.deepEqual(product.temperatures, ["iced"], product.id);
    } else {
      assert.deepEqual(product.temperatures, [], product.id);
    }
  }
});

test("the curated puppy favorite whitelist contains exactly 11 available products", () => {
  const state = getHomeSelectionState(
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  );
  const scoped = scopeProductsForHomeSelection(products, state);

  assert.deepEqual(DEVELOPER_FAVORITE_IDS, expectedFavoriteIds);
  assert.equal(new Set(DEVELOPER_FAVORITE_IDS).size, 11);
  assert.equal(scoped.length, 11);
  assert.ok(scoped.every((product) => product.available));
  assert.deepEqual(
    scoped.map((product) => product.id),
    products
      .filter((product) => expectedFavoriteIds.includes(product.id))
      .map((product) => product.id),
  );
  for (const product of scoped) {
    assert.equal(
      product,
      products.find((candidate) => candidate.id === product.id),
      `${product.id}: adapter must not clone or override weight`,
    );
  }
});

test("puppy favorite adapter has no mode-level weight override", async () => {
  const source = await readFile(
    new URL("../src/homeSelectionAdapter.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(
    source,
    /CURATED_FAVORITE_BASE_WEIGHT|normalizeCuratedFavoriteWeight|getPreferenceForHomeSelection/,
  );
});

test("all six visible home entries resolve safely after checkpoint", () => {
  const expectedCounts = new Map([
    [HOME_SELECTION_MODES.GOAL_ENERGY, 66],
    [HOME_SELECTION_MODES.GOAL_COMFORT, 70],
    [HOME_SELECTION_MODES.GOAL_REFRESHING, 51],
    [HOME_SELECTION_MODES.HOT, 14],
    [HOME_SELECTION_MODES.DEVELOPER_FAVORITES, 11],
    [HOME_SELECTION_MODES.SURPRISE, 122],
  ]);

  for (const [mode, expectedCount] of expectedCounts) {
    const state = getHomeSelectionState(mode);
    const candidates = filterProducts(
      scopeProductsForHomeSelection(products, state),
      state.selectedGoal,
      {},
    );

    assert.equal(candidates.length, expectedCount, mode);
  }

  const brandState = getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
    selectedBrand: "星巴克",
  });
  const brandCandidates = filterProducts(
    scopeProductsForHomeSelection(products, brandState),
    null,
    {},
  );

  assert.equal(brandCandidates.length, 61);
});

test("Phase 4.3 brand and Mixue weight preferences are withdrawn", () => {
  const expectedMixueWeights = new Map([
    ["mixue-fresh-lemonade", 9],
    ["mixue-fresh-orange", 7],
    ["mixue-peach-four-seasons-spring", 8],
    ["mixue-lemon-black-tea", 7],
    ["mixue-fragrant-lemon-black-tea", 7],
    ["mixue-lemon-green-tea", 7],
    ["mixue-fragrant-lemon-green-tea", 7],
  ]);

  assert.equal(userPreference.brandPreference.星巴克, undefined);

  for (const [id, expectedWeight] of expectedMixueWeights) {
    assert.equal(
      products.find((product) => product.id === id)?.baseWeight,
      expectedWeight,
      id,
    );
  }
});

test("all available dessert drinks remain reachable through comfort", () => {
  const availableDessertDrinks = products.filter(
    (product) => product.available && product.category === "dessert-drink",
  );
  const comfortCandidates = new Set(
    filterProducts(products, "comfort", {}).map((product) => product.id),
  );

  assert.equal(availableDessertDrinks.length, 29);
  assert.ok(
    availableDessertDrinks.every((product) =>
      comfortCandidates.has(product.id),
    ),
  );
});

test("all three cake records are disabled from surprise and brand pools", () => {
  const cakes = products.filter((product) => product.category === "cake");
  const surpriseIds = new Set(
    filterProducts(products, null, {}).map((product) => product.id),
  );

  assert.equal(cakes.length, 3);
  for (const cake of cakes) {
    const brandState = getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
      selectedBrand: cake.brand,
    });
    const brandIds = new Set(
      filterProducts(
        scopeProductsForHomeSelection(products, brandState),
        null,
        {},
      ).map((product) => product.id),
    );

    assert.equal(cake.available, false, cake.id);
    assert.match(
      cake.validationNotes,
      /Disabled after dessert entry removal; pending catalog cleanup\./,
    );
    assert.ok(!surpriseIds.has(cake.id), `${cake.id}: surprise`);
    assert.ok(!brandIds.has(cake.id), `${cake.id}: brand`);
  }
});

test("every available product has a current emotional or brand entry", () => {
  const currentGoalIds = new Set(
    ["energy", "comfort", "refreshing"].flatMap((goal) =>
      filterProducts(products, goal, {}).map((product) => product.id),
    ),
  );
  const hotIds = new Set(
    filterProducts(
      scopeProductsForHomeSelection(
        products,
        getHomeSelectionState(HOME_SELECTION_MODES.HOT),
      ),
      null,
      {},
    ).map((product) => product.id),
  );

  for (const product of products.filter((item) => item.available)) {
    const brandState = getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
      selectedBrand: product.brand,
    });
    const brandIds = new Set(
      filterProducts(
        scopeProductsForHomeSelection(products, brandState),
        null,
        {},
      ).map((item) => item.id),
    );

    assert.ok(
      currentGoalIds.has(product.id) ||
        hotIds.has(product.id) ||
        brandIds.has(product.id),
      product.id,
    );
  }
});

test("generated mapping contains every catalog product exactly once", async () => {
  const mapping = await readFile(
    new URL("../docs/v0.5.1_catalog_product_mapping.md", import.meta.url),
    "utf8",
  );
  const productSection =
    mapping.split("## 全商品逐项映射")[1]?.split("## 映射说明")[0] ?? "";
  const mappedRows =
    productSection.match(/^\| `[^`]+` \|/gm) ?? [];

  assert.equal(mappedRows.length, products.length);
  for (const product of products) {
    const marker = `| \`${product.id}\` |`;
    assert.equal(
      productSection.split(marker).length - 1,
      1,
      `${product.id}: mapping row`,
    );
  }
});

test("recommendation pipeline order remains memory then feedback then filter then weighted roll", async () => {
  const pipelineSource = await readFile(
    new URL("../src/services/recommendationPipeline.js", import.meta.url),
    "utf8",
  );
  const mainSource = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );
  const pipelineBody = pipelineSource.slice(
    pipelineSource.indexOf("export function adjustProductsForRecommendation"),
  );
  const prepareResultBody = mainSource.slice(
    mainSource.indexOf("function prepareResult"),
    mainSource.indexOf(
      "document.querySelectorAll",
      mainSource.indexOf("function prepareResult"),
    ),
  );

  assert.ok(
    pipelineBody.indexOf("adjustProductsWithMemory") <
      pipelineBody.indexOf("applyFeedbackToProducts"),
  );
  assert.ok(
    prepareResultBody.indexOf("adjustProductsForRecommendation") <
      prepareResultBody.indexOf("filterProducts"),
  );
  assert.ok(
    prepareResultBody.indexOf("filterProducts") <
      prepareResultBody.indexOf("pickWeightedRandom"),
  );
});
