import { getKnownSweetnessLevel } from "../productMetadata.js";

const LIKED_BONUS = 3;
const DISLIKED_PENALTY = -5;
const MAX_FEEDBACK_BONUS = 4;
const MIN_PRODUCT_WEIGHT = 1;
const TASTE_PROFILES = new Set(["refreshing", "sweet", "rich"]);

function toUniqueStrings(values) {
  return [
    ...new Set(
      (Array.isArray(values) ? values : []).filter(
        (value) => typeof value === "string" && value.length > 0,
      ),
    ),
  ];
}

function getProductSnapshot(feedback) {
  const selection = feedback?.selection ?? feedback?.selections ?? null;
  const product =
    feedback?.product ??
    selection?.product ??
    selection?.products ??
    null;

  return product ?? selection ?? feedback ?? {};
}

function getProductId(feedback, snapshot) {
  return (
    snapshot?.product_id ??
    snapshot?.productId ??
    snapshot?.id ??
    feedback?.product_id ??
    feedback?.productId ??
    null
  );
}

function getTasteProfiles(product) {
  const directProfiles = [
    ...(product?.tasteProfiles ?? []),
    ...(product?.taste_profiles ?? []),
  ];
  const searchableFeatures = [
    ...directProfiles,
    ...(product?.goals ?? []),
    ...(product?.tags ?? []),
    ...(product?.vibe ?? []),
  ];
  const profiles = new Set(
    searchableFeatures.filter((feature) => TASTE_PROFILES.has(feature)),
  );
  const sweetnessLevel = getKnownSweetnessLevel(product);

  if (
    searchableFeatures.includes("dessert") ||
    (sweetnessLevel !== null && sweetnessLevel >= 3)
  ) {
    profiles.add("sweet");
  }

  if (
    searchableFeatures.includes("creamy") ||
    searchableFeatures.includes("heavy-milk") ||
    searchableFeatures.includes("rich-dairy") ||
    product?.dairyLevel >= 3
  ) {
    profiles.add("rich");
  }

  return [...profiles];
}

function createSignal(feedback) {
  const snapshot = getProductSnapshot(feedback);
  const signal = {
    selectionId:
      feedback?.selection_id ?? feedback?.selectionId ?? null,
    productId: getProductId(feedback, snapshot),
    category: snapshot?.category ?? feedback?.category ?? null,
    flavors: toUniqueStrings(
      snapshot?.flavors ?? feedback?.flavors,
    ),
    tasteProfiles: getTasteProfiles(snapshot),
  };
  const hasRecommendationFeature =
    signal.productId ||
    signal.category ||
    signal.flavors.length > 0 ||
    signal.tasteProfiles.length > 0;

  return hasRecommendationFeature ? signal : null;
}

function hasAnySignal(feedbackProfile) {
  return (
    feedbackProfile.likedSignals.length > 0 ||
    feedbackProfile.dislikedSignals.length > 0
  );
}

function matchesSignal(product, signal) {
  if (signal.productId && signal.productId === product.id) return true;

  if (signal.category && signal.category === product.category) {
    return true;
  }

  const productFlavors = new Set(product.flavors ?? []);
  if (signal.flavors.some((flavor) => productFlavors.has(flavor))) {
    return true;
  }

  const productTasteProfiles = new Set(getTasteProfiles(product));
  return signal.tasteProfiles.some((profile) =>
    productTasteProfiles.has(profile),
  );
}

function countMatches(product, signals) {
  return signals.reduce(
    (total, signal) => total + Number(matchesSignal(product, signal)),
    0,
  );
}

function normalizeFeedbackProfile(feedbackProfile) {
  return {
    likedSignals: Array.isArray(feedbackProfile?.likedSignals)
      ? feedbackProfile.likedSignals
      : [],
    dislikedSignals: Array.isArray(feedbackProfile?.dislikedSignals)
      ? feedbackProfile.dislikedSignals
      : [],
  };
}

export function buildFeedbackProfile(feedbackHistory) {
  const profile = {
    likedSignals: [],
    dislikedSignals: [],
  };
  const seenSelections = new Set();

  for (const feedback of Array.isArray(feedbackHistory)
    ? feedbackHistory
    : []) {
    if (!["liked", "disliked"].includes(feedback?.sentiment)) continue;

    const selectionId =
      feedback.selection_id ?? feedback.selectionId ?? null;
    if (selectionId && seenSelections.has(selectionId)) continue;

    const signal = createSignal(feedback);
    if (!signal) continue;

    if (selectionId) seenSelections.add(selectionId);
    const destination =
      feedback.sentiment === "liked"
        ? profile.likedSignals
        : profile.dislikedSignals;
    destination.push(signal);
  }

  return profile;
}

export function applyFeedbackToProducts(products, feedbackProfile) {
  const safeProducts = Array.isArray(products) ? products : [];
  const profile = normalizeFeedbackProfile(feedbackProfile);

  if (!hasAnySignal(profile)) {
    return safeProducts.map((product) => ({ ...product }));
  }

  return safeProducts.map((product) => {
    const originalWeight =
      Number.isFinite(product.baseWeight) && product.baseWeight > 0
        ? product.baseWeight
        : MIN_PRODUCT_WEIGHT;
    const likedMatches = countMatches(
      product,
      profile.likedSignals,
    );
    const dislikedMatches = countMatches(
      product,
      profile.dislikedSignals,
    );
    const rawLikedBonus = Math.min(
      MAX_FEEDBACK_BONUS,
      likedMatches * LIKED_BONUS,
    );
    const rawDislikedPenalty =
      dislikedMatches * DISLIKED_PENALTY;
    const hasExplicitPreference =
      (product.memoryInfluence?.explicitBonus ?? 0) > 0;
    const hasExplicitDislike =
      (product.memoryInfluence?.dislikePenalty ?? 0) < 0;
    const likedBonus = hasExplicitDislike ? 0 : rawLikedBonus;
    const dislikedPenalty = hasExplicitPreference
      ? 0
      : rawDislikedPenalty;
    const adjustedWeight = Math.max(
      MIN_PRODUCT_WEIGHT,
      originalWeight + likedBonus + dislikedPenalty,
    );

    return {
      ...product,
      baseWeight: adjustedWeight,
      feedbackInfluence: {
        originalWeight,
        adjustedWeight,
        likedMatches,
        dislikedMatches,
        likedBonus,
        dislikedPenalty,
        bonusCapped:
          likedMatches * LIKED_BONUS > MAX_FEEDBACK_BONUS,
        explicitPreferenceProtected:
          (hasExplicitPreference && rawDislikedPenalty < 0) ||
          (hasExplicitDislike && rawLikedBonus > 0),
      },
    };
  });
}
