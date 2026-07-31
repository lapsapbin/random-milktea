import { HOME_SELECTION_MODES } from "../homeSelectionAdapter.js";
import { userPreference } from "./userPreference.js";

export const WAKE_STARBUCKS_BRAND_BONUS = 2;
export const FRESH_MIXUE_BRAND_BONUS = 8;

function clonePreferenceProfile(preference = {}) {
  return {
    categoryPreference: { ...(preference.categoryPreference ?? {}) },
    flavorPreference: { ...(preference.flavorPreference ?? {}) },
    brandPreference: { ...(preference.brandPreference ?? {}) },
    goalPreference: { ...(preference.goalPreference ?? {}) },
    tagPreference: { ...(preference.tagPreference ?? {}) },
    dairyPenaltyPerLevel: Number.isFinite(
      preference.dairyPenaltyPerLevel,
    )
      ? preference.dairyPenaltyPerLevel
      : 0,
  };
}

export const NEUTRAL_SEED_PREFERENCE = Object.freeze({
  categoryPreference: Object.freeze({}),
  flavorPreference: Object.freeze({}),
  brandPreference: Object.freeze({}),
  goalPreference: Object.freeze({}),
  tagPreference: Object.freeze({}),
  dairyPenaltyPerLevel: 0,
});

export function createNeutralSeedPreference() {
  return clonePreferenceProfile(NEUTRAL_SEED_PREFERENCE);
}

export function resolveSeedPreferenceForSelectionMode({
  selectionMode,
} = {}) {
  if (selectionMode === HOME_SELECTION_MODES.GOAL_ENERGY) {
    const preference = createNeutralSeedPreference();
    preference.brandPreference.星巴克 =
      WAKE_STARBUCKS_BRAND_BONUS;
    return preference;
  }

  if (selectionMode === HOME_SELECTION_MODES.GOAL_REFRESHING) {
    const preference = createNeutralSeedPreference();
    preference.brandPreference.蜜雪冰城 =
      FRESH_MIXUE_BRAND_BONUS;
    return preference;
  }

  if (
    selectionMode === HOME_SELECTION_MODES.GOAL_COMFORT ||
    selectionMode === HOME_SELECTION_MODES.HOT ||
    selectionMode === HOME_SELECTION_MODES.BRAND ||
    selectionMode === HOME_SELECTION_MODES.DEVELOPER_FAVORITES
  ) {
    return createNeutralSeedPreference();
  }

  return clonePreferenceProfile(userPreference);
}
