export const COMPANION_STATES = Object.freeze({
  BOOTING: "booting",
  IDLE: "idle",
  THINKING: "thinking",
  RESULT_READY: "resultReady",
  CELEBRATING: "celebrating",
  LIKED: "liked",
  SUPPORTIVE: "supportive",
  GENTLE_ERROR: "gentleError",
});

export const COMPANION_EVENTS = Object.freeze({
  ROLL_STARTED: "ROLL_STARTED",
  RESULT_READY: "RESULT_READY",
  SELECTION_CONFIRMED: "SELECTION_CONFIRMED",
  FEEDBACK_LIKED: "FEEDBACK_LIKED",
  FEEDBACK_DISLIKED: "FEEDBACK_DISLIKED",
  ERROR: "ERROR",
});

const knownStates = new Set(Object.values(COMPANION_STATES));

const eventTargets = Object.freeze({
  [COMPANION_EVENTS.ROLL_STARTED]: COMPANION_STATES.THINKING,
  [COMPANION_EVENTS.RESULT_READY]: COMPANION_STATES.RESULT_READY,
  [COMPANION_EVENTS.SELECTION_CONFIRMED]: COMPANION_STATES.CELEBRATING,
  [COMPANION_EVENTS.FEEDBACK_LIKED]: COMPANION_STATES.LIKED,
  [COMPANION_EVENTS.FEEDBACK_DISLIKED]: COMPANION_STATES.SUPPORTIVE,
  [COMPANION_EVENTS.ERROR]: COMPANION_STATES.GENTLE_ERROR,
});

export function isCompanionState(state) {
  return knownStates.has(state);
}

export function normalizeCompanionState(state) {
  return isCompanionState(state)
    ? state
    : COMPANION_STATES.GENTLE_ERROR;
}

export function transitionCompanionState(currentState, event) {
  const safeCurrentState = normalizeCompanionState(currentState);
  return eventTargets[event] ?? safeCurrentState;
}

export function createCompanionMachine(options = {}) {
  let state = isCompanionState(options.initialState)
    ? options.initialState
    : COMPANION_STATES.BOOTING;

  return Object.freeze({
    getState() {
      return state;
    },

    start() {
      if (state === COMPANION_STATES.BOOTING) {
        state = COMPANION_STATES.IDLE;
      }
      return state;
    },

    send(event) {
      state = transitionCompanionState(state, event);
      return state;
    },

    reset() {
      state = COMPANION_STATES.IDLE;
      return state;
    },
  });
}
