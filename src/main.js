import "./style.css";
import { appState, resetAppState } from "./appState.js";
import { initializeAnonymousSession } from "./auth/anonymousAuth.js";
import { products } from "./data/products.js";
import { userPreference } from "./data/userPreference.js";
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

const pages = [...document.querySelectorAll("[data-page]")];
const restrictionInputs = [...document.querySelectorAll(".restriction-list input")];
const confirmButton = document.querySelector("#confirm-button");
const rerollButton = document.querySelector("#reroll-button");
const resultCard = document.querySelector("#result-card");
const rollStatus = document.querySelector("#roll-status");
const emptyResult = document.querySelector("#empty-result");
const resultActions = document.querySelector("#result-actions");
const submissionFeedback = document.querySelector("#submission-feedback");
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
  const candidates = filterProducts(
    products,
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
