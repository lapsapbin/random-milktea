import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL(
    "../supabase/migrations/20260727_create_personal_memory.sql",
    import.meta.url,
  ),
  "utf8",
);

test("personal memory migration is additive and preserves selections columns", () => {
  assert.match(migration, /create table public\.user_preferences/i);
  assert.match(migration, /create table public\.selection_feedback/i);
  assert.doesNotMatch(
    migration,
    /alter table public\.selections\s+add\s+(column\s+)?/i,
  );
});

test("personal memory tables enable ownership-based RLS", () => {
  assert.match(
    migration,
    /alter table public\.user_preferences enable row level security/i,
  );
  assert.match(
    migration,
    /alter table public\.selection_feedback enable row level security/i,
  );
  assert.match(migration, /auth\.uid\(\)\) = user_id/i);
  assert.match(
    migration,
    /selections\.id = selection_feedback\.selection_id/i,
  );
  assert.doesNotMatch(
    migration,
    /grant\s+.+\s+on table public\.(user_preferences|selection_feedback) to anon/i,
  );
});

test("personal memory constraints keep preference and feedback values valid", () => {
  assert.match(
    migration,
    /preferred_sweetness_level in \('low', 'normal', 'sweet', 'any'\)/i,
  );
  assert.match(
    migration,
    /preferred_temperature in \('ice', 'hot', 'any'\)/i,
  );
  assert.match(migration, /sentiment in \('liked', 'disliked'\)/i);
  assert.match(migration, /preference_version >= 1/i);
});

