import assert from "node:assert/strict";
import test from "node:test";

import { createMemoryService } from "../src/services/memoryService.js";

function createMemoryClient() {
  const tables = {
    user_preferences: [],
    selection_feedback: [],
    selections: [],
  };

  function createBuilder(tableName) {
    let operation = "select";
    let record = null;
    let filters = [];
    let orderConfig = null;
    let rowLimit = null;

    function rows() {
      let result = [...tables[tableName]];

      for (const [field, value] of filters) {
        result = result.filter((item) => item[field] === value);
      }

      if (orderConfig) {
        const { field, ascending } = orderConfig;
        result.sort((left, right) => {
          const comparison = String(left[field]).localeCompare(
            String(right[field]),
          );
          return ascending ? comparison : -comparison;
        });
      }

      return rowLimit === null ? result : result.slice(0, rowLimit);
    }

    function save() {
      const conflictField =
        tableName === "user_preferences" ? "user_id" : "selection_id";
      const existingIndex = tables[tableName].findIndex(
        (item) => item[conflictField] === record[conflictField],
      );
      const existing =
        existingIndex >= 0 ? tables[tableName][existingIndex] : {};
      const saved = { ...existing, ...record };

      if (existingIndex >= 0) {
        tables[tableName][existingIndex] = saved;
      } else {
        tables[tableName].push(saved);
      }

      return saved;
    }

    const builder = {
      select() {
        return builder;
      },
      eq(field, value) {
        filters.push([field, value]);
        return builder;
      },
      order(field, options) {
        orderConfig = { field, ascending: options?.ascending ?? true };
        return builder;
      },
      limit(value) {
        rowLimit = value;
        return builder;
      },
      upsert(value) {
        operation = "upsert";
        record = value;
        return builder;
      },
      maybeSingle() {
        return Promise.resolve({ data: rows()[0] ?? null, error: null });
      },
      single() {
        return Promise.resolve({
          data: operation === "upsert" ? save() : rows()[0] ?? null,
          error: null,
        });
      },
      then(resolve, reject) {
        return Promise.resolve({ data: rows(), error: null }).then(
          resolve,
          reject,
        );
      },
    };

    return builder;
  }

  return {
    tables,
    from(tableName) {
      return createBuilder(tableName);
    },
  };
}

test("preference upsert creates a memory row for the anonymous user", async () => {
  const client = createMemoryClient();
  const service = createMemoryService(client);

  const preferences = await service.upsertUserPreferences("user-1", {
    preferred_categories: ["fruit-tea"],
    preferred_flavors: ["peach"],
    preference_version: 1,
  });

  assert.equal(preferences.user_id, "user-1");
  assert.deepEqual(preferences.preferred_categories, ["fruit-tea"]);
  assert.deepEqual(preferences.preferred_flavors, ["peach"]);
  assert.equal(client.tables.user_preferences.length, 1);
});

test("preference upsert updates the existing user row", async () => {
  const client = createMemoryClient();
  const service = createMemoryService(client);

  await service.upsertUserPreferences("user-1", {
    preferred_temperature: "ice",
  });
  const updated = await service.upsertUserPreferences("user-1", {
    preferred_temperature: "hot",
    preferred_sweetness_level: "low",
  });

  assert.equal(client.tables.user_preferences.length, 1);
  assert.equal(updated.preferred_temperature, "hot");
  assert.equal(updated.preferred_sweetness_level, "low");
});

test("feedback upsert creates and then updates one row per selection", async () => {
  const client = createMemoryClient();
  const service = createMemoryService(client);

  await service.upsertSelectionFeedback({
    selection_id: "selection-1",
    user_id: "user-1",
    sentiment: "liked",
  });
  const updated = await service.upsertSelectionFeedback({
    selection_id: "selection-1",
    user_id: "user-1",
    sentiment: "disliked",
  });

  assert.equal(client.tables.selection_feedback.length, 1);
  assert.equal(updated.sentiment, "disliked");
});

test("memory reads fall back safely when identity or client is unavailable", async () => {
  const service = createMemoryService(null);

  assert.equal(await service.getUserPreferences("user-1"), null);
  assert.equal(await service.getUserPreferences(null), null);
  assert.deepEqual(await service.getRecentSelections("user-1"), []);
  assert.deepEqual(await service.getSelectionFeedback("user-1"), []);
  await assert.rejects(
    service.upsertUserPreferences("user-1", {}),
    /Supabase|环境变量/,
  );
});

test("recent selections are scoped, ordered, and limited", async () => {
  const client = createMemoryClient();
  client.tables.selections.push(
    { id: "older", user_id: "user-1", created_at: "2026-07-01" },
    { id: "newer", user_id: "user-1", created_at: "2026-07-02" },
    { id: "other-user", user_id: "user-2", created_at: "2026-07-03" },
  );
  const service = createMemoryService(client);

  const recent = await service.getRecentSelections("user-1", 1);

  assert.deepEqual(recent.map((selection) => selection.id), ["newer"]);
});

