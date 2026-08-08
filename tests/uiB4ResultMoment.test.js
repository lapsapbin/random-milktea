import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  COMPANION_LIGHT_TEASING_MESSAGES,
  COMPANION_MESSAGES,
} from "../src/companion/companionMessages.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";

const htmlPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);
const stylesPath = new URL("../src/style.css", import.meta.url);
const tokensPath = new URL("../src/design-tokens.css", import.meta.url);
const companionViewPath = new URL(
  "../src/companion/companionView.js",
  import.meta.url,
);

function getPage(html, name, nextName) {
  const start = html.indexOf(`data-page="${name}"`);
  const end = html.indexOf(`data-page="${nextName}"`, start + 1);
  assert.ok(start >= 0, `missing ${name} page`);
  assert.ok(end > start, `missing page after ${name}`);
  return html.slice(start, end);
}

function assertOrdered(source, values) {
  let previousIndex = -1;
  for (const value of values) {
    const index = source.indexOf(value);
    assert.ok(index > previousIndex, `${value} is out of order`);
    previousIndex = index;
  }
}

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
  const luminances = [
    relativeLuminance(first),
    relativeLuminance(second),
  ].sort((left, right) => right - left);
  return (luminances[0] + 0.05) / (luminances[1] + 0.05);
}

test("Result Moment keeps product hooks and one continuous reading order", async () => {
  const [html, companionView] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(companionViewPath, "utf8"),
  ]);
  const result = getPage(html, "result", "confirmation");

  for (const id of [
    "result-brand",
    "result-name",
    "result-emoji",
    "result-price",
    "result-reason",
  ]) {
    assert.match(result, new RegExp(`id="${id}"`));
  }
  assertOrdered(result, [
    'id="result-brand"',
    'id="result-name"',
    'id="result-emoji"',
    'id="result-price"',
    'class="recommendation-reason result-explanation"',
  ]);
  assert.match(
    companionView,
    /pageSelector: '\[data-page="result"\]'[\s\S]*?anchorSelector: "#roll-status"[\s\S]*?variant: "result"/,
  );
});

test("Explanation keeps its generator and copy while becoming a quiet section", async () => {
  const [html, main, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const result = getPage(html, "result", "confirmation");

  assert.match(
    result,
    /<section\s+class="recommendation-reason result-explanation"[\s\S]*?id="result-explanation-label">为什么推荐它<\/p>[\s\S]*?id="result-reason"[\s\S]*?<\/section>/,
  );
  assert.match(
    main,
    /formatRecommendationExplanation\([\s\S]*?explanation,[\s\S]*?getRecommendationReason\(product, appState\.selectedGoal\)/,
  );
  assert.match(
    styles,
    /\.recommendation-reason\s*\{[\s\S]*?border-top: 1px solid var\(--color-border\);[\s\S]*?background: transparent;[\s\S]*?box-shadow: none;/,
  );
  assert.doesNotMatch(result, /AI 分析|推荐依据|tooltip|details|summary/);
});

test("Result actions retain hooks and use primary, secondary, then quiet hierarchy", async () => {
  const [html, main, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const result = getPage(html, "result", "confirmation");

  assertOrdered(result, [
    'id="confirm-button"',
    'id="reroll-button"',
    'class="result-quiet-actions"',
    'id="modify-button"',
    'id="cancel-button"',
  ]);
  assert.match(result, /class="primary-button"[^>]*id="confirm-button"/);
  assert.match(result, /class="secondary-button"[^>]*id="reroll-button"/);
  assert.match(main, /rerollButton\.addEventListener\("click"/);
  assert.match(main, /window\.setTimeout\([\s\S]*?\}, 650\);/);
  assert.match(main, /buildSelectionPayload\(\{/);
  assert.match(styles, /\.result-quiet-actions\s*\{[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
});

test("Thinking uses the existing hidden state to remove stale actions from focus", async () => {
  const [html, styles] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);

  assert.match(
    html,
    /id="roll-status"[^>]*role="status"[^>]*aria-live="polite"[^>]*hidden/,
  );
  assert.match(
    styles,
    /\.page\[data-page="result"\]:has\(#roll-status:not\(\[hidden\]\)\) #result-actions\s*\{[\s\S]*?visibility: hidden;[\s\S]*?pointer-events: none;/,
  );
});

test("Confirmation and Feedback preserve data hooks with quieter surfaces", async () => {
  const [html, main, styles, companionView] = await Promise.all([
    readFile(htmlPath, "utf8"),
    readFile(mainPath, "utf8"),
    readFile(stylesPath, "utf8"),
    readFile(companionViewPath, "utf8"),
  ]);
  const confirmation = html.slice(html.indexOf('data-page="confirmation"'));

  for (const id of [
    "confirmation-brand",
    "confirmation-name",
    "feedback-title",
    "feedback-status",
    "restart-button",
  ]) {
    assert.match(confirmation, new RegExp(`id="${id}"`));
  }
  assert.equal((confirmation.match(/data-sentiment=/g) ?? []).length, 2);
  assert.equal((confirmation.match(/aria-pressed="false"/g) ?? []).length, 2);
  assert.match(main, /submitFeedback\(selectionId, sentiment\)/);
  assert.match(main, /renderFeedbackState\(\s*"error"/);
  assert.match(
    companionView,
    /pageSelector: '\[data-page="confirmation"\]'[\s\S]*?anchorSelector: "\.confirmation-summary"/,
  );
  assert.match(styles, /\.feedback-card\s*\{[\s\S]*?border-top: 1px solid var\(--color-border\);[\s\S]*?background: transparent/);
  assert.match(styles, /\.feedback-button\[aria-pressed="true"\]::after/);
  assert.match(styles, /\.feedback-status\s*\{[\s\S]*?border-left: 2px solid var\(--color-border-strong\)/);
});

test("Result and confirmation accessibility contracts remain responsive", async () => {
  const [styles, companionView] = await Promise.all([
    readFile(stylesPath, "utf8"),
    readFile(companionViewPath, "utf8"),
  ]);

  assert.match(styles, /button:focus-visible/);
  assert.match(styles, /min-height: var\(--touch-target-min\)/);
  assert.match(styles, /\.result-card h2\s*\{[\s\S]*?overflow-wrap: break-word;[\s\S]*?text-wrap: balance;/);
  assert.match(styles, /body\s*\{[\s\S]*?overflow-x: hidden;/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /\.companion__asset\s*\{[\s\S]*?display: none !important;/);
  assert.match(companionView, /liveText\.setAttribute\([\s\S]*?"aria-live"/);
});

test("Explanation label and primary action preserve WCAG AA contrast", async () => {
  const tokens = await readFile(tokensPath, "utf8");
  const surface = readHexToken(tokens, "--color-surface-1");
  const accent = readHexToken(tokens, "--color-accent-text");
  const action = readHexToken(tokens, "--color-action-bg");
  const actionText = readHexToken(tokens, "--color-action-text");

  assert.ok(contrastRatio(accent, surface) >= 4.5);
  assert.ok(contrastRatio(action, actionText) >= 4.5);
});

test("Companion finalized pools remain 8, 8, 7, and 6", () => {
  assert.equal(COMPANION_MESSAGES[COMPANION_STATES.IDLE].length, 8);
  assert.equal(COMPANION_MESSAGES[COMPANION_STATES.THINKING].length, 8);
  assert.equal(COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY].length, 7);
  assert.equal(COMPANION_LIGHT_TEASING_MESSAGES.length, 6);
});
