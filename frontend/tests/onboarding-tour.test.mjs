import assert from "node:assert/strict";
import test from "node:test";
import { loadOnboardingSeen, ONBOARDING_STORAGE_KEY, saveOnboardingSeen } from "../src/projectStorage.ts";
import {
  computeAutoAdvance,
  computePopoverPlacement,
  computeSpotlightRect,
  TOUR_STEPS,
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

test("loadOnboardingSeen and saveOnboardingSeen persist seen flag safely", () => {
  const restore = installMemoryStorage();
  try {
    assert.equal(loadOnboardingSeen(), false);
    saveOnboardingSeen(true);
    assert.equal(globalThis.localStorage.getItem(ONBOARDING_STORAGE_KEY), "1");
    assert.equal(loadOnboardingSeen(), true);
    saveOnboardingSeen(false);
    assert.equal(loadOnboardingSeen(), false);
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
    assert.doesNotThrow(() => saveOnboardingSeen(true));
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("computeAutoAdvance is edge-triggered across all 4 onboarding steps", () => {
  assert.equal(TOUR_STEPS.length, 4);
  const base = {
    workspace: "setup",
    setupReady: false,
    hasProposal: false,
    hasAccepted: false,
    presetSelectCount: 0,
  };

  assert.equal(computeAutoAdvance(0, base, base), null);
  assert.equal(computeAutoAdvance(0, base, { ...base, setupReady: true }), 1);

  const alreadyReady = { ...base, setupReady: true };
  assert.equal(computeAutoAdvance(0, alreadyReady, alreadyReady), null);
  assert.equal(computeAutoAdvance(0, alreadyReady, { ...alreadyReady, presetSelectCount: 1 }), 1);

  assert.equal(
    computeAutoAdvance(1, alreadyReady, { ...alreadyReady, workspace: "planning" }),
    2,
  );
  assert.equal(
    computeAutoAdvance(2, { ...alreadyReady, workspace: "planning" }, { ...alreadyReady, workspace: "planning", hasProposal: true }),
    3,
  );
  assert.equal(
    computeAutoAdvance(
      3,
      { ...alreadyReady, workspace: "planning", hasProposal: true, hasAccepted: false },
      { ...alreadyReady, workspace: "planning", hasProposal: false, hasAccepted: true },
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
  const size = { width: 344, height: 220 };

  const below = computePopoverPlacement({ top: 100, left: 200, width: 160, height: 40 }, viewport, size);
  assert.equal(below.side, "bottom");
  assert.equal(below.top, 154);
  assert.ok(below.arrowLeft !== null && below.arrowLeft >= 20 && below.arrowLeft <= size.width - 20);

  const above = computePopoverPlacement({ top: 680, left: 200, width: 160, height: 40 }, viewport, size);
  assert.equal(above.side, "top");
  assert.equal(above.top, 446);

  const mobile = computePopoverPlacement(
    { top: 120, left: 240, width: 110, height: 36 },
    { width: 360, height: 640 },
    size,
  );
  assert.ok(mobile.left >= 12 && mobile.left + size.width <= 360);

  const centered = computePopoverPlacement(null, viewport, size);
  assert.equal(centered.side, "center");
  assert.equal(centered.arrowLeft, null);
});
