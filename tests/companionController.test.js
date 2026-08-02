import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  COMPANION_LIFECYCLE_EVENTS,
  createCompanionController,
} from "../src/companion/companionController.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";

test("controller initializes from booting to idle presentation", () => {
  const controller = createCompanionController();

  assert.equal(
    controller.getPresentation().state,
    COMPANION_STATES.BOOTING,
  );
  assert.equal(
    controller.initialize().state,
    COMPANION_STATES.IDLE,
  );
});

test("controller maps the Roll and Result lifecycle", () => {
  const controller = createCompanionController();
  controller.dispatch(COMPANION_LIFECYCLE_EVENTS.APP_READY);

  assert.equal(
    controller.dispatch(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED)
      .state,
    COMPANION_STATES.THINKING,
  );
  assert.equal(
    controller.dispatch(COMPANION_LIFECYCLE_EVENTS.RESULT_READY)
      .state,
    COMPANION_STATES.RESULT_READY,
  );
});

test("controller maps confirmation and both Feedback outcomes", () => {
  const controller = createCompanionController();

  assert.equal(
    controller.dispatch(
      COMPANION_LIFECYCLE_EVENTS.SELECTION_CONFIRMED,
    ).state,
    COMPANION_STATES.CELEBRATING,
  );
  assert.equal(
    controller.dispatch(COMPANION_LIFECYCLE_EVENTS.FEEDBACK_LIKED)
      .state,
    COMPANION_STATES.LIKED,
  );
  assert.equal(
    controller.dispatch(
      COMPANION_LIFECYCLE_EVENTS.FEEDBACK_DISLIKED,
    ).state,
    COMPANION_STATES.SUPPORTIVE,
  );
});

test("controller converts app errors into a gentle fallback", () => {
  const controller = createCompanionController();
  const result = controller.dispatch(
    COMPANION_LIFECYCLE_EVENTS.APP_ERROR,
  );

  assert.equal(result.state, COMPANION_STATES.GENTLE_ERROR);
  assert.ok(result.message);
  assert.ok(result.accessibilityText);
});

test("controller reset restores the idle home personality", () => {
  const controller = createCompanionController();
  controller.dispatch(COMPANION_LIFECYCLE_EVENTS.RESULT_READY);

  assert.equal(
    controller.reset().state,
    COMPANION_STATES.IDLE,
  );
});

test("controller rendering failures never escape into the app flow", () => {
  const controller = createCompanionController({
    presentationFactory() {
      throw new Error("optional renderer failed");
    },
    onPresentation() {
      throw new Error("optional subscriber failed");
    },
  });

  assert.doesNotThrow(() => {
    controller.dispatch(COMPANION_LIFECYCLE_EVENTS.ROLL_STARTED);
  });
  assert.equal(
    controller.getPresentation().state,
    COMPANION_STATES.GENTLE_ERROR,
  );
});

test("controller stays outside recommendation and data modules", async () => {
  const [controllerSource, mainSource] = await Promise.all([
    readFile(
      new URL(
        "../src/companion/companionController.js",
        import.meta.url,
      ),
      "utf8",
    ),
    readFile(new URL("../src/main.js", import.meta.url), "utf8"),
  ]);

  assert.doesNotMatch(controllerSource, /recommendation|services\//);
  assert.match(mainSource, /createCompanionController/);
  assert.match(
    mainSource,
    /COMPANION_LIFECYCLE_EVENTS\.RESULT_READY/,
  );
  assert.match(
    mainSource,
    /COMPANION_LIFECYCLE_EVENTS\.SELECTION_CONFIRMED/,
  );
});

test("home initialization publishes only the first effective idle presentation", async () => {
  const mainSource = await readFile(
    new URL("../src/main.js", import.meta.url),
    "utf8",
  );
  const initializationFinally = mainSource.slice(
    mainSource.indexOf("} finally {"),
    mainSource.indexOf("\n  }\n}", mainSource.indexOf("} finally {")),
  );

  assert.match(
    initializationFinally,
    /if \(appState\.currentPage === "home"\) \{\s*showPage\("home"\);\s*\} else \{\s*notifyCompanion\(COMPANION_LIFECYCLE_EVENTS\.APP_READY\);/s,
  );
});
