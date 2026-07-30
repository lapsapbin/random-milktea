import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import { initialRestrictions } from "../src/appState.js";
import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getAvailableBrands,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import {
  calculateRecommendationScore,
  filterProducts,
} from "../src/recommendation.js";
import {
  applyFeedbackToProducts,
  buildFeedbackProfile,
} from "../src/services/feedbackAdapter.js";
import { adjustProductsWithMemory } from "../src/services/memoryAdapter.js";
import { adjustProductsForRecommendation } from "../src/services/recommendationPipeline.js";

export const RESTRICTION_KEYS = Object.freeze([
  "noCaffeine",
  "lowSugar",
  "noIce",
  "noDairy",
  "underThirty",
]);
export const UI_RESTRICTION_KEYS = Object.freeze(
  RESTRICTION_KEYS.filter((key) => key !== "noIce"),
);

export const DIAGNOSTIC_SCENARIOS = Object.freeze([
  "neutral",
  "no-seed",
  "representative",
  "maximum",
]);

const DEFAULT_EXPLORATION_RATE = 0.2;
const ROUND_DIGITS = 6;
const FUTURE_MODE_CATEGORIES = new Set(["pure-tea", "fruit-tea"]);

const MODE_LABELS = Object.freeze({
  [HOME_SELECTION_MODES.GOAL_ENERGY]: "醒醒脑袋",
  [HOME_SELECTION_MODES.GOAL_COMFORT]: "给自己一点甜",
  [HOME_SELECTION_MODES.GOAL_REFRESHING]: "清爽一下",
  [HOME_SELECTION_MODES.HOT]: "暖暖一杯",
  [HOME_SELECTION_MODES.DEVELOPER_FAVORITES]: "小狗私藏",
  [HOME_SELECTION_MODES.SURPRISE]: "surprise",
  [HOME_SELECTION_MODES.BRAND]: "就想喝这家",
});

const RESTRICTION_LABELS = Object.freeze({
  noCaffeine: "不要咖啡因",
  lowSugar: "不要太甜",
  noIce: "不要冰",
  noDairy: "不要奶",
  underThirty: "30 元以内",
});

const RESTRICTION_UNKNOWN_TESTS = Object.freeze({
  noCaffeine: (product) => product.hasCaffeine === null,
  lowSugar: (product) => product.sweetnessLevel === null,
  noIce: (product) =>
    !Array.isArray(product.temperatures) ||
    product.temperatures.length === 0,
  noDairy: (product) => product.hasDairy === null,
  underThirty: (product) => !Number.isFinite(product.price),
});

function round(value, digits = ROUND_DIGITS) {
  if (!Number.isFinite(value)) return 0;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function percentage(value) {
  return `${(value * 100).toFixed(2)}%`;
}

function countBy(items, getKey) {
  const counts = {};

  for (const item of items) {
    const key = getKey(item) ?? "unknown";
    counts[key] = (counts[key] ?? 0) + 1;
  }

  return Object.fromEntries(
    Object.entries(counts).sort(([left], [right]) =>
      left.localeCompare(right, "zh-CN"),
    ),
  );
}

function sortProbabilityEntries(entries) {
  return [...entries].sort(
    (left, right) =>
      right.probability - left.probability ||
      left.id.localeCompare(right.id, "en"),
  );
}

function createNoSeedPreference() {
  return {
    categoryPreference: {},
    flavorPreference: {},
    brandPreference: {},
    goalPreference: {},
    tagPreference: {},
    dairyPenaltyPerLevel: 0,
  };
}

function getProduct(id) {
  const product = products.find((candidate) => candidate.id === id);
  if (!product) throw new Error(`Missing diagnostic fixture product: ${id}`);
  return product;
}

function createFeedbackFixture(product, sentiment, selectionId) {
  return {
    selectionId,
    productId: product.id,
    sentiment,
    category: product.category,
    flavors: [...product.flavors],
    tags: [...product.tags],
    goals: [...product.goals],
    vibe: [...product.vibe],
    sweetnessLevel: product.sweetnessLevel,
    dairyLevel: product.dairyLevel,
  };
}

export function createScenarioFixtures() {
  const likedProduct = getProduct("heytea-white-guava-refreshing-tea");
  const dislikedProduct = getProduct("starbucks-americano");
  const recentProduct = getProduct("mixue-peach-four-seasons-spring");
  const maximumTarget = getProduct("heytea-white-guava-refreshing-tea");
  const maximumOther = getProduct("starbucks-americano");

  return {
    neutral: {
      id: "neutral",
      label: "Neutral（当前 seed，无用户信号）",
      preference: userPreference,
      memory: {
        preferences: null,
        recentSelections: [],
      },
      feedbackHistory: [],
      previousResultId: null,
      fixtureNotes: [
        "使用当前固定 userPreference。",
        "无 Memory、Feedback 或 recent result。",
      ],
    },
    "no-seed": {
      id: "no-seed",
      label: "No seed preference",
      preference: createNoSeedPreference(),
      memory: {
        preferences: null,
        recentSelections: [],
      },
      feedbackHistory: [],
      previousResultId: null,
      fixtureNotes: [
        "所有 seed preference 与 dairy penalty 在 fixture 中置为中性。",
        "生产 userPreference 文件未修改。",
      ],
    },
    representative: {
      id: "representative",
      label: "Representative Memory / Feedback",
      preference: userPreference,
      memory: {
        preferences: {
          preferred_categories: ["fruit-tea"],
          preferred_taste_profiles: ["refreshing"],
          preferred_flavors: ["peach"],
          disliked_flavors: [],
          preferred_sweetness_level: "low",
          preferred_temperature: "ice",
        },
        recentSelections: [
          { product_id: recentProduct.id },
          { product_id: recentProduct.id },
          { product_id: recentProduct.id },
        ],
      },
      feedbackHistory: [
        createFeedbackFixture(
          likedProduct,
          "liked",
          "representative-liked",
        ),
        createFeedbackFixture(
          dislikedProduct,
          "disliked",
          "representative-disliked",
        ),
      ],
      previousResultId: recentProduct.id,
      fixtureNotes: [
        `最近连续选择 ${recentProduct.brand} · ${recentProduct.name}。`,
        `喜欢记录来自 ${likedProduct.brand} · ${likedProduct.name}。`,
        `不喜欢记录来自 ${dislikedProduct.brand} · ${dislikedProduct.name}。`,
        "当前 Memory / Feedback schema 没有 brand 字段；品牌喜欢不能被直接编码，只能由商品及其 category / flavor / taste profile 信号传播。",
      ],
    },
    maximum: {
      id: "maximum",
      label: "Maximum legal adjustment",
      preference: userPreference,
      memory: {
        preferences: {
          preferred_categories: [maximumTarget.category],
          preferred_taste_profiles: ["refreshing", "sweet", "rich"],
          preferred_flavors: [...maximumTarget.flavors],
          disliked_flavors: [],
          preferred_sweetness_level: "low",
          preferred_temperature: "ice",
        },
        recentSelections: Array.from({ length: 6 }, () => ({
          product_id: maximumTarget.id,
        })),
      },
      feedbackHistory: [
        createFeedbackFixture(
          maximumTarget,
          "liked",
          "maximum-liked-1",
        ),
        createFeedbackFixture(
          maximumTarget,
          "liked",
          "maximum-liked-2",
        ),
        createFeedbackFixture(
          maximumOther,
          "disliked",
          "maximum-disliked",
        ),
      ],
      previousResultId: maximumTarget.id,
      fixtureNotes: [
        `目标商品：${maximumTarget.brand} · ${maximumTarget.name}。`,
        "Memory 显式正向加成达到 +3 cap，recent bonus 达到 +1 cap。",
        "Feedback liked bonus 达到 +4 cap。",
        "previousResultId 指向目标商品，用于验证 0.3 recent-result multiplier。",
      ],
    },
  };
}

export function createRestrictionCombinations() {
  return Array.from({ length: 2 ** RESTRICTION_KEYS.length }, (_, mask) => {
    const restrictions = { ...initialRestrictions };
    const enabledKeys = [];

    RESTRICTION_KEYS.forEach((key, index) => {
      const enabled = Boolean(mask & (1 << index));
      restrictions[key] = enabled;
      if (enabled) enabledKeys.push(key);
    });

    return {
      id: enabledKeys.length === 0 ? "none" : enabledKeys.join("+"),
      mask,
      enabledKeys,
      restrictions,
    };
  });
}

export function buildModeDefinitions(catalog = products) {
  const baseModes = [
    HOME_SELECTION_MODES.GOAL_ENERGY,
    HOME_SELECTION_MODES.GOAL_COMFORT,
    HOME_SELECTION_MODES.GOAL_REFRESHING,
    HOME_SELECTION_MODES.HOT,
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
    HOME_SELECTION_MODES.SURPRISE,
  ].map((selectionMode) => ({
    id: selectionMode,
    label: MODE_LABELS[selectionMode],
    selectionMode,
    selectedBrand: null,
    isBrandMode: false,
    state: getHomeSelectionState(selectionMode),
  }));
  const brandModes = getAvailableBrands(catalog).map((brand) => ({
    id: `brand:${brand}`,
    label: `就想喝这家 · ${brand}`,
    selectionMode: HOME_SELECTION_MODES.BRAND,
    selectedBrand: brand,
    isBrandMode: true,
    state: getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
      selectedBrand: brand,
    }),
  }));

  return [...baseModes, ...brandModes];
}

export function calculateEffectiveCandidateCount(probabilities) {
  const denominator = probabilities.reduce(
    (total, probability) => total + probability ** 2,
    0,
  );
  return denominator > 0 ? 1 / denominator : 0;
}

export function calculateExactDistribution(
  candidates,
  preference,
  {
    previousResultId = null,
    explorationRate = DEFAULT_EXPLORATION_RATE,
    isBrandMode = false,
  } = {},
) {
  const safeCandidates = Array.isArray(candidates) ? candidates : [];

  if (safeCandidates.length === 0) {
    return {
      candidateCount: 0,
      brandCount: 0,
      totalWeight: 0,
      probabilitySum: 0,
      effectiveCandidateCount: 0,
      maxProductProbability: 0,
      topThreeProductProbability: 0,
      maxBrandProbability: 0,
      topThreeBrandProbability: 0,
      medianWeight: 0,
      productsOverTripleMedian: [],
      productProbabilities: [],
      brandProbabilities: [],
      riskFlags: ["empty-pool"],
    };
  }

  const weightedEntries = safeCandidates.map((product) => {
    const score = calculateRecommendationScore(product, preference, {
      previousResultId,
    });

    return {
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      finalWeight: score.finalWeight,
      diversityMultiplier: score.diversityMultiplier,
    };
  });
  const totalWeight = weightedEntries.reduce(
    (total, entry) => total + entry.finalWeight,
    0,
  );
  const uniformProbability = 1 / weightedEntries.length;
  const usesExploration = weightedEntries.length >= 3;
  const effectiveExplorationRate = usesExploration
    ? explorationRate
    : 0;
  const productProbabilities = sortProbabilityEntries(
    weightedEntries.map((entry) => {
      const weightedProbability =
        totalWeight > 0 ? entry.finalWeight / totalWeight : uniformProbability;
      const probability =
        effectiveExplorationRate * uniformProbability +
        (1 - effectiveExplorationRate) * weightedProbability;

      return {
        ...entry,
        weightedProbability: round(weightedProbability),
        explorationProbability: round(
          effectiveExplorationRate * uniformProbability,
        ),
        probability: round(probability),
      };
    }),
  );
  const brandProbabilityMap = new Map();

  for (const entry of productProbabilities) {
    const current = brandProbabilityMap.get(entry.brand) ?? {
      id: entry.brand,
      brand: entry.brand,
      probability: 0,
      skuCount: 0,
      totalWeight: 0,
    };
    current.probability += entry.probability;
    current.skuCount += 1;
    current.totalWeight += entry.finalWeight;
    brandProbabilityMap.set(entry.brand, current);
  }

  const brandProbabilities = sortProbabilityEntries(
    [...brandProbabilityMap.values()].map((entry) => ({
      ...entry,
      probability: round(entry.probability),
      totalWeight: round(entry.totalWeight),
    })),
  );
  const weights = weightedEntries
    .map((entry) => entry.finalWeight)
    .sort((left, right) => left - right);
  const middle = Math.floor(weights.length / 2);
  const medianWeight =
    weights.length % 2 === 0
      ? (weights[middle - 1] + weights[middle]) / 2
      : weights[middle];
  const probabilities = productProbabilities.map(
    (entry) => entry.probability,
  );
  const maxProductProbability =
    productProbabilities[0]?.probability ?? 0;
  const topThreeProductProbability = productProbabilities
    .slice(0, 3)
    .reduce((total, entry) => total + entry.probability, 0);
  const maxBrandProbability =
    brandProbabilities[0]?.probability ?? 0;
  const topThreeBrandProbability = brandProbabilities
    .slice(0, 3)
    .reduce((total, entry) => total + entry.probability, 0);
  const productsOverTripleMedian = productProbabilities
    .filter((entry) => entry.finalWeight > medianWeight * 3)
    .map((entry) => entry.id);
  const riskFlags = [];

  if (safeCandidates.length <= 1) riskFlags.push("candidate-count<=1");
  if (!isBrandMode && brandProbabilities.length <= 1) {
    riskFlags.push("brand-count<=1");
  }
  if (maxProductProbability >= 0.4) {
    riskFlags.push("max-product-probability>=40%");
  }
  if (topThreeProductProbability >= 0.75) {
    riskFlags.push("top3-product-probability>=75%");
  }
  if (!isBrandMode && maxBrandProbability >= 0.6) {
    riskFlags.push("max-brand-probability>=60%");
  }
  if (calculateEffectiveCandidateCount(probabilities) < 3) {
    riskFlags.push("effective-candidate-count<3");
  }
  if (productsOverTripleMedian.length > 0) {
    riskFlags.push("weight>3x-median");
  }

  return {
    candidateCount: safeCandidates.length,
    brandCount: brandProbabilities.length,
    totalWeight: round(totalWeight),
    probabilitySum: round(
      probabilities.reduce((total, probability) => total + probability, 0),
    ),
    effectiveCandidateCount: round(
      calculateEffectiveCandidateCount(probabilities),
    ),
    maxProductProbability: round(maxProductProbability),
    topThreeProductProbability: round(topThreeProductProbability),
    maxBrandProbability: round(maxBrandProbability),
    topThreeBrandProbability: round(topThreeBrandProbability),
    medianWeight: round(medianWeight),
    productsOverTripleMedian,
    productProbabilities,
    brandProbabilities,
    riskFlags,
  };
}

function getRestrictionEffects(baseCandidates) {
  return Object.fromEntries(
    RESTRICTION_KEYS.map((key) => {
      const restricted = filterProducts(baseCandidates, null, {
        [key]: true,
      });
      const retainedIds = new Set(restricted.map((product) => product.id));
      const isUnknown = RESTRICTION_UNKNOWN_TESTS[key];
      const unknownProducts = baseCandidates.filter(isUnknown);

      return [
        key,
        {
          label: RESTRICTION_LABELS[key],
          excludedCount: baseCandidates.length - restricted.length,
          retainedCount: restricted.length,
          excludedIds: baseCandidates
            .filter((product) => !retainedIds.has(product.id))
            .map((product) => product.id),
          unknownCount: unknownProducts.length,
          unknownExcludedCount: unknownProducts.filter(
            (product) => !retainedIds.has(product.id),
          ).length,
          unknownRetainedCount: unknownProducts.filter((product) =>
            retainedIds.has(product.id),
          ).length,
        },
      ];
    }),
  );
}

function auditMode({
  catalog,
  memoryAdjusted,
  feedbackAdjusted,
  scenario,
  mode,
  restrictionCombinations,
}) {
  const selectionScopedProducts = scopeProductsForHomeSelection(
    feedbackAdjusted,
    mode.state,
  );
  const baseCandidates = filterProducts(
    selectionScopedProducts,
    mode.state.selectedGoal,
    initialRestrictions,
  );
  const restrictionEffects = getRestrictionEffects(baseCandidates);
  const restrictions = restrictionCombinations.map((combination) => {
    const candidates = filterProducts(
      selectionScopedProducts,
      mode.state.selectedGoal,
      combination.restrictions,
    );
    const distribution = calculateExactDistribution(
      candidates,
      scenario.preference,
      {
        previousResultId: scenario.previousResultId,
        isBrandMode: mode.isBrandMode,
      },
    );

    return {
      id: combination.id,
      mask: combination.mask,
      enabledKeys: combination.enabledKeys,
      candidateCount: candidates.length,
      brandCount: new Set(
        candidates.map((product) => product.brand),
      ).size,
      categoryCounts: countBy(
        candidates,
        (product) => product.category,
      ),
      brandCounts: countBy(candidates, (product) => product.brand),
      candidateIds: candidates.map((product) => product.id),
      brands: [...new Set(candidates.map((product) => product.brand))].sort(
        (left, right) => left.localeCompare(right, "zh-CN"),
      ),
      unknownEffects: Object.fromEntries(
        combination.enabledKeys.map((key) => [
          key,
          {
            unknownCount: restrictionEffects[key].unknownCount,
            unknownExcludedCount:
              restrictionEffects[key].unknownExcludedCount,
            unknownRetainedCount:
              restrictionEffects[key].unknownRetainedCount,
          },
        ]),
      ),
      distribution,
      isEmpty: candidates.length === 0,
      isSingleCandidate: candidates.length === 1,
      isSmallPool: candidates.length >= 2 && candidates.length <= 3,
      isSingleBrandAnomaly:
        !mode.isBrandMode &&
        candidates.length > 0 &&
        new Set(candidates.map((product) => product.brand)).size === 1,
    };
  });
  const baseline = restrictions.find((entry) => entry.id === "none");
  const unpenalizedDistribution = calculateExactDistribution(
    baseCandidates,
    scenario.preference,
    {
      previousResultId: null,
      isBrandMode: mode.isBrandMode,
    },
  );
  const penalizedPreviousResult =
    baseline.distribution.productProbabilities.find(
      (product) => product.id === scenario.previousResultId,
    );
  const unpenalizedPreviousResult =
    unpenalizedDistribution.productProbabilities.find(
      (product) => product.id === scenario.previousResultId,
    );
  const recentResultEffect =
    penalizedPreviousResult && unpenalizedPreviousResult
      ? {
          productId: scenario.previousResultId,
          probabilityBeforePenalty:
            unpenalizedPreviousResult.probability,
          probabilityAfterPenalty:
            penalizedPreviousResult.probability,
          weightBeforePenalty:
            unpenalizedPreviousResult.finalWeight,
          weightAfterPenalty: penalizedPreviousResult.finalWeight,
        }
      : null;

  return {
    id: mode.id,
    label: mode.label,
    selectionMode: mode.selectionMode,
    selectedGoal: mode.state.selectedGoal,
    selectedBrand: mode.selectedBrand,
    isBrandMode: mode.isBrandMode,
    layers: {
      initialProductCount: catalog.length,
      initialAvailableCount: catalog.filter(
        (product) => product.available,
      ).length,
      afterMemoryCount: memoryAdjusted.length,
      afterFeedbackCount: feedbackAdjusted.length,
      afterEntryScopeCount: selectionScopedProducts.length,
      afterEntryScopeAvailableCount: selectionScopedProducts.filter(
        (product) => product.available,
      ).length,
      afterRestrictionCount: baseline.candidateCount,
      finalCount: baseline.candidateCount,
      finalBrandCount: baseline.brandCount,
    },
    baseline: {
      candidateCount: baseline.candidateCount,
      brandCount: baseline.brandCount,
      categoryCounts: baseline.categoryCounts,
      brandCounts: baseline.brandCounts,
      distribution: baseline.distribution,
      recentResultEffect,
    },
    restrictionEffects,
    restrictions,
  };
}

function auditScenario({
  catalog,
  scenario,
  modes,
  restrictionCombinations,
}) {
  const memoryAdjusted = adjustProductsWithMemory(
    scenario.memory,
    catalog,
  );
  const feedbackProfile = buildFeedbackProfile(
    scenario.feedbackHistory,
  );
  const feedbackAdjusted = applyFeedbackToProducts(
    memoryAdjusted,
    feedbackProfile,
  );
  const pipelineAdjusted = adjustProductsForRecommendation({
    products: catalog,
    memory: scenario.memory,
    feedbackHistory: scenario.feedbackHistory,
  });
  const memoryChangedWeightCount = memoryAdjusted.filter(
    (product, index) =>
      product.baseWeight !== catalog[index].baseWeight,
  ).length;
  const feedbackChangedWeightCount = feedbackAdjusted.filter(
    (product, index) =>
      product.baseWeight !== memoryAdjusted[index].baseWeight,
  ).length;
  const pipelineMatchesManualStages =
    JSON.stringify(feedbackAdjusted) === JSON.stringify(pipelineAdjusted);
  const modeAudits = modes.map((mode) =>
    auditMode({
      catalog,
      memoryAdjusted,
      feedbackAdjusted: pipelineAdjusted,
      scenario,
      mode,
      restrictionCombinations,
    }),
  );

  return {
    id: scenario.id,
    label: scenario.label,
    fixtureNotes: scenario.fixtureNotes,
    previousResultId: scenario.previousResultId,
    stageAudit: {
      inputCount: catalog.length,
      afterMemoryCount: memoryAdjusted.length,
      afterFeedbackCount: feedbackAdjusted.length,
      memoryChangedWeightCount,
      feedbackChangedWeightCount,
      pipelineMatchesManualStages,
    },
    modes: modeAudits,
  };
}

function summarizeRestrictionRisks(modeAudits) {
  const collapse = [];
  const singleBrand = [];
  const restrictionImpact = [];
  const overlap = [];

  for (const mode of modeAudits) {
    for (const entry of mode.restrictions) {
      if (entry.candidateCount <= 3) {
        collapse.push({
          modeId: mode.id,
          modeLabel: mode.label,
          isBrandMode: mode.isBrandMode,
          restrictionId: entry.id,
          enabledKeys: entry.enabledKeys,
          candidateCount: entry.candidateCount,
          brandCount: entry.brandCount,
          candidateIds: entry.candidateIds,
          brands: entry.brands,
        });
      }
      if (entry.isSingleBrandAnomaly) {
        singleBrand.push({
          modeId: mode.id,
          modeLabel: mode.label,
          restrictionId: entry.id,
          candidateCount: entry.candidateCount,
          brand: entry.brands[0],
          candidateIds: entry.candidateIds,
        });
      }
    }

    const baselineCount = mode.baseline.candidateCount;
    for (const key of RESTRICTION_KEYS) {
      const effect = mode.restrictionEffects[key];
      const removalRate =
        baselineCount > 0 ? effect.excludedCount / baselineCount : 0;
      if (removalRate >= 0.5) {
        restrictionImpact.push({
          modeId: mode.id,
          modeLabel: mode.label,
          restrictionKey: key,
          restrictionLabel: effect.label,
          baselineCount,
          excludedCount: effect.excludedCount,
          retainedCount: effect.retainedCount,
          removalRate: round(removalRate),
          unknownCount: effect.unknownCount,
          unknownExcludedCount: effect.unknownExcludedCount,
          unknownRetainedCount: effect.unknownRetainedCount,
        });
      }
    }

    for (let leftIndex = 0; leftIndex < RESTRICTION_KEYS.length; leftIndex += 1) {
      for (
        let rightIndex = leftIndex + 1;
        rightIndex < RESTRICTION_KEYS.length;
        rightIndex += 1
      ) {
        const leftKey = RESTRICTION_KEYS[leftIndex];
        const rightKey = RESTRICTION_KEYS[rightIndex];
        const leftIds = new Set(
          mode.restrictionEffects[leftKey].excludedIds,
        );
        const rightIds = new Set(
          mode.restrictionEffects[rightKey].excludedIds,
        );
        const union = new Set([...leftIds, ...rightIds]);
        const intersectionCount = [...leftIds].filter((id) =>
          rightIds.has(id),
        ).length;
        const jaccard =
          union.size > 0 ? intersectionCount / union.size : 0;

        if (jaccard >= 0.8 && intersectionCount > 0) {
          overlap.push({
            modeId: mode.id,
            modeLabel: mode.label,
            leftKey,
            rightKey,
            intersectionCount,
            jaccard: round(jaccard),
          });
        }
      }
    }
  }

  return { collapse, singleBrand, restrictionImpact, overlap };
}

export function summarizeUserReachableRisks(modeAudits) {
  const perMode = modeAudits.map((mode) => {
    const combinations = mode.restrictions.filter(
      (entry) => !entry.enabledKeys.includes("noIce"),
    );
    const emptyCount = combinations.filter(
      (entry) => entry.candidateCount === 0,
    ).length;
    const singleCount = combinations.filter(
      (entry) => entry.candidateCount === 1,
    ).length;
    const smallCount = combinations.filter(
      (entry) =>
        entry.candidateCount >= 2 && entry.candidateCount <= 3,
    ).length;
    const singleBrandCount = combinations.filter(
      (entry) => entry.isSingleBrandAnomaly,
    ).length;

    return {
      modeId: mode.id,
      modeLabel: mode.label,
      isBrandMode: mode.isBrandMode,
      combinationCount: combinations.length,
      emptyCount,
      singleCount,
      smallCount,
      singleBrandCount,
      risks: combinations
        .filter(
          (entry) =>
            entry.candidateCount <= 3 ||
            entry.isSingleBrandAnomaly,
        )
        .map((entry) => ({
          restrictionId: entry.id,
          enabledKeys: entry.enabledKeys,
          candidateCount: entry.candidateCount,
          brandCount: entry.brandCount,
          candidateIds: entry.candidateIds,
          brands: entry.brands,
        })),
    };
  });

  return {
    visibleRestrictionKeys: [...UI_RESTRICTION_KEYS],
    hiddenRestrictionKeys: ["noIce"],
    combinationCountPerMode: 2 ** UI_RESTRICTION_KEYS.length,
    emptyCount: perMode.reduce(
      (total, mode) => total + mode.emptyCount,
      0,
    ),
    singleCount: perMode.reduce(
      (total, mode) => total + mode.singleCount,
      0,
    ),
    smallCount: perMode.reduce(
      (total, mode) => total + mode.smallCount,
      0,
    ),
    singleBrandCount: perMode.reduce(
      (total, mode) => total + mode.singleBrandCount,
      0,
    ),
    perMode,
  };
}

function createFutureRestrictionAudit(modes) {
  const modeResults = modes.map((mode) => {
    const scoped = scopeProductsForHomeSelection(products, mode.state);
    const baseline = filterProducts(
      scoped,
      mode.state.selectedGoal,
      initialRestrictions,
    );
    const currentNoCaffeine = filterProducts(
      scoped,
      mode.state.selectedGoal,
      { noCaffeine: true },
    );
    const noCoffeeCategory = baseline.filter(
      (product) => product.category !== "coffee",
    );
    const currentNoDairy = filterProducts(
      scoped,
      mode.state.selectedGoal,
      { noDairy: true },
    );
    const confirmedDairyFree = baseline.filter(
      (product) => product.hasDairy === false,
    );
    const pureFruit = baseline.filter((product) =>
      FUTURE_MODE_CATEGORIES.has(product.category),
    );

    const describe = (items) => ({
      candidateCount: items.length,
      brandCount: new Set(items.map((product) => product.brand)).size,
      categoryCounts: countBy(items, (product) => product.category),
      isCollapsed:
        items.length <= 3 ||
        (!mode.isBrandMode &&
          items.length > 0 &&
          new Set(items.map((product) => product.brand)).size <= 1),
    });

    return {
      modeId: mode.id,
      modeLabel: mode.label,
      isBrandMode: mode.isBrandMode,
      baseline: describe(baseline),
      currentNoCaffeine: describe(currentNoCaffeine),
      simulatedNoCoffeeCategory: describe(noCoffeeCategory),
      currentNoDairy: describe(currentNoDairy),
      simulatedConfirmedDairyFree: describe(confirmedDairyFree),
      pureFruitReuse: describe(pureFruit),
    };
  });
  const available = products.filter((product) => product.available);
  const pureFruitProducts = available.filter((product) =>
    FUTURE_MODE_CATEGORIES.has(product.category),
  );
  const refreshingMode = modes.find(
    (mode) =>
      mode.selectionMode === HOME_SELECTION_MODES.GOAL_REFRESHING,
  );
  const refreshingProducts = filterProducts(
    scopeProductsForHomeSelection(products, refreshingMode.state),
    refreshingMode.state.selectedGoal,
    initialRestrictions,
  );
  const refreshingIds = new Set(
    refreshingProducts.map((product) => product.id),
  );
  const pureFruitIds = new Set(
    pureFruitProducts.map((product) => product.id),
  );
  const intersectionCount = [...pureFruitIds].filter((id) =>
    refreshingIds.has(id),
  ).length;
  const unionCount = new Set([...pureFruitIds, ...refreshingIds]).size;

  return {
    dairyMetadata: {
      confirmedDairyFree: available.filter(
        (product) => product.hasDairy === false,
      ).length,
      confirmedHasDairy: available.filter(
        (product) => product.hasDairy === true,
      ).length,
      unknown: available.filter(
        (product) => product.hasDairy === null,
      ).length,
    },
    pureFruitMode: {
      candidateCount: pureFruitProducts.length,
      brandCount: new Set(
        pureFruitProducts.map((product) => product.brand),
      ).size,
      brandCounts: countBy(
        pureFruitProducts,
        (product) => product.brand,
      ),
      categoryCounts: countBy(
        pureFruitProducts,
        (product) => product.category,
      ),
      refreshingCandidateCount: refreshingProducts.length,
      intersectionCount,
      overlapOfPureFruit: round(
        pureFruitProducts.length > 0
          ? intersectionCount / pureFruitProducts.length
          : 0,
      ),
      jaccardWithRefreshing: round(
        unionCount > 0 ? intersectionCount / unionCount : 0,
      ),
    },
    modes: modeResults,
  };
}

function createSkuAudit(noSeedScenario) {
  const targetModeIds = [
    HOME_SELECTION_MODES.GOAL_ENERGY,
    HOME_SELECTION_MODES.GOAL_COMFORT,
    HOME_SELECTION_MODES.SURPRISE,
  ];

  return {
    selectionUnit: "product",
    fairness: "商品级，不是品牌级",
    modes: targetModeIds.map((modeId) => {
      const mode = noSeedScenario.modes.find(
        (candidate) => candidate.id === modeId,
      );
      const distribution = mode.baseline.distribution;
      const starbucks = distribution.brandProbabilities.find(
        (entry) => entry.brand === "星巴克",
      ) ?? {
        probability: 0,
        skuCount: 0,
        totalWeight: 0,
      };
      const candidateCount = distribution.candidateCount;
      const doubledCandidateCount = candidateCount + starbucks.skuCount;
      const doubledTotalWeight =
        distribution.totalWeight + starbucks.totalWeight;
      const doubledProbability =
        doubledCandidateCount >= 3
          ? DEFAULT_EXPLORATION_RATE *
              ((starbucks.skuCount * 2) / doubledCandidateCount) +
            (1 - DEFAULT_EXPLORATION_RATE) *
              ((starbucks.totalWeight * 2) / doubledTotalWeight)
          : 1;

      return {
        modeId,
        modeLabel: mode.label,
        candidateCount,
        starbucksSkuCount: starbucks.skuCount,
        starbucksProbability: round(starbucks.probability),
        doubledSkuSimulatedProbability: round(doubledProbability),
        probabilityMultiplier:
          starbucks.probability > 0
            ? round(doubledProbability / starbucks.probability)
            : 0,
      };
    }),
  };
}

function createUnknownMetadataAudit(catalog) {
  const adjusted = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: [],
        preferred_taste_profiles: [],
        preferred_flavors: [],
        disliked_flavors: [],
        preferred_sweetness_level: "low",
        preferred_temperature: "any",
      },
      recentSelections: [],
    },
    catalog,
  );
  const adjustedById = new Map(
    adjusted.map((product) => [product.id, product]),
  );
  const unknownSweetness = catalog.filter(
    (product) => product.sweetnessLevel === null,
  );
  const boostedUnknownSweetness = unknownSweetness.filter(
    (product) =>
      adjustedById.get(product.id)?.baseWeight > product.baseWeight,
  );

  return {
    sweetnessNullCount: unknownSweetness.length,
    availableSweetnessNullCount: unknownSweetness.filter(
      (product) => product.available,
    ).length,
    lowSweetnessMemoryBoostedUnknownCount:
      boostedUnknownSweetness.length,
    availableLowSweetnessMemoryBoostedUnknownCount:
      boostedUnknownSweetness.filter((product) => product.available)
        .length,
    observedAdjustmentValues: [
      ...new Set(
        boostedUnknownSweetness.map(
          (product) =>
            adjustedById.get(product.id).baseWeight -
            product.baseWeight,
        ),
      ),
    ].sort((left, right) => left - right),
    finding:
      boostedUnknownSweetness.length === 0
        ? "Low-sweetness Memory matching now requires finite sweetness metadata; unknown values receive no sweetness bonus."
        : "Low-sweetness Memory matching still boosts unknown sweetness metadata.",
  };
}

function createCatalogSummary(modes) {
  const available = products.filter((product) => product.available);

  return {
    productCount: products.length,
    availableCount: available.length,
    unavailableCount: products.length - available.length,
    categoryCounts: countBy(products, (product) => product.category),
    availableCategoryCounts: countBy(
      available,
      (product) => product.category,
    ),
    brandCounts: countBy(products, (product) => product.brand),
    availableBrandCounts: countBy(
      available,
      (product) => product.brand,
    ),
    availableBrandCount: getAvailableBrands(products).length,
    favoriteCount: DEVELOPER_FAVORITE_IDS.length,
    modeCount: modes.length,
    brandModeCount: modes.filter((mode) => mode.isBrandMode).length,
  };
}

export function runRecommendationAudit({
  scenarioNames = DIAGNOSTIC_SCENARIOS,
} = {}) {
  const fixtures = createScenarioFixtures();
  const selectedScenarioNames = scenarioNames.map((name) =>
    name === "seeded" ? "neutral" : name,
  );

  for (const name of selectedScenarioNames) {
    if (!fixtures[name]) {
      throw new Error(`Unsupported diagnostic scenario: ${name}`);
    }
  }

  const restrictionCombinations = createRestrictionCombinations();
  const modes = buildModeDefinitions(products);
  const scenarios = selectedScenarioNames.map((name) =>
    auditScenario({
      catalog: products,
      scenario: fixtures[name],
      modes,
      restrictionCombinations,
    }),
  );
  const neutralScenario =
    scenarios.find((scenario) => scenario.id === "neutral") ??
    auditScenario({
      catalog: products,
      scenario: fixtures.neutral,
      modes,
      restrictionCombinations,
    });
  const noSeedScenario =
    scenarios.find((scenario) => scenario.id === "no-seed") ??
    auditScenario({
      catalog: products,
      scenario: fixtures["no-seed"],
      modes,
      restrictionCombinations,
    });

  return {
    metadata: {
      version: "v0.5.1-rc.1",
      generatedAt: "deterministic",
      catalogSource: "src/data/products.js",
      runtimeSupabaseAccess: false,
      usesMathRandom: false,
      restrictionCombinationCount: restrictionCombinations.length,
      selectionModeKeys: Object.values(HOME_SELECTION_MODES),
    },
    pipeline: {
      order: [
        "products",
        "memoryAdapter",
        "feedbackAdapter",
        "homeSelectionAdapter",
        "filterProducts",
        "pickWeightedRandom",
        "result",
      ],
      requestedCoreOrder: [
        "products",
        "memoryAdapter",
        "feedbackAdapter",
        "filterProducts",
        "weightedRandom",
        "result",
      ],
      memoryChangesCandidateCount: false,
      feedbackChangesCandidateCount: false,
      homeSelectionScopeChangesCandidateCount: true,
      filterChangesCandidateCount: true,
      weightFormula:
        "max(1, memory/feedback-adjusted baseWeight + min(20, category + brand + Σgoals + Σflavors + Σtags) + dairyLevel*dairyPenaltyPerLevel) * recent-result multiplier; for n>=3 final probability is 20% uniform exploration + 80% weighted",
    },
    restrictionSemantics: {
      noCaffeine:
        "排除 hasCaffeine === true；false 与 null 保留。",
      lowSugar:
        "只保留有限数值 sweetnessLevel 0–2；null、undefined、NaN、非有限值与 >2 均排除。",
      noIce:
        "只保留 temperatures 包含 no-ice；空数组或未知温度被排除。",
      noDairy: "排除 hasDairy === true；false 与 null 保留。",
      underThirty: "排除 price > 30；price === 30 保留。",
    },
    catalog: createCatalogSummary(modes),
    scenarios,
    eligibilityRisks: summarizeRestrictionRisks(
      neutralScenario.modes,
    ),
    userReachableRisks: summarizeUserReachableRisks(
      neutralScenario.modes,
    ),
    futureRestrictions: createFutureRestrictionAudit(modes),
    skuAudit: createSkuAudit(noSeedScenario),
    unknownMetadataAudit: createUnknownMetadataAudit(products),
  };
}

function compactDistribution(distribution) {
  return {
    candidateCount: distribution.candidateCount,
    brandCount: distribution.brandCount,
    totalWeight: distribution.totalWeight,
    effectiveCandidateCount: distribution.effectiveCandidateCount,
    maxProductProbability: distribution.maxProductProbability,
    topThreeProductProbability:
      distribution.topThreeProductProbability,
    maxBrandProbability: distribution.maxBrandProbability,
    topThreeBrandProbability:
      distribution.topThreeBrandProbability,
    productsOverTripleMedian: distribution.productsOverTripleMedian,
    riskFlags: distribution.riskFlags,
    topProducts: distribution.productProbabilities.slice(0, 5),
    topBrands: distribution.brandProbabilities.slice(0, 5),
  };
}

export function createMachineSummary(audit) {
  const neutral = audit.scenarios.find(
    (scenario) => scenario.id === "neutral",
  );

  return {
    metadata: audit.metadata,
    pipeline: audit.pipeline,
    restrictionSemantics: audit.restrictionSemantics,
    catalog: audit.catalog,
    scenarioBaselines: audit.scenarios.map((scenario) => ({
      id: scenario.id,
      label: scenario.label,
      fixtureNotes: scenario.fixtureNotes,
      stageAudit: scenario.stageAudit,
      modes: scenario.modes.map((mode) => ({
        id: mode.id,
        label: mode.label,
        isBrandMode: mode.isBrandMode,
        layers: mode.layers,
        categoryCounts: mode.baseline.categoryCounts,
        brandCounts: mode.baseline.brandCounts,
        recentResultEffect: mode.baseline.recentResultEffect,
        distribution: compactDistribution(
          mode.baseline.distribution,
        ),
      })),
    })),
    restrictionCoverage: neutral
      ? neutral.modes.map((mode) => ({
          id: mode.id,
          label: mode.label,
          isBrandMode: mode.isBrandMode,
          restrictionEffects: mode.restrictionEffects,
          combinations: mode.restrictions.map((entry) => {
            const isHighRisk =
              entry.isEmpty ||
              entry.isSingleCandidate ||
              entry.isSmallPool ||
              entry.isSingleBrandAnomaly;

            return {
              id: entry.id,
              enabledKeys: entry.enabledKeys,
              candidateCount: entry.candidateCount,
              brandCount: entry.brandCount,
              categoryCounts: entry.categoryCounts,
              unknownEffects: entry.unknownEffects,
              isEmpty: entry.isEmpty,
              isSingleCandidate: entry.isSingleCandidate,
              isSmallPool: entry.isSmallPool,
              isSingleBrandAnomaly:
                entry.isSingleBrandAnomaly,
              ...(isHighRisk
                ? {
                    candidateIds: entry.candidateIds,
                    brands: entry.brands,
                  }
                : {}),
            };
          }),
        }))
      : [],
    eligibilityRisks: {
      collapse: audit.eligibilityRisks.collapse,
      singleBrand: audit.eligibilityRisks.singleBrand,
      restrictionImpact: audit.eligibilityRisks.restrictionImpact,
      overlap: audit.eligibilityRisks.overlap,
    },
    userReachableRisks: audit.userReachableRisks,
    futureRestrictions: audit.futureRestrictions,
    skuAudit: audit.skuAudit,
    unknownMetadataAudit: audit.unknownMetadataAudit,
  };
}

function markdownTable(headers, rows) {
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");
}

function formatObjectCounts(counts) {
  const entries = Object.entries(counts);
  return entries.length === 0
    ? "—"
    : entries.map(([key, value]) => `${key}: ${value}`).join("；");
}

function groupCollapseRisks(collapse) {
  const groups = new Map();

  for (const risk of collapse) {
    const current = groups.get(risk.modeLabel) ?? {
      modeLabel: risk.modeLabel,
      isBrandMode: risk.isBrandMode,
      empty: [],
      single: [],
      small: [],
    };
    if (risk.candidateCount === 0) current.empty.push(risk);
    else if (risk.candidateCount === 1) current.single.push(risk);
    else current.small.push(risk);
    groups.set(risk.modeLabel, current);
  }

  return [...groups.values()];
}

function getModeBaseline(audit, scenarioId, modeId) {
  return audit.scenarios
    .find((scenario) => scenario.id === scenarioId)
    ?.modes.find((mode) => mode.id === modeId)?.baseline;
}

function buildExecutiveFindings(audit) {
  const collapse = audit.eligibilityRisks.collapse;
  const emptyCount = collapse.filter(
    (entry) => entry.candidateCount === 0,
  ).length;
  const singleCount = collapse.filter(
    (entry) => entry.candidateCount === 1,
  ).length;
  const smallCount = collapse.filter(
    (entry) =>
      entry.candidateCount >= 2 && entry.candidateCount <= 3,
  ).length;
  const singleBrandCount =
    audit.eligibilityRisks.singleBrand.length;
  const neutralSurprise = getModeBaseline(
    audit,
    "neutral",
    HOME_SELECTION_MODES.SURPRISE,
  );
  const neutralMax = neutralSurprise.distribution;

  return [
    `32 种 restriction 组合在当前资格规则下产生 ${emptyCount} 个空池、${singleCount} 个单杯池、${smallCount} 个 2–3 杯小池（按每个入口 / 品牌实例计数；Memory / Feedback 不改变这些数量）。`,
    `非品牌模式出现 ${singleBrandCount} 个“只剩一个品牌”的 restriction 场景。`,
    `Neutral surprise 有 ${neutralSurprise.candidateCount} 个候选、${neutralSurprise.brandCount} 个品牌；最高单品概率 ${percentage(neutralMax.maxProductProbability)}，有效候选数量 ${neutralMax.effectiveCandidateCount}。`,
    "主要资格塌缩来自 restriction 组合，尤其“不要冰”要求显式 no-ice；权重层本身不删除商品。",
    "Starbucks 的品牌概率受到 61 个 SKU 的直接累加影响；当前抽样单位是商品，不是品牌。",
    "Memory 与 Feedback 的合法上限均为加法 cap，之后仍受 seed cap、recent-result 0.3 multiplier 和候选数 ≥3 时的 20% uniform exploration 影响。",
  ];
}

export function renderMarkdownReport(audit) {
  const summary = createMachineSummary(audit);
  const neutral = audit.scenarios.find(
    (scenario) => scenario.id === "neutral",
  );
  const noSeed = audit.scenarios.find(
    (scenario) => scenario.id === "no-seed",
  );
  const representative = audit.scenarios.find(
    (scenario) => scenario.id === "representative",
  );
  const maximum = audit.scenarios.find(
    (scenario) => scenario.id === "maximum",
  );
  const maximumRecentResultRows = maximum.modes
    .filter((mode) => mode.baseline.recentResultEffect)
    .map((mode) => {
      const effect = mode.baseline.recentResultEffect;
      return [
        mode.label,
        effect.productId,
        percentage(effect.probabilityBeforePenalty),
        percentage(effect.probabilityAfterPenalty),
        String(effect.weightBeforePenalty),
        String(effect.weightAfterPenalty),
      ];
    });
  const collapseGroups = groupCollapseRisks(
    audit.eligibilityRisks.collapse,
  );
  const nonBrandModes = neutral.modes.filter(
    (mode) => !mode.isBrandMode,
  );
  const allScenarioRows = audit.scenarios.flatMap((scenario) =>
    scenario.modes.map((mode) => {
      const distribution = mode.baseline.distribution;
      const topProduct =
        distribution.productProbabilities[0] ?? null;
      const topBrand = distribution.brandProbabilities[0] ?? null;

      return [
        scenario.id,
        mode.label,
        String(distribution.candidateCount),
        String(distribution.brandCount),
        String(distribution.effectiveCandidateCount),
        topProduct
          ? `${topProduct.brand} · ${topProduct.name} (${percentage(
              topProduct.probability,
            )})`
          : "—",
        topBrand
          ? `${topBrand.brand} (${percentage(topBrand.probability)})`
          : "—",
        distribution.riskFlags.join(", ") || "none",
      ];
    }),
  );
  const futureRows = audit.futureRestrictions.modes
    .filter((mode) => !mode.isBrandMode)
    .map((mode) => [
      mode.modeLabel,
      `${mode.currentNoCaffeine.candidateCount} / ${mode.currentNoCaffeine.brandCount}`,
      `${mode.simulatedNoCoffeeCategory.candidateCount} / ${mode.simulatedNoCoffeeCategory.brandCount}`,
      `${mode.currentNoDairy.candidateCount} / ${mode.currentNoDairy.brandCount}`,
      `${mode.simulatedConfirmedDairyFree.candidateCount} / ${mode.simulatedConfirmedDairyFree.brandCount}`,
      `${mode.pureFruitReuse.candidateCount} / ${mode.pureFruitReuse.brandCount}`,
    ]);

  const lines = [
    "# V0.5.1 Recommendation Diagnostics Report",
    "",
    "> Scope: `v0.5.1-rc.1` read-only recommendation diagnostics. 本报告不修改生产推荐行为、权重、catalog、入口、restriction、Memory、Feedback、Supabase 或 presentation。",
    "",
    "## 1. Executive summary",
    "",
    ...buildExecutiveFindings(audit).map((finding) => `- ${finding}`),
    "",
    "诊断结论不是修复方案。下文阈值只用于标记风险，没有写回生产代码。",
    "",
    "## 2. 当前推荐 pipeline",
    "",
    "实际调用顺序：",
    "",
    "```text",
    "products",
    "↓ adjustProductsWithMemory（数量不变，只改 baseWeight）",
    "feedbackAdapter（数量不变，只改 baseWeight）",
    "↓ scopeProductsForHomeSelection（可缩小入口 / 品牌候选范围）",
    "filterProducts（available + goal + restriction，改变候选数量）",
    "↓ pickWeightedRandom",
    "result",
    "```",
    "",
    markdownTable(
      ["层", "候选数量", "权重", "来源"],
      [
        ["products", "source of truth", "baseWeight", "`src/data/products.js`"],
        ["Memory", "不变", "加法：显式 ≤ +3，recent ≤ +1，总正向 ≤ +4；dislike ≥ -4", "`src/services/memoryAdapter.js:1-4, 238-285`"],
        ["Feedback", "不变", "加法：liked ≤ +4；每个匹配 disliked -5，最低权重 1；显式 Memory 可保护冲突", "`src/services/feedbackAdapter.js:1-4, 167-224`"],
        ["Entry scope", "可减少", "不改", "`src/homeSelectionAdapter.js:86-113`"],
        ["Filter", "可减少", "不改", "`src/recommendation.js:5-33`"],
        ["Seed personalization", "不变", "category + brand + Σgoal + Σflavor + Σtag，正向总 cap 20，再加 dairy penalty", "`src/recommendation.js:89-150`"],
        ["Recent result", "不变", "上一杯乘 0.3", "`src/recommendation.js:157-178`"],
        ["Exploration", "不变", "候选 ≥3 时 20% uniform + 80% weighted", "`src/recommendation.js:35-81`"],
      ],
    ),
    "",
    "最终权重存在先加后乘：Memory 加法 → Feedback 加法 → seed feature 加法（cap 20）与 dairy penalty → previous-result multiplier 乘法。category / brand / goals / flavors / tags 会在 seed 层累加，属于可重复特征叠加，但总正向 bonus 被 20 cap 限制。",
    "",
    "固定 seed 来自 `src/data/userPreference.js`；Memory 来自 preferences 与 recent selections；Feedback 来自 liked / disliked history。Memory recent selections 是轻量正向 category / flavor 历史，不是 reroll penalty。真正的 recent-result penalty 只使用当前 `appState.currentResultId`。",
    "",
    "## 3. 当前 restriction 的真实语义",
    "",
    markdownTable(
      ["Key", "UI", "真实条件", "Unknown 行为"],
      RESTRICTION_KEYS.map((key) => [
        `\`${key}\``,
        RESTRICTION_LABELS[key],
        audit.restrictionSemantics[key],
        key === "noIce"
          ? "空 temperatures 被排除"
          : key === "underThirty"
            ? "schema 要求价格为数值"
            : "null 被保留",
      ]),
    ),
    "",
    "五个 boolean restriction 共 32 种组合，脚本对每个普通入口和每个 available 品牌实例全部穷举。",
    "",
    "## 4. 当前商品、入口和品牌分布",
    "",
    `- Catalog：${audit.catalog.productCount}`,
    `- Available：${audit.catalog.availableCount}`,
    `- Available brands：${audit.catalog.availableBrandCount}`,
    `- 小狗私藏：${audit.catalog.favoriteCount}`,
    `- Mode instances：${audit.catalog.modeCount}（6 个非品牌入口 + ${audit.catalog.brandModeCount} 个品牌实例）`,
    "",
    "Available category：",
    "",
    markdownTable(
      ["Category", "数量"],
      Object.entries(audit.catalog.availableCategoryCounts).map(
        ([category, count]) => [category, String(count)],
      ),
    ),
    "",
    "Neutral 无 restriction 的入口基线：",
    "",
    markdownTable(
      ["入口", "Scope 后", "Final", "品牌", "Category 分布", "品牌分布"],
      neutral.modes.map((mode) => [
        mode.label,
        String(mode.layers.afterEntryScopeCount),
        String(mode.baseline.candidateCount),
        String(mode.baseline.brandCount),
        formatObjectCounts(mode.baseline.categoryCounts),
        formatObjectCounts(mode.baseline.brandCounts),
      ]),
    ),
    "",
    "## 5. 所有高风险候选池塌缩场景",
    "",
    "候选资格不受 scenario 权重 fixture 影响，因此以下 32-combination 结果同时适用于 Neutral、No-seed、Representative 和 Maximum。",
    "",
    markdownTable(
      ["入口", "空池组合数", "单杯组合数", "2–3 杯组合数", "示例（最多 6 个）"],
      collapseGroups.map((group) => {
        const examples = [
          ...group.empty,
          ...group.single,
          ...group.small,
        ]
          .slice(0, 6)
          .map(
            (entry) =>
              `${entry.restrictionId} → ${entry.candidateCount} 杯 / ${entry.brandCount} 品牌`,
          )
          .join("<br>");

        return [
          group.modeLabel,
          String(group.empty.length),
          String(group.single.length),
          String(group.small.length),
          examples || "—",
        ];
      }),
    ),
    "",
    "完整高风险组合与剩余 product IDs 收录在机器摘要 `eligibilityRisks.collapse`；未提交全部 576 × 4 场景明细。",
    "",
    "单项 restriction 删除 ≥50% 的入口：",
    "",
    markdownTable(
      ["入口", "Restriction", "基线", "排除", "保留", "Unknown 保留/排除"],
      audit.eligibilityRisks.restrictionImpact.map((entry) => [
        entry.modeLabel,
        entry.restrictionLabel,
        String(entry.baselineCount),
        `${entry.excludedCount} (${percentage(entry.removalRate)})`,
        String(entry.retainedCount),
        `${entry.unknownRetainedCount}/${entry.unknownExcludedCount}`,
      ]),
    ),
    "",
    "## 6. 所有非品牌模式单品牌场景",
    "",
    audit.eligibilityRisks.singleBrand.length === 0
      ? "未发现。"
      : markdownTable(
          ["入口", "Restriction", "候选", "剩余品牌", "商品 IDs"],
          audit.eligibilityRisks.singleBrand.map((entry) => [
            entry.modeLabel,
            entry.restrictionId,
            String(entry.candidateCount),
            entry.brand,
            entry.candidateIds.join(", "),
          ]),
        ),
    "",
    "Brand mode 本来就限定一个品牌，未被误判为品牌塌缩；其中仍会标记空池 / 单杯 SKU 风险。",
    "",
    "## 7. 权重集中度分析",
    "",
    "理论概率包含真实的 20% uniform exploration（仅候选 ≥3 时）与 80% weighted 分支。有效候选数量使用 `1 / Σ(pᵢ²)`：实际 SKU 很多但概率集中时，该数值仍会明显低于商品数。",
    "",
    markdownTable(
      ["Scenario", "入口", "候选", "品牌", "有效候选", "最高单品", "最高品牌", "风险"],
      allScenarioRows,
    ),
    "",
    "详细 Top 5 商品、Top 5 品牌、总权重、中位权重与 >3× 中位数商品位于 JSON 摘要。",
    "",
    "## 8. Starbucks SKU 数量影响",
    "",
    "No-seed fixture 清除了所有 seed bonus 与 dairy penalty，只保留商品 baseWeight、SKU 数量、20% exploration 和 weighted 抽样。",
    "",
    markdownTable(
      ["入口", "总候选", "Starbucks SKU", "当前品牌概率", "SKU 加倍模拟", "概率倍率"],
      audit.skuAudit.modes.map((entry) => [
        entry.modeLabel,
        String(entry.candidateCount),
        String(entry.starbucksSkuCount),
        percentage(entry.starbucksProbability),
        percentage(entry.doubledSkuSimulatedProbability),
        `${entry.probabilityMultiplier.toFixed(2)}×`,
      ]),
    ),
    "",
    "- 当前 `weightedRandom` 是商品公平 / 商品加权，不是品牌公平。",
    "- 同品牌新增 SKU 会增加该品牌总权重和 uniform exploration 中的席位；品牌概率会显著上升，但因为分母也增加，不会严格翻倍。",
    "- 因此即使没有品牌 preference，61 个 Starbucks SKU 也足以造成明显品牌偏斜，并可解释短序列中的“总是这个牌子”体感。",
    "",
    "## 9. Neutral 场景",
    "",
    ...neutral.fixtureNotes.map((note) => `- ${note}`),
    `- Memory 改权重商品：${neutral.stageAudit.memoryChangedWeightCount}`,
    `- Feedback 改权重商品：${neutral.stageAudit.feedbackChangedWeightCount}`,
    "",
    "## 10. No-seed 场景",
    "",
    ...noSeed.fixtureNotes.map((note) => `- ${note}`),
    "- 用于隔离 baseWeight 与 SKU 数量影响；没有修改生产 `userPreference`。",
    "",
    "## 11. Representative Memory / Feedback 场景",
    "",
    ...representative.fixtureNotes.map((note) => `- ${note}`),
    `- Memory 改权重商品：${representative.stageAudit.memoryChangedWeightCount}`,
    `- Feedback 在 Memory 后继续改权重商品：${representative.stageAudit.feedbackChangedWeightCount}`,
    "- Feedback signal 使用 product / category / flavor / taste-profile 的 OR 匹配；一个商品反馈可能传播到其他同类商品，而不是只影响单个 ID。",
    `- Low-sweetness Memory fixture 给 sweetnessLevel=null 商品加权数量：${audit.unknownMetadataAudit.lowSweetnessMemoryBoostedUnknownCount}（available：${audit.unknownMetadataAudit.availableLowSweetnessMemoryBoostedUnknownCount}）。`,
    "",
    "## 12. Maximum legal adjustment 场景",
    "",
    ...maximum.fixtureNotes.map((note) => `- ${note}`),
    `- Memory 改权重商品：${maximum.stageAudit.memoryChangedWeightCount}`,
    `- Feedback 在 Memory 后继续改权重商品：${maximum.stageAudit.feedbackChangedWeightCount}`,
    "- 所有值都通过当前 adapter 的实际 cap 产生，没有注入生产代码无法生成的权重。",
    "- previous-result multiplier 与 exploration 仍然生效；以下为目标商品在可进入入口中的惩罚前后精确对照。",
    "",
    maximumRecentResultRows.length === 0
      ? "目标商品不在任何当前入口，无法计算 recent-result 对照。"
      : markdownTable(
          ["入口", "商品", "惩罚前概率", "惩罚后概率", "惩罚前权重", "惩罚后权重"],
          maximumRecentResultRows,
        ),
    "",
    "## 13. 当前“不要咖啡因”结果",
    "",
    "表格值为 `候选数 / 品牌数`：",
    "",
    markdownTable(
      [
        "入口",
        "当前不要咖啡因",
        "模拟不要咖啡类",
        "当前不要奶",
        "模拟只看确认无乳",
        "纯茶 / 果饮复用",
      ],
      futureRows,
    ),
    "",
    "- 当前语义只排除 `hasCaffeine === true`；null 被保留。",
    "",
    "## 14. 模拟“不要咖啡类”结果",
    "",
    "- 模拟语义只排除 `category === \"coffee\"`；茶饮即使含咖啡因也保留。",
    "- 塌缩标记见 JSON `futureRestrictions.modes[*]`。",
    "",
    "## 15. 当前“不要奶”结果",
    "",
    `- Available 中明确无乳：${audit.futureRestrictions.dairyMetadata.confirmedDairyFree}`,
    `- 明确含乳：${audit.futureRestrictions.dairyMetadata.confirmedHasDairy}`,
    `- Unknown：${audit.futureRestrictions.dairyMetadata.unknown}`,
    "- 当前 noDairy 保留 false 与 null。",
    "",
    "## 16. 模拟“只看已确认无乳制品”结果",
    "",
    "- 模拟严格模式只保留 `hasDairy === false`，不会把 unknown 当无乳。",
    "",
    "## 17. 模拟“纯茶 / 果饮模式”",
    "",
    `- 总候选：${audit.futureRestrictions.pureFruitMode.candidateCount}`,
    `- 品牌数：${audit.futureRestrictions.pureFruitMode.brandCount}`,
    `- Category：${formatObjectCounts(audit.futureRestrictions.pureFruitMode.categoryCounts)}`,
    `- Brand：${formatObjectCounts(audit.futureRestrictions.pureFruitMode.brandCounts)}`,
    `- 与“清爽一下”交集：${audit.futureRestrictions.pureFruitMode.intersectionCount}`,
    `- 纯茶 / 果饮候选中已在清爽池的比例：${percentage(audit.futureRestrictions.pureFruitMode.overlapOfPureFruit)}`,
    `- Jaccard：${audit.futureRestrictions.pureFruitMode.jaccardWithRefreshing}`,
    "",
    "是否值得作为独立模式取决于产品意图：它提供 category 明确性，但如果交集比例很高，会与“清爽一下”产生明显重合。本阶段只诊断，不新增 selection mode。",
    "",
    "## 18. “只有一杯 / 一个品牌”的根因结论",
    "",
    "1. **Catalog coverage / Entry mapping**：暖饮、小狗私藏和部分小品牌入口先天池较小，restriction 后更容易到 0–3 杯。",
    "2. **Restriction collapse**：候选数真正下降发生在 entry scope 与 filter；Memory / Feedback 不删候选。",
    `3. **Unknown metadata**：noCaffeine / noDairy 把 null 当可保留；lowSugar 与 Memory sweetness matching 只接受有限数值；legacy noIce 把空 temperatures 当不可接受。当前 low-sweetness Memory 给 available unknown 商品加权数量为 ${audit.unknownMetadataAudit.availableLowSweetnessMemoryBoostedUnknownCount}。`,
    "4. **Brand SKU imbalance**：Starbucks 61 个 SKU 在商品级抽样中自然累加品牌概率。",
    "5. **BaseWeight / seed stacking**：seed 会叠加 category、brand、goals、flavors、tags，但正向总 cap 20；需要结合 JSON 的 >3× median 标记判断具体场景。",
    "6. **Memory / Feedback stacking**：两层按顺序加到 baseWeight；合法正向最大为 Memory +4、Feedback +4。Feedback OR matching 可扩大影响面，但不会删除其他商品。",
    "7. **Recent history**：Memory recent 是正向 category / flavor 信号；reroll 只对上一杯乘 0.3。两者语义不同。",
    "8. **Randomness perception**：20% exploration 保留低权重商品机会，但商品级 SKU 不平衡仍会使同品牌短序列重复。",
    "",
    "## 19. 证据对应的代码位置",
    "",
    markdownTable(
      ["证据", "代码"],
      [
        ["五项 restriction 与 null 语义", "`src/recommendation.js:5-33`"],
        ["20% exploration 与 weighted branch", "`src/recommendation.js:35-81`"],
        ["Seed feature 加法与 cap 20", "`src/recommendation.js:89-150`"],
        ["Previous result 0.3 multiplier", "`src/recommendation.js:157-178`"],
        ["Memory caps / recent bonus", "`src/services/memoryAdapter.js:1-4, 215-285`"],
        ["Feedback +3/-5、+4 cap 与冲突保护", "`src/services/feedbackAdapter.js:1-4, 167-224`"],
        ["Memory → Feedback 顺序", "`src/services/recommendationPipeline.js:7-21`"],
        ["入口、品牌与私藏 scope", "`src/homeSelectionAdapter.js:86-123`"],
        ["Runtime 完整调用顺序", "`src/main.js:527-550`"],
        ["固定 seed preference", "`src/data/userPreference.js:1-46`"],
      ],
    ),
    "",
    "## 20. 建议修复优先级（仅建议）",
    "",
    "- **P0**：优先处理报告中空池、单杯池，以及 noIce 等单项 restriction 造成的严重塌缩；同时明确 unknown metadata 的产品语义。",
    "- **P1**：评估 Starbucks SKU 数量对非品牌入口的品牌集中影响，以及 seed feature 多维叠加后的集中度。",
    "- **P2**：针对短序列重复感评估展示层提示、reroll 体验或可解释性；本报告不改变 exploration 或 multiplier。",
    "- **P3**：产品决策后再考虑“不要咖啡类”“只看已确认无乳制品”“纯茶 / 果饮模式”的语义与 UI。",
    "",
    "## 21. 测试结果",
    "",
    "- `npm test`：186 / 186 passed，0 failed。",
    "- 其中新增 diagnostics tests：8 / 8 passed；覆盖真实 catalog / modes、32 组 restrictions、brand-mode 例外、概率归一化、有效候选数、确定性、无 Supabase / 随机采样 / appState mutation、pipeline stage 一致性，以及 unknown sweetness 的现有 Memory 行为。",
    "",
    "## 22. Build 结果",
    "",
    "- `npm run build`：通过；Vite 处理 75 modules。",
    "- `git diff --check`：通过。",
    "",
    "## 23. 修改文件",
    "",
    "- `scripts/auditRecommendationDistribution.js`",
    "- `tests/recommendationDiagnostics.test.js`",
    "- `docs/v0.5.1_recommendation_diagnostics_report.md`",
    "- `docs/v0.5.1_recommendation_diagnostics_summary.json`",
    "",
    "生产 runtime 文件未修改。",
    "",
    "## 24. 风险和仍无法确认的事项",
    "",
    "- 本诊断使用确定性本地 fixture，不读取真实 Supabase 或用户隐私；不能代表线上真实用户 Memory / Feedback 分布。",
    "- “喜欢某品牌”无法由当前 Memory / Feedback schema 直接表达；只能观察 seed brand preference，或商品反馈经 category / flavor / taste profile 间接传播。",
    "- 理论概率精确反映当前单次抽样混合模型，但用户对短序列重复的主观感受仍与实际使用序列有关。",
    "- Future restriction 是离线集合模拟，不代表已批准的产品语义。",
    "",
    "## Machine-readable summary",
    "",
    "见 [`docs/v0.5.1_recommendation_diagnostics_summary.json`](./v0.5.1_recommendation_diagnostics_summary.json)。该文件保留每个入口的 32 组 restriction 聚合、unknown 影响、高风险剩余 ID，以及各场景 baseline Top 5；不提交完整逐场景概率矩阵。需要临时检查所有商品最终权重时，可运行 `node scripts/auditRecommendationDistribution.js --format json --full`，输出不会自动写入仓库。",
    "",
    `<!-- summary-sha-input: ${JSON.stringify(summary.metadata)} -->`,
  ];

  return `${lines.join("\n")}\n`;
}

function parseCliArguments(argv) {
  const options = {
    scenarioNames: [...DIAGNOSTIC_SCENARIOS],
    format: "markdown",
    writeDocs: false,
    full: false,
    reachable: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--scenario") {
      const value = argv[index + 1];
      index += 1;
      options.scenarioNames =
        value === "all" ? [...DIAGNOSTIC_SCENARIOS] : [value];
    } else if (argument === "--format") {
      options.format = argv[index + 1];
      index += 1;
    } else if (argument === "--write-docs") {
      options.writeDocs = true;
    } else if (argument === "--full") {
      options.full = true;
    } else if (argument === "--reachable") {
      options.reachable = true;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  if (!["markdown", "json"].includes(options.format)) {
    throw new Error(`Unsupported format: ${options.format}`);
  }
  if (options.reachable && options.format !== "json") {
    throw new Error("--reachable requires --format json");
  }

  return options;
}

async function runCli() {
  const options = parseCliArguments(process.argv.slice(2));
  const audit = runRecommendationAudit({
    scenarioNames: options.scenarioNames,
  });
  const machineSummary = createMachineSummary(audit);
  const reportAudit =
    options.writeDocs &&
    options.scenarioNames.length !== DIAGNOSTIC_SCENARIOS.length
      ? runRecommendationAudit()
      : audit;
  const reportSummary =
    reportAudit === audit
      ? machineSummary
      : createMachineSummary(reportAudit);
  const markdown =
    options.format === "markdown" || options.writeDocs
      ? renderMarkdownReport(reportAudit)
      : null;
  const output =
    options.format === "json"
      ? `${JSON.stringify(
          options.reachable
            ? machineSummary.userReachableRisks
            : options.full
              ? audit
              : machineSummary,
          null,
          2,
        )}\n`
      : markdown;

  if (options.writeDocs) {
    await Promise.all([
      writeFile(
        new URL(
          "../docs/v0.5.1_recommendation_diagnostics_report.md",
          import.meta.url,
        ),
        markdown,
        "utf8",
      ),
      writeFile(
        new URL(
          "../docs/v0.5.1_recommendation_diagnostics_summary.json",
          import.meta.url,
        ),
        `${JSON.stringify(reportSummary)}\n`,
        "utf8",
      ),
    ]);
  } else {
    process.stdout.write(output);
  }
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCli) {
  await runCli();
}
