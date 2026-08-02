import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { products } from "../src/data/products.js";
import {
  FRESH_MIXUE_BRAND_BONUS,
  NEUTRAL_SEED_PREFERENCE,
  WAKE_STARBUCKS_BRAND_BONUS,
  resolveSeedPreferenceForSelectionMode,
} from "../src/data/selectionModePreference.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import {
  explainRecommendation,
  filterProducts,
} from "../src/recommendation.js";
import { adjustProductsForRecommendation } from "../src/services/recommendationPipeline.js";
import {
  DOG_FAVORITE_NEUTRAL_BASE,
  STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
  applySelectionModeWeightCalibration,
} from "../src/services/selectionModeWeightAdapter.js";
import {
  calculateExactPreferenceDistribution,
  createPreferenceCalibrationAnalysis,
  searchFreshMixueBonus,
  searchStarbucksComfortFactor,
  searchWakeStarbucksBonus,
} from "../scripts/analyzePreferenceCalibration.js";

const newBrands = ["茉莉奶白", "爷爷不泡茶", "爆蔗", "淡马茶坊"];
const expectedBaseWeightHash =
  "8f43f30c01905abb087f62a1da5c1a0c6fd0ede88452385bacfefb337cc6f4fb";
const userPreferenceSnapshot = structuredClone(userPreference);

function assertNeutralPreference(preference) {
  assert.deepEqual(preference, {
    categoryPreference: {},
    flavorPreference: {},
    brandPreference: {},
    goalPreference: {},
    tagPreference: {},
    dairyPenaltyPerLevel: 0,
  });
}

function getEmptyHistoryAdjustedProducts() {
  return adjustProductsForRecommendation({
    products,
    memory: {
      preferences: null,
      recentSelections: [],
    },
    feedbackHistory: [],
  });
}

function getCalibratedCandidates(selectionMode, selectedBrand = null) {
  const state = getHomeSelectionState(selectionMode, {
    selectedBrand,
  });
  const scoped = scopeProductsForHomeSelection(
    getEmptyHistoryAdjustedProducts(),
    state,
  );
  const calibrated = applySelectionModeWeightCalibration({
    adjustedProducts: scoped,
    catalogProducts: products,
    selectionState: state,
  });

  return {
    state,
    candidates: filterProducts(
      calibrated,
      state.selectedGoal,
      {},
    ),
    preference: resolveSeedPreferenceForSelectionMode(state),
  };
}

function getBrandProbability(distribution, brand) {
  return (
    distribution.brandProbabilities.find(
      (entry) => entry.id === brand,
    )?.probability ?? 0
  );
}

test("selection mode resolver isolates seed preference by entry", () => {
  const wake = resolveSeedPreferenceForSelectionMode({
    selectionMode: HOME_SELECTION_MODES.GOAL_ENERGY,
  });
  const fresh = resolveSeedPreferenceForSelectionMode({
    selectionMode: HOME_SELECTION_MODES.GOAL_REFRESHING,
  });

  assert.deepEqual(wake.categoryPreference, {});
  assert.deepEqual(wake.flavorPreference, {});
  assert.deepEqual(wake.goalPreference, {});
  assert.deepEqual(wake.tagPreference, {});
  assert.equal(wake.dairyPenaltyPerLevel, 0);
  assert.deepEqual(wake.brandPreference, {
    星巴克: WAKE_STARBUCKS_BRAND_BONUS,
  });

  assert.deepEqual(fresh.categoryPreference, {});
  assert.deepEqual(fresh.flavorPreference, {});
  assert.deepEqual(fresh.goalPreference, {});
  assert.deepEqual(fresh.tagPreference, {});
  assert.equal(fresh.dairyPenaltyPerLevel, 0);
  assert.deepEqual(fresh.brandPreference, {
    蜜雪冰城: FRESH_MIXUE_BRAND_BONUS,
  });

  for (const selectionMode of [
    HOME_SELECTION_MODES.GOAL_COMFORT,
    HOME_SELECTION_MODES.HOT,
    HOME_SELECTION_MODES.BRAND,
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  ]) {
    assertNeutralPreference(
      resolveSeedPreferenceForSelectionMode({ selectionMode }),
    );
  }

  assert.deepEqual(
    resolveSeedPreferenceForSelectionMode({
      selectionMode: HOME_SELECTION_MODES.SURPRISE,
    }),
    userPreference,
  );
  assert.deepEqual(
    resolveSeedPreferenceForSelectionMode({
      selectionMode: "unknown-mode",
    }),
    userPreference,
  );
});

test("resolved preference objects are independent and never mutate the general seed", () => {
  const first = resolveSeedPreferenceForSelectionMode({
    selectionMode: HOME_SELECTION_MODES.GOAL_COMFORT,
  });
  const second = resolveSeedPreferenceForSelectionMode({
    selectionMode: HOME_SELECTION_MODES.GOAL_COMFORT,
  });
  const surprise = resolveSeedPreferenceForSelectionMode({
    selectionMode: HOME_SELECTION_MODES.SURPRISE,
  });

  assert.notEqual(first, second);
  assert.notEqual(first.brandPreference, second.brandPreference);
  assert.notEqual(surprise, userPreference);
  assert.notEqual(
    surprise.categoryPreference,
    userPreference.categoryPreference,
  );

  first.brandPreference.测试品牌 = 99;
  surprise.categoryPreference.coffee = 99;

  assert.deepEqual(second, NEUTRAL_SEED_PREFERENCE);
  assert.deepEqual(userPreference, userPreferenceSnapshot);
});

test("deterministic searches select the minimum Wake and Fresh bonuses", () => {
  const wakeSearch = searchWakeStarbucksBonus();
  const freshSearch = searchFreshMixueBonus();

  assert.equal(wakeSearch.selected.bonus, WAKE_STARBUCKS_BRAND_BONUS);
  assert.equal(WAKE_STARBUCKS_BRAND_BONUS, 2);
  assert.ok(
    wakeSearch.rows
      .filter((row) => row.bonus < WAKE_STARBUCKS_BRAND_BONUS)
      .every((row) => !row.qualifies),
  );

  assert.equal(freshSearch.selected.bonus, FRESH_MIXUE_BRAND_BONUS);
  assert.equal(FRESH_MIXUE_BRAND_BONUS, 8);
  assert.ok(
    freshSearch.rows
      .filter((row) => row.bonus < FRESH_MIXUE_BRAND_BONUS)
      .every((row) => !row.qualifies),
  );
});

test("Wake and Fresh exact distributions meet their cold-start targets", () => {
  const wake = getCalibratedCandidates(
    HOME_SELECTION_MODES.GOAL_ENERGY,
  );
  const wakeDistribution = calculateExactPreferenceDistribution(
    wake.candidates,
    wake.preference,
  );
  const starbucksProbability = getBrandProbability(
    wakeDistribution,
    "星巴克",
  );

  assert.ok(starbucksProbability >= 0.45);
  assert.ok(starbucksProbability <= 0.55);
  assert.ok(1 - starbucksProbability >= 0.45);
  assert.ok(wakeDistribution.brandCount - 1 >= 6);

  const fresh = getCalibratedCandidates(
    HOME_SELECTION_MODES.GOAL_REFRESHING,
  );
  const freshDistribution = calculateExactPreferenceDistribution(
    fresh.candidates,
    fresh.preference,
  );
  const mixueProbability = getBrandProbability(
    freshDistribution,
    "蜜雪冰城",
  );

  assert.ok(mixueProbability >= 0.12);
  assert.ok(mixueProbability <= 0.18);
  assert.ok(1 - mixueProbability >= 0.82);
  assert.ok(freshDistribution.brandCount - 1 >= 8);
});

test("Comfort factor search reproduces SKU concentration and selects the largest safe factor", () => {
  const search = searchStarbucksComfortFactor();
  const baseline = search.rows.find((row) => row.factor === 1);

  assert.ok(Math.abs(baseline.starbucksProbability - 0.4352069) < 1e-6);
  assert.equal(
    search.selected.factor,
    STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
  );
  assert.equal(STARBUCKS_COMFORT_CONCENTRATION_FACTOR, 0.5);
  assert.ok(search.selected.starbucksProbability >= 0.28);
  assert.ok(search.selected.starbucksProbability <= 0.32);
  assert.ok(search.selected.maxStarbucksProductProbability <= 0.05);
  assert.ok(search.selected.brandCount >= 8);
  assert.ok(search.selected.newStoreProbability <= 0.55);
  assert.ok(
    search.rows
      .filter(
        (row) =>
          row.factor > STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
      )
      .every((row) => !row.qualifies),
  );
});

test("Comfort correction is mode- and brand-scoped without preference penalties", () => {
  const starbucks = products.find(
    (product) => product.id === "starbucks-americano",
  );
  const other = products.find(
    (product) => product.id === "heytea-grape-cheese",
  );

  for (const selectionMode of [
    HOME_SELECTION_MODES.GOAL_ENERGY,
    HOME_SELECTION_MODES.BRAND,
    HOME_SELECTION_MODES.SURPRISE,
  ]) {
    const input = [starbucks, other];
    const adjusted = applySelectionModeWeightCalibration({
      adjustedProducts: input,
      catalogProducts: products,
      selectionState: { selectionMode },
    });
    assert.equal(adjusted, input);
    assert.equal(adjusted[0].baseWeight, starbucks.baseWeight);
    assert.equal(adjusted[1].baseWeight, other.baseWeight);
  }

  const comfortAdjusted = applySelectionModeWeightCalibration({
    adjustedProducts: [starbucks, other],
    catalogProducts: products,
    selectionState: {
      selectionMode: HOME_SELECTION_MODES.GOAL_COMFORT,
    },
  });
  assert.equal(
    comfortAdjusted[0].baseWeight,
    starbucks.baseWeight * STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
  );
  assert.equal(comfortAdjusted[1], other);

  const explanation = explainRecommendation(
    comfortAdjusted[0],
    resolveSeedPreferenceForSelectionMode({
      selectionMode: HOME_SELECTION_MODES.GOAL_COMFORT,
    }),
  );
  assert.ok(
    explanation.penalties.every(
      (penalty) => !penalty.includes("星巴克"),
    ),
  );
});

test("Comfort correction and Dog neutral base preserve positive and negative history deltas", () => {
  const catalogProduct = products.find(
    (product) => product.id === "starbucks-americano",
  );

  for (const historyDelta of [2, -2]) {
    const adjustedProduct = {
      ...catalogProduct,
      baseWeight: catalogProduct.baseWeight + historyDelta,
    };
    const [comfort] = applySelectionModeWeightCalibration({
      adjustedProducts: [adjustedProduct],
      catalogProducts: products,
      selectionState: {
        selectionMode: HOME_SELECTION_MODES.GOAL_COMFORT,
      },
    });
    const [favorite] = applySelectionModeWeightCalibration({
      adjustedProducts: [adjustedProduct],
      catalogProducts: products,
      selectionState: {
        selectionMode: HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
      },
    });

    assert.equal(
      comfort.baseWeight,
      catalogProduct.baseWeight *
        STARBUCKS_COMFORT_CONCENTRATION_FACTOR +
        historyDelta,
    );
    assert.equal(
      favorite.baseWeight,
      DOG_FAVORITE_NEUTRAL_BASE + historyDelta,
    );
  }
});

test("Dog favorites stay at eleven equal cold-start weights and probabilities", () => {
  const favorite = getCalibratedCandidates(
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  );
  const distribution = calculateExactPreferenceDistribution(
    favorite.candidates,
    favorite.preference,
  );

  assert.deepEqual(
    favorite.candidates.map((product) => product.id).sort(),
    [...DEVELOPER_FAVORITE_IDS].sort(),
  );
  assert.equal(favorite.candidates.length, 11);
  assert.ok(
    favorite.candidates.every(
      (product) => product.baseWeight === DOG_FAVORITE_NEUTRAL_BASE,
    ),
  );
  assert.ok(
    distribution.productProbabilities.every(
      (product) =>
        Math.abs(product.probability - 1 / 11) < 1e-8,
    ),
  );
});

test("Comfort, Hot, Brand, and Surprise distribution protections hold", () => {
  const analysis = createPreferenceCalibrationAnalysis();
  const findMode = (id) =>
    analysis.modes.find((mode) => mode.id === id);

  const comfort = findMode(HOME_SELECTION_MODES.GOAL_COMFORT);
  const comfortStarbucks = getBrandProbability(
    comfort.after,
    "星巴克",
  );
  const comfortNewStores = newBrands.reduce(
    (total, brand) =>
      total + getBrandProbability(comfort.after, brand),
    0,
  );
  assert.ok(comfortStarbucks >= 0.28 && comfortStarbucks <= 0.32);
  assert.ok(comfortNewStores <= 0.55);
  assert.ok(comfort.after.brandCount >= 8);
  assertNeutralPreference(comfort.resolvedPreference);

  const hot = findMode(HOME_SELECTION_MODES.HOT);
  assertNeutralPreference(hot.resolvedPreference);
  assert.ok(hot.after.brandProbabilities[0].probability <= 0.35);
  assert.equal(hot.before.candidateCount, hot.after.candidateCount);

  for (const brand of [
    "星巴克",
    "蜜雪冰城",
    "茉莉奶白",
    "爷爷不泡茶",
    "爆蔗",
    "淡马茶坊",
  ]) {
    const brandMode = findMode(`${HOME_SELECTION_MODES.BRAND}:${brand}`);
    assertNeutralPreference(brandMode.resolvedPreference);
    assert.equal(brandMode.after.brandCount, 1);
    assert.equal(brandMode.after.brandProbabilities[0].id, brand);
    assert.ok(
      brandMode.after.productProbabilities.every(
        (product) => product.brand === brand,
      ),
    );
    if (brandMode.after.candidateCount >= 8) {
      assert.ok(brandMode.after.maxProductProbability <= 0.25);
    }
  }

  const surprise = findMode(HOME_SELECTION_MODES.SURPRISE);
  const surpriseNewStores = newBrands.reduce(
    (total, brand) =>
      total + getBrandProbability(surprise.after, brand),
    0,
  );
  assert.ok(surprise.after.brandProbabilities[0].probability <= 0.35);
  assert.ok(
    getBrandProbability(surprise.after, "星巴克") <= 0.35,
  );
  assert.ok(surprise.after.brandCount >= 12);
  assert.ok(surpriseNewStores <= 0.6);
});

test("new stores have no selection-mode brand seed bonus", () => {
  for (const selectionMode of Object.values(HOME_SELECTION_MODES)) {
    const preference = resolveSeedPreferenceForSelectionMode({
      selectionMode,
    });

    for (const brand of newBrands) {
      assert.equal(preference.brandPreference[brand] ?? 0, 0);
    }
  }
});

test("catalog weights and protected recommendation constants remain unchanged", async () => {
  const weightHash = createHash("sha256")
    .update(
      JSON.stringify(
        products.map(({ id, baseWeight }) => ({
          id,
          baseWeight,
        })),
      ),
    )
    .digest("hex");
  assert.equal(weightHash, expectedBaseWeightHash);
  assert.equal(products.length, 215);
  assert.equal(
    products.filter((product) => product.available).length,
    210,
  );
  assert.deepEqual(userPreference, userPreferenceSnapshot);

  const source = await readFile(
    new URL("../src/recommendation.js", import.meta.url),
    "utf8",
  );
  assert.match(source, /DEFAULT_PREFERENCE_BONUS_CAP = 20/);
  assert.match(source, /DEFAULT_EXPLORATION_RATE = 0\.2/);
  assert.match(source, /DEFAULT_SAME_PRODUCT_MULTIPLIER = 0\.3/);
});

test("runtime uses one resolved preference for both roll and explanation", async () => {
  const [mainSource, pipelineSource] = await Promise.all([
    readFile(new URL("../src/main.js", import.meta.url), "utf8"),
    readFile(
      new URL(
        "../src/services/recommendationPipeline.js",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);
  const prepareResult = mainSource.slice(
    mainSource.indexOf("function prepareResult"),
    mainSource.indexOf(
      "document.querySelectorAll",
      mainSource.indexOf("function prepareResult"),
    ),
  );

  assert.ok(
    prepareResult.indexOf("adjustProductsForRecommendation") <
      prepareResult.indexOf("scopeProductsForHomeSelection"),
  );
  assert.ok(
    prepareResult.indexOf("scopeProductsForHomeSelection") <
      prepareResult.indexOf("applySelectionModeWeightCalibration"),
  );
  assert.ok(
    prepareResult.indexOf("applySelectionModeWeightCalibration") <
      prepareResult.indexOf("filterProducts"),
  );
  assert.ok(
    prepareResult.indexOf("filterProducts") <
      prepareResult.indexOf("pickWeightedRandom"),
  );
  assert.match(
    prepareResult,
    /pickWeightedRandom\([\s\S]*?resolvedSeedPreference/,
  );
  assert.match(
    prepareResult,
    /renderResult\(resolution\.product, resolvedSeedPreference\)/,
  );
  const pipelineBody = pipelineSource.slice(
    pipelineSource.indexOf(
      "export function adjustProductsForRecommendation",
    ),
  );
  assert.ok(
    pipelineBody.indexOf("adjustProductsWithMemory") <
      pipelineBody.indexOf("applyFeedbackToProducts"),
  );
});
