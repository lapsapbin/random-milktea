import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  HOME_SELECTION_MODES,
  getHomeSelectionState,
} from "../src/homeSelectionAdapter.js";
import {
  getInitialMatchEvidence,
  getInitialMatchReason,
} from "../src/initialMatchReason.js";
import { explainRecommendation } from "../src/recommendation.js";

const COMPANION_MESSAGES_BASELINE_SHA256 =
  "c87ec9c221dc36febd9ec45776bf0b9683ac43f675bab81a5193f9fe91d0c004";

function findProduct(id) {
  const product = products.find((candidate) => candidate.id === id);
  assert.ok(product, `missing product: ${id}`);
  return product;
}

function allCatalogReasons() {
  return products.flatMap((product) =>
    Object.values(product.recommendationReasons ?? {}),
  );
}

test("visible home intents map to the polished Initial Match phrases", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const cases = [
    {
      visible: /data-selection-mode="goal-energy"[\s\S]*?<strong>醒醒脑袋<\/strong>[\s\S]*?<small>补充一点能量<\/small>/u,
      product: findProduct("starbucks-extra-concentrated-full-ice-americano"),
      context: getHomeSelectionState(HOME_SELECTION_MODES.GOAL_ENERGY),
      phrase: "想找点精神的，这杯咖啡感会更明显",
    },
    {
      visible: /data-selection-mode="goal-comfort"[\s\S]*?<strong>给自己一点甜<\/strong>[\s\S]*?<small>给今天努力的你一点奖励<\/small>/u,
      product: findProduct("heytea-roasted-brown-sugar-bobo-milk"),
      context: getHomeSelectionState(HOME_SELECTION_MODES.GOAL_COMFORT),
      phrase: "想给自己一点甜，这杯甜味会更明显",
    },
    {
      visible: /data-selection-mode="goal-refreshing"[\s\S]*?<strong>清爽一下<\/strong>[\s\S]*?<small>换杯清爽的，轻松一下吧<\/small>/u,
      product: findProduct("mixue-fresh-lemonade"),
      context: getHomeSelectionState(HOME_SELECTION_MODES.GOAL_REFRESHING),
      phrase: "想清爽一点的，这杯柠檬酸香会更明显",
    },
    {
      visible: /data-selection-mode="hot"[\s\S]*?<strong>暖暖一杯<\/strong>[\s\S]*?<small>给你递上一杯暖暖的<\/small>/u,
      product: findProduct("heytea-pure-green-tea"),
      context: getHomeSelectionState(HOME_SELECTION_MODES.HOT),
      phrase: "想喝热一点的，这杯可以做热饮",
    },
    {
      visible: /data-selection-mode="brand"[\s\S]*?<strong>就想喝这家<\/strong>[\s\S]*?<small>指定一家店，剩下交给我<\/small>/u,
      product: findProduct("nayuki-jasmine-milk-tea"),
      context: getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
        selectedBrand: "奈雪的茶",
      }),
      phrase: "想喝奈雪的茶的话，这杯偏奶茶一点",
    },
    {
      visible: /data-selection-mode="developer-favorites"[\s\S]*?<strong>小狗私藏<\/strong>/u,
      product: findProduct("heytea-light-cheese-grape"),
      context: getHomeSelectionState(
        HOME_SELECTION_MODES.DEVELOPER_FAVORITES,
      ),
      phrase: "想看看小狗私藏的，这杯偏果茶一点",
    },
  ];

  for (const { visible, product, context, phrase } of cases) {
    assert.match(html, visible);
    assert.equal(getInitialMatchReason(product, context), phrase);
  }

  assert.match(html, /完全不想选，直接替我决定/u);
});

test("Comfort copy is grounded in the visible sweet entry, not only the internal goal", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const product = findProduct("heytea-roasted-brown-sugar-bobo-milk");
  const evidence = getInitialMatchEvidence(
    product,
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_COMFORT),
  );

  assert.match(html, /<strong>给自己一点甜<\/strong>/u);
  assert.deepEqual(evidence?.causalEvidence, ["goal:comfort"]);
  assert.deepEqual(evidence?.observationEvidence, ["tag:sweet"]);
  assert.equal(evidence?.intent, "想给自己一点甜");
  assert.equal(evidence?.observation, "这杯甜味会更明显");
});

test("category-level observations use the final natural five-copy contract", () => {
  const expected = new Set([
    "这杯偏果茶一点",
    "这杯偏纯茶",
    "这杯偏奶茶一点",
    "这杯甜品感会明显一些",
    "这杯偏咖啡一点",
  ]);
  const genericReasons = allCatalogReasons().filter((reason) =>
    expected.has(reason),
  );

  assert.equal(genericReasons.length, 155);
  assert.deepEqual(new Set(genericReasons), expected);
  assert.doesNotMatch(
    allCatalogReasons().join("\n"),
    /这杯是(?:果茶|纯茶|奶茶|咖啡)方向|这杯整体偏甜品感/u,
  );
});

test("Energy uses finding energy rather than the playful wake-up phrase", () => {
  const coffee = getInitialMatchReason(
    findProduct("starbucks-extra-concentrated-full-ice-americano"),
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_ENERGY),
  );
  const teaForward = getInitialMatchReason(
    findProduct("linlee-duck-aroma-handmade-lemon-tea"),
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_ENERGY),
  );

  assert.equal(coffee, "想找点精神的，这杯咖啡感会更明显");
  assert.equal(teaForward, "想找点精神的，这杯茶感会更明显");
  assert.doesNotMatch(`${coffee}\n${teaForward}`, /醒醒脑袋/u);
});

test("Surprise still generates no current-intent Initial Match", () => {
  const context = getHomeSelectionState(HOME_SELECTION_MODES.SURPRISE);

  for (const product of products) {
    assert.equal(getInitialMatchReason(product, context), "", product.id);
  }
});

test("polished Why copy has no log, algorithm, scene, ownership, or punctuation leakage", () => {
  const contexts = [
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_ENERGY),
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_COMFORT),
    getHomeSelectionState(HOME_SELECTION_MODES.GOAL_REFRESHING),
    getHomeSelectionState(HOME_SELECTION_MODES.HOT),
    getHomeSelectionState(HOME_SELECTION_MODES.DEVELOPER_FAVORITES),
  ];
  const initialReasons = products.flatMap((product) => [
    ...contexts.map((context) => getInitialMatchReason(product, context)),
    getInitialMatchReason(
      product,
      getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
        selectedBrand: product.brand,
      }),
    ),
  ]);
  const dynamicReasons = products.flatMap(
    (product) => explainRecommendation(product, userPreference).reasons,
  );
  const copy = [
    ...allCatalogReasons(),
    ...initialReasons,
    ...dynamicReasons,
  ]
    .filter(Boolean)
    .join("\n");

  assert.doesNotMatch(copy, /刚刚|刚才|刚选|刚点/u);
  assert.doesNotMatch(copy, /。/u);
  assert.doesNotMatch(
    copy,
    /根据你的选择|根据你的偏好|系统认为|算法|权重|匹配度|\bgoal\b|\bseed\b|\bcategory\b|\bscore\b/iu,
  );
  assert.doesNotMatch(
    copy,
    /今天很累|工作辛苦|天气热|想慢下来|需要安慰|奖励自己/u,
  );
  assert.doesNotMatch(
    copy,
    /小狗给你选|小狗挑了|小狗推荐|小狗觉得你应该|小狗帮你决定/u,
  );
});

test("Companion messages remain byte-stable during copy polish", async () => {
  const source = await readFile(
    new URL("../src/companion/companionMessages.js", import.meta.url),
  );
  const digest = createHash("sha256").update(source).digest("hex");

  assert.equal(digest, COMPANION_MESSAGES_BASELINE_SHA256);
});
