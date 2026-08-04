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

  assert.match(
    homeSection,
    /<h1 class="home-title"[^>]*>[\s\S]*?<span class="home-title__line">今天辛苦啦 🐶<\/span>/,
  );
  assert.match(
    homeSection,
    /<span class="home-title__line home-title__question">[\s\S]*?让我猜猜你现在想喝什么。[\s\S]*?<\/span>/,
  );
  assert.doesNotMatch(homeSection, /<br\s*\/>/);
  assert.doesNotMatch(
    homeSection,
    /不用想得太认真，跟着现在的心情走就好/,
  );
  assert.equal((homeSection.match(/<h1\b/g) ?? []).length, 1);
  assert.equal((homeSection.match(/<\/h1>/g) ?? []).length, 1);
});

test("all six entries use the final emoji and companion copy", async () => {
  const html = await readFile(htmlPath, "utf8");

  const entries = [
    ["goal-energy", "☕️", "醒醒脑袋", "补充一点能量"],
    [
      "goal-comfort",
      "🥤",
      "给自己一点甜",
      "给今天努力的你一点奖励",
    ],
    [
      "goal-refreshing",
      "🌿",
      "清爽一下",
      "换杯清爽的，轻松一下吧",
    ],
    ["hot", "🔥", "暖暖一杯", "给你递上一杯暖暖的"],
    ["brand", "🏷", "就想喝这家", "指定一家店，剩下交给我"],
    [
      "developer-favorites",
      "🐶",
      "小狗私藏",
      "这杯我很喜欢，也想让你试试看",
    ],
  ];
  const entryMarkup =
    html.match(/<button\b[^>]*data-home-entry[^>]*>[\s\S]*?<\/button>/g) ??
    [];

  for (const [mode, emoji, title, subtitle] of entries) {
    const entry =
      entryMarkup.find((markup) =>
        markup.includes(`data-selection-mode="${mode}"`),
      ) ?? "";

    assert.match(entry, new RegExp(emoji));
    assert.match(entry, new RegExp(`<strong>${title}</strong>`));
    assert.match(entry, new RegExp(`<small>${subtitle}</small>`));
  }

  const puppyFavorite =
    entryMarkup.find((markup) =>
      markup.includes('data-selection-mode="developer-favorites"'),
    ) ?? "";
  assert.match(puppyFavorite, /data-puppy-favorite/);
  assert.match(puppyFavorite, /小狗悄悄话/);
  assert.doesNotMatch(html, /偷偷/);
});

test("copy polish preserves all six selection mode hooks", async () => {
  const html = await readFile(htmlPath, "utf8");
  const modes = [
    "goal-energy",
    "goal-comfort",
    "goal-refreshing",
    "hot",
    "brand",
    "developer-favorites",
  ];

  assert.equal((html.match(/data-home-entry/g) ?? []).length, 6);
  for (const mode of modes) {
    assert.match(html, new RegExp(`data-selection-mode="${mode}"`));
  }
  assert.doesNotMatch(html, /goal-cake|想吃点小幸福/);
});
