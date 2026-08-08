import {
  COMPANION_STATES,
  normalizeCompanionState,
} from "./companionMachine.js";

export const COMPANION_MESSAGES = Object.freeze({
  [COMPANION_STATES.BOOTING]: Object.freeze([
    "我来啦，先抖抖耳朵",
    "等我伸个懒腰，马上陪你",
    "醒啦醒啦，今天也一起选",
    "小狗准备好啦",
  ]),
  [COMPANION_STATES.IDLE]: Object.freeze([
    "我在呢",
    "慢慢选呀",
    "不急不急",
    "今天想喝点什么呀",
    "你挑，小狗陪着",
    "不想费脑子就随手 Roll 一杯吧",
    "小狗先陪你逛一圈",
    "选不出来的话，小狗再陪你看看",
  ]),
  [COMPANION_STATES.THINKING]: Object.freeze([
    "结果马上就来",
    "等一下下就好",
    "菜单正在翻页",
    "再等一小会儿",
    "小狗先在旁边等着",
    "很快就能一起看啦",
    "菜单还在翻页",
    "结果出来就一起看看",
  ]),
  [COMPANION_STATES.RESULT_READY]: Object.freeze([
    "这杯怎么样呀",
    "先一起看看这杯",
    "看看这杯是什么味道",
    "结果出来啦，先看看它",
    "这杯已经在这里啦",
    "先陪你看看这一杯",
    "我们一起看看它",
  ]),
  [COMPANION_STATES.CELEBRATING]: Object.freeze([
    "选好啦，今天就喝这个",
    "好耶，这杯归你啦",
    "决定好就不用再费脑子啦",
    "希望它能让今天轻松一点",
    "挑好啦，接下来一起等它来",
    "就这样定下啦",
    "今天这一杯有着落啦",
    "小小期待一下它的到来",
  ]),
  [COMPANION_STATES.LIKED]: Object.freeze([
    "记住啦，你喜欢这一杯",
    "原来你喜欢这个味道",
    "好的，下次看到它我会想到你",
    "看来这杯很合心意",
    "你喜欢就好，我也跟着开心",
    "这杯合心意就好",
    "嗯，这个味道可以留下",
    "喜欢的话，下次还可以看看它",
  ]),
  [COMPANION_STATES.SUPPORTIVE]: Object.freeze([
    "不喜欢也没关系，我们换一杯",
    "这一杯不合适，那就再看看",
    "没关系，我们回菜单再看看",
    "划掉它，我们继续",
    "这一杯先放下，我陪你再挑一个",
    "慢慢来，下一杯也许刚刚好",
    "换个方向吧，我还在这里陪你",
    "口味不对很正常，再选一次就好",
    "不用勉强喜欢，我们继续找",
    "换个味道也没关系，我们再看看",
  ]),
  [COMPANION_STATES.GENTLE_ERROR]: Object.freeze([
    "这里好像卡了一下，我们再试一次",
    "这几个条件放在一起有点难找",
    "没关系，回去少选一个条件就好",
    "小狗刚刚没接住，再来一次",
    "我还在，重新试一次就好",
    "刚才打了个小喷嚏，再试试",
    "先别着急，我们换一步试试",
    "没有接住这次，再来就好",
  ]),
});

export const COMPANION_LIGHT_TEASING_MESSAGES = Object.freeze([
  "再看看这一杯",
  "菜单又翻到一页啦",
  "这一杯也在这里",
  "先看看它写了什么",
  "小狗陪你多看一眼",
  "这杯看起来有点特别",
]);

export const COMPANION_TIME_PERIODS = Object.freeze({
  MORNING: "morning",
  AFTERNOON: "afternoon",
  EVENING: "evening",
  LATE_NIGHT: "lateNight",
});

export const COMPANION_TIME_MESSAGES = Object.freeze({
  [COMPANION_TIME_PERIODS.MORNING]: Object.freeze([
    "早呀，小狗也醒啦",
    "上午想喝点什么呀",
  ]),
  [COMPANION_TIME_PERIODS.AFTERNOON]: Object.freeze([
    "下午啦，小狗陪你看看",
    "下午想喝点什么呀",
  ]),
  [COMPANION_TIME_PERIODS.EVENING]: Object.freeze([
    "晚上啦，慢慢选呀",
    "晚上想喝点什么呢",
  ]),
  [COMPANION_TIME_PERIODS.LATE_NIGHT]: Object.freeze([
    "还没睡呀，小狗在呢",
    "凌晨啦，不急不急",
  ]),
});

export const COMPANION_MESSAGE_ANIMATIONS = Object.freeze({
  [COMPANION_STATES.BOOTING]: "wake",
  [COMPANION_STATES.IDLE]: "gentle-float",
  [COMPANION_STATES.THINKING]: "small-shake",
  [COMPANION_STATES.RESULT_READY]: "ears-up",
  [COMPANION_STATES.CELEBRATING]: "bounce",
  [COMPANION_STATES.LIKED]: "tail-wag",
  [COMPANION_STATES.SUPPORTIVE]: "soft-pulse",
  [COMPANION_STATES.GENTLE_ERROR]: "soft-pulse",
});

export function getCompanionTimePeriod(value = new Date()) {
  let hour;

  if (Number.isInteger(value)) {
    hour = value;
  } else {
    try {
      hour = value?.getHours();
    } catch {
      return null;
    }
  }

  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    return null;
  }
  if (hour >= 5 && hour < 12) {
    return COMPANION_TIME_PERIODS.MORNING;
  }
  if (hour >= 12 && hour < 18) {
    return COMPANION_TIME_PERIODS.AFTERNOON;
  }
  if (hour >= 18) {
    return COMPANION_TIME_PERIODS.EVENING;
  }
  return COMPANION_TIME_PERIODS.LATE_NIGHT;
}

function getMessagesForState(state, options = {}) {
  if (
    state === COMPANION_STATES.RESULT_READY &&
    options.lightTeasing === true
  ) {
    return COMPANION_LIGHT_TEASING_MESSAGES;
  }

  if (
    state === COMPANION_STATES.IDLE &&
    COMPANION_TIME_MESSAGES[options.timePeriod]
  ) {
    return COMPANION_TIME_MESSAGES[options.timePeriod];
  }

  return (
    COMPANION_MESSAGES[state] ??
    COMPANION_MESSAGES[COMPANION_STATES.GENTLE_ERROR]
  );
}

export function getCompanionMessage(
  state,
  messageIndex = 0,
  options = {},
) {
  const safeState = normalizeCompanionState(state);
  const messages = getMessagesForState(safeState, options);
  const safeIndex =
    Number.isInteger(messageIndex) && messageIndex >= 0
      ? messageIndex % messages.length
      : 0;

  return messages[safeIndex];
}

export function getCompanionMessageDetails(
  state,
  messageIndex = 0,
  options = {},
) {
  const safeState = normalizeCompanionState(state);
  const message = getCompanionMessage(
    safeState,
    messageIndex,
    options,
  );

  return Object.freeze({
    message,
    animation:
      COMPANION_MESSAGE_ANIMATIONS[safeState] ??
      COMPANION_MESSAGE_ANIMATIONS[COMPANION_STATES.GENTLE_ERROR],
    ariaMessage: message,
  });
}

export function createCompanionMessageSelector(options = {}) {
  const random =
    typeof options.random === "function" ? options.random : Math.random;
  const now =
    typeof options.now === "function" ? options.now : () => new Date();
  const recentMessages = new Map();
  const fallbackCursors = new Map();
  const recentHistoryLimit = 3;
  let initialIdleHandled = false;

  return function selectCompanionMessage(state) {
    const safeState = normalizeCompanionState(state);
    let timePeriod = null;

    if (
      safeState === COMPANION_STATES.IDLE &&
      !initialIdleHandled
    ) {
      initialIdleHandled = true;
      try {
        timePeriod = getCompanionTimePeriod(now());
      } catch {
        timePeriod = null;
      }
    }

    const messageOptions = { timePeriod, lightTeasing: false };
    let messages = getMessagesForState(safeState, messageOptions);
    const cursorKey = `${safeState}:${timePeriod ?? "default"}`;
    let nextIndex;

    try {
      const randomValue = random();
      if (Number.isFinite(randomValue)) {
        const normalizedValue = Math.min(
          1 - Number.EPSILON,
          Math.max(0, randomValue),
        );
        let poolValue = normalizedValue;

        if (safeState === COMPANION_STATES.RESULT_READY) {
          messageOptions.lightTeasing = normalizedValue >= 0.75;
          messages = getMessagesForState(safeState, messageOptions);
          poolValue = messageOptions.lightTeasing
            ? (normalizedValue - 0.75) / 0.25
            : normalizedValue / 0.75;
        }

        nextIndex = Math.floor(poolValue * messages.length);
      }
    } catch {
      // Use the deterministic cursor below.
    }

    if (!Number.isInteger(nextIndex)) {
      nextIndex = fallbackCursors.get(cursorKey) ?? 0;
      fallbackCursors.set(
        cursorKey,
        (nextIndex + 1) % messages.length,
      );
    }

    const recent = recentMessages.get(cursorKey) ?? [];
    if (messages.length > recent.length) {
      for (let offset = 0; offset < messages.length; offset += 1) {
        const candidateIndex = (nextIndex + offset) % messages.length;
        if (!recent.includes(messages[candidateIndex])) {
          nextIndex = candidateIndex;
          break;
        }
      }
    }

    recentMessages.set(
      cursorKey,
      [...recent, messages[nextIndex]].slice(-recentHistoryLimit),
    );
    return getCompanionMessageDetails(
      safeState,
      nextIndex,
      messageOptions,
    );
  };
}

export const selectCompanionMessage =
  createCompanionMessageSelector();
