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
    ? recentSelections
    : [];
  if (selections.length === 0) return [];

  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );
  const categoryCounts = new Map();
  let refreshingCount = 0;
  let lowSugarCount = 0;

  for (const selection of selections) {
    const product = productsById.get(selection.product_id);
    increment(categoryCounts, product?.category);

    const isRefreshing =
      selection.selected_goal === "refreshing" ||
      product?.goals?.includes("refreshing") ||
      product?.tags?.includes("refreshing");
    if (isRefreshing) refreshingCount += 1;

    const orderText =
      selection.order_details?.default_order ??
      selection.order_details?.defaultOrder ??
      "";
    if (/少糖|三分糖|微糖|不另外加糖/.test(orderText)) {
      lowSugarCount += 1;
    }
  }

  const trends = [];
  const topCategory = getMostFrequent(categoryCounts);

  if (topCategory?.[1] >= 2) {
    trends.push(
      `最近更常选择${categoryLabels[topCategory[0]] ?? topCategory[0]}`,
    );
  }
  if (refreshingCount >= 2) {
    trends.push("最近偏好清爽口味");
  }
  if (lowSugarCount >= 2) {
    trends.push("最近多次选择少糖饮品");
  }

  return trends;
}

export function buildPersonalMemoryViewModel({
  preferences,
  recentSelections,
  products,
}) {
  const preferenceItems = buildPreferenceItems(preferences);
  const historyItems = buildRecentSelectionItems(
    recentSelections,
    products,
  );
  const trends = summarizeMemoryTrends(recentSelections, products);

  return {
    hasPreferences: preferenceItems.length > 0,
    preferenceItems,
    hasHistory: historyItems.length > 0,
    historyItems,
    hasTrends: trends.length > 0,
    trends,
  };
}

