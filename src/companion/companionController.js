import {
  COMPANION_EVENTS,
  COMPANION_STATES,
  createCompanionMachine,
} from "./companionMachine.js";
import { getCompanionPresentation } from "./companionPresentation.js";

export const COMPANION_LIFECYCLE_EVENTS = Object.freeze({
  APP_READY: "APP_READY",
  ROLL_STARTED: "ROLL_STARTED",
  RESULT_READY: "RESULT_READY",
  SELECTION_CONFIRMED: "SELECTION_CONFIRMED",
  FEEDBACK_LIKED: "FEEDBACK_LIKED",
  FEEDBACK_DISLIKED: "FEEDBACK_DISLIKED",
  APP_ERROR: "APP_ERROR",
});

const lifecycleToMachineEvent = Object.freeze({
  [COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED]:
    COMPANION_EVENTS.ROLL_STARTED,
  [COMPANION_LIFECYCLE_EVENTS.RESULT_READY]:
    COMPANION_EVENTS.RESULT_READY,
  [COMPANION_LIFECYCLE_EVENTS.SELECTION_CONFIRMED]:
    COMPANION_EVENTS.SELECTION_CONFIRMED,
  [COMPANION_LIFECYCLE_EVENTS.FEEDBACK_LIKED]:
    COMPANION_EVENTS.FEEDBACK_LIKED,
  [COMPANION_LIFECYCLE_EVENTS.FEEDBACK_DISLIKED]:
    COMPANION_EVENTS.FEEDBACK_DISLIKED,
  [COMPANION_LIFECYCLE_EVENTS.APP_ERROR]: COMPANION_EVENTS.ERROR,
});

export function createCompanionController(options = {}) {
  const machine = options.machine ?? createCompanionMachine();
  const presentationFactory =
    options.presentationFactory ?? getCompanionPresentation;
  const onPresentation =
    typeof options.onPresentation === "function"
      ? options.onPresentation
      : null;
  let presentation = getCompanionPresentation(machine.getState());

  function publish(state) {
    try {
      presentation = presentationFactory(state);
    } catch {
      presentation = getCompanionPresentation(
        COMPANION_STATES.GENTLE_ERROR,
      );
    }

    try {
      onPresentation?.(presentation);
    } catch {
      // Companion rendering is optional and must never block the app.
    }

    return presentation;
  }

  function recover() {
    try {
      machine.send(COMPANION_EVENTS.ERROR);
    } catch {
      // A custom machine may fail; the emergency presentation is still safe.
    }
    return publish(COMPANION_STATES.GENTLE_ERROR);
  }

  return Object.freeze({
    initialize() {
      try {
        return publish(machine.start());
      } catch {
        return recover();
      }
    },

    dispatch(lifecycleEvent) {
      try {
        if (
          lifecycleEvent === COMPANION_LIFECYCLE_EVENTS.APP_READY
        ) {
          return publish(machine.start());
        }

        const machineEvent =
          lifecycleToMachineEvent[lifecycleEvent];
        if (!machineEvent) return presentation;

        return publish(machine.send(machineEvent));
      } catch {
        return recover();
      }
    },

    getPresentation() {
      return presentation;
    },

    reset() {
      try {
        return publish(machine.reset());
      } catch {
        return recover();
      }
    },
  });
}
