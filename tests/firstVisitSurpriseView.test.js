import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  FIRST_VISIT_SURPRISE_COPY,
  createFirstVisitSurpriseView,
} from "../src/surprise/firstVisitSurpriseView.js";
import { getCompanionAsset } from "../src/companion/companionAssets.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.attributes = new Map();
    this.children = [];
    this.className = "";
    this.hidden = false;
    this.id = "";
    this.listeners = new Map();
    this.textContent = "";
    this.focusCount = 0;
  }

  append(...children) {
    this.children.push(...children);
  }

  insertBefore(child, anchor) {
    const index = this.children.indexOf(anchor);
    if (index < 0) throw new Error("anchor missing");
    this.children.splice(index, 0, child);
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  addEventListener(event, listener) {
    this.listeners.set(event, listener);
  }

  dispatchEvent(event) {
    this.listeners.get(event)?.();
  }

  focus() {
    this.focusCount += 1;
  }
}

function createFakeDocument() {
  const homePage = new FakeElement("section");
  const homeCompanion = new FakeElement("aside");
  const homeEntries = new FakeElement("div");
  const homeEntry = new FakeElement("button");
  homeEntries.children.push(homeEntry);
  homePage.children.push(homeCompanion, homeEntries);
  homePage.querySelector = (selector) => {
    if (selector === '[data-companion="home"]') return homeCompanion;
    if (selector === ".home-choice-grid") return homeEntries;
    return null;
  };

  return {
    homeCompanion,
    homeEntries,
    homeEntry,
    homePage,
    documentRef: {
      createElement(tagName) {
        return new FakeElement(tagName);
      },
      querySelector(selector) {
        return selector === '[data-page="home"]' ? homePage : null;
      },
    },
  };
}

test("view renders a non-modal inline gift card with the required copy", () => {
  const {
    documentRef,
    homeCompanion,
    homeEntries,
    homePage,
  } = createFakeDocument();
  const view = createFirstVisitSurpriseView({ documentRef });

  assert.equal(view.render(), true);
  const card = view.getContainer();
  const [visual, copy, closeButton] = card.children;
  const [assetFallback, asset] = visual.children;
  const [title, message] = copy.children;

  assert.equal(homePage.children[0], card);
  assert.equal(homePage.children[1], homeCompanion);
  assert.equal(homePage.children[2], homeEntries);
  assert.equal(card.tagName, "aside");
  assert.equal(card.hidden, false);
  assert.equal(card.getAttribute("role"), null);
  assert.equal(card.getAttribute("aria-modal"), null);
  assert.equal(visual.getAttribute("aria-hidden"), "true");
  assert.equal(
    asset.getAttribute("src"),
    getCompanionAsset(COMPANION_STATES.BOOTING).src,
  );
  assert.equal(assetFallback.textContent, "🐕");
  assert.equal(title.textContent, FIRST_VISIT_SURPRISE_COPY.title);
  assert.equal(message.textContent, FIRST_VISIT_SURPRISE_COPY.message);
  assert.doesNotMatch(message.textContent, /[。.]\s*$/u);
  assert.equal(closeButton.tagName, "button");
  assert.equal(closeButton.type, "button");
  assert.equal(closeButton.focusCount, 0);
  assert.equal(card.focusCount, 0);
});

test("view reuses one Chihuahua asset and falls back when it fails", () => {
  const { documentRef } = createFakeDocument();
  const view = createFirstVisitSurpriseView({ documentRef });

  assert.equal(view.render(), true);
  const firstCard = view.getContainer();
  const visual = firstCard.children[0];
  const [assetFallback, asset] = visual.children;

  assert.equal(view.render(), true);
  assert.equal(view.getContainer(), firstCard);
  assert.equal(visual.children.length, 2);

  asset.dispatchEvent("error");
  assert.equal(asset.hidden, true);
  assert.equal(assetFallback.hidden, false);
  assert.equal(assetFallback.textContent, "🐕");
});

test("missing Chihuahua source renders the fallback without failing the card", () => {
  const { documentRef } = createFakeDocument();
  const view = createFirstVisitSurpriseView({
    documentRef,
    asset: {
      src: null,
      fallback: "🐶",
    },
  });

  assert.equal(view.render(), true);
  const [assetFallback, asset] =
    view.getContainer().children[0].children;
  assert.equal(asset.hidden, true);
  assert.equal(assetFallback.textContent, "🐶");
});

test("close button hides the card without moving focus", () => {
  const { documentRef } = createFakeDocument();
  const view = createFirstVisitSurpriseView({ documentRef });
  view.render();
  const card = view.getContainer();
  const closeButton = card.children[2];

  closeButton.dispatchEvent("click");

  assert.equal(card.hidden, true);
  assert.equal(closeButton.focusCount, 0);
});

test("rendering the card does not intercept an existing home entry click", () => {
  const { documentRef, homeEntry } = createFakeDocument();
  let selectionCount = 0;
  homeEntry.addEventListener("click", () => {
    selectionCount += 1;
  });
  const view = createFirstVisitSurpriseView({ documentRef });

  assert.equal(view.render(), true);
  homeEntry.dispatchEvent("click");

  assert.equal(selectionCount, 1);
});

test("missing mounts and rendering errors fail closed", () => {
  const missingMountView = createFirstVisitSurpriseView({
    documentRef: {
      createElement(tagName) {
        return new FakeElement(tagName);
      },
      querySelector() {
        return null;
      },
    },
  });
  const brokenView = createFirstVisitSurpriseView({
    documentRef: {
      createElement() {
        throw new Error("DOM unavailable");
      },
      querySelector() {
        return new FakeElement("section");
      },
    },
  });

  assert.equal(missingMountView.render(), false);
  assert.equal(brokenView.render(), false);
  assert.equal(missingMountView.getContainer(), null);
  assert.equal(brokenView.getContainer(), null);
});

test("surprise styles reuse tokens and disable reveal motion when requested", async () => {
  const styles = await readFile(
    new URL("../src/style.css", import.meta.url),
    "utf8",
  );

  assert.match(styles, /\.first-visit-surprise\s*\{/);
  assert.match(
    styles,
    /\.first-visit-surprise[\s\S]*var\(--color-surface\)/,
  );
  assert.match(
    styles,
    /\.first-visit-surprise[\s\S]*var\(--radius-lg\)/,
  );
  assert.match(
    styles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.first-visit-surprise\s*\{[\s\S]*animation: none !important;/,
  );
});
