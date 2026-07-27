import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSelectionPayload,
  createSelectionId,
  createSelectionService,
} from "../src/services/selectionService.js";

function createProduct() {
  return {
    id: "test-fruit-tea",
    name: "测试果茶",
    brand: "测试品牌",
    defaultOrder: "少糖 / 去冰",
    price: 18,
  };
}

function createPayload(overrides = {}) {
  return {
    user_id: "test-user-id",
    product_id: "test-fruit-tea",
    product_name: "测试果茶",
    brand: "测试品牌",
    order_details: {
      default_order: "少糖 / 去冰",
      price: 18,
    },
    selected_goal: "refreshing",
    restrictions: {
      noCaffeine: false,
      lowSugar: true,
    },
    recommendation_mode: "filtered",
    roll_count: 2,
    status: "pending",
    ...overrides,
  };
}

function createMockClient({ error = null, resultPromise = null } = {}) {
  const calls = {
    tables: [],
    records: [],
  };

  return {
    calls,
    from(table) {
      calls.tables.push(table);

      return {
        insert(record) {
          calls.records.push(record);
          return resultPromise ?? Promise.resolve({ data: null, error });
        },
      };
    },
  };
}

function createFallbackCrypto() {
  return {
    getRandomValues(bytes) {
      bytes.forEach((_, index) => {
        bytes[index] = index + 1;
      });
      return bytes;
    },
  };
}

test("selection id prefers crypto.randomUUID when available", () => {
  let randomUuidCalls = 0;
  const id = createSelectionId({
    randomUUID() {
      randomUuidCalls += 1;
      return "native-random-uuid";
    },
    getRandomValues() {
      throw new Error("fallback should not run");
    },
  });

  assert.equal(id, "native-random-uuid");
  assert.equal(randomUuidCalls, 1);
});

test("selection id uses a secure UUID v4 fallback without randomUUID", () => {
  const id = createSelectionId(createFallbackCrypto());

  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  assert.equal(id, "01020304-0506-4708-890a-0b0c0d0e0f10");
});

test("selection payload includes the anonymous user id and product data", () => {
  const restrictions = {
    noCaffeine: true,
    lowSugar: false,
  };
  const payload = buildSelectionPayload({
    userId: "anonymous-user-id",
    product: createProduct(),
    selectedGoal: "refreshing",
    restrictions,
    recommendationMode: "filtered",
    rollCount: 0,
  });

  assert.equal(payload.user_id, "anonymous-user-id");
  assert.equal(payload.product_id, "test-fruit-tea");
  assert.equal(payload.product_name, "测试果茶");
  assert.deepEqual(payload.order_details, {
    default_order: "少糖 / 去冰",
    price: 18,
  });
  assert.notEqual(payload.restrictions, restrictions);
});

test("selection payload preserves the current roll count", () => {
  const payload = buildSelectionPayload({
    userId: "anonymous-user-id",
    product: createProduct(),
    selectedGoal: "comfort",
    restrictions: {},
    recommendationMode: "filtered",
    rollCount: 4,
  });

  assert.equal(payload.roll_count, 4);
  assert.equal(payload.status, "pending");
});

test("selection service inserts into selections and returns the created record", async () => {
  const client = createMockClient();
  const service = createSelectionService(
    client,
    () => "generated-selection-id",
  );
  const selection = await service.submitSelection(createPayload());

  assert.deepEqual(client.calls.tables, ["selections"]);
  assert.equal(client.calls.records.length, 1);
  assert.equal(client.calls.records[0].id, "generated-selection-id");
  assert.equal(selection.id, "generated-selection-id");
  assert.equal(selection.user_id, "test-user-id");
});

test("selection submission works with the secure UUID fallback", async () => {
  const client = createMockClient();
  const service = createSelectionService(
    client,
    () => createSelectionId(createFallbackCrypto()),
  );

  const selection = await service.submitSelection(createPayload());

  assert.equal(selection.id, "01020304-0506-4708-890a-0b0c0d0e0f10");
  assert.equal(client.calls.records.length, 1);
  assert.equal(client.calls.records[0].user_id, "test-user-id");
});

test("selection service throws when Supabase returns an insert error", async () => {
  const databaseError = new Error("database unavailable");
  const client = createMockClient({ error: databaseError });
  const service = createSelectionService(client);

  await assert.rejects(
    service.submitSelection(createPayload()),
    (error) =>
      error.message === "选择记录写入 Supabase 失败。" &&
      error.cause === databaseError,
  );
});

test("concurrent duplicate submissions share one in-flight insert", async () => {
  let finishInsert;
  const resultPromise = new Promise((resolve) => {
    finishInsert = resolve;
  });
  const client = createMockClient({ resultPromise });
  const service = createSelectionService(
    client,
    () => "deduplicated-selection-id",
  );

  const firstSubmission = service.submitSelection(createPayload());
  const secondSubmission = service.submitSelection(createPayload());

  assert.equal(firstSubmission, secondSubmission);
  assert.equal(client.calls.records.length, 1);

  finishInsert({ data: null, error: null });
  const [firstResult, secondResult] = await Promise.all([
    firstSubmission,
    secondSubmission,
  ]);

  assert.equal(firstResult.id, "deduplicated-selection-id");
  assert.equal(secondResult.id, "deduplicated-selection-id");
  assert.equal(client.calls.records.length, 1);
});
