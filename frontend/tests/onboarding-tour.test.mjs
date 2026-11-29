import assert from "node:assert/strict";
import test from "node:test";
import {
  loadOnboardingSeen,
  loadRecoveryOnboardingSeen,
  ONBOARDING_STORAGE_KEY,
  RECOVERY_ONBOARDING_STORAGE_KEY,
  saveOnboardingSeen,
  saveRecoveryOnboardingSeen,
} from "../src/projectStorage.ts";
import {
  computeAutoAdvance,
  computePopoverPlacement,
  computeSpotlightRect,
  GETTING_STARTED_STEPS,
  RECOVERY_TOUR_STEPS,
} from "../src/onboarding.ts";

function installMemoryStorage() {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    },
  });
  return () => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  };
}

test("onboarding storage helpers persist both Getting Started and Recovery seen flags safely", () => {
  const restore = installMemoryStorage();
  try {
    assert.equal(loadOnboardingSeen(), false);
    assert.equal(loadRecoveryOnboardingSeen(), false);

    saveOnboardingSeen(true);
    saveRecoveryOnboardingSeen(true);
    assert.equal(globalThis.localStorage.getItem(ONBOARDING_STORAGE_KEY), "1");
    assert.equal(globalThis.localStorage.getItem(RECOVERY_ONBOARDING_STORAGE_KEY), "1");
    assert.equal(loadOnboardingSeen(), true);
    assert.equal(loadRecoveryOnboardingSeen(), true);

    saveOnboardingSeen(false);
    saveRecoveryOnboardingSeen(false);
    assert.equal(loadOnboardingSeen(), false);
    assert.equal(loadRecoveryOnboardingSeen(), false);
  } finally {
    restore();
  }

  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("storage blocked");
    },
  });
  try {
    assert.equal(loadOnboardingSeen(), false);
    assert.equal(loadRecoveryOnboardingSeen(), false);
    assert.doesNotThrow(() => saveOnboardingSeen(true));
    assert.doesNotThrow(() => saveRecoveryOnboardingSeen(true));
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("both tours follow 2-step Setup order without test preset dependency and highlight multi-path options", () => {
  assert.equal(GETTING_STARTED_STEPS.length, 5);
  assert.equal(RECOVERY_TOUR_STEPS.length, 4);
  assert.equal(GETTING_STARTED_STEPS[0].id, "setup-step-1");
  assert.equal(GETTING_STARTED_STEPS[1].id, "setup-step-2");
  assert.equal(GETTING_STARTED_STEPS.some((step) => step.selector.includes("preset-select")), false);
  assert.equal(GETTING_STARTED_STEPS[1].paths?.length, 2);
  assert.equal(RECOVERY_TOUR_STEPS[0].paths?.length, 2);
});

test("computeAutoAdvance handles edge-triggered transitions for Getting Started and Recovery tours", () => {
  const empty = {
    workspace: "setup",
    hasBasicsReady: false,
    taskCount: 0,
    setupReady: false,
    hasPlanningProposal: false,
    hasAccepted: false,
    hasProgressStatusChange: false,
    hasReportDate: false,
    hasRecoveryProposal: false,
    acceptedRevision: 0,
  };

  // Getting Started Step 0 (basics: members + start date) -> Step 1 (create tasks)
  assert.equal(computeAutoAdvance("getting-started", 0, empty, empty), null);
  assert.equal(computeAutoAdvance("getting-started", 0, empty, { ...empty, hasBasicsReady: true }), 1);

  // Replay on already-ready project must NOT auto-skip
  const ready = { ...empty, hasBasicsReady: true, taskCount: 3, setupReady: true };
  assert.equal(computeAutoAdvance("getting-started", 0, ready, ready), null);

  // Step 1 (create tasks / scaffold) -> Step 2 (goto-planning) or Step 3 (solve) if jumped straight to planning
  assert.equal(
    computeAutoAdvance("getting-started", 1, { ...empty, hasBasicsReady: true }, { ...empty, hasBasicsReady: true, taskCount: 4 }),
    2,
  );
  assert.equal(
    computeAutoAdvance(
      "getting-started",
      1,
      { ...empty, hasBasicsReady: true },
      { ...empty, hasBasicsReady: true, taskCount: 4, workspace: "planning" },
    ),
    3,
  );

  assert.equal(computeAutoAdvance("getting-started", 2, ready, { ...ready, workspace: "planning" }), 3);
  assert.equal(
    computeAutoAdvance("getting-started", 3, { ...ready, workspace: "planning" }, { ...ready, workspace: "planning", hasPlanningProposal: true }),
    4,
  );
  assert.equal(
    computeAutoAdvance(
      "getting-started",
      4,
      { ...ready, workspace: "planning", hasPlanningProposal: true, hasAccepted: false, acceptedRevision: 0 },
      { ...ready, workspace: "planning", hasPlanningProposal: false, hasAccepted: true, acceptedRevision: 1 },
    ),
    "complete",
  );

  // Recovery tour
  const recBase = { ...ready, workspace: "recovery", hasAccepted: true, acceptedRevision: 1 };
  assert.equal(computeAutoAdvance("recovery", 0, recBase, recBase), null);
  assert.equal(computeAutoAdvance("recovery", 0, recBase, { ...recBase, hasProgressStatusChange: true }), 1);
  assert.equal(
    computeAutoAdvance("recovery", 1, { ...recBase, hasProgressStatusChange: true }, { ...recBase, hasProgressStatusChange: true, hasReportDate: true }),
    2,
  );
  assert.equal(
    computeAutoAdvance(
      "recovery",
      2,
      { ...recBase, hasProgressStatusChange: true, hasReportDate: true },
      { ...recBase, hasProgressStatusChange: true, hasReportDate: true, hasRecoveryProposal: true },
    ),
    3,
  );
  assert.equal(
    computeAutoAdvance(
      "recovery",
      3,
      { ...recBase, hasRecoveryProposal: true, acceptedRevision: 1 },
      { ...recBase, hasRecoveryProposal: false, acceptedRevision: 2 },
    ),
    "complete",
  );
});

test("computeSpotlightRect clamps safely within viewport edges", () => {
  const box = computeSpotlightRect(
    { top: 2, left: 1, width: 120, height: 36 },
    { width: 400, height: 300 },
    8,
  );
  assert.equal(box.top, 4);
  assert.equal(box.left, 4);
  assert.equal(box.width, 125);
  assert.equal(box.height, 42);
});

test("computePopoverPlacement positions below, flips top near bottom, and centers without spotlight", () => {
  const viewport = { width: 1280, height: 800 };
  const size = { width: 356, height: 240 };

  const below = computePopoverPlacement({ top: 100, left: 200, width: 160, height: 40 }, viewport, size);
  assert.equal(below.side, "bottom");
  assert.equal(below.top, 154);
  assert.ok(below.arrowLeft !== null && below.arrowLeft >= 20 && below.arrowLeft <= size.width - 20);

  const above = computePopoverPlacement({ top: 680, left: 200, width: 160, height: 40 }, viewport, size);
  assert.equal(above.side, "top");
  assert.equal(above.top, 426);

  const mobileSize = { width: 336, height: 240 };
  const mobile = computePopoverPlacement(
    { top: 120, left: 240, width: 110, height: 36 },
    { width: 360, height: 640 },
    mobileSize,
  );
  assert.ok(mobile.left >= 12 && mobile.left + mobileSize.width <= 360);

  const centered = computePopoverPlacement(null, viewport, size);
  assert.equal(centered.side, "center");
  assert.equal(centered.arrowLeft, null);
});
