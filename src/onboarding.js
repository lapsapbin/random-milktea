const ALLOWED_CATEGORIES = new Set(["milk-tea", "fruit-tea", "coffee"]);
const ALLOWED_TASTE_PROFILES = new Set(["refreshing", "sweet", "rich"]);
const ALLOWED_SWEETNESS_LEVELS = new Set([
  "low",
  "normal",
  "sweet",
  "any",
]);
const ALLOWED_TEMPERATURES = new Set(["ice", "hot", "any"]);

function normalizeList(values, allowedValues) {
  return [
    ...new Set(
      (Array.isArray(values) ? values : [])
        .filter((value) => typeof value === "string")
        .filter((value) => allowedValues.has(value)),
    ),
  ];
}

export function buildOnboardingPreferences(input = {}, completedAt) {
  const sweetness = ALLOWED_SWEETNESS_LEVELS.has(
    input.preferred_sweetness_level,
  )
    ? input.preferred_sweetness_level
    : "any";
  const temperature = ALLOWED_TEMPERATURES.has(
    input.preferred_temperature,
  )
    ? input.preferred_temperature
    : "any";

  return {
    preferred_categories: normalizeList(
      input.preferred_categories,
      ALLOWED_CATEGORIES,
    ),
    preferred_taste_profiles: normalizeList(
      input.preferred_taste_profiles,
      ALLOWED_TASTE_PROFILES,
    ),
    preferred_sweetness_level: sweetness,
    preferred_temperature: temperature,
    onboarding_completed_at: completedAt,
    preference_version: 1,
  };
}

export function createOnboardingController({
  getUserPreferences,
  upsertUserPreferences,
  now = () => new Date().toISOString(),
}) {
  async function load(userId) {
    if (!userId) {
      return {
        status: "unavailable",
        preferences: null,
        shouldOffer: false,
      };
    }

    const preferences = await getUserPreferences(userId);

    return preferences
      ? {
          status: "loaded",
          preferences,
          shouldOffer: false,
        }
      : {
          status: "missing",
          preferences: null,
          shouldOffer: true,
        };
  }

  async function save(userId, input) {
    const payload = buildOnboardingPreferences(input, now());
    const preferences = await upsertUserPreferences(userId, payload);

    return {
      status: "loaded",
      preferences,
      shouldOffer: false,
    };
  }

  function skip() {
    return {
      status: "skipped",
      preferences: null,
      shouldOffer: false,
    };
  }

  return { load, save, skip };
}

export function createOnboardingDraftTracker() {
  let isDirty = false;

  return {
    markDirty() {
      isDirty = true;
    },
    markSaved() {
      isDirty = false;
    },
    shouldHydrate() {
      return !isDirty;
    },
  };
}
