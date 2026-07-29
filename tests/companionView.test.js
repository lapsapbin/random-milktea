import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPANION_LIFECYCLE_EVENTS,
  createCompanionController,
} from "../src/companion/companionController.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";
import { getCompanionPresentation } from "../src/companion/companionPresentation.js";
import { createCompanionView } from "../src/companion/companionView.js";

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.attributes = new Map();
    this.children = [];
    this.className = "";
    this.dataset = {};
    this.hidden = false;
    this.listeners = new Map();
    this.textContent = "";
  }

  append(...children) {
    this.children.push(...children);
  }

  insertBefore(child, anchor) {
    const index = this.children.indexOf(anchor);
    if (index < 0) {
      this.children.push(child);
    } else {
      this.children.splice(index, 0, child);
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "src") this.src = String(value);
    if (name.startsWith("data-")) {
      const datasetKey = name
        .slice(5)
        .replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      this.dataset[datasetKey] = String(value);
    }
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
}

function createFakeDocument() {
  const pageDefinitions = [
    ['[data-page="home"]', ".button-list"],
    ['[data-page="result"]', "#roll-status"],
    ['[data-page="confirmation"]', ".confirmation-summary"],
  ];
  const pages = new Map(
    pageDefinitions.map(([pageSelector, anchorSelector]) => {
      const page = new FakeElement("section");
      const anchor = new FakeElement("div");
      page.children.push(anchor);
      page.querySelector = (selector) =>
        selector === anchorSelector ? anchor : null;
      return [pageSelector, page];
    }),
  );

  return {
    createElement(tagName) {
      return new FakeElement(tagName);
    },
    querySelector(selector) {
      return pages.get(selector) ?? null;
    },
  };
}

test("view creates independent mounts without changing core controls", () => {
  const documentRef = createFakeDocument();
  const view = createCompanionView({ documentRef });
  const containers = view.getContainers();

  assert.equal(containers.length, 3);
  assert.deepEqual(
    containers.map((container) => container.dataset.companion),
    ["home", "result", "confirmation"],
  );
  assert.ok(containers.every((container) => container.hidden));
});

test("controller lifecycle renders state, asset, message, and animation", () => {
  const view = createCompanionView({
    documentRef: createFakeDocument(),
  });
  const controller = createCompanionController({
    onPresentation: view.render,
  });

  controller.dispatch(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  controller.dispatch(COMPANION_LIFECYCLE_EVENTS.RESULT_READY);

  for (const container of view.getContainers()) {
    const [asset, message, liveText] = container.children;
    assert.equal(container.dataset.state, COMPANION_STATES.RESULT_READY);
    assert.match(container.className, /companion--animation-ears-up/);
    assert.equal(
      asset.getAttribute("src"),
      "/chihuahua/IMG_9234.GIF",
    );
    assert.ok(message.textContent.length > 0);
    assert.match(liveText.textContent, /吉娃娃小伙伴/);
    assert.equal(liveText.getAttribute("aria-live"), "polite");
    assert.equal(container.hidden, false);
  }
});

test("invalid presentation state renders the gentle fallback", () => {
  const view = createCompanionView({
    documentRef: createFakeDocument(),
  });

  view.render(getCompanionPresentation("unknown-state"));

  for (const container of view.getContainers()) {
    assert.equal(
      container.dataset.state,
      COMPANION_STATES.GENTLE_ERROR,
    );
    assert.match(
      container.children[0].getAttribute("src"),
      /\/chihuahua\/IMG_9237\.GIF$/,
    );
  }
});

test("missing or failed assets hide cleanly", () => {
  const view = createCompanionView({
    documentRef: createFakeDocument(),
  });
  const presentation = getCompanionPresentation(
    COMPANION_STATES.IDLE,
  );

  view.render({
    ...presentation,
    asset: { ...presentation.asset, src: null },
  });
  assert.ok(
    view.getContainers().every((container) => container.hidden),
  );

  view.render(presentation);
  const container = view.getContainers()[0];
  container.children[0].dispatchEvent("error");
  assert.equal(container.hidden, true);
});

test("view setup and rendering failures never affect the caller", () => {
  const view = createCompanionView({
    documentRef: {
      createElement() {
        throw new Error("view unavailable");
      },
    },
  });

  assert.doesNotThrow(() => view.render(null));
  assert.deepEqual(view.getContainers(), []);
});
