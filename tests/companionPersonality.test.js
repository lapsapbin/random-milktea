import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { COMPANION_STATES } from "../src/companion/companionMachine.js";
import { getCompanionPresentation } from "../src/companion/companionPresentation.js";
import { filterProducts } from "../src/recommendation.js";

test("enhanced presentation keeps old fields and adds personality fields", () => {
  const presentation = getCompanionPresentation(
    COMPANION_STATES.LIKED,
    { messageIndex: 0 },
  );

  assert.equal(presentation.state, COMPANION_STATES.LIKED);
  assert.ok(presentation.asset);
  assert.ok(presentation.message);
  assert.ok(presentation.animation);
  assert.equal(presentation.gif, presentation.asset.src);
  assert.equal(
    presentation.animationClass,
    `companion--animation-${presentation.animation}`,
  );
  assert.equal(presentation.ariaMessage, presentation.message);
  assert.match(presentation.accessibilityText, /吉娃娃小伙伴/);
});

test("presentation falls back when a custom message selector fails", () => {
  const presentation = getCompanionPresentation(
    COMPANION_STATES.SUPPORTIVE,
    {
      messageSelector() {
        throw new Error("personality unavailable");
      },
    },
  );

  assert.ok(presentation.message);
  assert.ok(presentation.gif);
  assert.ok(presentation.accessibilityText);
});

test("reduced motion disables companion animation without hiding its output", async () => {
  const styles = await readFile(
    new URL("../src/style.css", import.meta.url),
    "utf8",
  );
  const presentation = getCompanionPresentation(
    COMPANION_STATES.IDLE,
    { messageIndex: 0 },
  );

  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(
    styles,
    /\.companion__asset\s*\{[^}]*display: none !important;[^}]*animation: none !important;/s,
  );
  assert.ok(presentation.message);
  assert.ok(presentation.gif);
  assert.ok(presentation.accessibilityText);
});

test("companion remains non-interactive and cannot cover core clicks", async () => {
  const styles = await readFile(
    new URL("../src/style.css", import.meta.url),
    "utf8",
  );

  assert.match(
    styles,
    /\.companion\s*\{[^}]*pointer-events: none;/s,
  );
});

test("personality presentation does not change recommendation results", () => {
  const products = [
    {
      id: "available-tea",
      available: true,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      sweetnessLevel: 1,
      temperatures: ["no-ice"],
      hasDairy: false,
      price: 18,
    },
    {
      id: "unavailable-tea",
      available: false,
      category: "fruit-tea",
      goals: ["refreshing"],
      hasCaffeine: false,
      sweetnessLevel: 1,
      temperatures: ["no-ice"],
      hasDairy: false,
      price: 18,
    },
  ];
  const before = filterProducts(products, "refreshing", {});

  getCompanionPresentation(COMPANION_STATES.THINKING);
  getCompanionPresentation(COMPANION_STATES.RESULT_READY);

  const after = filterProducts(products, "refreshing", {});
  assert.deepEqual(after, before);
});
