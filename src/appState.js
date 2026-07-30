export const initialRestrictions = {
  noCaffeine: false,
  lowSugar: false,
  noIce: false,
  noDairy: false,
  underThirty: false,
};

export function normalizeUiRestrictions(restrictions = {}) {
  return {
    ...initialRestrictions,
    ...restrictions,
    noIce: false,
  };
}

export const appState = {
  currentPage: "home",
  selectionMode: "surprise",
  selectedGoal: null,
  selectedBrand: null,
  selectedRestrictions: { ...initialRestrictions },
  recommendationMode: "filtered",
  currentResultId: null,
  previousResultId: null,
  rollCount: 0,
  auth: {
    initialized: false,
    userId: null,
    isAnonymous: true,
    error: null,
  },
  memory: {
    status: "idle",
    preferences: null,
    recentSelections: [],
    feedbackHistory: [],
    onboardingStatus: "idle",
    error: null,
  },
  submission: {
    status: "idle",
    error: null,
    selectionId: null,
  },
  feedback: {
    status: "idle",
    error: null,
    sentiment: null,
  },
};

export function resetAppState() {
  appState.currentPage = "home";
  appState.selectionMode = "surprise";
  appState.selectedGoal = null;
  appState.selectedBrand = null;
  appState.selectedRestrictions = { ...initialRestrictions };
  appState.recommendationMode = "filtered";
  appState.currentResultId = null;
  appState.previousResultId = null;
  appState.rollCount = 0;
  appState.submission = {
    status: "idle",
    error: null,
    selectionId: null,
  };
  appState.feedback = {
    status: "idle",
    error: null,
    sentiment: null,
  };
}
