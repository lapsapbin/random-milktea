import assert from "node:assert/strict";
import test from "node:test";

import { createFeedbackService } from "../src/services/feedbackService.js";

function createFeedbackClient({
  userId = "user-1",
  authError = null,
  queryError = null,
} = {}) {
  const rows = [];
  const calls = {
    filters: [],
    upserts: [],
    upsertOptions: [],
  };

  function createBuilder() {
    let operation = "select";
    let record = null;
    const filters = [];
    let descendingField = null;

    function matchingRows() {
      const result = rows.filter((row) =>
        filters.every(([field, value]) => row[field] === value),
      );

      if (descendingField) {
        result.sort((left, right) =>
          String(right[descendingField]).localeCompare(
            String(left[descendingField]),
          ),
        );
      }

      return result;
    }

    function save() {
      const existingIndex = rows.findIndex(
        (row) => row.selection_id === record.selection_id,
      );
      const saved = {
        ...(existingIndex >= 0 ? rows[existingIndex] : {}),
        ...record,
      };

      if (existingIndex >= 0) {
        rows[existingIndex] = saved;
      } else {
        rows.push(saved);
      }

      return saved;
    }

    const builder = {
      upsert(value, options) {
        operation = "upsert";
        record = value;
        calls.upserts.push(value);
        calls.upsertOptions.push(options);
        return builder;
      },
      select() {
        return builder;
      },
      eq(field, value) {
        filters.push([field, value]);
        calls.filters.push([field, value]);
        return builder;
      },
      order(field, options) {
        if (options?.ascending === false) descendingField = field;
        return builder;
      },
      single() {
        return Promise.resolve({
          data: operation === "upsert" ? save() : matchingRows()[0] ?? null,
          error: queryError,
        });
      },
      maybeSingle() {
        return Promise.resolve({
          data: matchingRows()[0] ?? null,
          error: queryError,
        });
      },
      then(resolve, reject) {
        return Promise.resolve({
          data: matchingRows(),
          error: queryError,
        }).then(resolve, reject);
      },
    };

    return builder;
  }

  return {
    rows,
    calls,
    auth: {
      getUser() {
        return Promise.resolve({
          data: { user: userId ? { id: userId } : null },
          error: authError,
        });
      },
    },
    from(tableName) {
      assert.equal(tableName, "selection_feedback");
      return createBuilder();
    },
  };
}

test("submitFeedback writes the authenticated user and liked sentiment", async () => {
  const client = createFeedbackClient();
  const service = createFeedbackService(client);

  const feedback = await service.submitFeedback("selection-1", "liked");

  assert.deepEqual(client.calls.upserts[0], {
    selection_id: "selection-1",
    user_id: "user-1",
    sentiment: "liked",
  });
  assert.deepEqual(client.calls.upsertOptions[0], {
    onConflict: "selection_id",
  });
  assert.equal(feedback.sentiment, "liked");
});

test("repeated feedback updates the single row for a selection", async () => {
  const client = createFeedbackClient();
  const service = createFeedbackService(client);

  await service.submitFeedback("selection-1", "liked");
  const updated = await service.submitFeedback(
    "selection-1",
    "disliked",
  );

  assert.equal(client.rows.length, 1);
  assert.equal(updated.sentiment, "disliked");
  assert.equal(updated.user_id, "user-1");
});

test("getFeedback returns one selection response or null", async () => {
  const client = createFeedbackClient();
  const service = createFeedbackService(client);
  await service.submitFeedback("selection-1", "liked");

  assert.equal(
    (await service.getFeedback("selection-1")).sentiment,
    "liked",
  );
  assert.equal(await service.getFeedback("missing-selection"), null);
});

test("feedback history is explicitly scoped to the requested user", async () => {
  const client = createFeedbackClient();
  client.rows.push(
    {
      selection_id: "selection-1",
      user_id: "user-1",
      sentiment: "liked",
      updated_at: "2026-07-27",
    },
    {
      selection_id: "selection-2",
      user_id: "user-2",
      sentiment: "disliked",
      updated_at: "2026-07-28",
    },
  );
  const service = createFeedbackService(client);

  const history = await service.getUserFeedbackHistory("user-1");

  assert.deepEqual(
    history.map((feedback) => feedback.selection_id),
    ["selection-1"],
  );
  assert.ok(
    client.calls.filters.some(
      ([field, value]) => field === "user_id" && value === "user-1",
    ),
  );
});

test("invalid feedback is rejected before a database request", async () => {
  const client = createFeedbackClient();
  const service = createFeedbackService(client);

  await assert.rejects(
    service.submitFeedback("selection-1", "maybe"),
    /liked 或 disliked/,
  );
  await assert.rejects(
    service.submitFeedback("", "liked"),
    /选择记录 id/,
  );
  assert.equal(client.calls.upserts.length, 0);
});

test("Supabase and identity failures are returned explicitly", async () => {
  const databaseError = new Error("database unavailable");
  const service = createFeedbackService(
    createFeedbackClient({ queryError: databaseError }),
  );

  await assert.rejects(
    service.submitFeedback("selection-1", "liked"),
    (error) =>
      error.message === "保存选择反馈失败。" &&
      error.cause === databaseError,
  );

  const authError = new Error("session expired");
  const authService = createFeedbackService(
    createFeedbackClient({ authError }),
  );
  await assert.rejects(
    authService.submitFeedback("selection-1", "liked"),
    (error) =>
      error.message === "读取当前用户身份失败。" &&
      error.cause === authError,
  );
});
