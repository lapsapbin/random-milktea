import assert from "node:assert/strict";
import test from "node:test";

import { createDiagnosticsSnapshot } from "../src/diagnostics.js";
import { formatRecommendationExplanation } from "../src/recommendationPresentation.js";
import { getSubmissionErrorMessage } from "../src/submissionFeedback.js";

test("recommendation explanation keeps the first two evidence reasons", () => {
  const result = formatRecommendationExplanation(
    {
      reasons: [
        "这杯带一点桃子味",
        "这杯偏果茶一点",
        "这杯的茶感更明显",
      ],
    },
    "默认理由",
  );

  assert.equal(
    result,
    "这杯带一点桃子味，这杯偏果茶一点",
  );
});

test("reroll explanation keeps product evidence without an action prefix", () => {
  const result = formatRecommendationExplanation(
    {
      reasons: ["换个口味看看", "这杯带一点葡萄味"],
    },
    "默认理由",
  );

  assert.equal(result, "这杯带一点葡萄味");
});

test("submission errors distinguish auth and network recovery", () => {
  assert.match(
    getSubmissionErrorMessage(new Error("failed to fetch"), {
      initialized: true,
      userId: "anonymous-id",
    }),
    /网络/,
  );
  assert.match(
    getSubmissionErrorMessage(new Error("anything"), {
      initialized: true,
      userId: null,
    }),
    /云端身份/,
  );
});

test("diagnostics expose statuses without user identity or secrets", () => {
  const snapshot = createDiagnosticsSnapshot({
    auth: {
      initialized: true,
      userId: "private-user-id",
      error: null,
    },
    submission: {
      status: "submitting",
    },
    environment: {
      mode: "production",
      isProduction: true,
      hostname: "random-milktea.vercel.app",
      supabaseConfigured: true,
      secret: "must-not-leak",
    },
  });
  const serialized = JSON.stringify(snapshot);

  assert.equal(snapshot.authStatus, "anonymous");
  assert.equal(snapshot.submissionStatus, "submitting");
  assert.equal(snapshot.environment.isProduction, true);
  assert.equal(snapshot.environment.supabaseConfigured, true);
  assert.doesNotMatch(serialized, /private-user-id|must-not-leak/);
});

test("diagnostics report local fallback after auth failure", () => {
  const snapshot = createDiagnosticsSnapshot({
    auth: {
      initialized: true,
      userId: null,
      error: new Error("offline"),
    },
    submission: {
      status: "idle",
    },
    environment: {
      mode: "development",
      isProduction: false,
      hostname: "localhost",
      supabaseConfigured: false,
    },
  });

  assert.equal(snapshot.authStatus, "local-fallback");
});
