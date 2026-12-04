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
  computeRevealScrollDelta,
  computeSpotlightRect,
  evaluateStepGuard,
  getTourSteps,
  PLANNING_TOUR_STEPS,
  RECOVERY_TOUR_STEPS,
  SETUP_TOUR_STEPS,
  TOUR_STEPS,
} from "../src/onboarding.ts";
import { collectTaskProgress, findCompletionDateConflict } from "../src/progressReport.ts";
import { statusDependencyConflicts } from "../src/progressReview.ts";

const t5 = { id: "T5", name: "Frontend Checkout", status: "To Do", dependencies: [] };
const t6 = { id: "T6", name: "Kiểm thử tích hợp", status: "Done", dependencies: ["T5"] };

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

test("all 3 tab tours run 3 single-path steps within their own workspace and show parallel options", () => {
  assert.equal(SETUP_TOUR_STEPS.length, 3);
  assert.equal(PLANNING_TOUR_STEPS.length, 3);
  assert.equal(RECOVERY_TOUR_STEPS.length, 3);
  assert.equal(TOUR_STEPS, SETUP_TOUR_STEPS);

  const setupSteps = getTourSteps("setup");
  const planningSteps = getTourSteps("planning");
  const recoverySteps = getTourSteps("recovery");

  assert.deepEqual(
    setupSteps.map((step) => step.id),
    ["setup-start", "setup-basics", "setup-tasks"],
  );
  assert.deepEqual(
    planningSteps.map((step) => step.id),
    ["planning-tasks", "solve-initial", "accept-initial"],
  );
  assert.deepEqual(
    recoverySteps.map((step) => step.id),
    ["update-status", "report-progress", "compare-recovery"],
  );

  assert.equal(setupSteps.every((step) => step.workspace === "setup"), true);
  assert.equal(planningSteps.every((step) => step.workspace === "planning"), true);
  assert.equal(recoverySteps.every((step) => step.workspace === "recovery"), true);

  for (const [steps, stepIdsWithPaths] of [
    [setupSteps, ["setup-start", "setup-tasks"]],
    [planningSteps, ["planning-tasks", "solve-initial", "accept-initial"]],
    [recoverySteps, ["update-status", "report-progress", "compare-recovery"]],
  ]) {
    for (const id of stepIdsWithPaths) {
      const step = steps.find((item) => item.id === id);
      assert.ok(step && Array.isArray(step.paths) && step.paths.length >= 2, `Missing parallel paths for ${id}`);
      for (const option of step.paths) {
        assert.ok(typeof option.selector === "string" && option.selector.length > 0, `Missing target selector for ${id}:${option.label}`);
      }
    }
  }
});

test("computeAutoAdvance handles edge-triggered transitions for Setup, Planning, and Recovery tours", () => {
  const empty = {
    workspace: "setup",
    setupWizardOpen: false,
    setupStep: 1,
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
    statusDependencyConflict: undefined,
    completionDateConflict: undefined,
    lockedTasks: new Set(),
    hasReportDate: false,
    hasAllProgressEntries: false,
    missingProgressTaskIds: [],
    needsTodoConfirmation: false,
    hasRecoveryProposal: false,
    acceptProposalEnabled: false,
    proposalDeadline: null,
    proposalPlan: null,
    acceptedPlan: null,
  };

  // Setup tour: setup-start -> setup-basics -> setup-tasks -> complete on planning navigation
  assert.equal(computeAutoAdvance("setup", 0, empty, empty), null);
  assert.equal(computeAutoAdvance("setup", 0, empty, { ...empty, setupWizardOpen: true, setupStep: 1 }), 1);
  assert.equal(computeAutoAdvance("setup", 0, empty, { ...empty, setupWizardOpen: true, setupStep: 2 }), 2);

  const inStep1 = { ...empty, setupWizardOpen: true, setupStep: 1, hasStartDate: true, hasBasicsReady: true };
  assert.equal(computeAutoAdvance("setup", 1, inStep1, { ...inStep1, setupStep: 2 }), 2);

  const inStep2 = { ...inStep1, setupStep: 2, taskCount: 2 };
  assert.equal(computeAutoAdvance("setup", 2, inStep2, inStep2), null);
  assert.equal(computeAutoAdvance("setup", 2, inStep2, { ...inStep2, workspace: "planning", setupWizardOpen: false }), "complete");

  // Replay on already-ready project must NOT auto-skip
  const ready = { ...inStep1, taskCount: 3, setupReady: true };
  assert.equal(computeAutoAdvance("setup", 0, ready, ready), null);
  assert.equal(computeAutoAdvance("setup", 1, ready, ready), null);

  // Planning tour: planning-tasks / solve-initial -> accept-initial -> complete
  const planBase = { ...ready, workspace: "planning", setupWizardOpen: false };
  assert.equal(computeAutoAdvance("planning", 0, planBase, { ...planBase, hasPlanningProposal: true }), 2);
  assert.equal(computeAutoAdvance("planning", 1, planBase, { ...planBase, hasPlanningProposal: true }), 2);
  assert.equal(
    computeAutoAdvance(
      "planning",
      2,
      { ...planBase, hasPlanningProposal: true, hasAccepted: false },
      { ...planBase, hasPlanningProposal: false, hasAccepted: true },
    ),
    "complete",
  );

  // Recovery tour: update-status -> report-progress -> compare-recovery
  const recBase = { ...planBase, workspace: "recovery", hasAccepted: true };
  assert.equal(computeAutoAdvance("recovery", 0, recBase, recBase), null);
  assert.equal(computeAutoAdvance("recovery", 0, recBase, { ...recBase, hasProgressStatusChange: true }), 1);

  const recStatus = { ...recBase, hasProgressStatusChange: true };
  const conflict = statusDependencyConflicts([t5, t6], recBase.lockedTasks).get("T6");
  const blocked = { ...recStatus, statusDependencyConflict: conflict };
  assert.equal(computeAutoAdvance("recovery", 0, recBase, blocked), null);
  assert.equal(computeAutoAdvance("recovery", 0, blocked, blocked), null);
  assert.equal(computeAutoAdvance("recovery", 0, blocked, recStatus), 1);

  const recDated = { ...recStatus, hasReportDate: true, hasAllProgressEntries: true };
  assert.equal(computeAutoAdvance("recovery", 1, recDated, recDated), null);
  assert.equal(computeAutoAdvance("recovery", 1, recDated, { ...recDated, hasRecoveryProposal: true }), 2);

  const acceptedPlan = {};
  const proposalPlan = {};
  const comparing = { ...recDated, hasRecoveryProposal: true, proposalPlan, acceptedPlan };
  const afterRemoval = { ...comparing, hasRecoveryProposal: false, proposalPlan: null };
  assert.equal(computeAutoAdvance("recovery", 2, comparing, comparing), null);
  assert.equal(computeAutoAdvance("recovery", 2, comparing, afterRemoval), null);
  assert.equal(computeAutoAdvance("recovery", 2, comparing, { ...afterRemoval, acceptedPlan: {} }), null);
  assert.equal(computeAutoAdvance("recovery", 2, comparing, { ...afterRemoval, acceptedPlan: proposalPlan }), "complete");
  const planningComparison = { ...comparing, workspace: "planning", hasRecoveryProposal: false };
  assert.equal(
    computeAutoAdvance("recovery", 2, planningComparison, {
      ...afterRemoval,
      workspace: "planning",
      acceptedPlan: proposalPlan,
    }),
    "complete",
  );
});

test("evaluateStepGuard reports specific missing prerequisites and 1-click fix targets for Soft-guard", () => {
  const base = {
    workspace: "setup",
    setupWizardOpen: true,
    setupStep: 1,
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
    statusDependencyConflict: undefined,
    completionDateConflict: undefined,
    lockedTasks: new Set(),
    hasReportDate: false,
    hasAllProgressEntries: false,
    missingProgressTaskIds: [],
    needsTodoConfirmation: false,
    hasRecoveryProposal: false,
    acceptProposalEnabled: false,
    proposalDeadline: null,
    proposalPlan: null,
    acceptedPlan: null,
  };

  assert.equal(evaluateStepGuard("setup", "setup-basics", base).ready, false);

  const missingMember = evaluateStepGuard("setup", "setup-tasks", { ...base, hasStartDate: true });
  assert.equal(missingMember.ready, false);
  assert.equal(missingMember.fixStepId, "setup-basics");

  const unassignedSolve = evaluateStepGuard("planning", "solve-initial", {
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

  const missingOneEntry = evaluateStepGuard("recovery", "report-progress", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    missingProgressTaskIds: ["T2"],
  });
  assert.equal(missingOneEntry.ready, false);
  assert.ok(missingOneEntry.warning?.includes("T2"));

  const missingManyEntries = evaluateStepGuard("recovery", "report-progress", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    missingProgressTaskIds: ["T1", "T2", "T3", "T4"],
  });
  assert.equal(missingManyEntries.ready, false);
  assert.ok(missingManyEntries.warning?.includes("(+1 việc)"));

  const missingTodoConfirm = evaluateStepGuard("recovery", "report-progress", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    hasAllProgressEntries: true,
    needsTodoConfirmation: true,
  });
  assert.equal(missingTodoConfirm.ready, false);
  assert.ok(missingTodoConfirm.warning?.includes("chưa bắt đầu"));

  const readyPropose = evaluateStepGuard("recovery", "report-progress", {
    ...base,
    workspace: "recovery",
    hasAccepted: true,
    hasReportDate: true,
    hasAllProgressEntries: true,
    needsTodoConfirmation: false,
  });
  assert.equal(readyPropose.ready, true);

  const recovery = { ...base, workspace: "recovery", hasAccepted: true, hasReportDate: true };
  const guardedSteps = ["update-status", "report-progress"];
  for (const status of ["Doing", "Done"]) {
    const statusDependencyConflict = statusDependencyConflicts([t5, { ...t6, status }], recovery.lockedTasks).get("T6");
    for (const step of guardedSteps) {
      const guard = evaluateStepGuard("recovery", step, { ...recovery, statusDependencyConflict });
      assert.equal(guard.ready, false);
      assert.match(guard.warning, new RegExp(`T6 – Kiểm thử tích hợp đang ở ${status}.*T5 – Frontend Checkout \\(To Do\\)`));
      assert.deepEqual(guard.fixTask, { id: "T6", field: "status" });
    }
  }

  const tasks = [{ ...t5, status: "Done" }, t6];
  assert.equal(statusDependencyConflicts(tasks, recovery.lockedTasks).size, 0);
  assert.equal(statusDependencyConflicts([t5, t6], new Set(["T6"])).size, 0);

  const lockedTasks = new Set(["T5"]);
  const completed = new Map([["T5", { actual_finish_date: "2026-11-26" }]]);
  const start = "2026-11-20";
  const reportDate = "2026-11-29";
  const checkFinish = (finishInput) => {
    const { taskProgress } = collectTaskProgress(tasks, new Map([["T6", finishInput]]), completed);
    return findCompletionDateConflict(tasks, taskProgress, start, reportDate);
  };
  for (const [finish, expectedWarning] of [
    ["19/11/2026", /ngày bắt đầu dự án \(20\/11\/2026\)/],
    ["30/11/2026", /ngày báo cáo \(29\/11\/2026\)/],
    ["25/11/2026", /T5 – Frontend Checkout \(26\/11\/2026\)/],
    ["26/11/2026", /T5 – Frontend Checkout \(26\/11\/2026\)/],
  ]) {
    const completionDateConflict = checkFinish(finish);
    for (const step of guardedSteps) {
      const guard = evaluateStepGuard("recovery", step, { ...recovery, lockedTasks, completionDateConflict });
      assert.equal(guard.ready, false);
      assert.match(guard.warning, /T6 – Kiểm thử tích hợp/);
      assert.match(guard.warning, expectedWarning);
      assert.deepEqual(guard.fixTask, { id: "T6", field: "finish" });
    }
    assert.equal(
      computeAutoAdvance("recovery", 0, recovery, {
        ...recovery,
        hasProgressStatusChange: true,
        completionDateConflict,
      }),
      null,
    );
  }
  assert.equal(checkFinish(""), undefined);
  assert.equal(checkFinish(reportDate.split("-").reverse().join("/")), undefined);
  assert.equal(checkFinish("27/11/2026"), undefined);
  const sameDayProgress = { T5: { actual_finish_date: start } };
  assert.equal(findCompletionDateConflict(tasks, sameDayProgress, start, start), undefined);
});

test("Recovery comparison warns about a late proposal and uses the acceptance button state", () => {
  const proposal = { hasRecoveryProposal: true, acceptProposalEnabled: false };
  const guard = (signals) => evaluateStepGuard("recovery", "compare-recovery", signals);
  assert.equal(guard({ hasRecoveryProposal: false }).fixStepId, "report-progress");
  assert.deepEqual(
    guard({
      ...proposal,
      proposalDeadline: { deadline: "2026-12-10", finalDate: "2026-12-11", daysLate: 1 },
    }),
    {
      ready: false,
      warning: "Lịch đề xuất hoàn thành ngày 11/12/2026, trễ 1 ngày so với hạn chót 10/12/2026.",
      revisePlan: true,
      fixLabel: "Điều chỉnh kế hoạch",
    },
  );
  assert.equal(guard({ ...proposal, proposalDeadline: { daysLate: 0 } }).ready, false);
  assert.equal(guard({ ...proposal, acceptProposalEnabled: true }).ready, true);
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

  // Tall target that cannot fit above or below moves cleanly beside the target (right side)
  const sideSize = { width: 316, height: 340 };
  const sidePlacement = computePopoverPlacement(
    { top: 200, left: 260, width: 760, height: 480 },
    { width: 1440, height: 800 },
    sideSize,
  );
  assert.equal(sidePlacement.side, "right");
  assert.ok(sidePlacement.left >= 260 + 760);
  assert.ok(sidePlacement.arrowTop !== null && sidePlacement.arrowTop >= 20 && sidePlacement.arrowTop <= sideSize.height - 20);

  // When no side fits cleanly without overlap, fallback picks edge minimizing overlap instead of center
  const tightPlacement = computePopoverPlacement(
    { top: 150, left: 240, width: 800, height: 480 },
    { width: 1280, height: 720 },
    sideSize,
  );
  assert.equal(tightPlacement.side, "right");
  assert.equal(tightPlacement.left, 1280 - sideSize.width - 12);
});

test("computeRevealScrollDelta scrolls off-screen and popover-obstructed option targets into the visible band", () => {
  const container = { top: 104, bottom: 720 };

  // 1. Target comfortably visible with no popover overlap -> no scroll
  assert.equal(
    computeRevealScrollDelta({
      target: { top: 260, left: 100, width: 500, height: 120 },
      container,
      popover: null,
    }),
    0,
  );

  // 2. Target below small viewport while popover sits in top half -> scroll down into band below popover
  const topPopover = { top: 160, left: 320, width: 316, height: 220 };
  const scrollDown = computeRevealScrollDelta({
    target: { top: 860, left: 220, width: 640, height: 80 },
    container,
    popover: topPopover,
  });
  assert.ok(scrollDown > 0, `Expected positive scroll delta, got ${scrollDown}`);
  const afterDownTop = 860 - scrollDown;
  assert.ok(afterDownTop >= topPopover.top + topPopover.height + 12);
  assert.ok(afterDownTop + 80 <= container.bottom - 12);

  // 3. Target hidden behind sticky topbar -> negative scroll delta to reveal below topbar
  const scrollUp = computeRevealScrollDelta({
    target: { top: 40, left: 120, width: 500, height: 60 },
    container,
    popover: null,
  });
  assert.ok(scrollUp < 0, `Expected negative scroll delta, got ${scrollUp}`);
  assert.ok(40 - scrollUp >= container.top + 12);

  // 4. Popover sits near bottom -> scroll target into clear band above popover
  const bottomPopover = { top: 440, left: 300, width: 316, height: 260 };
  const revealAbove = computeRevealScrollDelta({
    target: { top: 470, left: 200, width: 500, height: 90 },
    container,
    popover: bottomPopover,
  });
  assert.ok(revealAbove > 0, `Expected scroll to lift target above bottom popover, got ${revealAbove}`);
  const afterAboveTop = 470 - revealAbove;
  assert.ok(afterAboveTop >= container.top + 12);
  assert.ok(afterAboveTop + 90 <= bottomPopover.top - 12);

  // 5. Tall target taller than visible band -> align top near safeTop when off-screen, 0 once filling band
  const tallOffscreen = computeRevealScrollDelta({
    target: { top: 760, left: 80, width: 900, height: 780 },
    container,
    popover: null,
  });
  assert.equal(tallOffscreen, 760 - (container.top + 12));
  assert.equal(
    computeRevealScrollDelta({
      target: { top: container.top + 12, left: 80, width: 900, height: 780 },
      container,
      popover: null,
    }),
    0,
  );
});
