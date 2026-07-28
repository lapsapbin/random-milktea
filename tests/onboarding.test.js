import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOnboardingPreferences,
  createOnboardingController,
  createOnboardingDraftTracker,
} from "../src/onboarding.js";

test("onboarding save normalizes input and persists through memory service", async () => {
  const calls = [];
  const controller = createOnboardingController({
    getUserPreferences: async () => null,
    upsertUserPreferences: async (userId, preferences) => {
      calls.push({ userId, preferences });
      return { user_id: userId, ...preferences };
    },
    now: () => "2026-07-27T10:00:00.000Z",
  });

  const result = await controller.save("anonymous-user", {
    preferred_categories: ["fruit-tea", "fruit-tea", "unknown"],
    preferred_taste_profiles: ["refreshing", "rich"],
    preferred_sweetness_level: "low",
    preferred_temperature: "ice",
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].userId, "anonymous-user");
  assert.deepEqual(calls[0].preferences, {
    preferred_categories: ["fruit-tea"],
    preferred_taste_profiles: ["refreshing", "rich"],
    preferred_sweetness_level: "low",
    preferred_temperature: "ice",
    onboarding_completed_at: "2026-07-27T10:00:00.000Z",
    preference_version: 1,
  });
  assert.equal(result.status, "loaded");
  assert.equal(result.shouldOffer, false);
});

test("onboarding skip does not read or write personal memory", () => {
  let serviceCalls = 0;
  const controller = createOnboardingController({
    getUserPreferences: async () => {
      serviceCalls += 1;
    },
    upsertUserPreferences: async () => {
      serviceCalls += 1;
    },
  });

  const result = controller.skip();

  assert.equal(serviceCalls, 0);
  assert.deepEqual(result, {
    status: "skipped",
    preferences: null,
    shouldOffer: false,
  });
});

test("existing preferences load without showing onboarding offer", async () => {
  const existingPreferences = {
    user_id: "anonymous-user",
    preferred_categories: ["coffee"],
    preferred_taste_profiles: ["rich"],
    preferred_sweetness_level: "normal",
    preferred_temperature: "hot",
  };
  const controller = createOnboardingController({
    getUserPreferences: async () => existingPreferences,
    upsertUserPreferences: async () => {
      throw new Error("not expected");
    },
  });

  const result = await controller.load("anonymous-user");

  assert.equal(result.status, "loaded");
  assert.equal(result.shouldOffer, false);
  assert.equal(result.preferences, existingPreferences);
});

test("missing preferences offer onboarding without blocking the main flow", async () => {
  const controller = createOnboardingController({
    getUserPreferences: async () => null,
    upsertUserPreferences: async () => null,
  });

  const result = await controller.load("anonymous-user");

  assert.deepEqual(result, {
    status: "missing",
    preferences: null,
    shouldOffer: true,
  });
});

test("onboarding defaults remain optional and use any values", () => {
  assert.deepEqual(
    buildOnboardingPreferences({}, "2026-07-27T10:00:00.000Z"),
    {
      preferred_categories: [],
      preferred_taste_profiles: [],
      preferred_sweetness_level: "any",
      preferred_temperature: "any",
      onboarding_completed_at: "2026-07-27T10:00:00.000Z",
      preference_version: 1,
    },
  );
});

test("an unsaved onboarding draft is not hydrated over after returning home", () => {
  const draft = createOnboardingDraftTracker();

  assert.equal(draft.shouldHydrate(), true);
  draft.markDirty();
  assert.equal(draft.shouldHydrate(), false);
  draft.markSaved();
  assert.equal(draft.shouldHydrate(), true);
});
