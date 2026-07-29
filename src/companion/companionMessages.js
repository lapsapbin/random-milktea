import {
  COMPANION_STATES,
  normalizeCompanionState,
} from "./companionMachine.js";

export const COMPANION_MESSAGES = Object.freeze({
  [COMPANION_STATES.BOOTING]: Object.freeze([
    "我来啦，先抖抖耳朵。",
    "等我伸个懒腰，马上陪你。",
    "醒啦醒啦，今天也一起选。",
  ]),
  [COMPANION_STATES.IDLE]: Object.freeze([
    "慢慢选，我在旁边陪你。",
    "今天想喝点什么呀？",
    "让我陪你选一杯吧～",
    "准备好了吗？今天喝什么交给我。",
  ]),
  [COMPANION_STATES.THINKING]: Object.freeze([
    "让我认真想一下……",
    "正在偷偷翻我的奶茶小本本 👀",
    "嗯……这个选择有点难诶。",
    "让我闻闻，今天哪一杯最合心情。",
  ]),
  [COMPANION_STATES.RESULT_READY]: Object.freeze([
    "找到啦，我偷偷觉得这杯很适合今天。",
    "选好啦，我陪你一起看看这杯。",
    "就是它啦，今天的小开心先放在这里。",
    "耳朵告诉我，这杯值得你看一眼。",
  ]),
  [COMPANION_STATES.CELEBRATING]: Object.freeze([
    "选定啦，我陪你一起期待这一杯。",
    "好耶，今天的小开心已经在路上啦。",
    "就这样决定吧，辛苦的今天也甜一点。",
    "挑好啦，接下来一起等它来。",
  ]),
  [COMPANION_STATES.LIKED]: Object.freeze([
    "你喜欢就好，我也跟着开心。",
    "嘿嘿，挑对啦，这点小开心陪你收好。",
    "这杯合心意的话，今天就多一点甜。",
    "喜欢就好，下次还陪你慢慢挑。",
  ]),
  [COMPANION_STATES.SUPPORTIVE]: Object.freeze([
    "不合口味也没关系，我们换一杯看看。",
    "这一杯先放下，我陪你再挑一个。",
    "慢慢来，下一杯也许刚刚好。",
    "换个方向吧，我还在这里陪你。",
  ]),
  [COMPANION_STATES.GENTLE_ERROR]: Object.freeze([
    "刚刚卡了一下，再试一次吧。",
    "没关系，我们重新来～",
    "我还在，重新选一次就好。",
    "好像打了个小喷嚏，没事，你继续就好。",
  ]),
});

export const COMPANION_TIME_PERIODS = Object.freeze({
  MORNING: "morning",
  AFTERNOON: "afternoon",
  EVENING: "evening",
  LATE_NIGHT: "lateNight",
});

export const COMPANION_TIME_MESSAGES = Object.freeze({
  [COMPANION_TIME_PERIODS.MORNING]: Object.freeze([
    "早呀，慢慢醒，我陪你挑一杯。",
    "新的一天辛苦啦，先选一杯喜欢的。",
    "不着急，早上的第一杯慢慢挑。",
  ]),
  [COMPANION_TIME_PERIODS.AFTERNOON]: Object.freeze([
    "下午辛苦啦，我陪你挑一杯。",
    "忙到现在啦，先给自己一点小休息。",
    "慢慢挑，下午也该有一点甜。",
  ]),
  [COMPANION_TIME_PERIODS.EVENING]: Object.freeze([
    "今天辛苦啦，晚一点也陪你慢慢挑。",
    "忙完了吗？挑一杯喜欢的歇一歇。",
    "晚上好，今天也给自己一点小奖励。",
  ]),
  [COMPANION_TIME_PERIODS.LATE_NIGHT]: Object.freeze([
    "这么晚还没休息呀，我陪你慢慢挑。",
    "夜深啦，不着急，选一杯让自己舒服的。",
    "辛苦到这么晚，先陪你安静待一会儿。",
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
  if (hour >= 18 && hour < 23) {
    return COMPANION_TIME_PERIODS.EVENING;
  }
  return COMPANION_TIME_PERIODS.LATE_NIGHT;
}

function getMessagesForState(state, options = {}) {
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
  const previousMessages = new Map();
  const fallbackCursors = new Map();

  return function selectCompanionMessage(state) {
    const safeState = normalizeCompanionState(state);
    let timePeriod = null;

    if (safeState === COMPANION_STATES.IDLE) {
      try {
        timePeriod = getCompanionTimePeriod(now());
      } catch {
        timePeriod = null;
      }
    }

    const messageOptions = { timePeriod };
    const messages = getMessagesForState(
      safeState,
      messageOptions,
    );
    const cursorKey = `${safeState}:${timePeriod ?? "default"}`;
    let nextIndex;

    try {
      const randomValue = random();
      if (Number.isFinite(randomValue)) {
        const normalizedValue = Math.min(
          1 - Number.EPSILON,
          Math.max(0, randomValue),
        );
        nextIndex = Math.floor(normalizedValue * messages.length);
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

    if (
      messages.length > 1 &&
      previousMessages.get(safeState) === messages[nextIndex]
    ) {
      nextIndex = (nextIndex + 1) % messages.length;
    }

    previousMessages.set(safeState, messages[nextIndex]);
    return getCompanionMessageDetails(
      safeState,
      nextIndex,
      messageOptions,
    );
  };
}

export const selectCompanionMessage =
  createCompanionMessageSelector();
