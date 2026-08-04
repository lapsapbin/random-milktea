import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { COMPANION_STATES } from "../src/companion/companionMachine.js";
import { getCompanionPresentation } from "../src/companion/companionPresentation.js";
import {
  HOME_SELECTION_MODES,
  getHomeSelectionState,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

test("result-ready and celebrating moments use distinct warm presentation", () => {
  const resultReady = getCompanionPresentation(
    COMPANION_STATES.RESULT_READY,
    { messageIndex: 0 },
  );
  const celebrating = getCompanionPresentation(
    COMPANION_STATES.CELEBRATING,
    { messageIndex: 0 },
  );

  assert.equal(resultReady.state, COMPANION_STATES.RESULT_READY);
  assert.equal(celebrating.state, COMPANION_STATES.CELEBRATING);
  assert.match(resultReady.message, /怎么样|看看|还不错|挑到|发现/);
  assert.match(celebrating.message, /选好啦|好耶|轻松|期待/);
  assert.notEqual(resultReady.message, celebrating.message);
  assert.doesNotMatch(
    `${resultReady.message}\n${celebrating.message}`,
    /AI|用户|推荐系统|数据|优化|算法/,
  );
});

test("puppy favorite remains the existing presentation mode", async () => {
  const html = await readFile(
    new URL("../index.html", import.meta.url),
    "utf8",
  );
  const state = getHomeSelectionState(
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
  );
  const puppyEntry =
    html.match(
      /<button\b[^>]*data-puppy-favorite[^>]*>[\s\S]*?<\/button>/,
    )?.[0] ?? "";

  assert.equal(
    HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
    "developer-favorites",
  );
  assert.equal(state.selectionMode, "developer-favorites");
  assert.equal(state.nextPage, "result");
  assert.match(puppyEntry, /data-selection-mode="developer-favorites"/);
  assert.match(puppyEntry, /🐶/);
  assert.match(puppyEntry, /小狗悄悄话/);
  assert.match(puppyEntry, /这杯我很喜欢，也想让你试试看/);
});

test("presentation enhancements do not change recommendation filtering", () => {
  const products = [
    {
      id: "available-tea",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      sweetnessLevel: 1,
      temperatures: ["no-ice"],
      hasDairy: false,
      price: 18,
    },
    {
      id: "unavailable-tea",
      available: false,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      sweetnessLevel: 1,
      temperatures: ["no-ice"],
      hasDairy: false,
      price: 18,
    },
  ];
  const before = filterProducts(products, "refreshing", {});

  getCompanionPresentation(COMPANION_STATES.RESULT_READY);
  getCompanionPresentation(COMPANION_STATES.CELEBRATING);
  getHomeSelectionState(HOME_SELECTION_MODES.DEVELOPER_FAVORITES);

  assert.deepEqual(filterProducts(products, "refreshing", {}), before);
});

test("result moment styling is state-scoped and token based", async () => {
  const styles = await readFile(
    new URL("../src/style.css", import.meta.url),
    "utf8",
  );

  assert.match(
    styles,
    /\.companion--result\[data-state="resultReady"\]\s*\{/,
  );
  assert.match(
    styles,
    /\.companion--confirmation\[data-state="celebrating"\]\s*\{/,
  );
  assert.match(
    styles,
    /\.home-choice--puppy-favorite\s*\{[\s\S]*?background: var\(--color-surface-2\)/,
  );
});
