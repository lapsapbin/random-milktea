import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const tokensPath = new URL("../src/design-tokens.css", import.meta.url);
const stylesPath = new URL("../src/style.css", import.meta.url);
const htmlPath = new URL("../index.html", import.meta.url);

test("design tokens expose every V0.5 foundation category", async () => {
  const tokens = await readFile(tokensPath, "utf8");

  for (const token of [
    "--color-canvas:",
    "--color-surface:",
    "--color-ink:",
    "--color-brand:",
    "--space-1:",
    "--space-8:",
    "--radius-sm:",
    "--radius-lg:",
    "--shadow-sm:",
    "--shadow-lg:",
    "--font-family-sans:",
    "--font-size-body:",
    "--font-size-display:",
  ]) {
    assert.match(tokens, new RegExp(token));
  }
});

test("V0.4 style aliases remain available during token migration", async () => {
  const tokens = await readFile(tokensPath, "utf8");

  for (const alias of [
    "--background:",
    "--surface:",
    "--surface-soft:",
    "--text:",
    "--muted:",
    "--accent:",
    "--accent-dark:",
    "--border:",
    "--radius-medium:",
    "--radius-large:",
    "--shadow:",
  ]) {
    assert.match(tokens, new RegExp(alias));
  }
});

test("shared styles consume tokens for the three Phase 1 surfaces", async () => {
  const [styles, html] = await Promise.all([
    readFile(stylesPath, "utf8"),
    readFile(htmlPath, "utf8"),
  ]);

  assert.match(styles, /^@import "\.\/design-tokens\.css";/);
  assert.match(styles, /\.page\[data-page="home"\]/);
  assert.match(styles, /\.result-card\s*\{/);
  assert.match(styles, /\.memory-section\s*\{/);

  for (const page of ["home", "result", "memory"]) {
    assert.match(html, new RegExp(`data-page="${page}"`));
  }
});

test("Phase 1 does not introduce the Chihuahua companion", async () => {
  const [styles, html] = await Promise.all([
    readFile(stylesPath, "utf8"),
    readFile(htmlPath, "utf8"),
  ]);

  assert.doesNotMatch(`${styles}\n${html}`, /chihuahua/i);
});
