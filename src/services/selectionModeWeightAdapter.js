import { HOME_SELECTION_MODES } from "../homeSelectionAdapter.js";

export const DOG_FAVORITE_NEUTRAL_BASE = 7;
export const STARBUCKS_COMFORT_CONCENTRATION_FACTOR = 0.5;

function getPositiveWeight(product, fallback = 1) {
  return Number.isFinite(product?.baseWeight) && product.baseWeight > 0
    ? product.baseWeight
    : fallback;
}

function getHistoryDelta(adjustedProduct, catalogProduct) {
  const catalogBaseWeight = getPositiveWeight(catalogProduct);
  const adjustedBaseWeight = getPositiveWeight(
    adjustedProduct,
    catalogBaseWeight,
  );

  return {
    catalogBaseWeight,
    historyDelta: adjustedBaseWeight - catalogBaseWeight,
  };
}

export function applySelectionModeWeightCalibration({
  adjustedProducts,
  catalogProducts,
  selectionState,
}) {
  const safeAdjustedProducts = Array.isArray(adjustedProducts)
    ? adjustedProducts
    : [];
  const selectionMode = selectionState?.selectionMode;
  const calibratesDogFavorites =
    selectionMode === HOME_SELECTION_MODES.DEVELOPER_FAVORITES;
  const calibratesStarbucksComfort =
    selectionMode === HOME_SELECTION_MODES.GOAL_COMFORT;

  if (!calibratesDogFavorites && !calibratesStarbucksComfort) {
    return safeAdjustedProducts;
  }

  const catalogById = new Map(
    (Array.isArray(catalogProducts) ? catalogProducts : []).map(
      (product) => [product.id, product],
    ),
  );

  return safeAdjustedProducts.map((product) => {
    const shouldCalibrate =
      calibratesDogFavorites ||
      (calibratesStarbucksComfort && product.brand === "星巴克");

    if (!shouldCalibrate) return product;

    const catalogProduct = catalogById.get(product.id) ?? product;
    const { catalogBaseWeight, historyDelta } = getHistoryDelta(
      product,
      catalogProduct,
    );
    const neutralBaseWeight = calibratesDogFavorites
      ? DOG_FAVORITE_NEUTRAL_BASE
      : catalogBaseWeight *
        STARBUCKS_COMFORT_CONCENTRATION_FACTOR;

    return {
      ...product,
      baseWeight: Math.max(1, neutralBaseWeight + historyDelta),
    };
  });
}
