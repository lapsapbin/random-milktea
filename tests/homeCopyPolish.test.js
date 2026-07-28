import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const htmlPath = new URL("../index.html", import.meta.url);

test("home greeting speaks as a companion and keeps one h1", async () => {
  const html = await readFile(htmlPath, "utf8");
  const homeSection =
    html.match(
      /<section class="page" data-page="home"[\s\S]*?<\/section>/,
    )?.[0] ?? "";

  assert.match(homeSection, /今天辛苦啦 🐶<br\s*\/>/);
  assert.match(homeSection, /让我猜猜你现在想喝什么。/);
  assert.equal((homeSection.match(/<h1\b/g) ?? []).length, 1);
  assert.equal((homeSection.match(/<\/h1>/g) ?? []).length, 1);
});

test("brand and dog favorites entries use polished companion copy", async () => {
  const html = await readFile(htmlPath, "utf8");

  assert.match(
    html,
    /data-selection-mode="brand"[\s\S]*?<strong>就想喝这家<\/strong>[\s\S]*?<small>指定一家店，剩下交给我<\/small>/,
  );
  assert.match(
    html,
    /data-selection-mode="developer-favorites"[\s\S]*?<strong>小狗私藏<\/strong>[\s\S]*?<small>偷偷分享我的喜欢<\/small>/,
  );
});

test("copy polish preserves all seven selection mode hooks", async () => {
  const html = await readFile(htmlPath, "utf8");
  const modes = [
    "goal-energy",
    "goal-comfort",
    "goal-refreshing",
    "goal-cake",
    "hot",
    "brand",
    "developer-favorites",
  ];

  assert.equal((html.match(/data-home-entry/g) ?? []).length, 7);
  for (const mode of modes) {
    assert.match(html, new RegExp(`data-selection-mode="${mode}"`));
  }
});
