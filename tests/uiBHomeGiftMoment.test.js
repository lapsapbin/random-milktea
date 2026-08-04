import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const htmlPath = new URL("../index.html", import.meta.url);
const stylesPath = new URL("../src/style.css", import.meta.url);
const tokensPath = new URL("../src/design-tokens.css", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16) / 255,
  );
}

function relativeLuminance(hex) {
  return hexToRgb(hex)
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
  const [lighter, darker] = [
    relativeLuminance(first),
    relativeLuminance(second),
  ].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function readHexToken(tokens, name) {
  const match = tokens.match(
    new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"),
  );
  assert.ok(match, `missing ${name}`);
  return match[1];
}

test("home task order is choices, direct action, then optional memory", async () => {
  const html = await readFile(htmlPath, "utf8");
  const home =
    html.match(
      /<section class="page" data-page="home"[\s\S]*?<section class="page" data-page="brand"/,
    )?.[0] ?? "";

  const choicesIndex = home.indexOf("home-choice-grid");
  const actionIndex = home.indexOf('id="surprise-button"');
  const memoryIndex = home.indexOf('id="memory-prompt"');

  assert.ok(choicesIndex > 0);
  assert.ok(actionIndex > choicesIndex);
  assert.ok(memoryIndex > actionIndex);
  assert.equal((home.match(/data-home-entry/g) ?? []).length, 6);
  assert.match(home, /id="memory-prompt"/);
  assert.match(home, /id="open-onboarding-button"/);
  assert.match(home, /id="dismiss-onboarding-button"/);
});

test("memory prompt behavior hooks remain connected", async () => {
  const main = await readFile(mainPath, "utf8");

  assert.match(main, /querySelector\("#memory-prompt"\)/);
  assert.match(main, /querySelector\("#open-onboarding-button"\)/);
  assert.match(main, /querySelector\("#dismiss-onboarding-button"\)/);
  assert.match(main, /addEventListener\("click", openOnboardingPage\)/);
  assert.match(main, /addEventListener\("click", skipOnboarding\)/);
});

test("home responsive contract switches at 340px without hiding copy", async () => {
  const styles = await readFile(stylesPath, "utf8");

  assert.match(
    styles,
    /@media \(max-width: 340px\)[\s\S]*?\.home-choice-grid\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/,
  );
  assert.match(
    styles,
    /@media \(min-width: 341px\)[\s\S]*?\.home-choice-grid\s*\{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/,
  );
  assert.doesNotMatch(
    styles,
    /\.home-choice[^}]*small[^}]*display:\s*none/,
  );
  assert.doesNotMatch(styles, /min-width:\s*320px/);
});

test("home actions, focus, and reduced motion use explicit contracts", async () => {
  const styles = await readFile(stylesPath, "utf8");

  assert.match(
    styles,
    /\.primary-button\s*\{[\s\S]*?color: var\(--color-action-text\);[\s\S]*?background: var\(--color-action-bg\);/,
  );
  assert.match(styles, /button:focus-visible/);
  assert.match(
    styles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.companion__asset\s*\{[\s\S]*?display: none !important;[\s\S]*?\.companion\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/,
  );
});

test("semantic text, accent labels, and the main action pass WCAG AA", async () => {
  const tokens = await readFile(tokensPath, "utf8");
  const page = readHexToken(tokens, "--color-page");
  const surface = readHexToken(tokens, "--color-surface-1");
  const text = readHexToken(tokens, "--color-text");
  const muted = readHexToken(tokens, "--color-text-muted");
  const accent = readHexToken(tokens, "--color-accent-text");
  const action = readHexToken(tokens, "--color-action-bg");
  const actionText = readHexToken(tokens, "--color-action-text");

  assert.ok(contrastRatio(text, page) >= 4.5);
  assert.ok(contrastRatio(muted, page) >= 4.5);
  assert.ok(contrastRatio(accent, surface) >= 4.5);
  assert.ok(contrastRatio(action, actionText) >= 4.5);
});
