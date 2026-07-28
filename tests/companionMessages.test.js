import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPANION_MESSAGE_ANIMATIONS,
  COMPANION_MESSAGES,
  createCompanionMessageSelector,
  getCompanionMessage,
  getCompanionMessageDetails,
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
  });
  const first = selectMessage(COMPANION_STATES.IDLE);
  const second = selectMessage(COMPANION_STATES.IDLE);
  const third = selectMessage(COMPANION_STATES.IDLE);

  assert.notEqual(first.message, second.message);
  assert.notEqual(second.message, third.message);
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
  const copy = Object.values(COMPANION_MESSAGES).flat().join("\n");

  assert.doesNotMatch(
    copy,
    /感谢您的反馈|我们会优化|抱歉没有满足|AI|模型|算法/,
  );
});
