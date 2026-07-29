import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const indexPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);

test("memory page renders feedback patterns and trend fallback regions", async () => {
  const [html, mainSource] = await Promise.all([
    readFile(indexPath, "utf8"),
    readFile(mainPath, "utf8"),
  ]);

  assert.match(html, /id="memory-liked-patterns"/);
  assert.match(html, /id="memory-disliked-patterns"/);
  assert.match(html, /id="memory-behavior-summary"/);
  assert.match(html, /再多选择几次，就能看到趋势。/);
  assert.match(mainSource, /viewModel\.likedPatterns/);
  assert.match(mainSource, /viewModel\.dislikedPatterns/);
  assert.match(mainSource, /viewModel\.recentTrends/);
});
