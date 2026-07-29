import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  LEGACY_GOAL_CAKE_SELECTION_MODE,
  getAvailableBrands,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";

const sampleProducts = [
  {
    id: DEVELOPER_FAVORITE_IDS[0],
    brand: "暖茶店",
    temperatures: ["hot", "iced"],
    available: true,
  },
  {
    id: "regular-cold-tea",
    brand: "清爽店",
    temperatures: ["iced"],
    available: true,
  },
  {
    id: "unavailable-tea",
    brand: "暂别店",
    temperatures: ["hot"],
    available: false,
  },
];

test("the three visible goal modes preserve their exact goal behavior", () => {
  const expectedGoals = {
    [HOME_SELECTION_MODES.GOAL_ENERGY]: "energy",
    [HOME_SELECTION_MODES.GOAL_COMFORT]: "comfort",
    [HOME_SELECTION_MODES.GOAL_REFRESHING]: "refreshing",
  };

  for (const [selectionMode, goal] of Object.entries(expectedGoals)) {
    const state = getHomeSelectionState(selectionMode);
    assert.equal(state.selectedGoal, goal);
    assert.equal(state.nextPage, "restrictions");
    assert.equal(
      scopeProductsForHomeSelection(sampleProducts, state),
      sampleProducts,
    );
  }
});

test("hot mode passes only hot-capable products to the existing pipeline", () => {
  const state = getHomeSelectionState(HOME_SELECTION_MODES.HOT);
  const scoped = scopeProductsForHomeSelection(sampleProducts, state);

  assert.equal(state.selectedGoal, null);
  assert.equal(state.nextPage, "result");
  assert.deepEqual(
    scoped.map((product) => product.id),
    [DEVELOPER_FAVORITE_IDS[0], "unavailable-tea"],
  );
});

test("brand mode carries the selected brand into candidate scoping", () => {
  const pending = getHomeSelectionState(HOME_SELECTION_MODES.BRAND);
  const selected = getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
    selectedBrand: "清爽店",
  });

  assert.equal(pending.nextPage, "brand");
  assert.equal(selected.nextPage, "result");
  assert.equal(selected.selectedBrand, "清爽店");
  assert.deepEqual(
    scopeProductsForHomeSelection(sampleProducts, selected).map(
      (product) => product.id,
    ),
    ["regular-cold-tea"],
  );
});

test("developer favorites are an adapter scope, not a scoring change", () => {
  const state = getHomeSelectionState(
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  );
  const scoped = scopeProductsForHomeSelection(sampleProducts, state);

  assert.deepEqual(
    scoped.map((product) => product.id),
    [DEVELOPER_FAVORITE_IDS[0]],
  );
  assert.equal(scoped[0], sampleProducts[0]);
});

test("legacy goal-cake state falls back to the visible comfort mode", () => {
  const state = getHomeSelectionState(
    LEGACY_GOAL_CAKE_SELECTION_MODE,
  );

  assert.equal(state.selectionMode, HOME_SELECTION_MODES.GOAL_COMFORT);
  assert.equal(state.selectedGoal, "comfort");
  assert.equal(state.nextPage, "restrictions");
});

test("available brands are unique, sorted, and exclude unavailable-only brands", () => {
  assert.deepEqual(getAvailableBrands(sampleProducts), [
    "暖茶店",
    "清爽店",
  ]);
});

test("home renders six emotional entries and keeps three goal hooks", async () => {
  const html = await readFile(
    new URL("../index.html", import.meta.url),
    "utf8",
  );
  const entryCount = (html.match(/data-home-entry/g) ?? []).length;
  const goalCount = (html.match(/data-goal="/g) ?? []).length;

  assert.equal(entryCount, 6);
  assert.equal(goalCount, 3);

  for (const copy of [
    "醒醒脑袋",
    "给自己一点甜",
    "清爽一下",
    "暖暖一杯",
    "就想喝这家",
    "小狗私藏",
  ]) {
    assert.match(html, new RegExp(copy));
  }
  assert.doesNotMatch(html, /goal-cake|想吃点小幸福/);
});

test("home adapter stays independent from recommendation implementation", async () => {
  const source = await readFile(
    new URL("../src/homeSelectionAdapter.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(source, /from ["'][^"']*recommendation/);
  assert.doesNotMatch(source, /pickWeightedRandom|calculateRecommendation/);
});
