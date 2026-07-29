import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPANION_MESSAGE_ANIMATIONS,
  COMPANION_MESSAGES,
  COMPANION_TIME_MESSAGES,
  COMPANION_TIME_PERIODS,
  createCompanionMessageSelector,
  getCompanionMessage,
  getCompanionMessageDetails,
  getCompanionTimePeriod,
} from "../src/companion/companionMessages.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";

test("every companion state has several short personality messages", () => {
  for (const state of Object.values(COMPANION_STATES)) {
    assert.ok(COMPANION_MESSAGES[state].length >= 3);
    assert.ok(COMPANION_MESSAGES[state].every((message) => message.length > 0));
    assert.ok(COMPANION_MESSAGE_ANIMATIONS[state]);
  }
});

test("selector never repeats the same message consecutively per state", () => {
  const selectMessage = createCompanionMessageSelector({
    random: () => 0,
    now: () => ({ getHours: () => 9 }),
  });
  const first = selectMessage(COMPANION_STATES.IDLE);
  const second = selectMessage(COMPANION_STATES.IDLE);
  const third = selectMessage(COMPANION_STATES.IDLE);

  assert.notEqual(first.message, second.message);
  assert.notEqual(second.message, third.message);
});

test("local time maps to morning, afternoon, evening, and late-night tone", () => {
  const expectedPeriods = new Map([
    [0, COMPANION_TIME_PERIODS.LATE_NIGHT],
    [4, COMPANION_TIME_PERIODS.LATE_NIGHT],
    [5, COMPANION_TIME_PERIODS.MORNING],
    [11, COMPANION_TIME_PERIODS.MORNING],
    [12, COMPANION_TIME_PERIODS.AFTERNOON],
    [17, COMPANION_TIME_PERIODS.AFTERNOON],
    [18, COMPANION_TIME_PERIODS.EVENING],
    [22, COMPANION_TIME_PERIODS.EVENING],
    [23, COMPANION_TIME_PERIODS.LATE_NIGHT],
  ]);

  for (const [hour, period] of expectedPeriods) {
    assert.equal(getCompanionTimePeriod(hour), period);
  }
});

test("idle selector chooses copy from the current local-time pool", () => {
  const samples = [
    [8, COMPANION_TIME_PERIODS.MORNING],
    [14, COMPANION_TIME_PERIODS.AFTERNOON],
    [20, COMPANION_TIME_PERIODS.EVENING],
    [1, COMPANION_TIME_PERIODS.LATE_NIGHT],
  ];

  for (const [hour, period] of samples) {
    const selectMessage = createCompanionMessageSelector({
      random: () => 0,
      now: () => ({ getHours: () => hour }),
    });

    assert.equal(
      selectMessage(COMPANION_STATES.IDLE).message,
      COMPANION_TIME_MESSAGES[period][0],
    );
  }
});

test("invalid or unavailable time falls back to the original idle pool", () => {
  const invalidTimeSelector = createCompanionMessageSelector({
    random: () => 0,
    now: () => ({ getHours: () => Number.NaN }),
  });
  const unavailableTimeSelector = createCompanionMessageSelector({
    random: () => 0,
    now() {
      throw new Error("clock unavailable");
    },
  });

  assert.equal(getCompanionTimePeriod(Number.NaN), null);
  assert.equal(
    invalidTimeSelector(COMPANION_STATES.IDLE).message,
    COMPANION_MESSAGES[COMPANION_STATES.IDLE][0],
  );
  assert.equal(
    unavailableTimeSelector(COMPANION_STATES.IDLE).message,
    COMPANION_MESSAGES[COMPANION_STATES.IDLE][0],
  );
});

test("selector uses a deterministic fallback when randomness is unavailable", () => {
  const selectMessage = createCompanionMessageSelector({
    random() {
      throw new Error("random unavailable");
    },
  });

  assert.equal(
    selectMessage(COMPANION_STATES.THINKING).message,
    COMPANION_MESSAGES[COMPANION_STATES.THINKING][0],
  );
  assert.equal(
    selectMessage(COMPANION_STATES.THINKING).message,
    COMPANION_MESSAGES[COMPANION_STATES.THINKING][1],
  );
});

test("message details include animation and accessible copy", () => {
  const details = getCompanionMessageDetails(
    COMPANION_STATES.CELEBRATING,
    1,
  );

  assert.equal(details.message, getCompanionMessage(
    COMPANION_STATES.CELEBRATING,
    1,
  ));
  assert.equal(details.animation, "bounce");
  assert.equal(details.ariaMessage, details.message);
});

test("unknown states receive the gentle error personality fallback", () => {
  const details = getCompanionMessageDetails("unknown-state", 0);

  assert.equal(
    details.message,
    COMPANION_MESSAGES[COMPANION_STATES.GENTLE_ERROR][0],
  );
  assert.equal(details.animation, "soft-pulse");
});

test("personality copy avoids customer-service failure language", () => {
  const copy = [
    ...Object.values(COMPANION_MESSAGES).flat(),
    ...Object.values(COMPANION_TIME_MESSAGES).flat(),
  ].join("\n");

  assert.doesNotMatch(
    copy,
    /AI|用户|推荐|数据|反馈|系统|感谢您的反馈|我们会优化|抱歉没有满足/,
  );
});

test("liked and supportive copy stays close, warm, and actionable", () => {
  const liked = COMPANION_MESSAGES[COMPANION_STATES.LIKED].join("\n");
  const supportive =
    COMPANION_MESSAGES[COMPANION_STATES.SUPPORTIVE].join("\n");

  assert.match(liked, /开心|陪你|合心意/);
  assert.match(supportive, /没关系|再挑|下一杯|换个方向/);
});

test("all original companion states remain message-compatible", () => {
  const expectedStates = [
    "booting",
    "idle",
    "thinking",
    "resultReady",
    "celebrating",
    "liked",
    "supportive",
    "gentleError",
  ];

  assert.deepEqual(Object.values(COMPANION_STATES), expectedStates);
  for (const state of expectedStates) {
    assert.ok(getCompanionMessage(state).length > 0);
    assert.equal(
      typeof createCompanionMessageSelector({
        random: () => 0,
        now: () => ({ getHours: () => 9 }),
      })(state).message,
      "string",
    );
  }
});
