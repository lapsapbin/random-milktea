import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { appState } from "../src/appState.js";
import { products } from "../src/data/products.js";
import {
  HOME_SELECTION_MODES,
  getAvailableBrands,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";
import {
  DIAGNOSTIC_SCENARIOS,
  RESTRICTION_KEYS,
  UI_RESTRICTION_KEYS,
  buildModeDefinitions,
  calculateEffectiveCandidateCount,
  calculateExactDistribution,
  createRestrictionCombinations,
  runRecommendationAudit,
} from "../scripts/auditRecommendationDistribution.js";

const audit = runRecommendationAudit();

test("diagnostics use the real catalog and cover every current selection mode", () => {
  const modes = buildModeDefinitions(products);
  const coveredSelectionModes = new Set(
    modes.map((mode) => mode.selectionMode),
  );

  assert.equal(audit.catalog.productCount, products.length);
  assert.equal(audit.catalog.productCount, 215);
  assert.deepEqual(
    [...coveredSelectionModes].sort(),
    Object.values(HOME_SELECTION_MODES).sort(),
  );
  assert.equal(
    modes.filter((mode) => mode.isBrandMode).length,
    getAvailableBrands(products).length,
  );
});

test("all 32 restriction combinations are deterministic and fully covered", () => {
  const combinations = createRestrictionCombinations();

  assert.equal(RESTRICTION_KEYS.length, 5);
  assert.equal(combinations.length, 32);
  assert.equal(new Set(combinations.map((entry) => entry.mask)).size, 32);

  for (const scenario of audit.scenarios) {
    for (const mode of scenario.modes) {
      assert.equal(mode.restrictions.length, 32, `${scenario.id}:${mode.id}`);
      assert.equal(
        new Set(mode.restrictions.map((entry) => entry.mask)).size,
        32,
        `${scenario.id}:${mode.id}`,
      );
    }
  }
});

test("brand mode is not misreported as a single-brand anomaly", () => {
  const brandModeIds = new Set(
    audit.scenarios[0].modes
      .filter((mode) => mode.isBrandMode)
      .map((mode) => mode.id),
  );

  assert.ok(brandModeIds.size > 0);
  assert.ok(
    audit.eligibilityRisks.singleBrand.every(
      (entry) => !brandModeIds.has(entry.modeId),
    ),
  );
});

test("exact probabilities sum to one and effective candidate count is correct", () => {
  const fixtureProducts = [
    {
      id: "first",
      name: "First",
      brand: "A",
      category: "fruit-tea",
      baseWeight: 1,
      goals: [],
      flavors: [],
      tags: [],
      dairyLevel: 0,
    },
    {
      id: "second",
      name: "Second",
      brand: "B",
      category: "fruit-tea",
      baseWeight: 1,
      goals: [],
      flavors: [],
      tags: [],
      dairyLevel: 0,
    },
  ];
  const distribution = calculateExactDistribution(fixtureProducts, {
    categoryPreference: {},
    brandPreference: {},
    goalPreference: {},
    flavorPreference: {},
    tagPreference: {},
    dairyPenaltyPerLevel: 0,
  });

  assert.ok(Math.abs(distribution.probabilitySum - 1) < 1e-6);
  assert.equal(
    calculateEffectiveCandidateCount([0.5, 0.5]),
    2,
  );
  assert.equal(distribution.effectiveCandidateCount, 2);

  for (const scenario of audit.scenarios) {
    for (const mode of scenario.modes) {
      const probabilitySum =
        mode.baseline.distribution.probabilitySum;
      if (mode.baseline.candidateCount === 0) {
        assert.equal(probabilitySum, 0);
      } else {
        assert.ok(
          Math.abs(probabilitySum - 1) < 0.0001,
          `${scenario.id}:${mode.id}:${probabilitySum}`,
        );
      }
    }
  }
});

test("the same fixture produces byte-stable diagnostic data", () => {
  const first = JSON.stringify(runRecommendationAudit());
  const second = JSON.stringify(runRecommendationAudit());

  assert.equal(first, second);
  assert.deepEqual(
    audit.scenarios.map((scenario) => scenario.id),
    DIAGNOSTIC_SCENARIOS,
  );
});

test("diagnostics do not access Supabase, Math.random, or mutable app state", async () => {
  const source = await readFile(
    new URL(
      "../scripts/auditRecommendationDistribution.js",
      import.meta.url,
    ),
    "utf8",
  );
  const stateBefore = structuredClone(appState);
  const productsBefore = structuredClone(products);
  const runtimeCandidatesBefore = filterProducts(
    products,
    "refreshing",
    { noDairy: true },
  ).map((product) => product.id);

  runRecommendationAudit();

  assert.doesNotMatch(
    source,
    /from\s+["'][^"']*supabase|supabaseClient|createClient\(/i,
  );
  assert.doesNotMatch(source, /Math\.random/);
  assert.doesNotMatch(source, /import\s*\{\s*appState/);
  assert.deepEqual(appState, stateBefore);
  assert.deepEqual(products, productsBefore);
  assert.deepEqual(
    filterProducts(products, "refreshing", {
      noDairy: true,
    }).map((product) => product.id),
    runtimeCandidatesBefore,
  );
});

test("diagnostic stages reuse and agree with the production pipeline", () => {
  for (const scenario of audit.scenarios) {
    assert.equal(
      scenario.stageAudit.inputCount,
      scenario.stageAudit.afterMemoryCount,
      `${scenario.id}: memory count`,
    );
    assert.equal(
      scenario.stageAudit.afterMemoryCount,
      scenario.stageAudit.afterFeedbackCount,
      `${scenario.id}: feedback count`,
    );
    assert.equal(
      scenario.stageAudit.pipelineMatchesManualStages,
      true,
      scenario.id,
    );
  }
});

test("diagnostics confirm unknown sweetness no longer receives memory weight", () => {
  assert.equal(audit.unknownMetadataAudit.sweetnessNullCount, 161);
  assert.equal(
    audit.unknownMetadataAudit.availableSweetnessNullCount,
    156,
  );
  assert.equal(
    audit.unknownMetadataAudit.lowSweetnessMemoryBoostedUnknownCount,
    0,
  );
  assert.deepEqual(
    audit.unknownMetadataAudit.observedAdjustmentValues,
    [],
  );
});

test("user-reachable diagnostics exclude noIce while legacy coverage remains", () => {
  assert.deepEqual(UI_RESTRICTION_KEYS, [
    "noCaffeine",
    "lowSugar",
    "noDairy",
    "underThirty",
  ]);
  assert.equal(audit.userReachableRisks.combinationCountPerMode, 16);
  assert.equal(audit.metadata.restrictionCombinationCount, 32);
  assert.ok(
    audit.userReachableRisks.perMode.every(
      (mode) =>
        mode.combinationCount === 16 &&
        mode.risks.every(
          (risk) => !risk.enabledKeys.includes("noIce"),
        ),
    ),
  );
});
