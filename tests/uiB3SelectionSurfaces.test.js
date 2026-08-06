import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { products } from "../src/data/products.js";
import { getAvailableBrands } from "../src/homeSelectionAdapter.js";

const htmlPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);
const stylesPath = new URL("../src/style.css", import.meta.url);
const tokensPath = new URL("../src/design-tokens.css", import.meta.url);

function readHexToken(tokens, name) {
  const match = tokens.match(
    new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"),
  );
  assert.ok(match, `missing ${name}`);
  return match[1];
}

function relativeLuminance(hex) {
  return [0, 2, 4]
    .map((offset) =>
      Number.parseInt(hex.slice(1 + offset, 3 + offset), 16) / 255,
    )
    .map((channel) =>
      channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4,
    )
    .reduce(
      (sum, channel, index) =>
        sum + channel * [0.2126, 0.7152, 0.0722][index],
      0,
    );
}

function contrastRatio(first, second) {
  const values = [relativeLuminance(first), relativeLuminance(second)].sort(
    (left, right) => right - left,
  );
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function getPage(html, name, nextName) {
  return (
    html.match(
      new RegExp(
        `<section class="page(?: [^"]*)?" data-page="${name}"[\\s\\S]*?<section class="page(?: [^"]*)?" data-page="${nextName}"`,
      ),
    )?.[0] ?? ""
  );
}

test("restrictions preserve four labeled controls, safety notice, and action hooks", async () => {
  const [html, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const page = getPage(html, "restrictions", "result");
  const labels = page.match(/<label class="check-option">[\s\S]*?<\/label>/g) ?? [];
  const restrictionNames = [
    "noCaffeine",
    "lowSugar",
    "noDairy",
    "underThirty",
  ];

  assert.equal(labels.length, 4);
  for (const name of restrictionNames) {
    assert.match(page, new RegExp(`type="checkbox" name="${name}"`));
  }
  assert.ok(
    labels.every(
      (label) =>
        label.includes('type="checkbox"') &&
        label.includes('class="check-option__box"'),
    ),
  );
  assert.match(
    page,
    /id="restriction-feedback"[\s\S]*?role="status"[\s\S]*?aria-live="polite"/,
  );
  for (const id of [
    "recommend-button",
    "skip-button",
    "restrictions-back-button",
  ]) {
    assert.match(page, new RegExp(`id="${id}"`));
  }

  assert.match(styles, /\.check-option:has\(input:checked\)/);
  assert.match(
    styles,
    /\.candidate-pool-notice,[\s\S]*?font-size: var\(--font-size-support\);[\s\S]*?text-align: left;/,
  );
  assert.match(
    styles,
    /#recommend-button\s*\{[\s\S]*?min-height: var\(--control-height-lg\)/,
  );
});

test("brand picker stays catalog-driven, two-column, and free of hardcoded buttons", async () => {
  const [html, main, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const page = getPage(html, "brand", "onboarding");
  const availableBrands = getAvailableBrands(products);

  assert.ok(availableBrands.length > 0);
  assert.match(page, /<div class="brand-option-list" id="brand-options"/);
  assert.doesNotMatch(page, /<button[^>]*class="brand-option"/);
  assert.match(main, /getAvailableBrands\(products\)\.map\(\(brand\) =>/);
  assert.match(main, /button\.dataset\.brand = brand/);
  assert.match(main, /button\.textContent = brand/);
  assert.match(
    styles,
    /\.brand-option-list\s*\{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/,
  );
  assert.match(
    styles,
    /\.brand-option\s*\{[\s\S]*?min-height: var\(--control-height-lg\)[\s\S]*?word-break: keep-all/,
  );
});

test("onboarding keeps semantic fieldsets and one legal form closure", async () => {
  const [html, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const page = getPage(html, "onboarding", "memory");

  assert.equal((page.match(/<form\b/g) ?? []).length, 1);
  assert.equal((page.match(/<\/form>/g) ?? []).length, 1);
  assert.equal((page.match(/<fieldset\b/g) ?? []).length, 4);
  assert.equal((page.match(/<legend>/g) ?? []).length, 4);
  for (const id of [
    "onboarding-form",
    "save-onboarding-button",
    "skip-onboarding-button",
    "onboarding-home-button",
    "onboarding-feedback",
  ]) {
    assert.match(page, new RegExp(`id="${id}"`));
  }
  assert.match(
    styles,
    /\.preference-group\s*\{[\s\S]*?border-top: 1px solid var\(--color-border\)/,
  );
  assert.match(
    styles,
    /\.preference-option input:checked \+ span::after\s*\{[\s\S]*?content: "✓"/,
  );
  assert.match(
    styles,
    /\.page\[data-page="onboarding"\] \.subtitle\s*\{[\s\S]*?text-wrap: balance/,
  );
});

test("memory keeps all data hooks while using compact quiet sections", async () => {
  const [html, main, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const page = getPage(html, "memory", "restrictions");
  const memoryIds = [
    "memory-view-feedback",
    "memory-preference-list",
    "memory-preferences-empty",
    "memory-patterns",
    "memory-liked-patterns",
    "memory-disliked-patterns",
    "memory-patterns-empty",
    "memory-behavior-overview",
    "memory-behavior-summary",
    "memory-trend-list",
    "memory-trends-empty",
    "memory-history-list",
    "memory-history-empty",
    "memory-setup-button",
    "memory-back-button",
  ];

  for (const id of memoryIds) {
    assert.match(page, new RegExp(`id="${id}"`));
  }
  assert.match(main, /getUserPreferences\(appState\.auth\.userId\)/);
  assert.match(main, /getRecentSelections\(appState\.auth\.userId, 10\)/);
  assert.match(main, /getUserFeedbackHistory\(appState\.auth\.userId\)/);
  assert.doesNotMatch(`${page}\n${main}`, /<canvas|chart|AI summary/i);
  assert.match(
    styles,
    /\.memory-section\s*\{[\s\S]*?margin: 0 0 var\(--space-6\)[\s\S]*?border-bottom: 1px solid var\(--color-border\)[\s\S]*?box-shadow: none/,
  );
  assert.match(
    styles,
    /\.memory-empty\s*\{[\s\S]*?text-align: left/,
  );
});

test("selection surfaces retain focus, touch, and responsive contracts", async () => {
  const styles = await readFile(stylesPath, "utf8");

  assert.match(styles, /button:focus-visible/);
  assert.match(styles, /--touch-target-min/);
  assert.match(styles, /min-height: var\(--control-height\)/);
  assert.match(styles, /min-height: var\(--control-height-lg\)/);
  assert.doesNotMatch(styles, /\.brand-option-list[^}]*grid-template-columns:\s*1fr/);
  assert.match(styles, /@media \(max-width: 340px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});

test("quiet notices and actions preserve WCAG AA contrast", async () => {
  const tokens = await readFile(tokensPath, "utf8");
  const surface = readHexToken(tokens, "--color-surface-2");
  const text = readHexToken(tokens, "--color-text");
  const accent = readHexToken(tokens, "--color-accent-text");
  const action = readHexToken(tokens, "--color-action-bg");
  const actionText = readHexToken(tokens, "--color-action-text");

  assert.ok(contrastRatio(text, surface) >= 4.5);
  assert.ok(contrastRatio(accent, surface) >= 4.5);
  assert.ok(contrastRatio(action, actionText) >= 4.5);
});
