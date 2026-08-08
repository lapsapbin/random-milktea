import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPANION_LIGHT_TEASING_MESSAGES,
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

const expectedIdleMessages = [
  "我在呢",
  "慢慢选呀",
  "不急不急",
  "今天想喝点什么呀",
  "你挑，小狗陪着",
  "不想费脑子就随手 Roll 一杯吧",
  "小狗先陪你逛一圈",
  "选不出来的话，小狗再陪你看看",
];

const expectedThinkingMessages = [
  "结果马上就来",
  "等一下下就好",
  "菜单正在翻页",
  "再等一小会儿",
  "小狗先在旁边等着",
  "很快就能一起看啦",
  "菜单还在翻页",
  "结果出来就一起看看",
];

const expectedResultReadyMessages = [
  "这杯怎么样呀",
  "先一起看看这杯",
  "看看这杯是什么味道",
  "结果出来啦，先看看它",
  "这杯已经在这里啦",
  "先陪你看看这一杯",
  "我们一起看看它",
];

const expectedLightTeasingMessages = [
  "再看看这一杯",
  "菜单又翻到一页啦",
  "这一杯也在这里",
  "先看看它写了什么",
  "小狗陪你多看一眼",
  "这杯看起来有点特别",
];

const expectedTimeMessages = {
  [COMPANION_TIME_PERIODS.MORNING]: [
    "早呀，小狗也醒啦",
    "上午想喝点什么呀",
  ],
  [COMPANION_TIME_PERIODS.AFTERNOON]: [
    "下午啦，小狗陪你看看",
    "下午想喝点什么呀",
  ],
  [COMPANION_TIME_PERIODS.EVENING]: [
    "晚上啦，慢慢选呀",
    "晚上想喝点什么呢",
  ],
  [COMPANION_TIME_PERIODS.LATE_NIGHT]: [
    "还没睡呀，小狗在呢",
    "凌晨啦，不急不急",
  ],
};

test("finalized idle, thinking, result-ready, and teasing pools are exact", () => {
  assert.deepEqual(
    COMPANION_MESSAGES[COMPANION_STATES.IDLE],
    expectedIdleMessages,
  );
  assert.deepEqual(
    COMPANION_MESSAGES[COMPANION_STATES.THINKING],
    expectedThinkingMessages,
  );
  assert.deepEqual(
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY],
    expectedResultReadyMessages,
  );
  assert.deepEqual(
    COMPANION_LIGHT_TEASING_MESSAGES,
    expectedLightTeasingMessages,
  );

  for (const state of Object.values(COMPANION_STATES)) {
    assert.ok(COMPANION_MESSAGES[state].length > 0);
    assert.ok(COMPANION_MESSAGE_ANIMATIONS[state]);
  }
});

test("finalized pools contain no duplicate or retired copy", () => {
  const finalizedMessages = [
    ...expectedIdleMessages,
    ...expectedThinkingMessages,
    ...expectedResultReadyMessages,
    ...expectedLightTeasingMessages,
    ...Object.values(COMPANION_TIME_MESSAGES).flat(),
  ];
  const retiredCopy = [
    "今天的小开心先放在这里",
    "递给你看看",
    "它好像在向你招手",
    "找到一杯想递给你的",
    "下午辛苦啦",
    "陪你歇一会儿",
    "给自己一点小奖励",
    "辛苦到这么晚",
    "偷偷翻我的奶茶小本本",
    "耳朵告诉我",
  ];

  assert.equal(new Set(finalizedMessages).size, finalizedMessages.length);
  for (const phrase of retiredCopy) {
    assert.ok(
      finalizedMessages.every((message) => !message.includes(phrase)),
      phrase,
    );
  }
});

test("selector avoids the most recent three messages per state", () => {
  const selectMessage = createCompanionMessageSelector({
    random: () => 0,
    now: () => ({ getHours: () => 9 }),
  });
  const selected = Array.from(
    { length: 4 },
    () => selectMessage(COMPANION_STATES.THINKING).message,
  );

  assert.equal(new Set(selected).size, 4);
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
    [23, COMPANION_TIME_PERIODS.EVENING],
  ]);

  for (const [hour, period] of expectedPeriods) {
    assert.equal(getCompanionTimePeriod(hour), period);
  }

  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 4, 59)),
    COMPANION_TIME_PERIODS.LATE_NIGHT,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 5, 0)),
    COMPANION_TIME_PERIODS.MORNING,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 11, 59)),
    COMPANION_TIME_PERIODS.MORNING,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 12, 0)),
    COMPANION_TIME_PERIODS.AFTERNOON,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 17, 59)),
    COMPANION_TIME_PERIODS.AFTERNOON,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 18, 0)),
    COMPANION_TIME_PERIODS.EVENING,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 1, 23, 59)),
    COMPANION_TIME_PERIODS.EVENING,
  );
  assert.equal(
    getCompanionTimePeriod(new Date(2026, 0, 2, 0, 0)),
    COMPANION_TIME_PERIODS.LATE_NIGHT,
  );
});

test("time message pools exactly match the four finalized periods", () => {
  assert.deepEqual(COMPANION_TIME_MESSAGES, expectedTimeMessages);
});

test("only the first idle uses local-time copy before returning to normal idle", () => {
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
    assert.equal(
      selectMessage(COMPANION_STATES.IDLE).message,
      COMPANION_MESSAGES[COMPANION_STATES.IDLE][0],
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

test("result-ready uses a deterministic 75/25 pool boundary", () => {
  const ordinarySelector = createCompanionMessageSelector({
    random: () => 0.749999,
  });
  const teasingSelector = createCompanionMessageSelector({
    random: () => 0.75,
  });

  assert.ok(
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY].includes(
      ordinarySelector(COMPANION_STATES.RESULT_READY).message,
    ),
  );
  assert.equal(
    teasingSelector(COMPANION_STATES.RESULT_READY).message,
    COMPANION_LIGHT_TEASING_MESSAGES[0],
  );
});

test("every ordinary result-ready message is reachable from a fixed random value", () => {
  const pool =
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY];

  pool.forEach((expectedMessage, index) => {
    const randomValue = 0.75 * ((index + 0.5) / pool.length);
    let randomCalls = 0;
    const selector = createCompanionMessageSelector({
      random() {
        randomCalls += 1;
        return randomValue;
      },
    });

    assert.ok(randomValue >= 0 && randomValue < 0.75);
    assert.equal(
      selector(COMPANION_STATES.RESULT_READY).message,
      expectedMessage,
      `ordinary index ${index} at random ${randomValue}`,
    );
    assert.equal(randomCalls, 1);
  });
});

test("every light-teasing message is reachable from a fixed random value", () => {
  const pool = COMPANION_LIGHT_TEASING_MESSAGES;

  pool.forEach((expectedMessage, index) => {
    const randomValue =
      0.75 + 0.25 * ((index + 0.5) / pool.length);
    let randomCalls = 0;
    const selector = createCompanionMessageSelector({
      random() {
        randomCalls += 1;
        return randomValue;
      },
    });

    assert.ok(randomValue >= 0.75 && randomValue < 1);
    assert.equal(
      selector(COMPANION_STATES.RESULT_READY).message,
      expectedMessage,
      `teasing index ${index} at random ${randomValue}`,
    );
    assert.equal(randomCalls, 1);
  });
});

test("invalid result-ready randomness falls back to ordinary copy deterministically", () => {
  const selector = createCompanionMessageSelector({
    random() {
      throw new Error("random unavailable");
    },
  });

  assert.equal(
    selector(COMPANION_STATES.RESULT_READY).message,
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY][0],
  );
  assert.equal(
    selector(COMPANION_STATES.RESULT_READY).message,
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY][1],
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
    ...COMPANION_LIGHT_TEASING_MESSAGES,
  ].join("\n");

  assert.doesNotMatch(
    copy,
    /AI|用户|推荐|数据|反馈|系统|为您|最优选择|精准匹配|完全懂你|保证你喜欢|偷偷|感谢您的反馈|我们会优化|抱歉没有满足/,
  );
});

test("all visible companion short copy omits a trailing full stop", () => {
  const messages = [
    ...Object.values(COMPANION_MESSAGES).flat(),
    ...Object.values(COMPANION_TIME_MESSAGES).flat(),
    ...COMPANION_LIGHT_TEASING_MESSAGES,
  ];

  assert.ok(messages.every((message) => !/[。.]\s*$/u.test(message)));
});

test("liked and supportive copy stays close, warm, and actionable", () => {
  const liked = COMPANION_MESSAGES[COMPANION_STATES.LIKED].join("\n");
  const supportive =
    COMPANION_MESSAGES[COMPANION_STATES.SUPPORTIVE].join("\n");

  assert.match(liked, /记住|喜欢|开心|合心意/);
  assert.match(supportive, /没关系|再挑|下一杯|换个方向|继续/);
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
