import assert from "node:assert/strict";
import test from "node:test";

import { returnToHome } from "../src/pageNavigation.js";
import {
  filterProducts,
  pickWeightedRandom,
} from "../src/recommendation.js";

test("opening the memory page can return directly to home", () => {
  const state = { currentPage: "home" };
  const showPage = (pageName) => {
    state.currentPage = pageName;
  };

  showPage("memory");
  assert.equal(state.currentPage, "memory");

  returnToHome(showPage);
  assert.equal(state.currentPage, "home");
});

test("returning home preserves state and the recommendation flow still works", () => {
  const state = {
    currentPage: "onboarding",
    selectedGoal: "refreshing",
    selectedRestrictions: {
      noCaffeine: true,
    },
  };
  const showPage = (pageName) => {
    state.currentPage = pageName;
  };
  const products = [
    {
      id: "safe-fruit-tea",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      hasDairy: false,
      sweetnessLevel: 2,
      temperatures: ["iced", "no-ice"],
      price: 18,
      baseWeight: 5,
    },
    {
      id: "caffeinated-tea",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: true,
      hasDairy: false,
      sweetnessLevel: 2,
      temperatures: ["iced", "no-ice"],
      price: 18,
      baseWeight: 20,
    },
  ];

  returnToHome(showPage);
  assert.equal(state.currentPage, "home");
  assert.equal(state.selectedGoal, "refreshing");
  assert.equal(state.selectedRestrictions.noCaffeine, true);

  const candidates = filterProducts(
    products,
    state.selectedGoal,
    state.selectedRestrictions,
  );
  const result = pickWeightedRandom(candidates);

  assert.equal(result.id, "safe-fruit-tea");
});

