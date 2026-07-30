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
    "我在这儿，慢慢选",
    "先歇一会儿，想喝什么交给我",
    "今天已经做得很好啦",
    "不着急，我们慢慢来",
    "想不出来也没关系",
    "先看看今天的心情",
    "累了就停一会儿，我陪你",
    "挑杯喜欢的，再继续忙吧",
    "今天想喝点什么呀？",
    "准备好了吗？今天喝什么交给我",
  ]),
  [COMPANION_STATES.THINKING]: Object.freeze([
    "让我认真想一下……",
    "我看看哪一杯最像今天的你",
    "先别费脑子，让我想想",
    "马上就好，我认真挑一杯",
    "候选好多，让小狗闻一闻",
    "嗯……这个选择有点难诶",
    "让我看看今天适合什么味道",
    "耳朵竖起来，认真挑选中",
    "再等一小会儿",
    "今天的这一杯，要好好选",
    "我在几杯之间犹豫一下",
    "快找到啦，再闻一闻",
  ]),
  [COMPANION_STATES.RESULT_READY]: Object.freeze([
    "这杯看起来刚刚好",
    "今天就先看看它",
    "我觉得这杯很适合现在",
    "找到一杯想递给你的",
    "选好啦，我陪你一起看看这杯",
    "今天的小开心先放在这里",
    "耳朵告诉我，这杯值得看一眼",
    "也许今天就是这一杯",
    "它好像在向你招手",
    "先看看这杯合不合心意",
    "这杯的感觉和今天很搭",
    "找到了，递给你看看",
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
    "看来这次挑对啦",
    "你喜欢就好，我也跟着开心",
    "这杯合心意就好",
    "嗯，这个味道可以留下",
    "喜欢的话，下次还可以看看它",
  ]),
  [COMPANION_STATES.SUPPORTIVE]: Object.freeze([
    "不喜欢也没关系，我们换一杯",
    "这一杯不合适，那就再看看",
    "没关系，小狗重新挑",
    "划掉它，我们继续",
    "这一杯先放下，我陪你再挑一个",
    "慢慢来，下一杯也许刚刚好",
    "换个方向吧，我还在这里陪你",
    "口味不对很正常，再选一次就好",
    "不用勉强喜欢，我们继续找",
    "再给我一次机会，换个味道看看",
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

export const COMPANION_TIME_PERIODS = Object.freeze({
  MORNING: "morning",
  AFTERNOON: "afternoon",
  EVENING: "evening",
  LATE_NIGHT: "lateNight",
});

export const COMPANION_TIME_MESSAGES = Object.freeze({
  [COMPANION_TIME_PERIODS.MORNING]: Object.freeze([
    "早呀，慢慢醒，我陪你挑一杯",
    "新的一天开始啦，先选一杯喜欢的",
    "不着急，早上的第一杯慢慢挑",
    "还没完全醒也没关系，我在这儿",
  ]),
  [COMPANION_TIME_PERIODS.AFTERNOON]: Object.freeze([
    "忙到现在啦，先给自己一点小休息",
    "慢慢挑，下午也该有一点甜",
    "下午好，我陪你歇一会儿",
    "先停一下，看看想喝什么",
  ]),
  [COMPANION_TIME_PERIODS.EVENING]: Object.freeze([
    "今天辛苦啦，晚一点也陪你慢慢挑",
    "忙完了吗？挑一杯喜欢的歇一歇",
    "晚上好，今天也给自己一点小奖励",
    "一天快结束啦，先照顾一下自己",
  ]),
  [COMPANION_TIME_PERIODS.LATE_NIGHT]: Object.freeze([
    "这么晚还没休息呀，我陪你慢慢挑",
    "夜深啦，不着急，选一杯让自己舒服的",
    "忙到这么晚，先陪你安静待一会儿",
    "夜里慢一点也没关系",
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
  const recentMessages = new Map();
  const fallbackCursors = new Map();
  const recentHistoryLimit = 3;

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
