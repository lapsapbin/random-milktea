export const HOME_SELECTION_MODES = Object.freeze({
  GOAL_ENERGY: "goal-energy",
  GOAL_COMFORT: "goal-comfort",
  GOAL_REFRESHING: "goal-refreshing",
  HOT: "hot",
  BRAND: "brand",
  DEVELOPER_FAVORITES: "developer-favorites",
  SURPRISE: "surprise",
});

export const LEGACY_GOAL_CAKE_SELECTION_MODE = "goal-cake";

const goalBySelectionMode = Object.freeze({
  [HOME_SELECTION_MODES.GOAL_ENERGY]: "energy",
  [HOME_SELECTION_MODES.GOAL_COMFORT]: "comfort",
  [HOME_SELECTION_MODES.GOAL_REFRESHING]: "refreshing",
});

export const DEVELOPER_FAVORITE_IDS = Object.freeze([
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
]);

const developerFavoriteIds = new Set(DEVELOPER_FAVORITE_IDS);

export function getHomeSelectionState(selectionMode, context = {}) {
  const compatibleSelectionMode =
    selectionMode === LEGACY_GOAL_CAKE_SELECTION_MODE
      ? HOME_SELECTION_MODES.GOAL_COMFORT
      : selectionMode;
  const selectedGoal = goalBySelectionMode[compatibleSelectionMode] ?? null;

  if (selectedGoal) {
    return {
      selectionMode: compatibleSelectionMode,
      selectedGoal,
      selectedBrand: null,
      nextPage: "restrictions",
    };
  }

  if (selectionMode === HOME_SELECTION_MODES.BRAND) {
    const selectedBrand =
      typeof context.selectedBrand === "string" &&
      context.selectedBrand.trim()
        ? context.selectedBrand.trim()
        : null;

    return {
      selectionMode,
      selectedGoal: null,
      selectedBrand,
      nextPage: selectedBrand ? "result" : "brand",
    };
  }

  if (
    selectionMode === HOME_SELECTION_MODES.HOT ||
    selectionMode === HOME_SELECTION_MODES.DEVELOPER_FAVORITES
  ) {
    return {
      selectionMode,
      selectedGoal: null,
      selectedBrand: null,
      nextPage: "result",
    };
  }

  return {
    selectionMode: HOME_SELECTION_MODES.SURPRISE,
    selectedGoal: null,
    selectedBrand: null,
    nextPage: "result",
  };
}

export function scopeProductsForHomeSelection(products, selectionState) {
  if (!Array.isArray(products)) return [];

  if (selectionState?.selectionMode === HOME_SELECTION_MODES.HOT) {
    return products.filter((product) =>
      product.temperatures?.includes("hot"),
    );
  }

  if (
    selectionState?.selectionMode === HOME_SELECTION_MODES.BRAND &&
    selectionState.selectedBrand
  ) {
    return products.filter(
      (product) => product.brand === selectionState.selectedBrand,
    );
  }

  if (
    selectionState?.selectionMode ===
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES
  ) {
    return products.filter((product) =>
      developerFavoriteIds.has(product.id),
    );
  }

  return products;
}

export function getAvailableBrands(products) {
  return [
    ...new Set(
      (Array.isArray(products) ? products : [])
        .filter((product) => product.available && product.brand)
        .map((product) => product.brand),
    ),
  ].sort((left, right) => left.localeCompare(right, "zh-CN"));
}
