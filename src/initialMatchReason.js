import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
} from "./homeSelectionAdapter.js";

const developerFavoriteIds = new Set(DEVELOPER_FAVORITE_IDS);

const flavorLabels = Object.freeze({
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
});

const fruitFlavorKeys = new Set(Object.keys(flavorLabels));

function getCategoryObservation(product) {
  const evidence = [`category:${product?.category ?? "unknown"}`];
  switch (product?.category) {
    case "fruit-tea":
      return { text: "这杯偏果茶一点", evidence };
    case "pure-tea":
      return { text: "这杯偏纯茶", evidence };
    case "dessert-drink":
      return { text: "这杯甜品感会明显一些", evidence };
    case "milk-tea":
      return { text: "这杯偏奶茶一点", evidence };
    case "coffee":
      return { text: "这杯偏咖啡一点", evidence };
    default:
      return { text: "这杯也在这个方向里", evidence };
  }
}

function getEnergyObservation(product) {
  if (product?.category === "coffee") {
    return {
      text: "这杯咖啡感会更明显",
      evidence: ["category:coffee"],
    };
  }
  if (
    product?.category === "pure-tea" ||
    product?.tags?.includes("tea-forward")
  ) {
    return {
      text: "这杯茶感会更明显",
      evidence:
        product.category === "pure-tea"
          ? ["category:pure-tea"]
          : ["tag:tea-forward"],
    };
  }
  return getCategoryObservation(product);
}

function getRefreshingObservation(product) {
  const flavor = product?.flavors?.find((value) =>
    fruitFlavorKeys.has(value),
  );
  const label = flavorLabels[flavor];
  if (label) {
    return {
      text:
        flavor === "lemon"
          ? `这杯${label}酸香会更明显`
          : `这杯${label}果味会更明显`,
      evidence: [`flavor:${flavor}`],
    };
  }
  if (
    product?.category === "dessert-drink" &&
    product?.tags?.includes("light")
  ) {
    return { text: "这杯整体会轻一些", evidence: ["tag:light"] };
  }
  return getCategoryObservation(product);
}

function getComfortObservation(product) {
  if (product?.tags?.includes("sweet")) {
    return { text: "这杯甜味会更明显", evidence: ["tag:sweet"] };
  }
  if (
    product?.category === "coffee" &&
    product?.tags?.some((tag) =>
      ["creamy", "heavy-milk", "rich-dairy"].includes(tag),
    )
  ) {
    const dairyTag = product.tags.find((tag) =>
      ["creamy", "heavy-milk", "rich-dairy"].includes(tag),
    );
    return {
      text: "这杯咖啡感和奶香都在",
      evidence: ["category:coffee", `tag:${dairyTag}`],
    };
  }
  return getCategoryObservation(product);
}

function createEvidence(kind, intent, observation, causalEvidence) {
  return Object.freeze({
    kind,
    intent,
    observation: observation.text,
    causalEvidence: Object.freeze([...causalEvidence]),
    observationEvidence: Object.freeze([...observation.evidence]),
    reason: `${intent}，${observation.text}`,
  });
}

export function getInitialMatchEvidence(product, context = {}) {
  const selectionMode = context.selectionMode;
  const selectedGoal = context.selectedGoal ?? null;

  if (
    selectionMode === HOME_SELECTION_MODES.GOAL_ENERGY &&
    selectedGoal === "energy" &&
    product?.goals?.includes("energy")
  ) {
    return createEvidence(
      "goal",
      "想找点精神的",
      getEnergyObservation(product),
      ["goal:energy"],
    );
  }

  if (
    selectionMode === HOME_SELECTION_MODES.GOAL_COMFORT &&
    selectedGoal === "comfort" &&
    product?.goals?.includes("comfort")
  ) {
    return createEvidence(
      "goal",
      "想给自己一点甜",
      getComfortObservation(product),
      ["goal:comfort"],
    );
  }

  if (
    selectionMode === HOME_SELECTION_MODES.GOAL_REFRESHING &&
    selectedGoal === "refreshing" &&
    product?.goals?.includes("refreshing")
  ) {
    return createEvidence(
      "goal",
      "想清爽一点的",
      getRefreshingObservation(product),
      ["goal:refreshing"],
    );
  }

  if (
    selectionMode === HOME_SELECTION_MODES.HOT &&
    product?.temperatures?.includes("hot")
  ) {
    return createEvidence(
      "temperature",
      "想喝热一点的",
      { text: "这杯可以做热饮", evidence: ["temperature:hot"] },
      ["temperature:hot"],
    );
  }

  if (
    selectionMode === HOME_SELECTION_MODES.BRAND &&
    typeof context.selectedBrand === "string" &&
    context.selectedBrand.length > 0 &&
    product?.brand === context.selectedBrand
  ) {
    return createEvidence(
      "brand",
      `想喝${context.selectedBrand}的话`,
      getCategoryObservation(product),
      [`brand:${context.selectedBrand}`],
    );
  }

  if (
    selectionMode === HOME_SELECTION_MODES.DEVELOPER_FAVORITES &&
    developerFavoriteIds.has(product?.id)
  ) {
    return createEvidence(
      "developer-favorite",
      "想看看小狗私藏的",
      getCategoryObservation(product),
      [`developer-favorite:${product.id}`],
    );
  }

  return null;
}

export function getInitialMatchReason(product, context = {}) {
  return getInitialMatchEvidence(product, context)?.reason ?? "";
}
