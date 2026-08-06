import { getKnownSweetnessLevel } from "../productMetadata.js";

const MAX_EXPLICIT_BONUS = 3;
const MAX_RECENT_BONUS = 1;
const MAX_TOTAL_BONUS = 4;
const MAX_DISLIKE_PENALTY = -4;

const categoryLabels = {
  "milk-tea": "奶茶",
  "fruit-tea": "果茶",
  coffee: "咖啡",
  "pure-tea": "纯茶",
  "dessert-drink": "甜品饮",
  cake: "蛋糕",
};

const tasteProfileLabels = {
  refreshing: "清爽",
  sweet: "甜甜",
  rich: "浓郁",
};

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
  "passion-fruit": "百香果",
  pomegranate: "石榴",
  wampee: "黄皮",
};

function toStringSet(values) {
  return new Set(
    (Array.isArray(values) ? values : []).filter(
      (value) => typeof value === "string",
    ),
  );
}

function incrementCount(counts, key) {
  if (!key) return;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function addUnique(items, value) {
  if (value && !items.includes(value)) items.push(value);
}

function matchesTasteProfile(product, profile) {
  const searchableFeatures = new Set([
    ...(product.goals ?? []),
    ...(product.tags ?? []),
    ...(product.vibe ?? []),
  ]);

  if (profile === "refreshing") {
    return searchableFeatures.has("refreshing");
  }

  if (profile === "sweet") {
    const sweetnessLevel = getKnownSweetnessLevel(product);
    return (
      searchableFeatures.has("sweet") ||
      searchableFeatures.has("dessert") ||
      (sweetnessLevel !== null && sweetnessLevel >= 3)
    );
  }

  if (profile === "rich") {
    return (
      searchableFeatures.has("creamy") ||
      searchableFeatures.has("heavy-milk") ||
      searchableFeatures.has("rich-dairy") ||
      product.dairyLevel >= 3
    );
  }

  return false;
}

function matchesSweetness(product, preferredSweetness) {
  const sweetnessLevel = getKnownSweetnessLevel(product);
  if (sweetnessLevel === null) return false;

  if (preferredSweetness === "low") return sweetnessLevel <= 2;
  if (preferredSweetness === "normal") {
    return sweetnessLevel >= 2 && sweetnessLevel <= 3;
  }
  if (preferredSweetness === "sweet") return sweetnessLevel >= 4;
  return false;
}

function matchesTemperature(product, preferredTemperature) {
  if (preferredTemperature === "ice") {
    return product.temperatures?.includes("iced") ?? false;
  }
  if (preferredTemperature === "hot") {
    return product.temperatures?.includes("hot") ?? false;
  }
  return false;
}

export function createMemoryModifiers(userMemory, products) {
  const preferences = userMemory?.preferences ?? null;
  const recentSelections = Array.isArray(userMemory?.recentSelections)
    ? userMemory.recentSelections
    : [];

  if (!preferences && recentSelections.length === 0) return null;

  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );
  const recentCategoryCounts = new Map();
  const recentFlavorCounts = new Map();

  for (const selection of recentSelections) {
    const selectedProduct = productsById.get(selection?.product_id);
    if (!selectedProduct) continue;

    incrementCount(recentCategoryCounts, selectedProduct.category);
    for (const flavor of selectedProduct.flavors ?? []) {
      incrementCount(recentFlavorCounts, flavor);
    }
  }

  return {
    preferredCategories: toStringSet(
      preferences?.preferred_categories,
    ),
    preferredTasteProfiles: toStringSet(
      preferences?.preferred_taste_profiles,
    ),
    preferredFlavors: toStringSet(preferences?.preferred_flavors),
    dislikedFlavors: toStringSet(preferences?.disliked_flavors),
    preferredSweetnessLevel:
      preferences?.preferred_sweetness_level ?? "any",
    preferredTemperature:
      preferences?.preferred_temperature ?? "any",
    recentCategoryCounts,
    recentFlavorCounts,
  };
}

function calculateMemoryInfluence(product, modifiers) {
  const reasons = [];
  const matchedFeatures = [];
  const penalties = [];
  let explicitBonus = 0;

  if (modifiers.preferredCategories.has(product.category)) {
    explicitBonus += 1.5;
    addUnique(matchedFeatures, product.category);
    reasons.push(
      `记得你想多看看${categoryLabels[product.category] ?? product.category}`,
    );
  }

  for (const profile of modifiers.preferredTasteProfiles) {
    if (!matchesTasteProfile(product, profile)) continue;

    explicitBonus += 0.75;
    addUnique(matchedFeatures, profile);
    reasons.push(
      `${tasteProfileLabels[profile] ?? profile}口感是你记下过的`,
    );
  }

  for (const flavor of product.flavors ?? []) {
    if (!modifiers.preferredFlavors.has(flavor)) continue;

    explicitBonus += 1;
    addUnique(matchedFeatures, flavor);
    reasons.push(`${flavorLabels[flavor] ?? flavor}味也在你的小记录里`);
  }

  if (
    matchesSweetness(
      product,
      modifiers.preferredSweetnessLevel,
    )
  ) {
    explicitBonus += 0.5;
    addUnique(
      matchedFeatures,
      `sweetness:${modifiers.preferredSweetnessLevel}`,
    );
  }

  if (
    matchesTemperature(product, modifiers.preferredTemperature)
  ) {
    explicitBonus += 0.5;
    addUnique(
      matchedFeatures,
      `temperature:${modifiers.preferredTemperature}`,
    );
  }

  const dislikedMatches = (product.flavors ?? []).filter((flavor) =>
    modifiers.dislikedFlavors.has(flavor),
  );
  const dislikePenalty = Math.max(
    MAX_DISLIKE_PENALTY,
    dislikedMatches.length * -2,
  );

  for (const flavor of dislikedMatches) {
    penalties.push(
      `你不太喜欢${flavorLabels[flavor] ?? flavor}味，已降低优先级`,
    );
  }

  const recentCategoryCount =
    modifiers.recentCategoryCounts.get(product.category) ?? 0;
  const recentCategoryBonus = Math.min(0.75, recentCategoryCount * 0.25);
  const recentFlavorBonus = Math.min(
    0.5,
    (product.flavors ?? []).reduce(
      (total, flavor) =>
        total + (modifiers.recentFlavorCounts.get(flavor) ?? 0) * 0.1,
      0,
    ),
  );
  const recentBonus = Math.min(
    MAX_RECENT_BONUS,
    recentCategoryBonus + recentFlavorBonus,
  );

  if (recentCategoryBonus > 0) {
    reasons.push(
      `最近刚选过${categoryLabels[product.category] ?? product.category}`,
    );
    addUnique(matchedFeatures, `recent:${product.category}`);
  }

  const cappedExplicitBonus = Math.min(
    MAX_EXPLICIT_BONUS,
    explicitBonus,
  );
  const positiveBonus = Math.min(
    MAX_TOTAL_BONUS,
    cappedExplicitBonus + recentBonus,
  );
  const totalAdjustment = positiveBonus + dislikePenalty;

  return {
    explicitBonus: cappedExplicitBonus,
    recentBonus,
    dislikePenalty,
    totalAdjustment,
    reasons,
    matchedFeatures,
    penalties: penalties.length > 0 ? penalties : ["none"],
  };
}

export function adjustProductsWithMemory(userMemory, products) {
  const modifiers = createMemoryModifiers(userMemory, products);
  if (!modifiers) return products;

  return products.map((product) => {
    const memoryInfluence = calculateMemoryInfluence(
      product,
      modifiers,
    );
    const originalWeight =
      Number.isFinite(product.baseWeight) && product.baseWeight > 0
        ? product.baseWeight
        : 1;
    const adjustedWeight = Math.max(
      1,
      originalWeight + memoryInfluence.totalAdjustment,
    );

    return {
      ...product,
      baseWeight: adjustedWeight,
      memoryInfluence: {
        ...memoryInfluence,
        originalWeight,
        adjustedWeight,
      },
    };
  });
}
