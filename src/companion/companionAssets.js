import {
  COMPANION_STATES,
  normalizeCompanionState,
} from "./companionMachine.js";

function createGifAsset(id, label, src) {
  return Object.freeze({
    id,
    kind: "gif",
    src,
    fallback: "🐕",
    alt: `一只${label}的吉娃娃小伙伴`,
  });
}

export const COMPANION_ASSETS = Object.freeze({
  [COMPANION_STATES.BOOTING]: createGifAsset(
    "waking-up",
    "刚刚醒来",
    "/chihuahua/IMG_9230.GIF",
  ),
  [COMPANION_STATES.IDLE]: createGifAsset(
    "home-idle",
    "乖乖陪在身边",
    "/chihuahua/IMG_9232.GIF",
  ),
  [COMPANION_STATES.THINKING]: createGifAsset(
    "sniffing",
    "认真嗅闻",
    "/chihuahua/IMG_9235.GIF",
  ),
  [COMPANION_STATES.RESULT_READY]: createGifAsset(
    "found-it",
    "竖起耳朵",
    "/chihuahua/IMG_9234.GIF",
  ),
  [COMPANION_STATES.CELEBRATING]: createGifAsset(
    "happy-dance",
    "开心转圈",
    "/chihuahua/IMG_9233.GIF",
  ),
  [COMPANION_STATES.LIKED]: createGifAsset(
    "tail-wag",
    "摇着尾巴",
    "/chihuahua/IMG_9229.GIF",
  ),
  [COMPANION_STATES.SUPPORTIVE]: createGifAsset(
    "staying-close",
    "贴心陪伴",
    "/chihuahua/IMG_9231.GIF",
  ),
  [COMPANION_STATES.GENTLE_ERROR]: createGifAsset(
    "little-sneeze",
    "轻轻打喷嚏",
    "/chihuahua/IMG_9237.GIF",
  ),
});

export function getCompanionAsset(state) {
  const safeState = normalizeCompanionState(state);
  return (
    COMPANION_ASSETS[safeState] ??
    COMPANION_ASSETS[COMPANION_STATES.GENTLE_ERROR]
  );
}
