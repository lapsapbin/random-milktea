import assert from "node:assert/strict";
import test from "node:test";

import {
  applyCatalogSemanticInference,
  getCatalogSemanticInference,
  inferCaffeineFromProduct,
  inferComfortGoalFromProduct,
  inferDairyFromProduct,
} from "../src/data/catalogSemanticInference.js";
import {
  catalogSemanticEvidenceById,
  products,
} from "../src/data/products.js";
import { filterProducts } from "../src/recommendation.js";

function createProduct(overrides = {}) {
  return {
    id: "semantic-fixture",
    name: "清爽水果饮",
    brand: "测试品牌",
    category: "fruit-tea",
    goals: ["refreshing"],
    flavors: [],
    tags: [],
    hasCaffeine: null,
    hasDairy: null,
    sweetnessLevel: null,
    baseWeight: 6,
    price: 18,
    available: true,
    temperatures: [],
    ...overrides,
  };
}

test("caffeine inference uses only approved name and structured positive evidence", () => {
  const nameKeywords = [
    "咖啡",
    "美式",
    "浓缩",
    "冷萃",
    "馥芮白",
    "玛奇朵",
    "摩卡",
    "鸳鸯",
    "红茶",
    "绿茶",
    "乌龙",
    "茉莉",
    "抹茶",
    "四季春",
    "雪芽",
    "鸭屎香",
    "普洱",
    "焙茶",
    "玄米",
    "茶底",
    "茶香",
  ];

  for (const keyword of nameKeywords) {
    assert.equal(
      inferCaffeineFromProduct(
        createProduct({ name: `${keyword}风味饮品` }),
      ),
      true,
      keyword,
    );
  }

  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ category: "coffee", name: "经典拿铁" }),
    ),
    true,
  );
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ tags: ["tea-forward"] }),
    ),
    true,
  );
  for (const flavor of [
    "black-tea",
    "green-tea",
    "oolong",
    "jasmine",
    "duck-shit-aroma",
  ]) {
    assert.equal(
      inferCaffeineFromProduct(createProduct({ flavors: [flavor] })),
      true,
      flavor,
    );
  }
  assert.equal(
    inferCaffeineFromProduct(createProduct({ name: "经典拿铁" })),
    null,
  );
  assert.equal(inferCaffeineFromProduct(createProduct()), null);
});

test("caffeine inference preserves explicit values and ignores brand names", () => {
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ name: "美式咖啡", hasCaffeine: false }),
    ),
    false,
  );
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ name: "水果饮", hasCaffeine: true }),
    ),
    true,
  );
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ brand: "爷爷不泡茶", name: "水果饮" }),
    ),
    null,
  );
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ name: "低因咖啡" }),
    ),
    null,
  );
  assert.equal(
    inferCaffeineFromProduct(
      createProduct({ name: "无咖啡因饮品" }),
    ),
    false,
  );
});

test("dairy inference uses high-confidence evidence and preserves plant ambiguity", () => {
  const dairyKeywords = [
    "牛奶",
    "鲜奶",
    "牛乳",
    "厚乳",
    "奶油",
    "稀奶油",
    "芝士",
    "酸奶",
    "炼乳",
    "奶盖",
    "奶霜",
    "乳酪",
  ];

  for (const keyword of dairyKeywords) {
    assert.equal(
      inferDairyFromProduct(
        createProduct({ name: `${keyword}风味饮品` }),
      ),
      true,
      keyword,
    );
  }

  for (const name of [
    "生椰乳",
    "燕麦乳拿铁",
    "豆乳饮品",
    "巴旦木奶拿铁",
    "杏仁奶拿铁",
    "植物奶拿铁",
    "植物基饮品",
    "经典奶茶",
  ]) {
    assert.equal(
      inferDairyFromProduct(createProduct({ name })),
      null,
      name,
    );
  }

  assert.equal(inferDairyFromProduct(createProduct()), null);
  assert.equal(
    inferDairyFromProduct(
      createProduct({ name: "厚乳拿铁", hasDairy: false }),
    ),
    false,
  );
  assert.equal(
    inferDairyFromProduct(
      createProduct({ name: "水果饮", hasDairy: true }),
    ),
    true,
  );
});

test("comfort inference covers creamy experiences without changing dietary facts", () => {
  const comfortKeywords = [
    "奶茶",
    "奶油",
    "厚乳",
    "拿铁",
    "玛奇朵",
    "摩卡",
    "芝士",
    "酸奶",
    "巧克力",
    "焦糖",
    "星冰乐",
    "果昔",
    "奶昔",
    "芋泥",
    "布蕾",
    "黑糖",
    "甘露",
  ];

  for (const keyword of comfortKeywords) {
    assert.equal(
      inferComfortGoalFromProduct(
        createProduct({ name: `${keyword}风味饮品` }),
      ),
      true,
      keyword,
    );
  }

  assert.equal(
    inferComfortGoalFromProduct(
      createProduct({ category: "milk-tea" }),
    ),
    true,
  );
  assert.equal(
    inferComfortGoalFromProduct(
      createProduct({ category: "dessert-drink" }),
    ),
    true,
  );
  assert.equal(
    inferComfortGoalFromProduct(
      createProduct({ tags: ["creamy"] }),
    ),
    true,
  );

  const plantBased = createProduct({
    name: "燕麦乳拿铁",
    goals: ["energy", "refreshing", "dessert"],
    sweetnessLevel: 2,
  });
  const inferred = applyCatalogSemanticInference(plantBased);

  assert.deepEqual(inferred.goals, [
    "energy",
    "refreshing",
    "dessert",
    "comfort",
  ]);
  assert.equal(inferred.hasDairy, null);
  assert.equal(inferred.sweetnessLevel, 2);
  assert.equal(inferred.baseWeight, plantBased.baseWeight);
  assert.equal(inferred.price, plantBased.price);
  assert.deepEqual(plantBased.goals, [
    "energy",
    "refreshing",
    "dessert",
  ]);
  assert.notEqual(inferred, plantBased);
  assert.deepEqual(
    applyCatalogSemanticInference(inferred),
    inferred,
    "semantic inference must be idempotent",
  );
});

test("catalog semantic evidence distinguishes explicit and inferred values", () => {
  const explicit = catalogSemanticEvidenceById["luckin-americano"];
  const inferred =
    catalogSemanticEvidenceById["starbucks-extra-shot-americano"];

  assert.equal(explicit.caffeine.evidence, "explicit");
  assert.equal(explicit.caffeine.inferred, false);
  assert.equal(inferred.caffeine.value, true);
  assert.equal(inferred.caffeine.inferred, true);
  assert.match(inferred.caffeine.evidence, /^(name keyword|category):/);

  const directAudit = getCatalogSemanticInference(
    createProduct({ name: "鲜奶红茶" }),
  );
  assert.equal(directAudit.caffeine.value, true);
  assert.equal(directAudit.dairy.value, true);
  assert.equal(directAudit.comfort.value, true);
});

test("restriction filters treat unknown as unsafe only when selected", () => {
  const candidates = [
    createProduct({
      id: "both-false",
      hasCaffeine: false,
      hasDairy: false,
    }),
    createProduct({
      id: "caffeine-true",
      hasCaffeine: true,
      hasDairy: false,
    }),
    createProduct({
      id: "dairy-true",
      hasCaffeine: false,
      hasDairy: true,
    }),
    createProduct({
      id: "both-unknown",
      hasCaffeine: null,
      hasDairy: null,
    }),
  ];
  const ids = (restrictions) =>
    filterProducts(candidates, null, restrictions).map(
      (product) => product.id,
    );

  assert.deepEqual(ids({ noCaffeine: true }), [
    "both-false",
    "dairy-true",
  ]);
  assert.deepEqual(ids({ noDairy: true }), [
    "both-false",
    "caffeine-true",
  ]);
  assert.deepEqual(ids({ noCaffeine: true, noDairy: true }), [
    "both-false",
  ]);
  assert.deepEqual(ids({}), [
    "both-false",
    "caffeine-true",
    "dairy-true",
    "both-unknown",
  ]);
});

test("Phase 4.4A preserves catalog size while applying conservative semantics", () => {
  assert.equal(products.length, 124);
  assert.equal(products.filter((product) => product.available).length, 119);
  assert.equal(
    products.filter((product) => product.hasCaffeine === true).length,
    99,
  );
  assert.equal(
    products.filter((product) => product.hasCaffeine === false).length,
    12,
  );
  assert.equal(
    products.filter((product) => product.hasCaffeine === null).length,
    13,
  );
  assert.equal(
    products.filter((product) => product.hasDairy === true).length,
    24,
  );
  assert.equal(
    products.filter((product) => product.hasDairy === false).length,
    35,
  );
  assert.equal(
    products.filter((product) => product.hasDairy === null).length,
    65,
  );
  assert.equal(
    products.filter((product) => product.goals.includes("comfort")).length,
    79,
  );
  assert.equal(
    filterProducts(products, null, { noCaffeine: true }).length,
    12,
  );
  assert.equal(
    filterProducts(products, null, { noDairy: true }).length,
    35,
  );
  assert.equal(
    filterProducts(products, null, {
      noCaffeine: true,
      noDairy: true,
    }).length,
    3,
  );
});
