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
  evaluateStepGuard,
  GETTING_STARTED_AI_STEPS,
  GETTING_STARTED_MANUAL_STEPS,
  GETTING_STARTED_STEPS,
  getTourSteps,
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

test("both tours follow focused micro-step order with dedicated Manual and AI Setup branches", () => {
  assert.equal(GETTING_STARTED_MANUAL_STEPS.length, 12);
  assert.equal(GETTING_STARTED_AI_STEPS.length, 11);
  assert.equal(GETTING_STARTED_STEPS.length, 12);
  assert.equal(RECOVERY_TOUR_STEPS.length, 6);

  const manualSteps = getTourSteps("getting-started", "manual");
  const aiSteps = getTourSteps("getting-started", "ai");
  assert.deepEqual(
    manualSteps.map((step) => step.id),
    [
      "open-setup",
      "setup-calendar",
      "setup-members",
      "setup-next-step",
      "setup-mode-switch",
      "manual-scaffold-mode",
      "manual-scaffold-create",
      "manual-single-add",
      "manual-finish-flow",
      "planning-tasks",
      "solve-initial",
      "accept-initial",
    ],
  );
  assert.equal(manualSteps[8].id, "manual-finish-flow");
  assert.equal(manualSteps[8].selector, '[data-tour="setup-finish-btn"]');
  assert.deepEqual(
    aiSteps.map((step) => step.id),
    [
      "open-setup",
      "setup-calendar",
      "setup-members",
      "setup-next-step",
      "setup-mode-switch",
      "ai-description",
      "ai-generate-btn",
      "ai-finish-flow",
      "planning-tasks",
      "solve-initial",
      "accept-initial",
    ],
  );
  assert.deepEqual(
    RECOVERY_TOUR_STEPS.map((step) => step.id),
    [
      "update-status",
      "report-date",
      "report-entries",
      "confirm-todo",
      "propose-recovery",
      "compare-recovery",
    ],
  );

  // AI branch steps (5..7) must not mention Manual controls; Manual steps (5..8) must not target AI selectors
  for (const step of aiSteps.slice(5, 8)) {
    assert.equal(step.title.includes("Tạo khung") || step.description.includes("Tạo khung"), false);
    assert.equal(step.description.includes("Thêm thủ công"), false);
    assert.equal(step.selector.includes("setup-scaffold") || step.selector.includes("setup-manual"), false);
  }
  for (const step of manualSteps.slice(5, 9)) {
    assert.equal(step.selector.includes("setup-ai"), false);
  }

  assert.equal(manualSteps.some((step) => step.selector.includes("preset-select")), false);
  assert.equal(aiSteps.some((step) => step.selector.includes("preset-select")), false);
  assert.equal(manualSteps.every((step) => !step.paths?.length), true);
  assert.equal(aiSteps.every((step) => !step.paths?.length), true);
  assert.equal(RECOVERY_TOUR_STEPS.every((step) => !step.paths?.length), true);
});

test("computeAutoAdvance handles edge-triggered transitions for Getting Started and Recovery tours", () => {
  const empty = {
    workspace: "setup",
    setupWizardOpen: false,
    setupStep: 1,
    taskCreateMode: "manual",
    hasStartDate: false,
    hasBasicsReady: false,
    memberCount: 0,
    taskCount: 0,
    unassignedCount: 0,
    localErrorCount: 0,
    setupReady: false,
    hasPlanningProposal: false,
    hasAccepted: false,
    hasProgressStatusChange: false,
    hasReportDate: false,
    hasAllProgressEntries: false,
    missingProgressTaskIds: [],
    needsTodoConfirmation: false,
    hasRecoveryProposal: false,
    acceptedRevision: 0,
  };

  // Step 0 (open-setup) -> 1 (or 4 if opened straight to step 2)
  assert.equal(computeAutoAdvance("getting-started", 0, empty, empty), null);
  assert.equal(computeAutoAdvance("getting-started", 0, empty, { ...empty, setupWizardOpen: true, setupStep: 1 }), 1);
  assert.equal(computeAutoAdvance("getting-started", 0, empty, { ...empty, setupWizardOpen: true, setupStep: 2 }), 4);

  // Step 1 (setup-calendar) -> Step 2 (setup-members); Step 1/2/3 -> Step 4 (setup-mode-switch) when advancing modal step
  const inStep1 = { ...empty, setupWizardOpen: true, setupStep: 1 };
  assert.equal(computeAutoAdvance("getting-started", 1, inStep1, { ...inStep1, hasStartDate: true }), 2);
  assert.equal(
    computeAutoAdvance("getting-started", 1, { ...inStep1, hasStartDate: true, hasBasicsReady: true }, { ...inStep1, hasStartDate: true, hasBasicsReady: true, setupStep: 2 }),
    4,
  );
  assert.equal(
    computeAutoAdvance("getting-started", 2, { ...inStep1, hasStartDate: true, hasBasicsReady: true }, { ...inStep1, hasStartDate: true, hasBasicsReady: true, setupStep: 2 }),
    4,
  );
  assert.equal(
    computeAutoAdvance("getting-started", 3, { ...inStep1, hasStartDate: true, hasBasicsReady: true }, { ...inStep1, hasStartDate: true, hasBasicsReady: true, setupStep: 2 }),
    4,
  );

  // Replay on already-ready project must NOT auto-skip
  const ready = { ...empty, setupWizardOpen: true, setupStep: 1, hasStartDate: true, hasBasicsReady: true, taskCount: 3, setupReady: true };
  assert.equal(computeAutoAdvance("getting-started", 0, ready, ready), null);
  assert.equal(computeAutoAdvance("getting-started", 1, ready, ready), null);

  // Mode switch within Setup Step 2 snaps cleanly to step 5 of the newly selected branch
  const inStep2 = { ...inStep1, hasStartDate: true, hasBasicsReady: true, setupStep: 2 };
  assert.equal(computeAutoAdvance("getting-started", 6, inStep2, { ...inStep2, taskCreateMode: "ai" }), 5);
  assert.equal(computeAutoAdvance("getting-started", 8, inStep2, { ...inStep2, taskCreateMode: "ai" }), 5);
  assert.equal(computeAutoAdvance("getting-started", 7, { ...inStep2, taskCreateMode: "ai" }, { ...inStep2, taskCreateMode: "manual" }), 5);

  // Adding a manual task while staying in Setup Step 2 -> index 8 (manual-finish-flow "Xong · Sang Kế hoạch"), NOT straight to Planning
  assert.equal(computeAutoAdvance("getting-started", 7, inStep2, { ...inStep2, taskCount: 1 }), 8);
  // Clicking "Xong · Sang Kế hoạch" (workspace -> planning) -> index 9 (planning-tasks)
  assert.equal(
    computeAutoAdvance("getting-started", 8, { ...inStep2, taskCount: 1 }, { ...inStep2, taskCount: 1, workspace: "planning", setupWizardOpen: false }),
    9,
  );
  // Creating scaffold straight into Planning (workspace -> planning) -> index 9 (Manual) or index 8 (AI)
  assert.equal(computeAutoAdvance("getting-started", 6, inStep2, { ...inStep2, taskCount: 4, workspace: "planning", setupWizardOpen: false }), 9);
  assert.equal(
    computeAutoAdvance("getting-started", 7, { ...inStep2, taskCreateMode: "ai" }, { ...inStep2, taskCreateMode: "ai", taskCount: 4, workspace: "planning", setupWizardOpen: false }),
    8,
  );

  // Planning tasks / solve-initial -> accept-initial when proposal generated (index 11 for Manual, 10 for AI)
  assert.equal(
    computeAutoAdvance("getting-started", 9, { ...ready, workspace: "planning" }, { ...ready, workspace: "planning", hasPlanningProposal: true }),
    11,
  );
  assert.equal(
    computeAutoAdvance("getting-started", 10, { ...ready, workspace: "planning" }, { ...ready, workspace: "planning", hasPlanningProposal: true }),
    11,
  );
  assert.equal(
    computeAutoAdvance(
      "getting-started",
      11,
      { ...ready, workspace: "planning", hasPlanningProposal: true, hasAccepted: false, acceptedRevision: 0 },
      { ...ready, workspace: "planning", hasPlanningProposal: false, hasAccepted: true, acceptedRevision: 1 },
    ),
    "complete",
  );

  // Recovery tour: update-status -> report-date -> report-entries -> (confirm-todo if needed) -> propose-recovery -> compare-recovery
  const recBase = { ...ready, workspace: "recovery", hasAccepted: true, acceptedRevision: 1 };
  assert.equal(computeAutoAdvance("recovery", 0, recBase, recBase), null);
  assert.equal(computeAutoAdvance("recovery", 0, recBase, { ...recBase, hasProgressStatusChange: true }), 1);

  const recStatus = { ...recBase, hasProgressStatusChange: true };
  assert.equal(computeAutoAdvance("recovery", 1, recStatus, { ...recStatus, hasReportDate: true }), 2);

  // Partial progress entries keep user on step 2 (report-entries)
  const recDated = { ...recStatus, hasReportDate: true };
  assert.equal(computeAutoAdvance("recovery", 2, recDated, recDated), null);

  // Completing all Done/Doing entries moves 2 -> 3 when To-Do confirmation is needed, or 2 -> 4 otherwise
  assert.equal(
    computeAutoAdvance("recovery", 2, recDated, { ...recDated, hasAllProgressEntries: true, needsTodoConfirmation: true }),
    3,
  );
  assert.equal(
    computeAutoAdvance("recovery", 2, recDated, { ...recDated, hasAllProgressEntries: true, needsTodoConfirmation: false }),
    4,
  );

  // Checking To-Do confirmation unlocks and advances 3 -> 4 (propose-recovery)
  assert.equal(
    computeAutoAdvance(
      "recovery",
      3,
      { ...recDated, hasAllProgressEntries: true, needsTodoConfirmation: true },
      { ...recDated, hasAllProgressEntries: true, needsTodoConfirmation: false },
    ),
    4,
  );

  assert.equal(
    computeAutoAdvance(
      "recovery",
      4,
      { ...recDated, hasAllProgressEntries: true },
      { ...recDated, hasAllProgressEntries: true, hasRecoveryProposal: true },
    ),
    5,
  );
  assert.equal(
    computeAutoAdvance(
      "recovery",
      5,
      { ...recDated, hasAllProgressEntries: true, hasRecoveryProposal: true, acceptedRevision: 1 },
      { ...recDated, hasAllProgressEntries: true, hasRecoveryProposal: false, acceptedRevision: 2 },
    ),
    "complete",
  );
});

test("evaluateStepGuard reports specific missing prerequisites and 1-click fix targets for Soft-guard", () => {
  const base = {
    workspace: "setup",
    setupWizardOpen: true,
    setupStep: 1,
    taskCreateMode: "manual",
    hasStartDate: false,
    hasBasicsReady: false,
    memberCount: 0,
    taskCount: 0,
    unassignedCount: 0,
    localErrorCount: 0,
    setupReady: false,
    hasPlanningProposal: false,
    hasAccepted: false,
    hasProgressStatusChange: false,
    hasReportDate: false,
    hasAllProgressEntries: false,
    missingProgressTaskIds: [],
    needsTodoConfirmation: false,
    hasRecoveryProposal: false,
    acceptedRevision: 0,
  };

  assert.equal(evaluateStepGuard("getting-started", "setup-calendar", base).ready, false);

  const missingMember = evaluateStepGuard("getting-started", "setup-next-step", { ...base, hasStartDate: true });
  assert.equal(missingMember.ready, false);
  assert.equal(missingMember.fixStepId, "setup-members");

  const unassignedSolve = evaluateStepGuard("getting-started", "solve-initial", {
    ...base,
    workspace: "planning",
    hasStartDate: true,
    hasBasicsReady: true,
    memberCount: 2,
    taskCount: 3,
    unassignedCount: 2,
  });
  assert.equal(unassignedSolve.ready, false);
  assert.equal(unassignedSolve.fixStepId, "planning-tasks");
  assert.ok(unassignedSolve.warning?.includes("2"));

  const missingOneEntry = evaluateStepGuard("recovery", "report-entries", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    missingProgressTaskIds: ["T2"],
  });
  assert.equal(missingOneEntry.ready, false);
  assert.ok(missingOneEntry.warning?.includes("T2"));

  const missingManyEntries = evaluateStepGuard("recovery", "report-entries", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    missingProgressTaskIds: ["T1", "T2", "T3", "T4"],
  });
  assert.equal(missingManyEntries.ready, false);
  assert.ok(missingManyEntries.warning?.includes("(+1 việc)"));

  const missingTodoConfirm = evaluateStepGuard("recovery", "propose-recovery", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    hasAllProgressEntries: true,
    needsTodoConfirmation: true,
  });
  assert.equal(missingTodoConfirm.ready, false);
  assert.equal(missingTodoConfirm.fixStepId, "confirm-todo");

  const readyPropose = evaluateStepGuard("recovery", "propose-recovery", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    hasAllProgressEntries: true,
    needsTodoConfirmation: false,
  });
  assert.equal(readyPropose.ready, true);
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
