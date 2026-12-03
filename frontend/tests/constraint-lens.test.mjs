import assert from "node:assert/strict";
import { test } from "node:test";
import { deriveKanbanLenses, deriveScheduleLenses } from "../src/constraintLens.ts";

const MEMBERS = [
  { id: "M1", name: "An" },
  { id: "M2", name: "Bình" },
  { id: "M3", name: "Chi" },
];

function samplePlan(overrides = {}) {
  return {
    calendar: {
      project_start_date: "2026-12-01",
      target_deadline_date: "2026-12-08", // 8 days inclusive -> boundary = 8
      project_finish_day_exclusive: 10,
      project_finish_date_exclusive: "2026-12-11",
      final_work_date: "2026-12-10",
      deadline_status: "late",
      days_late: 2,
    },
    status: "OPTIMAL",
    solveTimeMs: 4.2,
    scheduleRevision: 1,
    members: MEMBERS,
    tasks: [],
    recovery: null,
    scheduledTasks: [
      { id: "T1", name: "UI", kanban_stage: "Design", duration: 2, dependencies: [], start_day: 0, end_day: 2, assignee_id: "M1", earliest_ready_day: 0, queue_wait_days: 0 },
      { id: "T2", name: "DB", kanban_stage: "Design", duration: 3, dependencies: [], start_day: 0, end_day: 3, assignee_id: "M2", earliest_ready_day: 0, queue_wait_days: 0 },
      { id: "T3", name: "API", kanban_stage: "Coding", duration: 4, dependencies: ["T2"], start_day: 3, end_day: 7, assignee_id: "M1", earliest_ready_day: 3, queue_wait_days: 0 },
      { id: "T4", name: "Cart", kanban_stage: "Coding", duration: 2, dependencies: ["T1"], start_day: 4, end_day: 6, assignee_id: "M3", earliest_ready_day: 2, queue_wait_days: 2 },
      { id: "T5", name: "QA", kanban_stage: "Testing", duration: 3, dependencies: ["T3"], start_day: 7, end_day: 10, assignee_id: "M2", earliest_ready_day: 7, queue_wait_days: 0 },
    ],
    ...overrides,
  };
}

test("deriveScheduleLenses returns empty array for an independent single-task on-time plan", () => {
  const plan = samplePlan({
    calendar: {
      project_start_date: "2026-12-01",
      target_deadline_date: "2026-12-05",
      project_finish_day_exclusive: 2,
      project_finish_date_exclusive: "2026-12-03",
      final_work_date: "2026-12-02",
      deadline_status: "on_time",
      days_late: 0,
    },
    scheduledTasks: [
      { id: "T1", name: "Solo", kanban_stage: "Coding", duration: 2, dependencies: [], start_day: 0, end_day: 2, assignee_id: "M1", earliest_ready_day: 0, queue_wait_days: 0 },
    ],
  });
  assert.deepEqual(deriveScheduleLenses(plan, [MEMBERS[0]], "2026-12-05"), []);
});

test("deriveScheduleLenses extracts overdue, critical-chain, queue-wait, and bottleneck-member", () => {
  const plan = samplePlan();
  const lenses = deriveScheduleLenses(plan, MEMBERS, "2026-12-08");
  assert.deepEqual(lenses.map((l) => l.kind), ["overdue", "critical-chain", "queue-wait", "bottleneck-member"]);

  const overdue = lenses[0];
  assert.equal(overdue.tone, "rose");
  assert.equal(overdue.meta, "+2n · 1 việc");
  assert.deepEqual(overdue.taskIds, ["T5"]);

  const chain = lenses[1];
  assert.equal(chain.tone, "indigo");
  assert.deepEqual(chain.taskIds, ["T2", "T3", "T5"]);
  assert.equal(chain.meta, "10n");

  const wait = lenses[2];
  assert.equal(wait.tone, "amber");
  assert.deepEqual(wait.taskIds, ["T4"]);
  assert.equal(wait.meta, "2n chờ");

  const member = lenses[3];
  assert.equal(member.tone, "emerald");
  // M1: 2+4=6 (2 tasks), M2: 3+3=6 (2 tasks) -> deterministic tie keeps first in map (M1 An)
  assert.equal(member.label, "Tải cao: An");
  assert.deepEqual(member.taskIds, ["T1", "T3"]);
});

test("deriveKanbanLenses flags dependency conflicts and computes chain without an accepted plan", () => {
  const tasks = [
    { id: "T1", name: "Design", duration: 2, dependencies: [], kanban_stage: "Design", status: "To Do", assignee_id: "M1" },
    { id: "T2", name: "Build", duration: 4, dependencies: ["T1"], kanban_stage: "Coding", status: "Doing", assignee_id: "M2" },
    { id: "T3", name: "Test", duration: 2, dependencies: ["T2"], kanban_stage: "Testing", status: "To Do", assignee_id: "M2" },
  ];
  const conflicts = new Map([
    ["T2", { task: tasks[1], dependencies: [tasks[0]] }],
  ]);

  const lenses = deriveKanbanLenses(tasks, MEMBERS, null, null, conflicts);
  assert.deepEqual(lenses.map((l) => l.kind), ["dependency-conflict", "critical-chain", "bottleneck-member"]);
  assert.deepEqual(new Set(lenses[0].taskIds), new Set(["T2", "T1"]));
  assert.equal(lenses[0].meta, "1 xung đột");
  assert.deepEqual(lenses[1].taskIds, ["T1", "T2", "T3"]);
  assert.equal(lenses[2].label, "Tải cao: Bình");
  assert.deepEqual(lenses[2].taskIds, ["T2", "T3"]);
});

test("deriveKanbanLenses carries overdue and queue-wait lenses from acceptedPlan", () => {
  const plan = samplePlan();
  const tasks = plan.scheduledTasks.map((t) => ({
    id: t.id,
    name: t.name,
    duration: t.duration,
    dependencies: t.dependencies,
    kanban_stage: t.kanban_stage,
    status: "To Do",
    assignee_id: t.assignee_id,
  }));
  const lenses = deriveKanbanLenses(tasks, MEMBERS, plan, "2026-12-08", new Map());
  assert.deepEqual(lenses.map((l) => l.kind), ["overdue", "critical-chain", "queue-wait", "bottleneck-member"]);
  assert.deepEqual(lenses.find((l) => l.kind === "overdue")?.taskIds, ["T5"]);
  assert.deepEqual(lenses.find((l) => l.kind === "queue-wait")?.taskIds, ["T4"]);
});
