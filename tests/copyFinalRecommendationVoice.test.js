import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { COMPANION_MESSAGES } from "../src/companion/companionMessages.js";
import { products } from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import {
  explainRecommendation,
  getRecommendationReason,
} from "../src/recommendation.js";
import { formatRecommendationExplanation } from "../src/recommendationPresentation.js";
import { adjustProductsWithMemory } from "../src/services/memoryAdapter.js";

const MENU_BROWSING_PATTERN = /小狗.*(?:菜单|翻到|翻了一杯)/u;

function allCatalogReasons() {
  return products.flatMap((product) =>
    Object.entries(product.recommendationReasons ?? {}).map(
      ([goal, reason]) => ({ product, goal, reason }),
    ),
  );
}

function findProduct(id) {
  const product = products.find((candidate) => candidate.id === id);
  assert.ok(product, `missing product: ${id}`);
  return product;
}

test("recommendation copy contains no Chinese full stop at source or presentation", () => {
  for (const { product, goal, reason } of allCatalogReasons()) {
    assert.doesNotMatch(reason, /。/u, `${product.id}:${goal}`);
    assert.doesNotMatch(
      formatRecommendationExplanation({ reasons: [] }, reason),
      /。/u,
      `${product.id}:${goal}:displayed`,
    );
  }

  const dynamic = explainRecommendation(
    findProduct("linlee-white-peach-oolong-lemon-tea"),
    userPreference,
    { rollCount: 1 },
  );
  assert.doesNotMatch(dynamic.reasons.join(""), /。/u);
  assert.doesNotMatch(
    formatRecommendationExplanation(dynamic, "安全占位"),
    /。/u,
  );
});

test("static Catalog reasons no longer use scene-reason framing", () => {
  const sceneLanguage =
    /适合|想喝|想吃|需要|今天|时候|一刻|天气|慢慢喝|可以看看|可以选|可以考虑|会很踏实|满足感|合适|分享|长时间饮用/u;

  for (const { product, goal, reason } of allCatalogReasons()) {
    assert.doesNotMatch(reason, sceneLanguage, `${product.id}:${goal}`);
  }
});

test("active explanation sources contain no algorithm-report or decision-overreach language", async () => {
  const sourceFiles = await Promise.all(
    [
      "../src/recommendation.js",
      "../src/recommendationPresentation.js",
      "../src/initialMatchReason.js",
      "../src/services/memoryAdapter.js",
      "../src/data/products.js",
      "../src/data/v051FourStoreProducts.js",
    ].map((path) => readFile(new URL(path, import.meta.url), "utf8")),
  );
  const activeCopy = [
    ...allCatalogReasons().map(({ reason }) => reason),
    ...explainRecommendation(
      findProduct("linlee-white-peach-oolong-lemon-tea"),
      userPreference,
      { rollCount: 1 },
    ).reasons,
  ].join("\n");

  assert.doesNotMatch(
    activeCopy,
    /根据你的偏好|系统认为|用户画像|推荐权重|根据算法|偏好模型|概率|候选/u,
  );
  assert.doesNotMatch(
    activeCopy,
    /小狗.{0,6}(给你选|替你选|帮你挑|挑好了|决定|应该喝|最适合)/u,
  );
  assert.doesNotMatch(activeCopy, MENU_BROWSING_PATTERN);
  assert.doesNotMatch(activeCopy, /刚刚/u);
  assert.ok(sourceFiles.every((source) => !source.includes("小狗先在${")));
});

test("Why Recommendation contains category observations instead of Menu Browsing", () => {
  const genericReasons = allCatalogReasons().filter(({ reason }) =>
    [
      "这杯偏果茶一点",
      "这杯偏纯茶",
      "这杯偏奶茶一点",
      "这杯甜品感会明显一些",
      "这杯偏咖啡一点",
    ].includes(reason),
  );
  assert.equal(genericReasons.length, 155);
  assert.ok(genericReasons.every(({ reason }) => !MENU_BROWSING_PATTERN.test(reason)));

  const starbucks = explainRecommendation(findProduct("starbucks-americano"), {
    brandPreference: { 星巴克: 2 },
  });
  const mixue = explainRecommendation(findProduct("mixue-fresh-lemonade"), {
    brandPreference: { 蜜雪冰城: 8 },
  });
  assert.deepEqual(starbucks.reasons, []);
  assert.deepEqual(mixue.reasons, []);
});

test("explicit Memory and behavioural history keep different truth boundaries", () => {
  const target = findProduct("mixue-peach-four-seasons-spring");
  const explicit = adjustProductsWithMemory(
    {
      preferences: {
        preferred_categories: ["fruit-tea"],
        preferred_taste_profiles: ["refreshing"],
        preferred_flavors: ["peach"],
      },
      recentSelections: [],
    },
    products,
  ).find((product) => product.id === target.id);
  const historyOnly = adjustProductsWithMemory(
    {
      preferences: null,
      recentSelections: [{ product_id: target.id }],
    },
    products,
  ).find((product) => product.id === target.id);

  assert.deepEqual(explicit.memoryInfluence.reasons, [
    "记得你想多看看果茶",
    "清爽口感是你记下过的",
    "桃子味也在你的小记录里",
  ]);
  assert.deepEqual(historyOnly.memoryInfluence.reasons, ["最近刚选过果茶"]);
  assert.doesNotMatch(
    historyOnly.memoryInfluence.reasons.join(""),
    /喜欢|最爱|偏好|记得|记下/u,
  );
});

test("reroll keeps recommendation evidence and adds no Companion action", () => {
  assert.equal(
    formatRecommendationExplanation(
      { reasons: ["换个口味看看"] },
      "这杯偏咖啡一点",
    ),
    "这杯偏咖啡一点",
  );
  assert.equal(
    formatRecommendationExplanation(
      {
        reasons: [
          "换个口味看看",
          "这杯带一点桃子味",
          "这杯带一点柠檬味",
        ],
      },
      "这杯偏果茶一点",
    ),
    "这杯里有桃子和柠檬风味",
  );
});

test("Companion ownership stays architectural while approved stage actions remain", async () => {
  const messages = Object.values(COMPANION_MESSAGES).flat();
  const companionSource = await readFile(
    new URL("../src/companion/companionMessages.js", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(companionSource, /from ["'][^"']*recommendation/u);
  assert.doesNotMatch(companionSource, /from ["'][^"']*services\//u);
  assert.ok(messages.includes("小狗来挑一杯"));
  assert.ok(messages.includes("小狗先挑到它了"));
  assert.ok(messages.includes("小狗觉得这杯还不错"));
});

test("safe initial fallback stays neutral before evidence exists", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="result-reason"[\s\S]*?推荐理由会在结果出现后显示/);
  assert.doesNotMatch(html, /小狗正在认真挑这一杯/);
});

test("Catalog shape and recommendation reason assignments stay intact", () => {
  const reasons = allCatalogReasons();
  const keyCounts = reasons.reduce((counts, { goal }) => {
    counts[goal] = (counts[goal] ?? 0) + 1;
    return counts;
  }, {});

  assert.equal(products.length, 215);
  assert.equal(reasons.length, 286);
  assert.deepEqual(keyCounts, {
    comfort: 15,
    refreshing: 38,
    default: 215,
    energy: 11,
    dessert: 7,
  });
  assert.ok(
    products.every((product) => getRecommendationReason(product, null)),
  );
});
