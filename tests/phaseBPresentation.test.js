import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CANDIDATE_POOL_STATUSES,
  getCandidatePoolMessage,
  resolveCandidatePool,
} from "../src/candidatePoolSafety.js";
import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import { DEVELOPER_FAVORITE_IDS } from "../src/homeSelectionAdapter.js";
import { buildSelectionPayload } from "../src/services/selectionService.js";
import { FIRST_VISIT_SURPRISE_COPY } from "../src/surprise/firstVisitSurpriseView.js";

const htmlPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);

test("runtime home and result presentation contains the final Phase B copy", async () => {
  const [html, mainSource] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
  ]);
  const home =
    html.match(
      /<section class="page" data-page="home"[\s\S]*?<\/section>/,
    )?.[0] ?? "";
  const resultStart = html.indexOf(
    '<section class="page" data-page="result"',
  );
  const confirmationStart = html.indexOf(
    'data-page="confirmation"',
    resultStart,
  );
  const result = html.slice(resultStart, confirmationStart);

  assert.match(home, /home-title__line">今天辛苦啦 🐶<\/span>/);
  assert.match(
    home,
    /home-title__line home-title__question">[\s\S]*?让我猜猜你现在想喝什么[\s\S]*?<\/span>/,
  );
  assert.doesNotMatch(home, /不用想得太认真|偷偷/);
  assert.match(home, /给今天努力的你一点奖励/);
  assert.match(home, /这杯我很喜欢，也想让你试试看/);
  assert.equal((home.match(/data-home-entry/g) ?? []).length, 6);
  assert.match(home, /暖暖一杯/);

  assert.doesNotMatch(result, /result-order|order-tag|三分糖|少糖|去冰|少冰/);
  assert.match(result, /id="result-name"/);
  assert.match(result, /id="result-brand"/);
  assert.match(result, /id="result-price"/);
  assert.match(result, /id="result-reason"/);
  assert.match(result, /id="reroll-button"/);
  assert.match(result, /id="confirm-button"/);
  assert.match(html, /data-sentiment="liked"/);
  assert.match(html, /data-sentiment="disliked"/);
  assert.doesNotMatch(mainSource, /resultFields\.order|confirmationFields\.order/);
});

test("default order remains in product metadata and selection payload", () => {
  const product = products.find(
    (candidate) =>
      typeof candidate.defaultOrder === "string" &&
      candidate.defaultOrder !== "unknown",
  );
  assert.ok(product);

  const payload = buildSelectionPayload({
    userId: "phase-b-test-user",
    product,
    selectedGoal: "comfort",
    restrictions: {},
    recommendationMode: "filtered",
    rollCount: 0,
  });

  assert.equal(payload.order_details.default_order, product.defaultOrder);
  assert.equal(payload.order_details.price, product.price);
});

test("candidate safety copy changes without changing pool behavior", () => {
  const messages = [
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.EMPTY),
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.SINGLE),
    getCandidatePoolMessage(CANDIDATE_POOL_STATUSES.LIMITED),
  ];
  assert.deepEqual(messages, [
    "这几个条件放在一起有点难找，少选一个再试试",
    "现在只有这一杯符合条件，也可以返回少选一个条件",
    "现在只有两杯符合条件，也可以返回少选一个条件",
  ]);
  assert.ok(messages.every((message) => !/[。.]\s*$/u.test(message)));

  let emptySelectionCalls = 0;
  const empty = resolveCandidatePool([], () => {
    emptySelectionCalls += 1;
  });
  assert.equal(emptySelectionCalls, 0);
  assert.equal(empty.canRecommend, false);
  assert.equal(empty.destination, "restrictions");

  for (const count of [1, 2, 3]) {
    const candidates = Array.from({ length: count }, (_, index) => ({
      id: `candidate-${index + 1}`,
    }));
    let calls = 0;
    const resolution = resolveCandidatePool(candidates, (items) => {
      calls += 1;
      return items[0];
    });
    assert.equal(calls, 1);
    assert.equal(resolution.canRecommend, true);
    assert.equal(resolution.candidateCount, count);
    assert.equal(resolution.destination, "result");
  }
});

test("Phase B keeps catalog, preference, and surprise copy boundaries", () => {
  assert.equal(products.length, 215);
  assert.equal(products.filter((product) => product.available).length, 210);
  assert.equal(
    products.filter((product) => !product.available).length,
    5,
  );
  assert.equal(
    products.filter((product) => product.brand === "星巴克").length,
    61,
  );
  assert.equal(DEVELOPER_FAVORITE_IDS.length, 11);
  assert.ok(
    DEVELOPER_FAVORITE_IDS.every((id) =>
      products.some((product) => product.id === id && product.available),
    ),
  );
  assert.equal(userPreference.brandPreference.星巴克, undefined);
  assert.deepEqual(FIRST_VISIT_SURPRISE_COPY, {
    title: "今天辛苦啦 🐶",
    message: "让我陪你挑一杯吧",
  });
});

test("candidate notices keep polite live regions and Phase A ordering", async () => {
  const [html, mainSource] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
  ]);
  assert.match(
    html,
    /id="restriction-feedback"[\s\S]*?aria-live="polite"/,
  );
  assert.match(
    html,
    /id="candidate-pool-notice"[\s\S]*?aria-live="polite"/,
  );

  const prepareResult = mainSource.slice(
    mainSource.indexOf("function prepareResult"),
    mainSource.indexOf(
      "document.querySelectorAll",
      mainSource.indexOf("function prepareResult"),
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
});
