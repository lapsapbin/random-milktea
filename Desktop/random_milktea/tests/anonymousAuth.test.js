import assert from "node:assert/strict";
import test from "node:test";

import { initializeAnonymousSession } from "../src/auth/anonymousAuth.js";
import { createSupabaseClient } from "../src/config/supabaseClient.js";

function createMockClient(existingUser = null) {
  let currentUser = existingUser;
  const calls = {
    getSession: 0,
    signInAnonymously: 0,
  };

  return {
    calls,
    auth: {
      async getSession() {
        calls.getSession += 1;

        return {
          data: {
            session: currentUser ? { user: currentUser } : null,
          },
          error: null,
        };
      },
      async signInAnonymously() {
        calls.signInAnonymously += 1;
        currentUser = {
          id: "anonymous-user-id",
          is_anonymous: true,
        };

        return {
          data: {
            user: currentUser,
            session: { user: currentUser },
          },
          error: null,
        };
      },
    },
  };
}

test("Supabase client initializes with publishable project configuration", () => {
  const client = createSupabaseClient(
    "https://example.supabase.co",
    "sb_publishable_test-key",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );

  assert.equal(typeof client.auth.getSession, "function");
  assert.equal(typeof client.auth.signInAnonymously, "function");
});

test("anonymous initialization creates and returns a user when no session exists", async () => {
  const client = createMockClient();
  const user = await initializeAnonymousSession(client);

  assert.equal(user.id, "anonymous-user-id");
  assert.equal(user.is_anonymous, true);
  assert.equal(client.calls.getSession, 1);
  assert.equal(client.calls.signInAnonymously, 1);
});

test("repeated initialization reuses the same anonymous identity", async () => {
  const client = createMockClient();
  const [firstUser, secondUser] = await Promise.all([
    initializeAnonymousSession(client),
    initializeAnonymousSession(client),
  ]);
  const thirdUser = await initializeAnonymousSession(client);

  assert.equal(firstUser.id, secondUser.id);
  assert.equal(secondUser.id, thirdUser.id);
  assert.equal(client.calls.getSession, 1);
  assert.equal(client.calls.signInAnonymously, 1);
});

test("an existing Supabase session is restored without signing in again", async () => {
  const existingUser = {
    id: "restored-user-id",
    is_anonymous: true,
  };
  const client = createMockClient(existingUser);
  const user = await initializeAnonymousSession(client);

  assert.equal(user.id, "restored-user-id");
  assert.equal(client.calls.getSession, 1);
  assert.equal(client.calls.signInAnonymously, 0);
});
