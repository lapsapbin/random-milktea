import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  normalizeCatalogIdentityPart,
  validateProductCatalog,
} from "../src/data/catalogValidation.js";
import {
  catalogSemanticEvidenceById,
  products,
} from "../src/data/products.js";
import { userPreference } from "../src/data/userPreference.js";
import { v051FourStoreProducts } from "../src/data/v051FourStoreProducts.js";
import {
  DEVELOPER_FAVORITE_IDS,
  HOME_SELECTION_MODES,
  getAvailableBrands,
  getHomeSelectionState,
  scopeProductsForHomeSelection,
} from "../src/homeSelectionAdapter.js";
import { filterProducts } from "../src/recommendation.js";

const importBrands = new Map([
  [
    "茉莉奶白",
    [
      ["茉莉奶白", 17],
      ["栀子奶白", 17],
      ["白兰", 18],
      ["抹茶白兰", 24],
      ["针王葡萄", 20],
      ["针王苹果", 20],
      ["针王蜜桃", 21],
      ["开心果茉莉椰", 22],
      ["抹茶茉莉咸酪乳", 22],
      ["针王芭乐", 21],
      ["抹茶奶油芭乐", 24],
      ["茉莉奶油芭乐", 23],
      ["针王葡萄咸酪乳", 22],
      ["抹茶针王", 24],
      ["抹茶栀子咸酪乳", 23],
      ["抹茶白兰咸酪乳", 24],
      ["开心小兰花", 22],
    ],
  ],
  [
    "爷爷不泡茶",
    [
      ["红苹果", 20],
      ["薄荷茉莉椰", 21],
      ["薄荷西瓜椰", 20],
      ["茉莉芒果冰茶", 16],
      ["手捣桃桃", 16],
      ["桃桃双皮奶", 21],
      ["爆打十五次·奇兰柠檬茶", 18],
      ["爆汁西瓜冰茶", 19],
      ["茉莉葡萄冰茶", 16],
      ["茉莉葡萄冰奶", 20],
      ["荔枝冰奶", 20],
      ["青提柠檬水", 15],
      ["武汉茉莉", 19],
      ["空山栀子", 19],
      ["白兰玉露", 20],
      ["兰香嗨啤冰奶", 9.9],
      ["咸宁桂花", 20],
      ["茉莉纯茶", 12],
      ["栀子纯茶", 14],
    ],
  ],
  [
    "爆蔗",
    [
      ["岭南甘蔗油柑王（品牌原创）", 22],
      ["潮汕甘蔗生榨黄皮（品牌原创）", 21],
      ["徐闻菠萝王（品牌原创）", 20],
      ["黄皮油柑茶", 21],
      ["普宁油柑橄榄王（品牌原创）", 22],
      ["闽南芭乐王", 20],
      ["甘草南姜黄皮", 21],
      ["甘草南姜芭乐", 21],
      ["岭南荔枝王", 21],
      ["荔枝冰奶", 21],
      ["酸嘢青芒油柑", 21],
      ["青芒黄皮冰茶", 21],
      ["青芒与黄芒", 21],
      ["苹果油柑茶", 21],
      ["新会青柑仙露（品牌原创）", 17],
      ["广东茅根竹蔗（一口到广东）", 21],
      ["广东甘蔗香柠（品牌原创）", 20],
      ["甘蔗海盐芝士（品牌原创）", 21],
      ["牛油果糯米酸奶（品牌原创）", 26],
      ["超爆牛油果生酪", 26],
      ["100%鲜榨·羽衣甘蓝", 19],
      ["芭乐糯米酸奶", 21],
      ["芒芒糯米酸奶", 21],
      ["芭乐抹茶芝士", 22],
      ["芒芒抹茶芝士", 22],
      ["甘蔗抹茶芝士", 21],
      ["超大杯普宁油柑橄榄王", 30],
    ],
  ],
  [
    "淡马茶坊",
    [
      ["白桃生榨黄皮", 29],
      ["莲雾与桃·潮归", 26],
      ["九层塔·青柑杨桃冰", 36],
      ["擂打·生榨黄皮冰", 38],
      ["生打·老椰清补凉", 36],
      ["麒麟西瓜·莲雾冰", 36],
      ["泰国山竹·椰枣王", 46],
      ["超浓泰国山竹冰", 48],
      ["泰国山竹·鲜桃冰浆", 42],
      ["刺果番荔枝·泰椰皇", 28],
      ["刺果番荔枝·潮汕奶冰", 28],
      ["闽南芭乐油柑王", 26],
      ["野葡萄油柑王", 27],
      ["超模莲雾水", 28],
      ["超浓甜汁黄皮", 28],
      ["白桃油柑王", 26],
      ["蜜桃的情书", 28],
      ["糯米桃冰浆·旧夏", 26],
      ["姜黄 OATLY·奶油芭乐", 26],
      ["白芭乐·丝绒雪酪", 24],
      ["羽衣燕麦酸奶冰浆", 26],
      ["牛油果·青瓜羽衣奇亚籽酸奶", 25],
      ["杨枝甘露（大杯）", 26],
      ["VC 柠檬奶", 24],
      ["暴打香水柠檬茶", 23],
      ["芭乐暴柠茶", 26],
      ["莲雾暴柠茶", 26],
      ["黄皮暴柠茶", 26],
    ],
  ],
]);

const importIdPattern = /^(molly|yeye|baozhe|danma)-/;
const deferredNames = [
  "针王苹果咸酪乳",
  "苹果鲜茶",
  "白兰青提",
  "炭焙·四季奶青",
  "海岛椰子冰",
  "鲜芒芒·牛油果奇亚籽酸……",
];
const newProducts = products.filter((product) =>
  importIdPattern.test(product.id),
);

test("Phase 4.4B imports the exact 91-item manifest", () => {
  assert.equal(v051FourStoreProducts.length, 91);
  assert.equal(newProducts.length, 91);
  assert.equal(products.length, 215);
  assert.equal(products.filter((product) => product.available).length, 210);
  assert.equal(products.filter((product) => !product.available).length, 5);

  for (const [brand, manifest] of importBrands) {
    const brandProducts = newProducts.filter(
      (product) => product.brand === brand,
    );
    assert.equal(brandProducts.length, manifest.length, brand);

    for (const [name, price] of manifest) {
      const matches = brandProducts.filter(
        (product) => product.name === name,
      );
      assert.equal(matches.length, 1, `${brand}｜${name}`);
      assert.equal(matches[0].price, price, `${brand}｜${name}`);
    }
  }
});

test("new products use stable ids, neutral weights, and complete core fields", () => {
  const ids = new Set();

  for (const product of newProducts) {
    assert.match(product.id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/);
    assert.ok(!ids.has(product.id), product.id);
    ids.add(product.id);
    assert.equal(product.available, true, product.id);
    assert.equal(product.baseWeight, 7, product.id);
    assert.equal(product.defaultOrder, "按门店默认规格", product.id);
    assert.equal(product.dataConfidence, "medium", product.id);
    assert.ok(product.validationNotes, product.id);
    assert.ok(Number.isFinite(product.price) && product.price > 0, product.id);
    assert.equal(product.sweetnessLevel, null, product.id);
  }
});

test("deferred products stay entirely outside the runtime catalog", () => {
  for (const name of deferredNames) {
    assert.ok(
      !products.some((product) => product.name === name),
      name,
    );
  }
});

test("four imported brands appear dynamically and brand mode does not cross stores", () => {
  const availableBrands = getAvailableBrands(products);

  for (const [brand, manifest] of importBrands) {
    assert.ok(availableBrands.includes(brand), brand);
    assert.equal(userPreference.brandPreference[brand], undefined, brand);

    const state = getHomeSelectionState(HOME_SELECTION_MODES.BRAND, {
      selectedBrand: brand,
    });
    const candidates = filterProducts(
      scopeProductsForHomeSelection(products, state),
      null,
      {},
    );

    assert.equal(candidates.length, manifest.length, brand);
    assert.ok(
      candidates.every((product) => product.brand === brand),
      brand,
    );
  }
});

test("categories, goals, and temperatures stay conservative and valid", () => {
  const allowedCategories = new Set([
    "coffee",
    "milk-tea",
    "fruit-tea",
    "pure-tea",
    "dessert-drink",
  ]);

  for (const product of newProducts) {
    assert.ok(allowedCategories.has(product.category), product.id);
    assert.notEqual(product.category, "coffee", product.id);
    assert.ok(
      product.goals.some((goal) =>
        ["energy", "comfort", "refreshing"].includes(goal),
      ),
      product.id,
    );

    if (product.category === "fruit-tea") {
      assert.ok(product.goals.includes("refreshing"), product.id);
    }
    if (["milk-tea", "dessert-drink"].includes(product.category)) {
      assert.ok(product.goals.includes("comfort"), product.id);
    }

    assert.deepEqual(
      product.temperatures,
      product.name.includes("冰") ? ["iced"] : [],
      product.id,
    );
  }

  assert.equal(products.filter((product) => product.category === "cake").length, 0);
});

test("all new records pass the centralized Phase 4.4A semantics", () => {
  for (const product of newProducts) {
    const evidence = catalogSemanticEvidenceById[product.id];
    assert.ok(evidence, product.id);
    assert.ok(["explicit", "unknown"].some((value) =>
      evidence.comfort.evidence === value ||
      evidence.comfort.evidence.startsWith("name keyword:") ||
      evidence.comfort.evidence.startsWith("category:") ||
      evidence.comfort.evidence.startsWith("tag:"),
    ), product.id);
    assert.notEqual(product.hasCaffeine, false, `${product.id}: caffeine`);
    assert.notEqual(product.hasDairy, false, `${product.id}: dairy`);
  }

  assert.equal(
    products.find((product) => product.id === "yeye-red-apple")
      .hasCaffeine,
    null,
    "brand name must not trigger caffeine inference",
  );
  assert.equal(
    products.find((product) => product.id === "molly-jasmine-milk-white")
      .hasDairy,
    null,
    "奶白 alone is not animal-dairy evidence",
  );
  assert.equal(
    products.find((product) => product.id === "yeye-lychee-iced-milk")
      .hasDairy,
    null,
    "冰奶 alone is not animal-dairy evidence",
  );
  assert.equal(
    products.find(
      (product) => product.id === "danma-turmeric-oatly-cream-guava",
    ).hasDairy,
    true,
    "奶油 remains positive evidence even when OATLY is present",
  );

  for (const id of [
    "baozhe-avocado-glutinous-rice-yogurt",
    "baozhe-guava-matcha-cheese",
    "molly-matcha-cream-guava",
  ]) {
    assert.equal(
      products.find((product) => product.id === id).hasDairy,
      true,
      id,
    );
  }
});

test("unknown semantics remain excluded by both conservative restrictions", () => {
  const noCaffeineIds = new Set(
    filterProducts(products, null, { noCaffeine: true }).map(
      (product) => product.id,
    ),
  );
  const noDairyIds = new Set(
    filterProducts(products, null, { noDairy: true }).map(
      (product) => product.id,
    ),
  );

  assert.ok(
    newProducts.every((product) => !noCaffeineIds.has(product.id)),
  );
  assert.ok(newProducts.every((product) => !noDairyIds.has(product.id)));
});

test("normalized identities are unique while cross-brand names remain legal", () => {
  const validation = validateProductCatalog(products);
  const identities = new Set();

  assert.equal(validation.valid, true, validation.errors.join("\n"));
  for (const product of products) {
    const identity = `${normalizeCatalogIdentityPart(
      product.brand,
    )}::${normalizeCatalogIdentityPart(product.name, product.brand)}`;
    assert.ok(!identities.has(identity), identity);
    identities.add(identity);
  }

  const lycheeIcedMilk = products.filter(
    (product) => product.name === "荔枝冰奶",
  );
  assert.deepEqual(
    lycheeIcedMilk.map((product) => product.brand).sort(),
    ["爆蔗", "爷爷不泡茶"].sort(),
  );
  assert.equal(new Set(lycheeIcedMilk.map((product) => product.id)).size, 2);
});

test("existing product price, availability, and baseWeight remain byte-stable", () => {
  const existingCore = products
    .filter((product) => !importIdPattern.test(product.id))
    .map(({ id, price, baseWeight, available }) => ({
      id,
      price,
      baseWeight,
      available,
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
  const digest = createHash("sha256")
    .update(JSON.stringify(existingCore))
    .digest("hex");

  assert.equal(
    digest,
    "3ff9feed2af75a13a1a7f116205237686880ec3f9d0a822fffbef18acca2aaf8",
  );
  assert.equal(
    products.filter((product) => product.brand === "星巴克").length,
    61,
  );
  assert.equal(DEVELOPER_FAVORITE_IDS.length, 11);
});

test("generated mapping covers all 215 runtime products and Phase 4.4B sources", async () => {
  const mapping = await readFile(
    new URL("../docs/v0.5.1_catalog_product_mapping.md", import.meta.url),
    "utf8",
  );
  const productSection =
    mapping.split("## 全商品逐项映射")[1]?.split("## 映射说明")[0] ?? "";
  const mappedRows = productSection.match(/^\| `[^`]+` \|/gm) ?? [];

  assert.equal(mappedRows.length, 215);
  for (const product of newProducts) {
    assert.equal(
      productSection.split(`| \`${product.id}\` |`).length - 1,
      1,
      product.id,
    );
  }
  assert.match(mapping, /Phase 4\.4B four-store manifest import/);
});
