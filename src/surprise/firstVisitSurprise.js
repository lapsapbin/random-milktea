import { renderFirstVisitSurprise } from "./firstVisitSurpriseView.js";

export const FIRST_VISIT_SURPRISE_STORAGE_KEY =
  "sipplz:first-visit-surprise:v0.5.1";
export const FIRST_VISIT_SURPRISE_STORAGE_VALUE = "shown";

function getBrowserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createFirstVisitSurprise(options = {}) {
  const hasExplicitStorage = Object.prototype.hasOwnProperty.call(
    options,
    "storage",
  );
  const resolveStorage =
    typeof options.resolveStorage === "function"
      ? options.resolveStorage
      : () =>
          hasExplicitStorage ? options.storage : getBrowserStorage();
  const render =
    typeof options.render === "function"
      ? options.render
      : renderFirstVisitSurprise;
  let shownInMemory = false;

  function initialize() {
    if (shownInMemory) {
      return {
        status: "already-shown",
        shown: false,
        persisted: false,
      };
    }

    let storage = null;
    let wasPersisted = false;

    try {
      storage = resolveStorage();
      wasPersisted =
        storage?.getItem(FIRST_VISIT_SURPRISE_STORAGE_KEY) ===
        FIRST_VISIT_SURPRISE_STORAGE_VALUE;
    } catch {
      storage = null;
    }

    if (wasPersisted) {
      shownInMemory = true;
      return {
        status: "already-shown",
        shown: false,
        persisted: true,
      };
    }

    let rendered = false;
    try {
      rendered = render() === true;
    } catch {
      rendered = false;
    }

    if (!rendered) {
      return {
        status: "render-failed",
        shown: false,
        persisted: false,
      };
    }

    shownInMemory = true;
    let persisted = false;

    try {
      storage?.setItem(
        FIRST_VISIT_SURPRISE_STORAGE_KEY,
        FIRST_VISIT_SURPRISE_STORAGE_VALUE,
      );
      persisted = storage !== null;
    } catch {
      persisted = false;
    }

    return {
      status: "shown",
      shown: true,
      persisted,
    };
  }

  return Object.freeze({ initialize });
}

let defaultSurprise = null;

export function initializeFirstVisitSurprise() {
  try {
    defaultSurprise ??= createFirstVisitSurprise();
    return defaultSurprise.initialize();
  } catch {
    return {
      status: "unavailable",
      shown: false,
      persisted: false,
    };
  }
}
