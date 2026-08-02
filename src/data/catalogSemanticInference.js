const CAFFEINE_NAME_KEYWORDS = [
  "馥芮白",
  "玛奇朵",
  "四季春",
  "鸭屎香",
  "茶底",
  "茶香",
  "咖啡",
  "美式",
  "浓缩",
  "冷萃",
  "鸳鸯",
  "红茶",
  "绿茶",
  "乌龙",
  "茉莉",
  "抹茶",
  "雪芽",
  "普洱",
  "焙茶",
  "玄米",
  "摩卡",
  "茶",
];

const CONFIRMED_NO_CAFFEINE_CLAIMS = [
  "不含咖啡因",
  "无咖啡因",
  "0咖啡因",
  "零咖啡因",
  "脱咖啡因",
];

const CAFFEINE_INFERENCE_BLOCKERS = [
  ...CONFIRMED_NO_CAFFEINE_CLAIMS,
  "低因",
];

const CAFFEINATED_FLAVORS = new Set([
  "black-tea",
  "green-tea",
  "oolong",
  "jasmine",
  "duck-shit-aroma",
]);

const CAFFEINATED_TAGS = new Set(["tea-forward"]);

const DAIRY_NAME_KEYWORDS = [
  "咸酪乳",
  "双皮奶",
  "稀奶油",
  "牛奶",
  "鲜奶",
  "牛乳",
  "厚乳",
  "奶油",
  "芝士",
  "酸奶",
  "炼乳",
  "奶盖",
  "奶霜",
  "乳酪",
  "生酪",
];

const CONFIRMED_NO_DAIRY_CLAIMS = [
  "不含乳制品",
  "无乳制品",
  "0乳制品",
  "零乳制品",
];

const PLANT_BASED_DAIRY_TERMS = [
  "巴旦木奶",
  "杏仁奶",
  "植物奶",
  "植物基",
  "椰乳",
  "燕麦乳",
  "豆乳",
];

const COMFORT_NAME_KEYWORDS = [
  "玛奇朵",
  "巧克力",
  "星冰乐",
  "奶茶",
  "拿铁",
  "奶油",
  "厚乳",
  "芝士",
  "酸奶",
  "丝绒",
  "摩卡",
  "可可",
  "焦糖",
  "果昔",
  "奶昔",
  "芋泥",
  "布蕾",
  "黑糖",
  "甘露",
  "奶",
  "乳",
];

const COMFORT_CATEGORIES = new Set(["milk-tea", "dessert-drink"]);
const COMFORT_TAGS = new Set([
  "sweet",
  "creamy",
  "heavy-milk",
  "rich-dairy",
]);

function normalizeName(value) {
  return typeof value === "string"
    ? value.normalize("NFKC").replace(/\s+/g, "")
    : "";
}

function findNameEvidence(name, keywords) {
  return keywords.find((keyword) => name.includes(keyword)) ?? null;
}

function findArrayEvidence(values, allowedValues) {
  return (
    (Array.isArray(values) ? values : []).find((value) =>
      allowedValues.has(value),
    ) ?? null
  );
}

function getCaffeineInference(product) {
  if (typeof product?.hasCaffeine === "boolean") {
    return {
      value: product.hasCaffeine,
      evidence: "explicit",
      inferred: false,
    };
  }

  const name = normalizeName(product?.name);
  const confirmedNoCaffeine = findNameEvidence(
    name,
    CONFIRMED_NO_CAFFEINE_CLAIMS,
  );

  if (confirmedNoCaffeine) {
    return {
      value: false,
      evidence: `name claim: ${confirmedNoCaffeine}`,
      inferred: true,
    };
  }

  if (findNameEvidence(name, CAFFEINE_INFERENCE_BLOCKERS)) {
    return {
      value: null,
      evidence: "unknown",
      inferred: false,
    };
  }

  const nameKeyword = findNameEvidence(name, CAFFEINE_NAME_KEYWORDS);
  if (nameKeyword) {
    return {
      value: true,
      evidence: `name keyword: ${nameKeyword}`,
      inferred: true,
    };
  }

  if (product?.category === "coffee") {
    return {
      value: true,
      evidence: "category: coffee",
      inferred: true,
    };
  }

  const tag = findArrayEvidence(product?.tags, CAFFEINATED_TAGS);
  if (tag) {
    return {
      value: true,
      evidence: `tag: ${tag}`,
      inferred: true,
    };
  }

  const flavor = findArrayEvidence(product?.flavors, CAFFEINATED_FLAVORS);
  if (flavor) {
    return {
      value: true,
      evidence: `flavor: ${flavor}`,
      inferred: true,
    };
  }

  return {
    value: null,
    evidence: "unknown",
    inferred: false,
  };
}

function getDairyInference(product) {
  if (typeof product?.hasDairy === "boolean") {
    return {
      value: product.hasDairy,
      evidence: "explicit",
      inferred: false,
    };
  }

  const name = normalizeName(product?.name);
  const confirmedNoDairy = findNameEvidence(
    name,
    CONFIRMED_NO_DAIRY_CLAIMS,
  );

  if (confirmedNoDairy) {
    return {
      value: false,
      evidence: `name claim: ${confirmedNoDairy}`,
      inferred: true,
    };
  }

  const nameKeyword = findNameEvidence(name, DAIRY_NAME_KEYWORDS);
  if (nameKeyword) {
    return {
      value: true,
      evidence: `name keyword: ${nameKeyword}`,
      inferred: true,
    };
  }

  if (findNameEvidence(name, PLANT_BASED_DAIRY_TERMS)) {
    return {
      value: null,
      evidence: "unknown",
      inferred: false,
    };
  }

  return {
    value: null,
    evidence: "unknown",
    inferred: false,
  };
}

function getComfortInference(product) {
  const goals = Array.isArray(product?.goals) ? product.goals : [];
  if (goals.includes("comfort")) {
    return {
      value: true,
      evidence: "explicit",
      inferred: false,
    };
  }

  const nameKeyword = findNameEvidence(
    normalizeName(product?.name),
    COMFORT_NAME_KEYWORDS,
  );
  if (nameKeyword) {
    return {
      value: true,
      evidence: `name keyword: ${nameKeyword}`,
      inferred: true,
    };
  }

  if (COMFORT_CATEGORIES.has(product?.category)) {
    return {
      value: true,
      evidence: `category: ${product.category}`,
      inferred: true,
    };
  }

  const tag = findArrayEvidence(product?.tags, COMFORT_TAGS);
  if (tag) {
    return {
      value: true,
      evidence: `tag: ${tag}`,
      inferred: true,
    };
  }

  return {
    value: false,
    evidence: "unknown",
    inferred: false,
  };
}

export function getCatalogSemanticInference(product) {
  return {
    caffeine: getCaffeineInference(product),
    dairy: getDairyInference(product),
    comfort: getComfortInference(product),
  };
}

export function inferCaffeineFromProduct(product) {
  return getCaffeineInference(product).value;
}

export function inferDairyFromProduct(product) {
  return getDairyInference(product).value;
}

export function inferComfortGoalFromProduct(product) {
  return getComfortInference(product).value;
}

export function applyCatalogSemanticInference(product) {
  const inference = getCatalogSemanticInference(product);
  const goals = Array.isArray(product?.goals) ? [...product.goals] : [];

  if (inference.comfort.value && !goals.includes("comfort")) {
    goals.push("comfort");
  }

  return {
    ...product,
    goals,
    hasCaffeine: inference.caffeine.value,
    hasDairy: inference.dairy.value,
  };
}
