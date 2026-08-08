import { getCompanionAsset } from "../companion/companionAssets.js";
import { COMPANION_STATES } from "../companion/companionMachine.js";

export const FIRST_VISIT_SURPRISE_COPY = Object.freeze({
  title: "今天辛苦啦 🐶",
  message: "让我陪你挑一杯吧",
});

function createInertView() {
  return Object.freeze({
    render() {
      return false;
    },
    hide() {},
    getContainer() {
      return null;
    },
  });
}

export function createFirstVisitSurpriseView(options = {}) {
  try {
    const documentRef = options.documentRef ?? globalThis.document;
    if (!documentRef?.createElement) return createInertView();

    const homePage = documentRef.querySelector('[data-page="home"]');
    const homeEntries = homePage?.querySelector(".home-choice-grid");
    if (!homePage || !homeEntries) return createInertView();

    let container = null;

    function hide() {
      if (container) container.hidden = true;
    }

    function render() {
      try {
        if (container) {
          container.hidden = false;
          return true;
        }

        const card = documentRef.createElement("aside");
        const visual = documentRef.createElement("span");
        const asset = documentRef.createElement("img");
        const assetFallback = documentRef.createElement("span");
        const copy = documentRef.createElement("div");
        const title = documentRef.createElement("h2");
        const message = documentRef.createElement("p");
        const closeButton = documentRef.createElement("button");
        const companionAsset =
          options.asset ?? getCompanionAsset(COMPANION_STATES.BOOTING);

        card.className = "first-visit-surprise";
        card.hidden = true;
        card.setAttribute("data-first-visit-surprise", "");
        card.setAttribute(
          "aria-labelledby",
          "first-visit-surprise-title",
        );
        card.setAttribute(
          "aria-describedby",
          "first-visit-surprise-message",
        );

        visual.className = "first-visit-surprise__visual";
        visual.setAttribute("aria-hidden", "true");

        asset.className = "first-visit-surprise__asset";
        asset.alt = "";
        asset.loading = "eager";
        asset.decoding = "async";

        assetFallback.className =
          "first-visit-surprise__asset-fallback";
        assetFallback.textContent = companionAsset?.fallback ?? "🐕";

        if (
          typeof companionAsset?.src === "string" &&
          companionAsset.src
        ) {
          asset.setAttribute("src", companionAsset.src);
        } else {
          asset.hidden = true;
        }

        asset.addEventListener("error", () => {
          asset.hidden = true;
        });

        copy.className = "first-visit-surprise__copy";

        title.id = "first-visit-surprise-title";
        title.textContent = FIRST_VISIT_SURPRISE_COPY.title;

        message.id = "first-visit-surprise-message";
        message.textContent = FIRST_VISIT_SURPRISE_COPY.message;

        closeButton.className = "first-visit-surprise__close";
        closeButton.type = "button";
        closeButton.textContent = "×";
        closeButton.setAttribute("aria-label", "关闭惊喜卡片");
        closeButton.addEventListener("click", hide);

        visual.append(assetFallback, asset);
        copy.append(title, message);
        card.append(visual, copy, closeButton);
        const homeCompanion = homePage.querySelector(
          '[data-companion="home"]',
        );
        homePage.insertBefore(card, homeCompanion ?? homeEntries);
        container = card;
        container.hidden = false;
        return true;
      } catch {
        if (container) container.hidden = true;
        return false;
      }
    }

    return Object.freeze({
      render,
      hide,
      getContainer() {
        return container;
      },
    });
  } catch {
    return createInertView();
  }
}

let defaultView = null;

export function renderFirstVisitSurprise() {
  defaultView ??= createFirstVisitSurpriseView();
  return defaultView.render();
}
