import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CANDIDATE_POOL_STATUSES,
  getCandidatePoolMessage,
  getCandidatePoolStatus,
  resolveCandidatePool,
} from "../src/candidatePoolSafety.js";
import {
  initialRestrictions,
  normalizeUiRestrictions,
} from "../src/appState.js";
import { products } from "../src/data/products.js";
import {
  HOME_SELECTION_MODES,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

const htmlPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);

function createCandidate(id, baseWeight = 7) {
  return {
    id,
    name: id,
    brand: "测试品牌",
    baseWeight,
  };
}

test("restriction UI removes noIce while preserving the warm entry", async () => {
  const html = await readFile(htmlPath, "utf8");
  const restrictionSection =
    html.match(
      /<section class="page" data-page="restrictions"[\s\S]*?<\/section>/,
    )?.[0] ?? "";

  assert.doesNotMatch(restrictionSection, /name="noIce"/);
  assert.doesNotMatch(restrictionSection, /不要冰|去冰/);
  assert.match(
    html,
    /data-selection-mode="hot"[\s\S]*?<strong>暖暖一杯<\/strong>/,
  );
  assert.equal(
    (restrictionSection.match(/class="check-option"/g) ?? []).length,
    4,
  );
});

test("legacy noIce UI state always normalizes to false", () => {
  assert.equal(initialRestrictions.noIce, false);
  assert.deepEqual(
    normalizeUiRestrictions({
      noCaffeine: true,
      lowSugar: true,
      noIce: true,
      noDairy: false,
      underThirty: true,
    }),
    {
      noCaffeine: true,
      lowSugar: true,
      noIce: false,
      noDairy: false,
      underThirty: true,
    },
  );
  assert.equal(
    normalizeUiRestrictions(
      normalizeUiRestrictions({ noIce: true }),
    ).noIce,
    false,
  );
});

test("current UI flow normalizes restrictions before filtering and reroll", async () => {
  const source = await readFile(mainPath, "utf8");
  const prepareResult = source.slice(
    source.indexOf("function prepareResult"),
    source.indexOf(
      "document.querySelectorAll",
      source.indexOf("function prepareResult"),
    ),
  );

  assert.ok(
    prepareResult.indexOf("normalizeUiRestrictions") <
      prepareResult.indexOf("filterProducts"),
  );
  assert.ok(
    prepareResult.indexOf("filterProducts") <
      prepareResult.indexOf("resolveCandidatePool"),
  );
  assert.ok(
    prepareResult.indexOf("resolveCandidatePool") <
      prepareResult.indexOf("pickWeightedRandom"),
  );
  assert.doesNotMatch(source, /selectedRestrictions\.noIce\s*=\s*true/);
});

test("candidate pool statuses expose the approved safety messages", () => {
  assert.equal(getCandidatePoolStatus(0), CANDIDATE_POOL_STATUSES.EMPTY);
  assert.equal(getCandidatePoolStatus(1), CANDIDATE_POOL_STATUSES.SINGLE);
  assert.equal(getCandidatePoolStatus(2), CANDIDATE_POOL_STATUSES.LIMITED);
  assert.equal(getCandidatePoolStatus(3), CANDIDATE_POOL_STATUSES.NORMAL);
  assert.equal(
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.EMPTY),
    "这几个条件放在一起有点难找，少选一个再试试",
  );
  assert.equal(
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.SINGLE),
    "现在只有这一杯符合条件，也可以返回少选一个条件",
  );
  assert.equal(
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.LIMITED),
    "现在只有两杯符合条件，也可以返回少选一个条件",
  );
  assert.equal(
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.NORMAL),
    "",
  );
});

test("an empty pool never invokes weighted selection or enters result", () => {
  let selectionCalls = 0;
  const resolution = resolveCandidatePool([], () => {
    selectionCalls += 1;
    return createCandidate("impossible");
  });

  assert.equal(selectionCalls, 0);
  assert.equal(resolution.product, null);
  assert.equal(resolution.canRecommend, false);
  assert.equal(resolution.destination, "restrictions");
  assert.equal(resolution.status, CANDIDATE_POOL_STATUSES.EMPTY);
});

test("one and two candidates recommend normally with non-blocking notices", () => {
  for (const count of [1, 2]) {
    const candidates = Array.from({ length: count }, (_, index) =>
      createCandidate(`candidate-${index + 1}`, 7 + index),
    );
    const snapshot = structuredClone(candidates);
    let selectionCalls = 0;
    const resolution = resolveCandidatePool(
      candidates,
      (eligibleCandidates) => {
        selectionCalls += 1;
        return eligibleCandidates[0];
      },
    );

    assert.equal(selectionCalls, 1);
    assert.equal(resolution.product, candidates[0]);
    assert.equal(resolution.canRecommend, true);
    assert.equal(resolution.destination, "result");
    assert.ok(resolution.message);
    assert.deepEqual(candidates, snapshot);
    assert.deepEqual(
      candidates.map((product) => product.baseWeight),
      snapshot.map((product) => product.baseWeight),
    );
  }
});

test("three or more candidates clear the limited-pool notice", () => {
  const candidates = [
    createCandidate("first"),
    createCandidate("second"),
    createCandidate("third"),
  ];
  const resolution = resolveCandidatePool(
    candidates,
    (eligibleCandidates) => eligibleCandidates[1],
  );

  assert.equal(resolution.status, CANDIDATE_POOL_STATUSES.NORMAL);
  assert.equal(resolution.message, "");
  assert.equal(resolution.product.id, "second");
});

test("candidate notices are accessible and absent from selection payload code", async () => {
  const [html, selectionSource] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(
      new URL("../src/services/selectionService.js", import.meta.url),
      "utf8",
    ),
  ]);

  assert.match(
    html,
    /id="restriction-feedback"[\s\S]*?aria-live="polite"/,
  );
  assert.match(
    html,
    /id="candidate-pool-notice"[\s\S]*?aria-live="polite"/,
  );
  assert.doesNotMatch(selectionSource, /candidateCount|candidate_count/);
});

test("warm filtering and catalog temperature metadata remain unchanged", () => {
  const temperatureSnapshot = products.map((product) => [
    product.id,
    [...product.temperatures],
  ]);
  const warmState = getHomeSelectionState(HOME_SELECTION_MODES.HOT);
  const warmCandidates = filterProducts(
    scopeProductsForHomeSelection(products, warmState),
    warmState.selectedGoal,
    normalizeUiRestrictions({ noIce: true }),
  );

  assert.equal(warmCandidates.length, 14);
  assert.ok(
    warmCandidates.every((product) =>
      product.temperatures.includes("hot"),
    ),
  );
  assert.deepEqual(
    products.map((product) => [
      product.id,
      [...product.temperatures],
    ]),
    temperatureSnapshot,
  );
});
