import { pathToFileURL } from "node:url";

import { products } from "../src/data/products.js";
import {
  FRESH_MIXUE_BRAND_BONUS,
  WAKE_STARBUCKS_BRAND_BONUS,
  createNeutralSeedPreference,
  resolveSeedPreferenceForSelectionMode,
} from "../src/data/selectionModePreference.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import {
  explainPersonalizedWeight,
  filterProducts,
} from "../src/recommendation.js";
import { adjustProductsForRecommendation } from "../src/services/recommendationPipeline.js";
import {
  DOG_FAVORITE_NEUTRAL_BASE,
  STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
  applySelectionModeWeightCalibration,
} from "../src/services/selectionModeWeightAdapter.js";

export const CALIBRATION_EXPLORATION_RATE = 0.2;
export const WAKE_BONUS_CANDIDATES = Object.freeze(
  Array.from({ length: 9 }, (_, value) => value),
);
export const FRESH_BONUS_CANDIDATES = Object.freeze(
  Array.from({ length: 11 }, (_, value) => value),
);
export const COMFORT_FACTOR_CANDIDATES = Object.freeze([
  1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55,
  0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1,
]);

const MODE_LABELS = Object.freeze({
  [HOME_SELECTION_MODES.GOAL_ENERGY]: "醒醒脑袋",
  [HOME_SELECTION_MODES.GOAL_COMFORT]: "给自己一点甜",
  [HOME_SELECTION_MODES.GOAL_REFRESHING]: "清爽一下",
  [HOME_SELECTION_MODES.HOT]: "暖暖一杯",
  [HOME_SELECTION_MODES.DEVELOPER_FAVORITES]: "小狗私藏",
  [HOME_SELECTION_MODES.SURPRISE]: "surprise",
  [HOME_SELECTION_MODES.BRAND]: "就想喝这家",
});

const REPRESENTATIVE_BRANDS = Object.freeze([
  "星巴克",
  "蜜雪冰城",
  "茉莉奶白",
  "爷爷不泡茶",
  "爆蔗",
  "淡马茶坊",
]);

function round(value, digits = 8) {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function sumBy(items, getKey, getValue) {
  const totals = new Map();

  for (const item of items) {
    const key = getKey(item);
    totals.set(key, (totals.get(key) ?? 0) + getValue(item));
  }

  return [...totals.entries()]
    .map(([id, probability]) => ({
      id,
      probability: round(probability),
    }))
    .sort(
      (left, right) =>
        right.probability - left.probability ||
        left.id.localeCompare(right.id, "zh-CN"),
    );
}

export function calculateExactPreferenceDistribution(
  candidates,
  preference,
  { explorationRate = CALIBRATION_EXPLORATION_RATE } = {},
) {
  const safeCandidates = Array.isArray(candidates) ? candidates : [];
  const candidateCount = safeCandidates.length;

  if (candidateCount === 0) {
    return {
      candidateCount: 0,
      brandCount: 0,
      probabilitySum: 0,
      brandProbabilities: [],
      categoryProbabilities: [],
      productProbabilities: [],
    };
  }

  const weightedProducts = safeCandidates.map((product) => {
    const weight = explainPersonalizedWeight(product, preference);

    return {
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      baseWeight: round(weight.baseWeight),
      preferenceBonus: round(weight.cappedPreferenceBonus),
      preferenceBreakdown: {
        category: round(weight.categoryBonus),
        brand: round(weight.brandBonus),
        goal: round(weight.goalBonus),
        flavor: round(weight.flavorBonus),
        tag: round(weight.tagBonus),
        dairy: round(weight.dairyPenalty),
      },
      finalWeight: round(weight.finalWeight),
    };
  });
  const totalWeight = weightedProducts.reduce(
    (total, product) => total + product.finalWeight,
    0,
  );
  const effectiveExplorationRate =
    candidateCount >= 3 ? explorationRate : 0;
  const uniformProbability = 1 / candidateCount;
  const productProbabilities = weightedProducts
    .map((product) => ({
      ...product,
      probability: round(
        effectiveExplorationRate * uniformProbability +
          (1 - effectiveExplorationRate) *
            (product.finalWeight / totalWeight),
      ),
    }))
    .sort(
      (left, right) =>
        right.probability - left.probability ||
        left.id.localeCompare(right.id, "en"),
    );

  return {
    candidateCount,
    brandCount: new Set(
      productProbabilities.map((product) => product.brand),
    ).size,
    totalWeight: round(totalWeight),
    probabilitySum: round(
      productProbabilities.reduce(
        (total, product) => total + product.probability,
        0,
      ),
    ),
    maxProductProbability:
      productProbabilities[0]?.probability ?? 0,
    brandProbabilities: sumBy(
      productProbabilities,
      (product) => product.brand,
      (product) => product.probability,
    ),
    categoryProbabilities: sumBy(
      productProbabilities,
      (product) => product.category,
      (product) => product.probability,
    ),
    productProbabilities,
  };
}

function createEmptyHistoryAdjustedProducts() {
  return adjustProductsForRecommendation({
    products,
    memory: {
      preferences: null,
      recentSelections: [],
    },
    feedbackHistory: [],
  });
}

function getModeInputs(selectionMode, selectedBrand = null) {
  const selectionState = getHomeSelectionState(selectionMode, {
    selectedBrand,
  });
  const adjustedProducts = createEmptyHistoryAdjustedProducts();
  const scopedProducts = scopeProductsForHomeSelection(
    adjustedProducts,
    selectionState,
  );

  return {
    selectionState,
    scopedProducts,
  };
}

function getModeCandidates(
  selectionMode,
  selectedBrand = null,
  { calibrated = true } = {},
) {
  const { selectionState, scopedProducts } = getModeInputs(
    selectionMode,
    selectedBrand,
  );
  const weightedProducts = calibrated
    ? applySelectionModeWeightCalibration({
        adjustedProducts: scopedProducts,
        catalogProducts: products,
        selectionState,
      })
    : scopedProducts;

  return {
    selectionState,
    candidates: filterProducts(
      weightedProducts,
      selectionState.selectedGoal,
      {},
    ),
  };
}

function getBrandProbability(distribution, brand) {
  return (
    distribution.brandProbabilities.find(
      (entry) => entry.id === brand,
    )?.probability ?? 0
  );
}

function getNewStoreProbability(distribution) {
  return ["茉莉奶白", "爷爷不泡茶", "爆蔗", "淡马茶坊"].reduce(
    (total, brand) =>
      total + getBrandProbability(distribution, brand),
    0,
  );
}

function createSingleBrandPreference(brand, bonus) {
  const preference = createNeutralSeedPreference();
  preference.brandPreference[brand] = bonus;
  return preference;
}

export function searchWakeStarbucksBonus() {
  const { candidates } = getModeCandidates(
    HOME_SELECTION_MODES.GOAL_ENERGY,
    null,
    { calibrated: false },
  );
  const rows = WAKE_BONUS_CANDIDATES.map((bonus) => {
    const distribution = calculateExactPreferenceDistribution(
      candidates,
      createSingleBrandPreference("星巴克", bonus),
    );
    const starbucksProbability = getBrandProbability(
      distribution,
      "星巴克",
    );

    return {
      bonus,
      starbucksProbability,
      nonStarbucksProbability: round(1 - starbucksProbability),
      otherBrandCount: distribution.brandCount - 1,
      qualifies:
        starbucksProbability >= 0.45 &&
        starbucksProbability <= 0.55 &&
        1 - starbucksProbability >= 0.45 &&
        distribution.brandCount - 1 >= 6,
    };
  });

  return {
    rows,
    selected: rows.find((row) => row.qualifies) ?? null,
  };
}

export function searchFreshMixueBonus() {
  const { candidates } = getModeCandidates(
    HOME_SELECTION_MODES.GOAL_REFRESHING,
    null,
    { calibrated: false },
  );
  const rows = FRESH_BONUS_CANDIDATES.map((bonus) => {
    const distribution = calculateExactPreferenceDistribution(
      candidates,
      createSingleBrandPreference("蜜雪冰城", bonus),
    );
    const mixueProbability = getBrandProbability(
      distribution,
      "蜜雪冰城",
    );

    return {
      bonus,
      mixueProbability,
      nonMixueProbability: round(1 - mixueProbability),
      otherBrandCount: distribution.brandCount - 1,
      qualifies:
        mixueProbability >= 0.12 &&
        mixueProbability <= 0.18 &&
        1 - mixueProbability >= 0.82 &&
        distribution.brandCount - 1 >= 8,
    };
  });

  return {
    rows,
    selected: rows.find((row) => row.qualifies) ?? null,
  };
}

function applyComfortFactor(candidates, factor) {
  return candidates.map((product) =>
    product.brand === "星巴克"
      ? {
          ...product,
          baseWeight: Math.max(1, product.baseWeight * factor),
        }
      : product,
  );
}

export function searchStarbucksComfortFactor() {
  const { candidates } = getModeCandidates(
    HOME_SELECTION_MODES.GOAL_COMFORT,
    null,
    { calibrated: false },
  );
  const neutralPreference = createNeutralSeedPreference();
  const rows = COMFORT_FACTOR_CANDIDATES.map((factor) => {
    const distribution = calculateExactPreferenceDistribution(
      applyComfortFactor(candidates, factor),
      neutralPreference,
    );
    const starbucksProbability = getBrandProbability(
      distribution,
      "星巴克",
    );
    const maxStarbucksProductProbability = Math.max(
      ...distribution.productProbabilities
        .filter((product) => product.brand === "星巴克")
        .map((product) => product.probability),
    );
    const newStoreProbability =
      getNewStoreProbability(distribution);

    return {
      factor,
      starbucksProbability,
      maxStarbucksProductProbability,
      brandCount: distribution.brandCount,
      newStoreProbability,
      qualifies:
        starbucksProbability >= 0.28 &&
        starbucksProbability <= 0.32 &&
        maxStarbucksProductProbability <= 0.05 &&
        distribution.brandCount >= 8 &&
        newStoreProbability <= 0.55,
    };
  });

  return {
    rows,
    selected: rows.find((row) => row.qualifies) ?? null,
  };
}

function analyzeMode(selectionMode, selectedBrand = null) {
  const beforeInputs = getModeCandidates(selectionMode, selectedBrand, {
    calibrated: false,
  });
  const afterInputs = getModeCandidates(selectionMode, selectedBrand);
  const resolvedPreference =
    resolveSeedPreferenceForSelectionMode({
      selectionMode,
      selectedBrand,
    });

  return {
    id:
      selectionMode === HOME_SELECTION_MODES.BRAND
        ? `${selectionMode}:${selectedBrand}`
        : selectionMode,
    label:
      selectionMode === HOME_SELECTION_MODES.BRAND
        ? `${MODE_LABELS[selectionMode]} · ${selectedBrand}`
        : MODE_LABELS[selectionMode],
    selectionMode,
    selectedBrand,
    before: calculateExactPreferenceDistribution(
      beforeInputs.candidates,
      userPreference,
    ),
    after: calculateExactPreferenceDistribution(
      afterInputs.candidates,
      resolvedPreference,
    ),
    resolvedPreference,
  };
}

export function createPreferenceCalibrationAnalysis() {
  const modeAnalyses = [
    HOME_SELECTION_MODES.GOAL_ENERGY,
    HOME_SELECTION_MODES.GOAL_COMFORT,
    HOME_SELECTION_MODES.GOAL_REFRESHING,
    HOME_SELECTION_MODES.HOT,
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
    HOME_SELECTION_MODES.SURPRISE,
  ].map((selectionMode) => analyzeMode(selectionMode));
  const brandAnalyses = REPRESENTATIVE_BRANDS.map((brand) =>
    analyzeMode(HOME_SELECTION_MODES.BRAND, brand),
  );

  return {
    generatedFromCatalog: {
      total: products.length,
      available: products.filter((product) => product.available)
        .length,
    },
    fixedParameters: {
      explorationRate: CALIBRATION_EXPLORATION_RATE,
      preferenceBonusCap: 20,
      sameProductMultiplier: 0.3,
      wakeStarbucksBonus: WAKE_STARBUCKS_BRAND_BONUS,
      freshMixueBonus: FRESH_MIXUE_BRAND_BONUS,
      dogFavoriteNeutralBase: DOG_FAVORITE_NEUTRAL_BASE,
      starbucksComfortConcentrationFactor:
        STARBUCKS_COMFORT_CONCENTRATION_FACTOR,
    },
    searches: {
      wake: searchWakeStarbucksBonus(),
      fresh: searchFreshMixueBonus(),
      comfort: searchStarbucksComfortFactor(),
    },
    modes: [...modeAnalyses, ...brandAnalyses].map((mode) => ({
      ...mode,
      before: {
        ...mode.before,
        topTen: mode.before.productProbabilities.slice(0, 10),
      },
      after: {
        ...mode.after,
        topTen: mode.after.productProbabilities.slice(0, 10),
      },
    })),
  };
}

function formatPercent(value) {
  return `${(value * 100).toFixed(2)}%`;
}

function printSummary(analysis) {
  const lines = [
    "# Phase 4.4C Preference Calibration Diagnostics",
    "",
    `- Catalog: ${analysis.generatedFromCatalog.total} total / ${analysis.generatedFromCatalog.available} available`,
    `- Exploration: ${analysis.fixedParameters.explorationRate}`,
    `- Wake Starbucks bonus: ${analysis.fixedParameters.wakeStarbucksBonus}`,
    `- Fresh Mixue bonus: ${analysis.fixedParameters.freshMixueBonus}`,
    `- Comfort Starbucks factor: ${analysis.fixedParameters.starbucksComfortConcentrationFactor}`,
    "",
    "| Mode | Candidates | Before top brand | After top brand |",
    "| --- | ---: | --- | --- |",
  ];

  for (const mode of analysis.modes) {
    const beforeTop = mode.before.brandProbabilities[0];
    const afterTop = mode.after.brandProbabilities[0];
    lines.push(
      `| ${mode.label} | ${mode.after.candidateCount} | ${beforeTop?.id ?? "—"} ${formatPercent(beforeTop?.probability ?? 0)} | ${afterTop?.id ?? "—"} ${formatPercent(afterTop?.probability ?? 0)} |`,
    );
  }

  return lines.join("\n");
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const analysis = createPreferenceCalibrationAnalysis();
  const formatIndex = process.argv.indexOf("--format");
  const format =
    formatIndex >= 0 ? process.argv[formatIndex + 1] : "markdown";

  console.log(
    format === "json"
      ? JSON.stringify(analysis, null, 2)
      : printSummary(analysis),
  );
}
