import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

import {
  COMPANION_EVENTS,
  COMPANION_STATES,
  createCompanionMachine,
  transitionCompanionState,
} from "../src/companion/companionMachine.js";
import {
  COMPANION_LIGHT_TEASING_MESSAGES,
  COMPANION_MESSAGES,
  COMPANION_TIME_MESSAGES,
  createCompanionMessageSelector,
  getCompanionMessage,
} from "../src/companion/companionMessages.js";
import { getCompanionPresentation } from "../src/companion/companionPresentation.js";
import { getCompanionAsset } from "../src/companion/companionAssets.js";
import { filterProducts } from "../src/recommendation.js";

test("companion machine follows the full display event sequence", () => {
  const machine = createCompanionMachine();

  assert.equal(machine.getState(), COMPANION_STATES.BOOTING);
  assert.equal(machine.start(), COMPANION_STATES.IDLE);
  assert.equal(
    machine.send(COMPANION_EVENTS.ROLL_STARTED),
    COMPANION_STATES.THINKING,
  );
  assert.equal(
    machine.send(COMPANION_EVENTS.RESULT_READY),
    COMPANION_STATES.RESULT_READY,
  );
  assert.equal(
    machine.send(COMPANION_EVENTS.SELECTION_CONFIRMED),
    COMPANION_STATES.CELEBRATING,
  );
  assert.equal(
    machine.send(COMPANION_EVENTS.FEEDBACK_LIKED),
    COMPANION_STATES.LIKED,
  );
  assert.equal(
    machine.send(COMPANION_EVENTS.FEEDBACK_DISLIKED),
    COMPANION_STATES.SUPPORTIVE,
  );
  assert.equal(
    machine.send(COMPANION_EVENTS.ERROR),
    COMPANION_STATES.GENTLE_ERROR,
  );
});

test("unknown state and event values fall back without throwing", () => {
  assert.equal(
    transitionCompanionState("missing-state", "UNKNOWN_EVENT"),
    COMPANION_STATES.GENTLE_ERROR,
  );
  assert.equal(
    transitionCompanionState(COMPANION_STATES.IDLE, "UNKNOWN_EVENT"),
    COMPANION_STATES.IDLE,
  );

  const presentation = getCompanionPresentation("missing-state");
  assert.equal(presentation.state, COMPANION_STATES.GENTLE_ERROR);
  assert.equal(presentation.asset.kind, "gif");
  assert.match(
    presentation.asset.src,
    /^\/chihuahua\/IMG_\d{4}\.GIF$/,
  );
  assert.ok(presentation.accessibilityText.length > presentation.message.length);
});

test("every companion state has messages and presentation metadata", () => {
  for (const state of Object.values(COMPANION_STATES)) {
    assert.ok(COMPANION_MESSAGES[state]?.length > 0);
    assert.ok(getCompanionMessage(state).length > 0);

    const presentation = getCompanionPresentation(state);
    assert.equal(presentation.state, state);
    assert.ok(presentation.animation);
    assert.ok(presentation.asset.alt);
    assert.ok(["off", "polite"].includes(presentation.ariaLive));
  }
});

test("display states map to available local GIF assets", async () => {
  const expectedAssets = {
    [COMPANION_STATES.BOOTING]: "IMG_9230.GIF",
    [COMPANION_STATES.IDLE]: "IMG_9232.GIF",
    [COMPANION_STATES.THINKING]: "IMG_9235.GIF",
    [COMPANION_STATES.RESULT_READY]: "IMG_9234.GIF",
    [COMPANION_STATES.CELEBRATING]: "IMG_9233.GIF",
    [COMPANION_STATES.LIKED]: "IMG_9229.GIF",
    [COMPANION_STATES.SUPPORTIVE]: "IMG_9231.GIF",
    [COMPANION_STATES.GENTLE_ERROR]: "IMG_9237.GIF",
  };

  for (const [state, fileName] of Object.entries(expectedAssets)) {
    const asset = getCompanionAsset(state);
    assert.equal(asset.kind, "gif");
    assert.equal(asset.src, `/chihuahua/${fileName}`);
    await access(
      new URL(`../public/chihuahua/${fileName}`, import.meta.url),
    );
  }

  const idleAsset = getCompanionAsset(COMPANION_STATES.IDLE);
  assert.equal(idleAsset.id, "home-idle");
  assert.match(idleAsset.alt, /乖乖陪在身边/);
});

test("light teasing reuses the result-ready state, asset, and animation", () => {
  const selector = createCompanionMessageSelector({
    random: () => 0.75,
  });
  const presentation = getCompanionPresentation(
    COMPANION_STATES.RESULT_READY,
    { messageSelector: selector },
  );

  assert.equal(presentation.state, COMPANION_STATES.RESULT_READY);
  assert.equal(
    presentation.message,
    COMPANION_LIGHT_TEASING_MESSAGES[0],
  );
  assert.equal(presentation.asset.src, "/chihuahua/IMG_9234.GIF");
  assert.equal(presentation.animation, "ears-up");
  assert.equal(COMPANION_STATES.LIGHT_TEASING, undefined);
});

test("companion copy stays warm and free of product internals", () => {
  const allMessages = [
    ...Object.values(COMPANION_MESSAGES).flat(),
    ...Object.values(COMPANION_TIME_MESSAGES).flat(),
    ...COMPANION_LIGHT_TEASING_MESSAGES,
  ].join("\n");

  assert.doesNotMatch(
    allMessages,
    /AI|用户|推荐|数据|反馈|系统|模型|算法|pipeline|recommendation|为您|最优选择|精准匹配|完全懂你|保证你喜欢|偷偷/,
  );
});

test("companion remains independent from recommendation and data services", async () => {
  const companionSources = await Promise.all(
    [
      "companionMachine.js",
      "companionPresentation.js",
      "companionAssets.js",
      "companionMessages.js",
    ].map((file) =>
      readFile(new URL(`../src/companion/${file}`, import.meta.url), "utf8"),
    ),
  );
  const source = companionSources.join("\n");

  assert.doesNotMatch(source, /from ["'][^"']*recommendation/);
  assert.doesNotMatch(source, /from ["'][^"']*services\//);
  assert.doesNotMatch(source, /from ["'][^"']*(memory|feedback)/i);

  const candidates = [
    {
      id: "tea",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      sweetnessLevel: 1,
      temperatures: ["no-ice"],
      hasDairy: false,
      price: 18,
    },
  ];
  const before = structuredClone(candidates);

  createCompanionMachine().send(COMPANION_EVENTS.ROLL_STARTED);

  assert.deepEqual(
    filterProducts(candidates, "refreshing", {}),
    candidates,
  );
  assert.deepEqual(candidates, before);
});
