import { getCompanionAsset } from "./companionAssets.js";
import {
  COMPANION_STATES,
  normalizeCompanionState,
} from "./companionMachine.js";
import {
  getCompanionMessageDetails,
  selectCompanionMessage,
} from "./companionMessages.js";

export function getCompanionPresentation(state, options = {}) {
  const safeState = normalizeCompanionState(state);
  const asset = getCompanionAsset(safeState);
  let messageDetails;

  try {
    messageDetails = Number.isInteger(options.messageIndex)
      ? getCompanionMessageDetails(safeState, options.messageIndex)
      : (options.messageSelector ?? selectCompanionMessage)(safeState);
  } catch {
    messageDetails = getCompanionMessageDetails(safeState, 0);
  }

  const { animation, ariaMessage, message } = messageDetails;
  const accessibilityText = `${asset.alt}。${ariaMessage}`;

  return Object.freeze({
    state: safeState,
    asset,
    message,
    gif: asset.src ?? null,
    animation,
    animationClass: `companion--animation-${animation}`,
    ariaMessage,
    accessibilityText,
    ariaLive: safeState === COMPANION_STATES.IDLE ? "off" : "polite",
  });
}
