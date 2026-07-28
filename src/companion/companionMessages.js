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
    "我觉得这个很适合今天！",
    "选好啦，看看我的决定～",
    "今天就它吧！",
    "找到啦，看看是不是你想要的。",
  ]),
  [COMPANION_STATES.CELEBRATING]: Object.freeze([
    "耶！决定啦！",
    "这个看起来不错诶！",
    "今天的快乐饮品出现了！",
    "好耶，陪你一起期待这一杯。",
  ]),
  [COMPANION_STATES.LIKED]: Object.freeze([
    "嘿嘿，被认可啦！",
    "这个方向不错，下次还可以继续找。",
    "看来这个口味很懂你。",
    "嘿嘿，这杯看来很合你口味～",
  ]),
  [COMPANION_STATES.SUPPORTIVE]: Object.freeze([
    "没关系，下次换个方向试试。",
    "奶茶这种东西就是要慢慢探索嘛。",
    "我记住啦，下次避开这个方向。",
    "没关系啦🥺 下次让我换个方向试试。",
  ]),
  [COMPANION_STATES.GENTLE_ERROR]: Object.freeze([
    "刚刚卡了一下，再试一次吧。",
    "没关系，我们重新来～",
    "我还在，重新选一次就好。",
    "好像打了个小喷嚏，没事，你继续就好。",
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

export function getCompanionMessage(state, messageIndex = 0) {
  const safeState = normalizeCompanionState(state);
  const messages =
    COMPANION_MESSAGES[safeState] ??
    COMPANION_MESSAGES[COMPANION_STATES.GENTLE_ERROR];
  const safeIndex =
    Number.isInteger(messageIndex) && messageIndex >= 0
      ? messageIndex % messages.length
      : 0;

  return messages[safeIndex];
}

export function getCompanionMessageDetails(state, messageIndex = 0) {
  const safeState = normalizeCompanionState(state);
  const message = getCompanionMessage(safeState, messageIndex);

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
  const previousIndices = new Map();
  const fallbackCursors = new Map();

  return function selectCompanionMessage(state) {
    const safeState = normalizeCompanionState(state);
    const messages =
      COMPANION_MESSAGES[safeState] ??
      COMPANION_MESSAGES[COMPANION_STATES.GENTLE_ERROR];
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
      nextIndex = fallbackCursors.get(safeState) ?? 0;
      fallbackCursors.set(
        safeState,
        (nextIndex + 1) % messages.length,
      );
    }

    if (
      messages.length > 1 &&
      previousIndices.get(safeState) === nextIndex
    ) {
      nextIndex = (nextIndex + 1) % messages.length;
    }

    previousIndices.set(safeState, nextIndex);
    return getCompanionMessageDetails(safeState, nextIndex);
  };
}

export const selectCompanionMessage =
  createCompanionMessageSelector();
