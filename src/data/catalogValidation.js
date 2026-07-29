const ALLOWED_CATEGORIES = new Set([
  "coffee",
  "milk-tea",
  "fruit-tea",
  "pure-tea",
  "dessert-drink",
  "cake",
]);

const ALLOWED_GOALS = new Set([
  "comfort",
  "dessert",
  "energy",
  "refreshing",
]);

const ALLOWED_TEMPERATURES = new Set([
  "hot",
  "iced",
  "no-ice",
  "room-temperature",
]);

const ALLOWED_VIBES = new Set([
  "comfort",
  "energy",
  "focus",
  "gentle",
  "refreshing",
  "reward",
  "warm",
]);

const ALLOWED_FLAVORS = new Set([
  "peach",
  "lemon",
  "orange",
  "grape",
  "mango",
  "guava",
  "watermelon",
  "plum",
  "rose",
  "coconut",
  "oolong",
  "jasmine",
  "green-tea",
  "black-tea",
  "duck-shit-aroma",
  "passion-fruit",
  "pomegranate",
  "wampee",
]);

const ALLOWED_TAGS = new Set([
  "fruit",
  "refreshing",
  "tea-forward",
  "light",
  "sweet",
  "creamy",
  "heavy-milk",
  "rich-dairy",
  "citrus",
  "peach",
  "large-size",
]);

const ALLOWED_CONFIDENCE = new Set(["high", "medium", "low"]);
const UNKNOWN_RESTRICTION_FIELDS = [
  "hasCaffeine",
  "hasDairy",
  "sweetnessLevel",
  "dairyLevel",
];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeCatalogIdentityPart(value, brand = "") {
  const normalizedBrand =
    typeof brand === "string"
      ? brand.replace(/\s+/g, "").toLocaleLowerCase("zh-CN")
      : "";
  let normalizedValue =
    typeof value === "string"
      ? value
          .normalize("NFKC")
          .replace(/[®™]/g, "")
          .replace(/\s+/g, "")
          .toLocaleLowerCase("zh-CN")
      : "";

  if (normalizedBrand && normalizedValue.startsWith(normalizedBrand)) {
    normalizedValue = normalizedValue.slice(normalizedBrand.length);
  }

  return normalizedValue;
}

function validateEnumArray(product, field, allowedValues, errors) {
  const value = product[field];

  if (!Array.isArray(value)) {
    errors.push(`${product.id}: ${field} must be an array`);
    return;
  }

  for (const item of value) {
    if (!allowedValues.has(item)) {
      errors.push(`${product.id}: unsupported ${field} value "${item}"`);
    }
  }
}

export function normalizeCatalogProduct(product) {
  return {
    ...product,
    goals: Array.isArray(product.goals) ? [...product.goals] : [],
    vibe: Array.isArray(product.vibe) ? [...product.vibe] : [],
    temperatures: Array.isArray(product.temperatures)
      ? [...product.temperatures]
      : [],
    flavors: Array.isArray(product.flavors) ? [...product.flavors] : [],
    tags: Array.isArray(product.tags) ? [...product.tags] : [],
    hasCaffeine: product.hasCaffeine ?? null,
    hasDairy: product.hasDairy ?? null,
    sweetnessLevel: product.sweetnessLevel ?? null,
    dairyLevel: product.dairyLevel ?? null,
  };
}

export function validateProductCatalog(catalog) {
  const errors = [];
  const warnings = [];
  const ids = new Set();
  const normalizedIdentities = new Set();

  if (!Array.isArray(catalog)) {
    return {
      valid: false,
      errors: ["catalog must be an array"],
      warnings,
    };
  }

  for (const product of catalog) {
    const productId = isNonEmptyString(product?.id)
      ? product.id
      : "<missing-id>";

    if (!isNonEmptyString(product?.id)) {
      errors.push(`${productId}: id is required`);
    } else if (ids.has(product.id)) {
      errors.push(`${product.id}: duplicate id`);
    } else {
      ids.add(product.id);
    }

    const normalizedIdentity = `${normalizeCatalogIdentityPart(
      product?.brand,
    )}::${normalizeCatalogIdentityPart(product?.name, product?.brand)}`;

    if (normalizedIdentities.has(normalizedIdentity)) {
      errors.push(`${productId}: duplicate normalized brand + product name`);
    } else {
      normalizedIdentities.add(normalizedIdentity);
    }

    for (const field of ["name", "brand", "description", "defaultOrder"]) {
      if (!isNonEmptyString(product?.[field])) {
        errors.push(`${productId}: ${field} is required`);
      }
    }

    if (!ALLOWED_CATEGORIES.has(product?.category)) {
      errors.push(`${productId}: unsupported category "${product?.category}"`);
    }

    if (!Number.isFinite(product?.price) || product.price < 0) {
      errors.push(`${productId}: price must be a non-negative number`);
    }

    if (!Number.isFinite(product?.baseWeight) || product.baseWeight <= 0) {
      errors.push(`${productId}: baseWeight must be positive`);
    }

    if (typeof product?.available !== "boolean") {
      errors.push(`${productId}: available must be boolean`);
    }

    validateEnumArray(product, "goals", ALLOWED_GOALS, errors);
    validateEnumArray(product, "vibe", ALLOWED_VIBES, errors);
    validateEnumArray(
      product,
      "temperatures",
      ALLOWED_TEMPERATURES,
      errors,
    );
    validateEnumArray(product, "flavors", ALLOWED_FLAVORS, errors);
    validateEnumArray(product, "tags", ALLOWED_TAGS, errors);

    if (!ALLOWED_CONFIDENCE.has(product?.dataConfidence)) {
      errors.push(
        `${productId}: unsupported dataConfidence "${product?.dataConfidence}"`,
      );
    }

    if (!isNonEmptyString(product?.recommendationReasons?.default)) {
      errors.push(`${productId}: recommendationReasons.default is required`);
    }

    if (
      product?.hasCaffeine !== null &&
      typeof product?.hasCaffeine !== "boolean"
    ) {
      errors.push(`${productId}: hasCaffeine must be boolean or null`);
    }

    if (product?.hasDairy !== null && typeof product?.hasDairy !== "boolean") {
      errors.push(`${productId}: hasDairy must be boolean or null`);
    }

    if (
      product?.sweetnessLevel !== null &&
      (!Number.isInteger(product?.sweetnessLevel) ||
        product.sweetnessLevel < 0 ||
        product.sweetnessLevel > 5)
    ) {
      errors.push(`${productId}: sweetnessLevel must be 0-5 or null`);
    }

    if (
      product?.dairyLevel !== null &&
      (!Number.isInteger(product?.dairyLevel) ||
        product.dairyLevel < 0 ||
        product.dairyLevel > 5)
    ) {
      errors.push(`${productId}: dairyLevel must be 0-5 or null`);
    }

    const unknownFields = UNKNOWN_RESTRICTION_FIELDS.filter(
      (field) => product?.[field] === null,
    );

    if (unknownFields.length > 0) {
      warnings.push(
        `${productId}: unknown metadata (${unknownFields.join(", ")})`,
      );

      const hasSafeEntryMapping =
        Array.isArray(product?.goals) && product.goals.length > 0;

      if (product?.available && !hasSafeEntryMapping) {
        errors.push(
          `${productId}: available products with unknown restriction metadata need at least one goal mapping`,
        );
      }
    }

    if (
      product?.dataConfidence !== "high" &&
      !isNonEmptyString(product?.validationNotes)
    ) {
      warnings.push(
        `${productId}: validationNotes recommended for non-high confidence data`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
