import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  FIRST_VISIT_SURPRISE_STORAGE_KEY,
  FIRST_VISIT_SURPRISE_STORAGE_VALUE,
  createFirstVisitSurprise,
} from "../src/surprise/firstVisitSurprise.js";

function createStorage(initialEntries = []) {
  const values = new Map(initialEntries);
  const writes = [];

  return {
    values,
    writes,
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      writes.push([key, value]);
      values.set(key, value);
    },
  };
}

test("first visit renders the surprise and persists the shown state", () => {
  const storage = createStorage();
  let renderCount = 0;
  const surprise = createFirstVisitSurprise({
    storage,
    render() {
      renderCount += 1;
      return true;
    },
  });

  const result = surprise.initialize();

  assert.deepEqual(result, {
    status: "shown",
    shown: true,
    persisted: true,
  });
  assert.equal(renderCount, 1);
  assert.equal(
    storage.values.get(FIRST_VISIT_SURPRISE_STORAGE_KEY),
    FIRST_VISIT_SURPRISE_STORAGE_VALUE,
  );
  assert.deepEqual(storage.writes, [
    [
      "sipplz:first-visit-surprise:v0.5.1",
      FIRST_VISIT_SURPRISE_STORAGE_VALUE,
    ],
  ]);
});

test("a later visit does not render an already persisted surprise", () => {
  const storage = createStorage([
    [
      FIRST_VISIT_SURPRISE_STORAGE_KEY,
      FIRST_VISIT_SURPRISE_STORAGE_VALUE,
    ],
  ]);
  let renderCount = 0;
  const surprise = createFirstVisitSurprise({
    storage,
    render() {
      renderCount += 1;
      return true;
    },
  });

  assert.deepEqual(surprise.initialize(), {
    status: "already-shown",
    shown: false,
    persisted: true,
  });
  assert.equal(renderCount, 0);
  assert.equal(storage.writes.length, 0);
});

test("a failed render does not consume the surprise key", () => {
  const storage = createStorage();
  let shouldRender = false;
  const surprise = createFirstVisitSurprise({
    storage,
    render() {
      return shouldRender;
    },
  });

  assert.deepEqual(surprise.initialize(), {
    status: "render-failed",
    shown: false,
    persisted: false,
  });
  assert.equal(storage.writes.length, 0);
  assert.equal(
    storage.values.has(FIRST_VISIT_SURPRISE_STORAGE_KEY),
    false,
  );

  shouldRender = true;
  assert.equal(surprise.initialize().status, "shown");
  assert.equal(storage.writes.length, 1);
});

test("a thrown render error does not consume the surprise key", () => {
  const storage = createStorage();
  const surprise = createFirstVisitSurprise({
    storage,
    render() {
      throw new Error("render unavailable");
    },
  });

  assert.doesNotThrow(() => surprise.initialize());
  assert.equal(surprise.initialize().status, "render-failed");
  assert.equal(storage.writes.length, 0);
});

test("storage read and write failures fall back to one in-memory display", () => {
  let renderCount = 0;
  const surprise = createFirstVisitSurprise({
    storage: {
      getItem() {
        throw new Error("storage read blocked");
      },
      setItem() {
        throw new Error("storage write blocked");
      },
    },
    render() {
      renderCount += 1;
      return true;
    },
  });

  assert.doesNotThrow(() => surprise.initialize());
  assert.deepEqual(surprise.initialize(), {
    status: "already-shown",
    shown: false,
    persisted: false,
  });
  assert.equal(renderCount, 1);
});

test("a storage write failure still allows one in-memory display", () => {
  let renderCount = 0;
  let writeCount = 0;
  const surprise = createFirstVisitSurprise({
    storage: {
      getItem() {
        return null;
      },
      setItem() {
        writeCount += 1;
        throw new Error("storage write blocked");
      },
    },
    render() {
      renderCount += 1;
      return true;
    },
  });

  assert.deepEqual(surprise.initialize(), {
    status: "shown",
    shown: true,
    persisted: false,
  });
  assert.equal(surprise.initialize().status, "already-shown");
  assert.equal(renderCount, 1);
  assert.equal(writeCount, 1);
});

test("main only initializes the surprise and keeps its logic out of orchestration", async () => {
  const source = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );

  assert.match(source, /initializeFirstVisitSurprise\(\);/);
  assert.doesNotMatch(source, /localStorage|first-visit-surprise:v0\.5\.1/);
});
