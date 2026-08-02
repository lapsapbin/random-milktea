import { getKnownSweetnessLevel } from "./productMetadata.js";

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

const sweetnessLabels = {
  low: "少糖",
  normal: "正常",
  sweet: "甜",
  any: "无所谓",
};

const temperatureLabels = {
  ice: "冰",
  hot: "热",
  any: "无所谓",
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

function formatList(values, labels) {
  const normalized = Array.isArray(values) ? values : [];
  if (normalized.length === 0) return "未设置";

  return normalized
    .map((value) => labels[value] ?? value)
    .join("、");
}

function getMostFrequent(counts) {
  return [...counts.entries()].sort((left, right) => {
    if (right[1] !== left[1]) return right[1] - left[1];
    return left[0].localeCompare(right[0]);
  })[0] ?? null;
}

function increment(counts, key) {
  if (!key) return;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function getSortedCounts(counts) {
  return [...counts.entries()].sort((left, right) => {
    if (right[1] !== left[1]) return right[1] - left[1];
    return left[0].localeCompare(right[0]);
  });
}

function getOrderText(selection) {
  return (
    selection.order_details?.default_order ??
    selection.order_details?.defaultOrder ??
    ""
  );
}

function getTemperatureSignal(selection, product) {
  const orderText = getOrderText(selection);

  if (/热|温/.test(orderText)) return "hot";
  if (/冰/.test(orderText)) return "ice";
  if (
    product?.temperatures?.includes("iced") &&
    !product?.temperatures?.includes("hot")
  ) {
    return "ice";
  }
  if (
    product?.temperatures?.includes("hot") &&
    !product?.temperatures?.includes("iced")
  ) {
    return "hot";
  }

  return null;
}

function getSweetnessSignal(selection, product) {
  const orderText = getOrderText(selection);

  if (/无糖|不另外加糖|微糖|三分糖|少糖/.test(orderText)) {
    return "low";
  }
  if (/正常糖|标准糖|全糖/.test(orderText)) return "normal";
  const sweetnessLevel = getKnownSweetnessLevel(product);
  if (sweetnessLevel !== null && sweetnessLevel <= 2) return "low";
  if (sweetnessLevel !== null) return "normal";

  return null;
}

export function formatSelectionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "时间未知";

  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function buildPreferenceItems(preferences) {
  if (!preferences) return [];

  return [
    {
      key: "categories",
      icon: "🧋",
      label: "喜欢",
      value: formatList(
        preferences.preferred_categories,
        categoryLabels,
      ),
    },
    {
      key: "taste-profiles",
      icon: "🍋",
      label: "风格",
      value: formatList(
        preferences.preferred_taste_profiles,
        tasteProfileLabels,
      ),
    },
    {
      key: "sweetness",
      icon: "🍬",
      label: "糖度",
      value:
        sweetnessLabels[preferences.preferred_sweetness_level] ??
        "未设置",
    },
    {
      key: "temperature",
      icon: "❄️",
      label: "温度",
      value:
        temperatureLabels[preferences.preferred_temperature] ??
        "未设置",
    },
  ];
}

export function buildRecentSelectionItems(
  recentSelections,
  products,
  limit = 10,
) {
  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );

  return (Array.isArray(recentSelections) ? recentSelections : [])
    .slice(0, limit)
    .map((selection) => {
      const product = productsById.get(selection.product_id);

      return {
        id: selection.id ?? selection.product_id,
        productId: selection.product_id,
        name: selection.product_name ?? product?.name ?? "未知饮品",
        brand: selection.brand ?? product?.brand ?? "品牌未记录",
        time: formatSelectionDate(selection.created_at),
      };
    });
}

export function summarizeMemoryTrends(recentSelections, products) {
  const selections = Array.isArray(recentSelections)
    ? recentSelections.slice(0, 10)
    : [];
  if (selections.length === 0) return [];

  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );
  const categoryCounts = new Map();
  const flavorCounts = new Map();
  const temperatureCounts = new Map();
  const sweetnessCounts = new Map();

  for (const selection of selections) {
    const product = productsById.get(selection.product_id);
    increment(categoryCounts, product?.category);

    for (const flavor of product?.flavors ?? []) {
      increment(flavorCounts, flavor);
    }

    increment(
      temperatureCounts,
      getTemperatureSignal(selection, product),
    );
    increment(
      sweetnessCounts,
      getSweetnessSignal(selection, product),
    );
  }

  const trends = [];
  const sortedCategories = getSortedCounts(categoryCounts);
  const topCategory = sortedCategories[0] ?? null;
  const secondCategoryCount = sortedCategories[1]?.[1] ?? 0;
  const topFlavor = getMostFrequent(flavorCounts);
  const topTemperature = getMostFrequent(temperatureCounts);
  const topSweetness = getMostFrequent(sweetnessCounts);

  if (
    topCategory?.[1] >= 2 &&
    topCategory[1] > secondCategoryCount
  ) {
    trends.push(
      `最近更常选择${categoryLabels[topCategory[0]] ?? topCategory[0]}（${topCategory[1]} 次）`,
    );
  }

  if (topFlavor?.[1] >= 2) {
    trends.push(
      `${flavorLabels[topFlavor[0]] ?? topFlavor[0]}是最近出现最多的风味（${topFlavor[1]} 次）`,
    );
  }

  if (topTemperature?.[1] >= 2) {
    trends.push(
      `最近更常选择${temperatureLabels[topTemperature[0]] ?? topTemperature[0]}饮（${topTemperature[1]} 次）`,
    );
  }

  if (topSweetness?.[1] >= 2) {
    trends.push(
      `最近更常选择${sweetnessLabels[topSweetness[0]] ?? topSweetness[0]}（${topSweetness[1]} 次）`,
    );
  }

  return trends;
}

export function summarizeFeedbackPatterns(feedbackHistory) {
  const likedCategoryCounts = new Map();
  const likedFlavorCounts = new Map();
  const dislikedCategoryCounts = new Map();
  const dislikedFlavorCounts = new Map();

  for (const feedback of Array.isArray(feedbackHistory)
    ? feedbackHistory
    : []) {
    const isLiked = feedback?.sentiment === "liked";
    const isDisliked = feedback?.sentiment === "disliked";
    if (!isLiked && !isDisliked) continue;

    const categoryCounts = isLiked
      ? likedCategoryCounts
      : dislikedCategoryCounts;
    const flavorCounts = isLiked
      ? likedFlavorCounts
      : dislikedFlavorCounts;
    increment(categoryCounts, feedback.category);
    for (const flavor of feedback.flavors ?? []) {
      increment(flavorCounts, flavor);
    }
  }

  const likedCategories = getSortedCounts(likedCategoryCounts);
  const likedFlavors = getSortedCounts(likedFlavorCounts);
  const dislikedCategories = getSortedCounts(dislikedCategoryCounts);
  const dislikedFlavors = getSortedCounts(dislikedFlavorCounts);

  return {
    likedCategories: likedCategories.map(([value]) => value),
    likedFlavors: likedFlavors.map(([value]) => value),
    dislikedCategories: dislikedCategories.map(([value]) => value),
    dislikedFlavors: dislikedFlavors.map(([value]) => value),
    counts: {
      likedCategories,
      likedFlavors,
      dislikedCategories,
      dislikedFlavors,
    },
  };
}

function buildFeedbackPatternItems(patterns, sentiment) {
  const categoryEntries =
    sentiment === "liked"
      ? patterns.counts.likedCategories
      : patterns.counts.dislikedCategories;
  const flavorEntries =
    sentiment === "liked"
      ? patterns.counts.likedFlavors
      : patterns.counts.dislikedFlavors;

  return [
    ...categoryEntries.slice(0, 2).map(([value, count]) => ({
      key: `category:${value}`,
      icon: sentiment === "liked" ? "🧋" : "↘️",
      label: categoryLabels[value] ?? value,
      count,
    })),
    ...flavorEntries.slice(0, 2).map(([value, count]) => ({
      key: `flavor:${value}`,
      icon: sentiment === "liked" ? "🍋" : "↘️",
      label: `${flavorLabels[value] ?? value}风味`,
      count,
    })),
  ];
}

export function buildPersonalMemoryViewModel({
  preferences,
  recentSelections,
  feedbackHistory = [],
  products,
}) {
  const preferenceItems = buildPreferenceItems(preferences);
  const historyItems = buildRecentSelectionItems(
    recentSelections,
    products,
  );
  const trends = summarizeMemoryTrends(recentSelections, products);
  const feedbackPatterns =
    summarizeFeedbackPatterns(feedbackHistory);
  const likedPatterns = buildFeedbackPatternItems(
    feedbackPatterns,
    "liked",
  );
  const dislikedPatterns = buildFeedbackPatternItems(
    feedbackPatterns,
    "disliked",
  );
  const selectionCount = Math.min(
    Array.isArray(recentSelections) ? recentSelections.length : 0,
    10,
  );
  const feedbackCount = Array.isArray(feedbackHistory)
    ? feedbackHistory.length
    : 0;
  const behaviorSummary =
    selectionCount > 0
      ? `基于最近 ${selectionCount} 次选择${feedbackCount > 0 ? `和 ${feedbackCount} 次反馈` : ""}`
      : "";

  return {
    preferences: preferenceItems,
    likedPatterns,
    dislikedPatterns,
    recentTrends: trends,
    history: historyItems,
    behaviorSummary,
    hasPreferences: preferenceItems.length > 0,
    preferenceItems,
    hasFeedbackPatterns:
      likedPatterns.length > 0 || dislikedPatterns.length > 0,
    hasHistory: historyItems.length > 0,
    historyItems,
    hasTrends: trends.length > 0,
    trends,
  };
}
