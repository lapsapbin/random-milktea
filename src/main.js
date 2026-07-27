import "./style.css";
import { appState, resetAppState } from "./appState.js";
import { initializeAnonymousSession } from "./auth/anonymousAuth.js";
import { products } from "./data/products.js";
import { userPreference } from "./data/userPreference.js";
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
import { formatRecommendationExplanation } from "./recommendationPresentation.js";
import { getSubmissionErrorMessage } from "./submissionFeedback.js";
import { installDiagnostics } from "./diagnostics.js";
import {
  getUserPreferences,
  getRecentSelections,
  upsertUserPreferences,
} from "./services/memoryService.js";
import { adjustProductsWithMemory } from "./services/memoryAdapter.js";
import { buildPersonalMemoryViewModel } from "./personalMemoryPresentation.js";
import { returnToHome } from "./pageNavigation.js";

const pages = [...document.querySelectorAll("[data-page]")];
const restrictionInputs = [...document.querySelectorAll(".restriction-list input")];
const confirmButton = document.querySelector("#confirm-button");
const rerollButton = document.querySelector("#reroll-button");
const resultCard = document.querySelector("#result-card");
const rollStatus = document.querySelector("#roll-status");
const emptyResult = document.querySelector("#empty-result");
const resultActions = document.querySelector("#result-actions");
const submissionFeedback = document.querySelector("#submission-feedback");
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
const memoryTrendList = document.querySelector("#memory-trend-list");
const memoryTrendsEmpty = document.querySelector("#memory-trends-empty");
const memoryHistoryList = document.querySelector("#memory-history-list");
const memoryHistoryEmpty = document.querySelector(
  "#memory-history-empty",
);
const memorySetupButton = document.querySelector("#memory-setup-button");
const resultFields = {
  emoji: document.querySelector("#result-emoji"),
  price: document.querySelector("#result-price"),
  brand: document.querySelector("#result-brand"),
  name: document.querySelector("#result-name"),
  order: document.querySelector("#result-order"),
  reason: document.querySelector("#result-reason"),
};
const confirmationFields = {
  brand: document.querySelector("#confirmation-brand"),
  name: document.querySelector("#confirmation-name"),
  order: document.querySelector("#confirmation-order"),
};
const refreshDiagnostics = installDiagnostics({ state: appState });
const onboardingController = createOnboardingController({
  getUserPreferences,
  upsertUserPreferences,
});
const onboardingDraft = createOnboardingDraftTracker();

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

  memoryTrendList.replaceChildren(
    ...viewModel.trends.map((trend) =>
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
      "云端身份暂时不可用，当前展示本地已加载的内容。",
    );
    return;
  }

  renderMemoryViewFeedback("loading", "正在更新记忆…");
  const [preferencesResult, historyResult] = await Promise.allSettled([
    getUserPreferences(appState.auth.userId),
    getRecentSelections(appState.auth.userId, 10),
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

  renderPersonalMemory();

  if (errors.length > 0) {
    appState.memory.error = errors[0];
    console.error(
      "Personal memory view refresh failed; using cached data.",
      errors[0],
    );
    renderMemoryViewFeedback(
      "error",
      "暂时无法更新全部内容，已展示目前保存的记忆。",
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

function showPage(pageName) {
  appState.currentPage = pageName;

  pages.forEach((page) => {
    page.hidden = page.dataset.page !== pageName;
  });

  window.scrollTo({ top: 0, behavior: "auto" });
  document.querySelector(`[data-page="${pageName}"] h1`)?.focus({ preventScroll: true });
}

function syncRestrictions() {
  restrictionInputs.forEach((input) => {
    appState.selectedRestrictions[input.name] = input.checked;
  });
}

function resetInterface() {
  resetAppState();
  restrictionInputs.forEach((input) => {
    input.checked = false;
  });
  confirmButton.disabled = false;
  renderSubmissionState("idle");
  showPage("home");
}

function skipOnboarding() {
  const skipped = onboardingController.skip();
  appState.memory.onboardingStatus = skipped.status;
  renderMemoryPrompt(false);
  renderOnboardingFeedback("idle");
  showPage("home");
}

function renderResult(product) {
  const hasResult = product !== null;

  resultCard.hidden = !hasResult;
  emptyResult.hidden = hasResult;
  resultActions.hidden = !hasResult;

  if (!product) return;

  resultFields.emoji.textContent = product.emoji;
  resultFields.price.textContent = `¥${product.price}`;
  resultFields.brand.textContent = product.brand;
  resultFields.name.textContent = product.name;
  resultFields.order.textContent = product.defaultOrder;
  const explanation = explainRecommendation(product, userPreference, {
    rollCount: appState.rollCount,
  });
  const memoryReasons = product.memoryInfluence?.reasons ?? [];
  const rerollReasons = explanation.reasons.filter(
    (reason) => reason === "换个口味看看",
  );
  const regularReasons = explanation.reasons.filter(
    (reason) => reason !== "换个口味看看",
  );
  explanation.reasons = [
    ...rerollReasons,
    ...memoryReasons,
    ...regularReasons,
  ];
  resultFields.reason.textContent = formatRecommendationExplanation(
    explanation,
    getRecommendationReason(product, appState.selectedGoal),
  );
}

function renderConfirmation(product) {
  confirmationFields.brand.textContent = product.brand;
  confirmationFields.name.textContent = product.name;
  confirmationFields.order.textContent = product.defaultOrder;
}

function prepareResult(mode = "filtered", isReroll = false) {
  const memoryAdjustedProducts = adjustProductsWithMemory(
    appState.memory,
    products,
  );
  const candidates = filterProducts(
    memoryAdjustedProducts,
    appState.selectedGoal,
    appState.selectedRestrictions,
  );
  const previousResultId = appState.currentResultId;
  const result = pickWeightedRandom(
    candidates,
    previousResultId,
    userPreference,
  );

  appState.recommendationMode = mode;
  appState.previousResultId = previousResultId;
  appState.currentResultId = result?.id ?? null;
  appState.rollCount = isReroll ? appState.rollCount + 1 : 0;
  renderResult(result);
  showPage("result");
}

document.querySelectorAll("[data-goal]").forEach((button) => {
  button.addEventListener("click", () => {
    appState.selectedGoal = button.dataset.goal;
    showPage("restrictions");
  });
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
    memoryHomeStatus.textContent = "口味已经记住啦，今天仍按原来的方式帮你选。";
    memoryHomeStatus.hidden = false;
    showPage("home");
  } catch (error) {
    appState.memory.onboardingStatus = "error";
    appState.memory.error = error;
    console.error("Personal memory save failed:", error);
    renderOnboardingFeedback(
      "error",
      "这次没有保存成功，请稍后再试；也可以先跳过继续使用。",
    );
  }
});

restrictionInputs.forEach((input) => {
  input.addEventListener("change", syncRestrictions);
});

document.querySelector("#surprise-button").addEventListener("click", () => {
  appState.selectedGoal = null;
  prepareResult("surprise");
});

document.querySelector("#recommend-button").addEventListener("click", () => {
  syncRestrictions();
  prepareResult("filtered");
});

document.querySelector("#skip-button").addEventListener("click", () => {
  syncRestrictions();
  prepareResult("surprise");
});

document.querySelector("#restrictions-back-button").addEventListener("click", () => {
  showPage("home");
});

rerollButton.addEventListener("click", () => {
  if (rerollButton.disabled) return;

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
  showPage("restrictions");
});
document.querySelector("#empty-modify-button").addEventListener("click", () => {
  showPage("restrictions");
});

document.querySelector("#cancel-button").addEventListener("click", resetInterface);
document.querySelector("#restart-button").addEventListener("click", resetInterface);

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
    renderSubmissionState("success");
    renderConfirmation(currentProduct);
    showPage("confirmation");
  } catch (error) {
    appState.submission.status = "error";
    appState.submission.error = error;
    console.error("Selection submission failed:", error);
    renderSubmissionState(
      "error",
      getSubmissionErrorMessage(error, appState.auth),
    );
  }
});

async function initializeApp() {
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

    if (appState.currentPage === "memory") {
      renderPersonalMemory();
    }
  } catch (error) {
    appState.auth.error = error;
    console.error("云端连接失败，暂时使用本地模式。", error);
  } finally {
    appState.auth.initialized = true;
    refreshDiagnostics();

    if (appState.currentPage === "home") {
      showPage("home");
    }
  }
}

void initializeApp();
