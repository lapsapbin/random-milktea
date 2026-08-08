import { getKnownSweetnessLevel } from "./productMetadata.js";

const DEFAULT_PREFERENCE_BONUS_CAP = 20;
const DEFAULT_SAME_PRODUCT_MULTIPLIER = 0.3;
const DEFAULT_EXPLORATION_RATE = 0.2;

export function filterProducts(products, goal, restrictions) {
  const {
    noCaffeine = false,
    lowSugar = false,
    noIce = false,
    noDairy = false,
    underThirty = false,
  } = restrictions ?? {};

  return products.filter((product) => {
    if (!product.available) return false;

    const matchesGoal =
      goal === null ||
      goal === undefined ||
      (goal === "cake"
        ? product.category === "cake"
        : product.goals.includes(goal));

    if (!matchesGoal) return false;
    if (noCaffeine && product.hasCaffeine !== false) return false;
    const sweetnessLevel = getKnownSweetnessLevel(product);
    if (
      lowSugar &&
      (sweetnessLevel === null || sweetnessLevel > 2)
    ) {
      return false;
    }
    if (noIce && !product.temperatures.includes("no-ice")) return false;
    if (noDairy && product.hasDairy !== false) return false;
    if (underThirty && product.price > 30) return false;

    return true;
  });
}

export function pickWeightedRandom(
  products,
  previousResultId = null,
  preference = null,
  options = {},
) {
  if (products.length === 0) return null;
  if (products.length === 1) return products[0];

  const random =
    typeof options.random === "function" ? options.random : Math.random;
  const explorationRate = Number.isFinite(options.explorationRate)
    ? Math.min(1, Math.max(0, options.explorationRate))
    : DEFAULT_EXPLORATION_RATE;
  const getRandomFraction = () => {
    const value = random();
    if (!Number.isFinite(value)) return 0;
    return Math.min(1 - Number.EPSILON, Math.max(0, value));
  };

  if (products.length >= 3 && getRandomFraction() < explorationRate) {
    const randomIndex = Math.floor(getRandomFraction() * products.length);
    return products[randomIndex];
  }

  const weightedCandidates = products.map((product) => ({
    product,
    weight: calculateRecommendationScore(product, preference, {
      previousResultId,
      sameProductMultiplier: options.sameProductMultiplier,
    }).finalWeight,
  }));
  const totalWeight = weightedCandidates.reduce(
    (total, candidate) => total + candidate.weight,
    0,
  );

  if (totalWeight === 0) return products[0] ?? null;

  let randomWeight = getRandomFraction() * totalWeight;

  for (const candidate of weightedCandidates) {
    randomWeight -= candidate.weight;
    if (randomWeight < 0) return candidate.product;
  }

  return weightedCandidates.at(-1)?.product ?? null;
}

function getFinitePreferenceValue(preferenceGroup, key) {
  const value = preferenceGroup?.[key];
  return Number.isFinite(value) ? value : 0;
}

export function explainPersonalizedWeight(product, preference) {
  const baseWeight =
    Number.isFinite(product?.baseWeight) && product.baseWeight > 0
      ? product.baseWeight
      : 0;
  const categoryBonus = getFinitePreferenceValue(
    preference?.categoryPreference,
    product?.category,
  );
  const brandBonus = getFinitePreferenceValue(
    preference?.brandPreference,
    product?.brand,
  );
  const goalBonus = (product?.goals ?? []).reduce(
    (total, goal) =>
      total + getFinitePreferenceValue(preference?.goalPreference, goal),
    0,
  );
  const flavorBonus = (product?.flavors ?? []).reduce(
    (total, flavor) =>
      total + getFinitePreferenceValue(preference?.flavorPreference, flavor),
    0,
  );
  const tagBonus = (product?.tags ?? []).reduce(
    (total, tag) =>
      total + getFinitePreferenceValue(preference?.tagPreference, tag),
    0,
  );
  const dairyLevel =
    Number.isInteger(product?.dairyLevel) && product.dairyLevel >= 0
      ? product.dairyLevel
      : 0;
  const dairyPenaltyPerLevel = Number.isFinite(preference?.dairyPenaltyPerLevel)
    ? preference.dairyPenaltyPerLevel
    : 0;
  const dairyPenalty = dairyLevel * dairyPenaltyPerLevel;
  const rawPreferenceBonus =
    categoryBonus +
    brandBonus +
    goalBonus +
    flavorBonus +
    tagBonus;
  const cappedPreferenceBonus = Math.min(
    rawPreferenceBonus,
    DEFAULT_PREFERENCE_BONUS_CAP,
  );
  const rawWeight = baseWeight + cappedPreferenceBonus + dairyPenalty;
  const finalWeight = Number.isFinite(rawWeight) ? Math.max(1, rawWeight) : 1;

  return {
    productId: product?.id ?? null,
    baseWeight,
    rawPreferenceBonus,
    cappedPreferenceBonus,
    categoryBonus,
    brandBonus,
    goalBonus,
    flavorBonus,
    tagBonus,
    dairyPenalty,
    finalWeight,
  };
}

export function calculatePersonalizedWeight(product, preference) {
  return explainPersonalizedWeight(product, preference).finalWeight;
}

export function calculateRecommendationScore(
  product,
  preference,
  context = {},
) {
  const weightExplanation = explainPersonalizedWeight(product, preference);
  const sameProductMultiplier = Number.isFinite(context.sameProductMultiplier)
    ? Math.max(0, context.sameProductMultiplier)
    : DEFAULT_SAME_PRODUCT_MULTIPLIER;
  const diversityMultiplier =
    product?.id === context.previousResultId ? sameProductMultiplier : 1;
  const rawFinalWeight = weightExplanation.finalWeight * diversityMultiplier;
  const finalWeight = Number.isFinite(rawFinalWeight)
    ? Math.max(0.01, rawFinalWeight)
    : 0.01;

  return {
    baseWeight: weightExplanation.baseWeight,
    preferenceWeight: weightExplanation.finalWeight,
    diversityMultiplier,
    finalWeight,
  };
}

const flavorLabels = {
  peach: "桃子",
  lemon: "柠檬",
  orange: "橙子",
  grape: "葡萄",
  mango: "芒果",
  guava: "芭乐",
  watermelon: "西瓜",
  plum: "话梅",
  rose: "玫瑰",
  coconut: "椰子",
  oolong: "乌龙茶",
  jasmine: "茉莉",
  "green-tea": "绿茶",
  "black-tea": "红茶",
  "duck-shit-aroma": "鸭屎香",
  "passion-fruit": "百香果",
  pomegranate: "石榴",
  wampee: "黄皮",
};

const categoryLabels = {
  "fruit-tea": "清爽果茶",
  "pure-tea": "纯茶",
  "dessert-drink": "甜品饮",
  "milk-tea": "奶茶",
  coffee: "咖啡",
  cake: "蛋糕",
};

const categoryReasonTemplates = {
  "fruit-tea": "这杯偏果茶一点",
  "pure-tea": "这杯偏纯茶",
  "dessert-drink": "这杯甜品感会明显一些",
  "milk-tea": "这杯偏奶茶一点",
  coffee: "这杯偏咖啡一点",
  cake: "这份整体偏甜品感",
};

const tagReasonTemplates = {
  fruit: "这杯的果味更亮一点",
  refreshing: "这杯走清爽方向",
  "tea-forward": "这杯的茶感更明显",
  light: "整体会轻盈一点",
  citrus: "柑橘酸香会更明显一点",
  peach: "桃子风味会更靠前",
};

const tagPenaltyLabels = {
  creamy: "口感偏奶油感",
  "heavy-milk": "奶感比较明显",
  "rich-dairy": "乳制品风味偏浓郁",
};

export function explainRecommendation(product, preference, context = {}) {
  const reasons = [];
  const matchedFeatures = [];
  const penalties = [];
  const addUnique = (items, value) => {
    if (value && !items.includes(value)) items.push(value);
  };

  if (context.rollCount > 0) {
    reasons.push("换个口味看看");
  }

  for (const flavor of product?.flavors ?? []) {
    const score = getFinitePreferenceValue(
      preference?.flavorPreference,
      flavor,
    );
    if (score > 0) {
      reasons.push(`这杯带一点${flavorLabels[flavor] ?? flavor}味`);
      addUnique(matchedFeatures, flavor);
    } else if (score < 0) {
      penalties.push(`${flavorLabels[flavor] ?? flavor}味不是你的优先偏好`);
    }
  }

  const categoryScore = getFinitePreferenceValue(
    preference?.categoryPreference,
    product?.category,
  );
  if (categoryScore > 0) {
    reasons.push(
      categoryReasonTemplates[product.category] ?? "这杯整体方向很明确",
    );
    addUnique(matchedFeatures, product.category);
  } else if (categoryScore < 0) {
    penalties.push(
      `${categoryLabels[product.category] ?? product.category}不是你的优先分类`,
    );
  }

  for (const tag of product?.tags ?? []) {
    const score = getFinitePreferenceValue(preference?.tagPreference, tag);
    if (score > 0) {
      const reason = tagReasonTemplates[tag];
      if (reason) addUnique(reasons, reason);
      addUnique(matchedFeatures, tag);
    } else if (score < 0) {
      penalties.push(tagPenaltyLabels[tag] ?? `${tag}会降低推荐优先级`);
    }
  }

  const brandScore = getFinitePreferenceValue(
    preference?.brandPreference,
    product?.brand,
  );
  if (brandScore > 0) {
    addUnique(matchedFeatures, product.brand);
  } else if (brandScore < 0) {
    penalties.push(`${product.brand}不是你的优先品牌`);
  }

  const dairyPenalty =
    (Number.isInteger(product?.dairyLevel) ? product.dairyLevel : 0) *
    (Number.isFinite(preference?.dairyPenaltyPerLevel)
      ? preference.dairyPenaltyPerLevel
      : 0);
  if (dairyPenalty < 0) {
    penalties.push(`奶感等级为 ${product.dairyLevel}，已降低推荐优先级`);
  }

  return {
    product,
    reasons,
    matchedFeatures,
    penalties: penalties.length > 0 ? penalties : ["none"],
  };
}

export function rankRecommendationCandidates(
  products,
  preference,
  context = {},
) {
  return products
    .map((product) => {
      const score = calculateRecommendationScore(product, preference, context);
      const explanation = explainRecommendation(product, preference, context);

      return {
        productId: product?.id ?? null,
        productName: product?.name ?? "",
        brand: product?.brand ?? "",
        finalWeight: score.finalWeight,
        matchedFeatures: explanation.matchedFeatures,
      };
    })
    .sort((left, right) => right.finalWeight - left.finalWeight)
    .slice(0, 10);
}

export function getRecommendationReason(product, goal) {
  if (!product) return "";

  const reasonGoal = goal === "cake" ? "dessert" : goal;

  return (
    product.recommendationReasons?.[reasonGoal] ??
    product.recommendationReasons?.default ??
    product.description
  );
}
