import "./style.css";
import {
  appState,
  initialRestrictions,
  normalizeUiRestrictions,
  resetAppState,
} from "./appState.js";
import { initializeAnonymousSession } from "./auth/anonymousAuth.js";
import { products } from "./data/products.js";
import { resolveSeedPreferenceForSelectionMode } from "./data/selectionModePreference.js";
import {
  createOnboardingController,
  createOnboardingDraftTracker,
} from "./onboarding.js";
import {
  explainRecommendation,
  filterProducts,
  getRecommendationReason,
  pickWeightedRandom,
} from "./recommendation.js";
import {
  buildSelectionPayload,
  submitSelection,
} from "./services/selectionService.js";
import {
  buildRecommendationReasonList,
  formatRecommendationExplanation,
} from "./recommendationPresentation.js";
import { getSubmissionErrorMessage } from "./submissionFeedback.js";
import { installDiagnostics } from "./diagnostics.js";
import {
  getUserPreferences,
  getRecentSelections,
  upsertUserPreferences,
} from "./services/memoryService.js";
import {
  getUserFeedbackHistory,
  submitFeedback,
} from "./services/feedbackService.js";
import {
  enrichFeedbackHistory,
  loadEnrichedFeedbackHistory,
} from "./services/feedbackHistoryAdapter.js";
import { adjustProductsForRecommendation } from "./services/recommendationPipeline.js";
import { applySelectionModeWeightCalibration } from "./services/selectionModeWeightAdapter.js";
import { buildPersonalMemoryViewModel } from "./personalMemoryPresentation.js";
import { returnToHome } from "./pageNavigation.js";
import {
  COMPANION_LIFECYCLE_EVENTS,
  createCompanionController,
} from "./companion/companionController.js";
import { createCompanionView } from "./companion/companionView.js";
import {
  HOME_SELECTION_MODES,
  getAvailableBrands,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "./homeSelectionAdapter.js";
import { getInitialMatchReason } from "./initialMatchReason.js";
import { initializeFirstVisitSurprise } from "./surprise/firstVisitSurprise.js";
import {
  CANDIDATE_POOL_STATUSES,
  resolveCandidatePool,
} from "./candidatePoolSafety.js";

const pages = [...document.querySelectorAll("[data-page]")];
const restrictionInputs = [...document.querySelectorAll(".restriction-list input")];
const confirmButton = document.querySelector("#confirm-button");
const rerollButton = document.querySelector("#reroll-button");
const resultCard = document.querySelector("#result-card");
const rollStatus = document.querySelector("#roll-status");
const emptyResult = document.querySelector("#empty-result");
const resultActions = document.querySelector("#result-actions");
const restrictionFeedback = document.querySelector(
  "#restriction-feedback",
);
const candidatePoolNotice = document.querySelector(
  "#candidate-pool-notice",
);
const submissionFeedback = document.querySelector("#submission-feedback");
const feedbackButtons = [
  ...document.querySelectorAll("[data-sentiment]"),
];
const feedbackStatus = document.querySelector("#feedback-status");
const memoryPrompt = document.querySelector("#memory-prompt");
const memoryHomeStatus = document.querySelector("#memory-home-status");
const onboardingForm = document.querySelector("#onboarding-form");
const onboardingFeedback = document.querySelector("#onboarding-feedback");
const saveOnboardingButton = document.querySelector(
  "#save-onboarding-button",
);
const memoryViewFeedback = document.querySelector(
  "#memory-view-feedback",
);
const memoryPreferenceList = document.querySelector(
  "#memory-preference-list",
);
const memoryPreferencesEmpty = document.querySelector(
  "#memory-preferences-empty",
);
const memoryPatterns = document.querySelector("#memory-patterns");
const memoryLikedPatterns = document.querySelector(
  "#memory-liked-patterns",
);
const memoryDislikedPatterns = document.querySelector(
  "#memory-disliked-patterns",
);
const memoryPatternsEmpty = document.querySelector(
  "#memory-patterns-empty",
);
const memoryBehaviorOverview = document.querySelector(
  "#memory-behavior-overview",
);
const memoryBehaviorSummary = document.querySelector(
  "#memory-behavior-summary",
);
const memoryTrendList = document.querySelector("#memory-trend-list");
const memoryTrendsEmpty = document.querySelector("#memory-trends-empty");
const memoryHistoryList = document.querySelector("#memory-history-list");
const memoryHistoryEmpty = document.querySelector(
  "#memory-history-empty",
);
const memorySetupButton = document.querySelector("#memory-setup-button");
const brandOptions = document.querySelector("#brand-options");
const resultFields = {
  emoji: document.querySelector("#result-emoji"),
  price: document.querySelector("#result-price"),
  brand: document.querySelector("#result-brand"),
  name: document.querySelector("#result-name"),
  reason: document.querySelector("#result-reason"),
};
const confirmationFields = {
  brand: document.querySelector("#confirmation-brand"),
  name: document.querySelector("#confirmation-name"),
};
const refreshDiagnostics = installDiagnostics({ state: appState });
const onboardingController = createOnboardingController({
  getUserPreferences,
  upsertUserPreferences,
});
const onboardingDraft = createOnboardingDraftTracker();
const companionView = createCompanionView();
const companionController = createCompanionController({
  onPresentation: companionView.render,
});

function notifyCompanion(event) {
  try {
    companionController.dispatch(event);
  } catch {
    // Companion is optional; core UI flows must continue without it.
  }
}

function resetCompanion() {
  try {
    companionController.reset();
  } catch {
    // Companion reset is optional; navigation must continue without it.
  }
}

function createTextElement(tagName, text, className = "") {
  const element = document.createElement(tagName);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function renderMemoryViewFeedback(status, message = "") {
  memoryViewFeedback.hidden = !message;
  memoryViewFeedback.textContent = message;
  memoryViewFeedback.classList.toggle(
    "memory-view-feedback--error",
    status === "error",
  );
}

function renderPersonalMemory() {
  const viewModel = buildPersonalMemoryViewModel({
    preferences: appState.memory.preferences,
    recentSelections: appState.memory.recentSelections,
    feedbackHistory: appState.memory.feedbackHistory,
    products,
  });

  memoryPreferenceList.replaceChildren(
    ...viewModel.preferenceItems.map((item) => {
      const row = document.createElement("div");
      row.className = "memory-preference-item";
      row.append(
        createTextElement("span", item.icon),
        createTextElement("span", item.label, "memory-preference-item__label"),
        createTextElement("strong", item.value),
      );
      return row;
    }),
  );
  memoryPreferenceList.hidden = !viewModel.hasPreferences;
  memoryPreferencesEmpty.hidden = viewModel.hasPreferences;
  memorySetupButton.textContent = viewModel.hasPreferences
    ? "更新我的口味"
    : "设置我的口味";

  function renderPatternItems(container, patterns) {
    const items = patterns.map((pattern) => {
        const item = document.createElement("li");
        item.append(
          createTextElement("span", pattern.icon),
          createTextElement("span", pattern.label),
          createTextElement("strong", `×${pattern.count}`),
        );
        return item;
      });

    if (items.length === 0) {
      const emptyItem = createTextElement(
        "li",
        "暂时没有",
        "memory-pattern-list__empty",
      );
      items.push(emptyItem);
    }

    container.replaceChildren(...items);
  }

  renderPatternItems(memoryLikedPatterns, viewModel.likedPatterns);
  renderPatternItems(
    memoryDislikedPatterns,
    viewModel.dislikedPatterns,
  );
  memoryPatterns.hidden = !viewModel.hasFeedbackPatterns;
  memoryPatternsEmpty.hidden = viewModel.hasFeedbackPatterns;

  memoryBehaviorSummary.textContent = viewModel.behaviorSummary;
  memoryBehaviorOverview.hidden = !viewModel.behaviorSummary;
  memoryTrendList.replaceChildren(
    ...viewModel.recentTrends.map((trend) =>
      createTextElement("li", trend),
    ),
  );
  memoryTrendList.hidden = !viewModel.hasTrends;
  memoryTrendsEmpty.hidden = viewModel.hasTrends;

  memoryHistoryList.replaceChildren(
    ...viewModel.historyItems.map((item) => {
      const row = document.createElement("li");
      const time = createTextElement("time", item.time);
      row.append(
        createTextElement("strong", item.name),
        createTextElement("span", item.brand),
        time,
      );
      return row;
    }),
  );
  memoryHistoryList.hidden = !viewModel.hasHistory;
  memoryHistoryEmpty.hidden = viewModel.hasHistory;
}

async function refreshPersonalMemory() {
  renderPersonalMemory();

  if (!appState.auth.userId) {
    renderMemoryViewFeedback(
      "error",
      "云端身份暂时不可用，当前展示本地已加载的内容",
    );
    return;
  }

  renderMemoryViewFeedback("loading", "正在更新记忆…");
  const [preferencesResult, historyResult, feedbackResult] =
    await Promise.allSettled([
      getUserPreferences(appState.auth.userId),
      getRecentSelections(appState.auth.userId, 10),
      getUserFeedbackHistory(appState.auth.userId),
    ]);
  const errors = [];

  if (preferencesResult.status === "fulfilled") {
    appState.memory.preferences = preferencesResult.value;
  } else {
    errors.push(preferencesResult.reason);
  }

  if (historyResult.status === "fulfilled") {
    appState.memory.recentSelections = historyResult.value;
  } else {
    errors.push(historyResult.reason);
  }

  if (feedbackResult.status === "fulfilled") {
    appState.memory.feedbackHistory = enrichFeedbackHistory(
      feedbackResult.value,
      appState.memory.recentSelections,
      products,
    );
  } else {
    appState.memory.feedbackHistory = [];
    console.error(
      "Feedback memory refresh failed; showing V0.3 memory only.",
      feedbackResult.reason,
    );
  }

  renderPersonalMemory();

  if (errors.length > 0) {
    appState.memory.error = errors[0];
    console.error(
      "Personal memory view refresh failed; using cached data.",
      errors[0],
    );
    renderMemoryViewFeedback(
      "error",
      "暂时无法更新全部内容，已展示目前保存的记忆",
    );
  } else {
    appState.memory.error = null;
    renderMemoryViewFeedback("success");
  }
}

function renderMemoryPrompt(visible) {
  memoryPrompt.hidden = !visible;
}

function renderOnboardingFeedback(status, message = "") {
  const isSaving = status === "saving";
  const isError = status === "error";

  saveOnboardingButton.disabled = isSaving;
  saveOnboardingButton.setAttribute("aria-busy", String(isSaving));
  saveOnboardingButton.textContent = isSaving ? "正在保存…" : "记住这些";
  onboardingFeedback.hidden = !message;
  onboardingFeedback.textContent = message;
  onboardingFeedback.classList.toggle(
    "onboarding-feedback--error",
    isError,
  );
}

function populateOnboardingForm(preferences = {}) {
  const categories = new Set(preferences.preferred_categories ?? []);
  const tasteProfiles = new Set(
    preferences.preferred_taste_profiles ?? [],
  );

  onboardingForm
    .querySelectorAll('input[name="preferred_categories"]')
    .forEach((input) => {
      input.checked = categories.has(input.value);
    });
  onboardingForm
    .querySelectorAll('input[name="preferred_taste_profiles"]')
    .forEach((input) => {
      input.checked = tasteProfiles.has(input.value);
    });

  const sweetness =
    preferences.preferred_sweetness_level ?? "any";
  const temperature = preferences.preferred_temperature ?? "any";
  const sweetnessInput = onboardingForm.querySelector(
    `input[name="preferred_sweetness_level"][value="${sweetness}"]`,
  );
  const temperatureInput = onboardingForm.querySelector(
    `input[name="preferred_temperature"][value="${temperature}"]`,
  );

  if (sweetnessInput) sweetnessInput.checked = true;
  if (temperatureInput) temperatureInput.checked = true;
}

function collectOnboardingInput() {
  const formData = new FormData(onboardingForm);

  return {
    preferred_categories: formData.getAll("preferred_categories"),
    preferred_taste_profiles: formData.getAll(
      "preferred_taste_profiles",
    ),
    preferred_sweetness_level:
      formData.get("preferred_sweetness_level") ?? "any",
    preferred_temperature:
      formData.get("preferred_temperature") ?? "any",
  };
}

function openOnboardingPage() {
  if (onboardingDraft.shouldHydrate()) {
    populateOnboardingForm(appState.memory.preferences ?? {});
  }
  renderOnboardingFeedback("idle");
  showPage("onboarding");
}

function renderSubmissionState(status, message = "") {
  const isSubmitting = status === "submitting";
  const isError = status === "error";

  confirmButton.disabled = isSubmitting;
  confirmButton.classList.toggle("is-loading", isSubmitting);
  confirmButton.setAttribute("aria-busy", String(isSubmitting));
  confirmButton.textContent = isSubmitting
    ? "正在保存…"
    : isError
      ? "再试一次"
      : "就这个";

  submissionFeedback.hidden = !message;
  submissionFeedback.textContent = message;
  submissionFeedback.classList.toggle("submission-feedback--error", isError);
  refreshDiagnostics();
}

function renderFeedbackState(status, sentiment = null, message = "") {
  const isSubmitting = status === "submitting";
  const isError = status === "error";

  feedbackButtons.forEach((button) => {
    button.disabled = isSubmitting;
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.sentiment === sentiment),
    );
  });

  feedbackStatus.hidden = !message;
  feedbackStatus.textContent = message;
  feedbackStatus.classList.toggle("feedback-status--error", isError);
}

function showPage(pageName) {
  appState.currentPage = pageName;

  pages.forEach((page) => {
    page.hidden = page.dataset.page !== pageName;
  });

  window.scrollTo({ top: 0, behavior: "auto" });
  document.querySelector(`[data-page="${pageName}"] h1`)?.focus({ preventScroll: true });
  if (pageName === "home") resetCompanion();
}

function syncRestrictions() {
  const selectedRestrictions = normalizeUiRestrictions();
  restrictionInputs.forEach((input) => {
    selectedRestrictions[input.name] = input.checked;
  });
  appState.selectedRestrictions = selectedRestrictions;
}

function renderCandidatePoolFeedback(status = null, message = "") {
  const isEmpty = status === CANDIDATE_POOL_STATUSES.EMPTY;
  restrictionFeedback.hidden = !isEmpty || !message;
  restrictionFeedback.textContent = isEmpty ? message : "";
  candidatePoolNotice.hidden = isEmpty || !message;
  candidatePoolNotice.textContent = isEmpty ? "" : message;
}

function clearCandidatePoolFeedback() {
  renderCandidatePoolFeedback();
}

function resetInterface() {
  resetAppState();
  restrictionInputs.forEach((input) => {
    input.checked = false;
  });
  confirmButton.disabled = false;
  renderSubmissionState("idle");
  clearCandidatePoolFeedback();
  showPage("home");
}

function skipOnboarding() {
  const skipped = onboardingController.skip();
  appState.memory.onboardingStatus = skipped.status;
  renderMemoryPrompt(false);
  renderOnboardingFeedback("idle");
  showPage("home");
}

function renderResult(product, resolvedSeedPreference) {
  const hasResult = product !== null;

  resultCard.hidden = !hasResult;
  emptyResult.hidden = hasResult;
  resultActions.hidden = !hasResult;

  if (!product) return;

  resultFields.emoji.textContent = product.emoji;
  resultFields.price.textContent = `¥${product.price}`;
  resultFields.brand.textContent = product.brand;
  resultFields.name.textContent = product.name;
  const explanation = explainRecommendation(
    product,
    resolvedSeedPreference,
    {
      rollCount: appState.rollCount,
    },
  );
  const initialMatchReason = getInitialMatchReason(product, {
    selectionMode: appState.selectionMode,
    selectedGoal: appState.selectedGoal,
    selectedBrand: appState.selectedBrand,
  });
  const memoryReasons = product.memoryInfluence?.reasons ?? [];
  explanation.reasons = buildRecommendationReasonList({
    dynamicReasons: explanation.reasons,
    memoryReasons,
    initialMatchReason,
  });
  resultFields.reason.textContent = formatRecommendationExplanation(
    explanation,
    getRecommendationReason(product, appState.selectedGoal),
  );
}

function renderConfirmation(product) {
  confirmationFields.brand.textContent = product.brand;
  confirmationFields.name.textContent = product.name;
}

function applyHomeSelectionState(selectionState) {
  clearCandidatePoolFeedback();
  appState.selectionMode = selectionState.selectionMode;
  appState.selectedGoal = selectionState.selectedGoal;
  appState.selectedBrand = selectionState.selectedBrand;
}

function startDirectHomeSelection(selectionState) {
  applyHomeSelectionState(selectionState);
  appState.selectedRestrictions = { ...initialRestrictions };
  restrictionInputs.forEach((input) => {
    input.checked = false;
  });
  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  prepareResult("surprise");
}

function renderBrandOptions() {
  brandOptions.replaceChildren(
    ...getAvailableBrands(products).map((brand) => {
      const button = document.createElement("button");
      button.className = "brand-option";
      button.type = "button";
      button.dataset.brand = brand;
      button.textContent = brand;
      return button;
    }),
  );
}

function prepareResult(mode = "filtered", isReroll = false) {
  const adjustedProducts = adjustProductsForRecommendation({
    products,
    memory: appState.memory,
    feedbackHistory: appState.memory.feedbackHistory,
  });
  const selectionState = {
    selectionMode: appState.selectionMode,
    selectedBrand: appState.selectedBrand,
  };
  const selectionScopedProducts = scopeProductsForHomeSelection(
    adjustedProducts,
    selectionState,
  );
  const calibratedProducts = applySelectionModeWeightCalibration({
    adjustedProducts: selectionScopedProducts,
    catalogProducts: products,
    selectionState,
  });
  const resolvedSeedPreference =
    resolveSeedPreferenceForSelectionMode(selectionState);
  appState.selectedRestrictions = normalizeUiRestrictions(
    appState.selectedRestrictions,
  );
  const candidates = filterProducts(
    calibratedProducts,
    appState.selectedGoal,
    appState.selectedRestrictions,
  );
  const previousResultId = appState.currentResultId;
  const resolution = resolveCandidatePool(
    candidates,
    (eligibleCandidates) =>
      pickWeightedRandom(
        eligibleCandidates,
        previousResultId,
        resolvedSeedPreference,
      ),
  );

  appState.recommendationMode = mode;
  appState.previousResultId = previousResultId;
  appState.currentResultId = resolution.product?.id ?? null;
  appState.rollCount = isReroll ? appState.rollCount + 1 : 0;

  if (!resolution.canRecommend) {
    renderCandidatePoolFeedback(
      resolution.status,
      resolution.message,
    );
    showPage(resolution.destination);
    notifyCompanion(COMPANION_LIFECYCLE_EVENTS.APP_ERROR);
    return null;
  }

  renderCandidatePoolFeedback(
    resolution.status,
    resolution.message,
  );
  renderResult(resolution.product, resolvedSeedPreference);
  showPage(resolution.destination);
  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.RESULT_READY);
  return resolution.product;
}

document.querySelectorAll("[data-goal]").forEach((button) => {
  button.addEventListener("click", () => {
    const selectionState = getHomeSelectionState(
      button.dataset.selectionMode,
    );
    applyHomeSelectionState(selectionState);
    showPage(selectionState.nextPage);
  });
});

document
  .querySelectorAll("[data-selection-mode]:not([data-goal])")
  .forEach((button) => {
    button.addEventListener("click", () => {
      const selectionState = getHomeSelectionState(
        button.dataset.selectionMode,
      );

      if (selectionState.nextPage === "brand") {
        applyHomeSelectionState(selectionState);
        showPage("brand");
        return;
      }

      startDirectHomeSelection(selectionState);
    });
  });

brandOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-brand]");
  if (!button) return;

  startDirectHomeSelection(
    getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
      selectedBrand: button.dataset.brand,
    }),
  );
});

document
  .querySelector("#brand-back-button")
  .addEventListener("click", () => {
    showPage("home");
  });

document
  .querySelector("#open-onboarding-button")
  .addEventListener("click", openOnboardingPage);

document
  .querySelector("#open-memory-button")
  .addEventListener("click", () => {
    renderPersonalMemory();
    showPage("memory");
    void refreshPersonalMemory();
  });

document
  .querySelector("#memory-back-button")
  .addEventListener("click", () => {
    returnToHome(showPage);
  });

memorySetupButton.addEventListener("click", openOnboardingPage);

document
  .querySelector("#dismiss-onboarding-button")
  .addEventListener("click", skipOnboarding);

document
  .querySelector("#skip-onboarding-button")
  .addEventListener("click", skipOnboarding);

document
  .querySelector("#onboarding-home-button")
  .addEventListener("click", () => {
    returnToHome(showPage);
  });

onboardingForm.addEventListener("change", () => {
  onboardingDraft.markDirty();
});

onboardingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (appState.memory.onboardingStatus === "saving") return;

  appState.memory.onboardingStatus = "saving";
  appState.memory.error = null;
  renderOnboardingFeedback("saving", "正在记住你的口味…");

  try {
    const result = await onboardingController.save(
      appState.auth.userId,
      collectOnboardingInput(),
    );
    appState.memory.status = result.status;
    appState.memory.preferences = result.preferences;
    appState.memory.onboardingStatus = "saved";
    onboardingDraft.markSaved();
    renderMemoryPrompt(false);
    renderOnboardingFeedback("saved");
    memoryHomeStatus.textContent = "口味已经记住啦，今天仍按原来的方式帮你选";
    memoryHomeStatus.hidden = false;
    showPage("home");
  } catch (error) {
    appState.memory.onboardingStatus = "error";
    appState.memory.error = error;
    console.error("Personal memory save failed:", error);
    renderOnboardingFeedback(
      "error",
      "这次没有保存成功，请稍后再试；也可以先跳过继续使用",
    );
  }
});

restrictionInputs.forEach((input) => {
  input.addEventListener("change", () => {
    syncRestrictions();
    clearCandidatePoolFeedback();
  });
});

document.querySelector("#surprise-button").addEventListener("click", () => {
  applyHomeSelectionState(
    getHomeSelectionState(HOME_SELECTION_MODES.SURPRISE),
  );
  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  prepareResult("surprise");
});

renderBrandOptions();

document.querySelector("#recommend-button").addEventListener("click", () => {
  syncRestrictions();
  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  prepareResult("filtered");
});

document.querySelector("#skip-button").addEventListener("click", () => {
  syncRestrictions();
  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  prepareResult("surprise");
});

document.querySelector("#restrictions-back-button").addEventListener("click", () => {
  clearCandidatePoolFeedback();
  showPage("home");
});

rerollButton.addEventListener("click", () => {
  if (rerollButton.disabled) return;

  notifyCompanion(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  rerollButton.disabled = true;
  resultCard.hidden = true;
  rollStatus.hidden = false;

  window.setTimeout(() => {
    prepareResult(appState.recommendationMode, true);
    rollStatus.hidden = true;
    rerollButton.disabled = false;
  }, 650);
});

document.querySelector("#modify-button").addEventListener("click", () => {
  clearCandidatePoolFeedback();
  showPage("restrictions");
});
document.querySelector("#empty-modify-button").addEventListener("click", () => {
  clearCandidatePoolFeedback();
  showPage("restrictions");
});

document.querySelector("#cancel-button").addEventListener("click", resetInterface);
document.querySelector("#restart-button").addEventListener("click", resetInterface);

feedbackButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    if (appState.feedback.status === "submitting") return;

    const selectionId = appState.submission.selectionId;
    const sentiment = button.dataset.sentiment;
    appState.feedback.status = "submitting";
    appState.feedback.error = null;
    renderFeedbackState("submitting", sentiment, "正在保存反馈…");

    try {
      const feedback = await submitFeedback(selectionId, sentiment);
      const currentProduct = products.find(
        (product) => product.id === appState.currentResultId,
      );
      const [enrichedFeedback] = enrichFeedbackHistory(
        [feedback],
        [
          {
            id: selectionId,
            product_id: currentProduct?.id,
          },
        ],
        products,
      );

      if (enrichedFeedback) {
        appState.memory.feedbackHistory = [
          enrichedFeedback,
          ...appState.memory.feedbackHistory.filter(
            (item) => item.selectionId !== selectionId,
          ),
        ];
      }

      appState.feedback.status = "success";
      appState.feedback.sentiment = feedback.sentiment;
      notifyCompanion(
        feedback.sentiment === "liked"
          ? COMPANION_LIFECYCLE_EVENTS.FEEDBACK_LIKED
          : COMPANION_LIFECYCLE_EVENTS.FEEDBACK_DISLIKED,
      );
      renderFeedbackState(
        "success",
        feedback.sentiment,
        "记下啦，谢谢你的反馈",
      );
    } catch (error) {
      appState.feedback.status = "error";
      appState.feedback.error = error;
      notifyCompanion(COMPANION_LIFECYCLE_EVENTS.APP_ERROR);
      renderFeedbackState(
        "error",
        appState.feedback.sentiment,
        "这次反馈没有保存成功，请稍后再试",
      );
      console.error("Feedback submission failed:", error);
    }
  });
});

confirmButton.addEventListener("click", async () => {
  if (appState.submission.status === "submitting") return;

  appState.submission.status = "submitting";
  appState.submission.error = null;
  renderSubmissionState("submitting", "正在把这次选择保存到云端…");

  try {
    const currentProduct = products.find(
      (product) => product.id === appState.currentResultId,
    );
    if (!currentProduct) {
      throw new Error("当前推荐已经失效，请重新选择。");
    }

    const payload = buildSelectionPayload({
      userId: appState.auth.userId,
      product: currentProduct,
      selectedGoal: appState.selectedGoal,
      restrictions: appState.selectedRestrictions,
      recommendationMode: appState.recommendationMode,
      rollCount: appState.rollCount,
    });
    const selection = await submitSelection(payload);
    appState.submission.status = "success";
    appState.submission.selectionId = selection.id;
    appState.feedback = {
      status: "idle",
      error: null,
      sentiment: null,
    };
    renderSubmissionState("success");
    renderFeedbackState("idle");
    renderConfirmation(currentProduct);
    showPage("confirmation");
    notifyCompanion(
      COMPANION_LIFECYCLE_EVENTS.SELECTION_CONFIRMED,
    );
  } catch (error) {
    appState.submission.status = "error";
    appState.submission.error = error;
    notifyCompanion(COMPANION_LIFECYCLE_EVENTS.APP_ERROR);
    console.error("Selection submission failed:", error);
    renderSubmissionState(
      "error",
      getSubmissionErrorMessage(error, appState.auth),
    );
  }
});

async function initializeApp() {
  initializeFirstVisitSurprise();
  refreshDiagnostics();

  try {
    const user = await initializeAnonymousSession();
    appState.auth.userId = user.id;
    appState.auth.isAnonymous = user.is_anonymous ?? true;

    try {
      const memory = await onboardingController.load(user.id);
      appState.memory.status = memory.status;
      appState.memory.preferences = memory.preferences;
      if (onboardingDraft.shouldHydrate()) {
        populateOnboardingForm(memory.preferences ?? {});
      }
      renderMemoryPrompt(memory.shouldOffer);
    } catch (memoryError) {
      appState.memory.status = "error";
      appState.memory.error = memoryError;
      renderMemoryPrompt(false);
      console.error(
        "Personal memory load failed; continuing without memory.",
        memoryError,
      );
    }

    try {
      appState.memory.recentSelections = await getRecentSelections(
        user.id,
        10,
      );
    } catch (historyError) {
      appState.memory.recentSelections = [];
      console.error(
        "Recent selection load failed; continuing without history.",
        historyError,
      );
    }

    appState.memory.feedbackHistory =
      await loadEnrichedFeedbackHistory({
        userId: user.id,
        getUserFeedbackHistory,
        selections: appState.memory.recentSelections,
        products,
        onError(error) {
          console.error(
            "Feedback history load failed; continuing without feedback.",
            error,
          );
        },
      });

    if (appState.currentPage === "memory") {
      renderPersonalMemory();
    }
  } catch (error) {
    appState.auth.error = error;
    notifyCompanion(COMPANION_LIFECYCLE_EVENTS.APP_ERROR);
    console.error("云端连接失败，暂时使用本地模式。", error);
  } finally {
    appState.auth.initialized = true;
    refreshDiagnostics();

    if (appState.currentPage === "home") {
      showPage("home");
    } else {
      notifyCompanion(COMPANION_LIFECYCLE_EVENTS.APP_READY);
    }
  }
}

void initializeApp();
