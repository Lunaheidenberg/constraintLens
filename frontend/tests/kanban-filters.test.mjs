import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeKanbanTasks } from "../src/kanbanFilters.ts";

const MEMBERS = [
  { id: "M1", name: "An" },
  { id: "M2", name: "Bình" },
];

test("analyzeKanbanTasks separates ready vs blocked To Do tasks and ignores Doing/Done", () => {
  const tasks = [
    { id: "T1", name: "DB", duration: 2, dependencies: [], kanban_stage: "Design", status: "Done", assignee_id: "M1" },
    { id: "T2", name: "Auth", duration: 3, dependencies: ["T1"], kanban_stage: "Coding", status: "Doing", assignee_id: "M2" },
    { id: "T3", name: "UI", duration: 2, dependencies: ["T1"], kanban_stage: "Design", status: "To Do", assignee_id: "M1" },
    { id: "T4", name: "Checkout", duration: 3, dependencies: ["T2", "T3"], kanban_stage: "Coding", status: "To Do", assignee_id: "M2" },
    { id: "T5", name: "Docs", duration: 1, dependencies: [], kanban_stage: "Design", status: "To Do", assignee_id: null },
  ];

  const summary = analyzeKanbanTasks(tasks, MEMBERS, null, null);
  assert.deepEqual([...summary.readyIds], ["T3", "T5"]);
  assert.deepEqual([...summary.blockedIds], ["T4"]);
  assert.deepEqual(summary.blockersByTask.get("T4"), ["T2", "T3"]);
  assert.deepEqual(summary.blockerSummary, ["T2 (Bình)", "T3 (An)"]);
  assert.deepEqual([...summary.overdueIds], []);
});

test("analyzeKanbanTasks deduplicates blockerSummary across multiple blocked tasks", () => {
  const tasks = [
    { id: "T1", name: "Core", duration: 2, dependencies: [], kanban_stage: "Coding", status: "Doing", assignee_id: "M1" },
    { id: "T2", name: "API", duration: 2, dependencies: ["T1"], kanban_stage: "Coding", status: "To Do", assignee_id: "M2" },
    { id: "T3", name: "UI", duration: 2, dependencies: ["T1"], kanban_stage: "Design", status: "To Do", assignee_id: null },
  ];

  const summary = analyzeKanbanTasks(tasks, MEMBERS, null, null);
  assert.deepEqual([...summary.blockedIds], ["T2", "T3"]);
  assert.deepEqual(summary.blockerSummary, ["T1 (An)"]);
});

test("analyzeKanbanTasks extracts overdueIds from acceptedPlan scheduled and completed tasks", () => {
  const tasks = [
    { id: "T1", name: "Old Done", duration: 2, dependencies: [], kanban_stage: "Design", status: "Done", assignee_id: "M1" },
    { id: "T2", name: "Late Build", duration: 4, dependencies: [], kanban_stage: "Coding", status: "To Do", assignee_id: "M2" },
    { id: "T3", name: "On Time", duration: 2, dependencies: [], kanban_stage: "Coding", status: "To Do", assignee_id: "M1" },
  ];
  const acceptedPlan = {
    calendar: {
      project_start_date: "2026-12-01",
      target_deadline_date: "2026-12-04", // 4 days inclusive -> boundary = 4
      project_finish_day_exclusive: 7,
      project_finish_date_exclusive: "2026-12-08",
      final_work_date: "2026-12-07",
      deadline_status: "late",
      days_late: 3,
    },
    status: "OPTIMAL",
    solveTimeMs: 2.1,
    scheduleRevision: 1,
    members: MEMBERS,
    tasks,
    recovery: {
      progress_as_of_date: "2026-12-05",
      replanning_start_day: 5,
      replanning_start_date: "2026-12-06",
      remaining_horizon_days: 2,
      completed_tasks: [
        { id: "T1", name: "Old Done", assignee_id: "M1", actual_finish_date: "2026-12-05", actual_end_day_exclusive: 5, actual_end_date_exclusive: "2026-12-06" },
      ],
    },
    scheduledTasks: [
      { id: "T2", name: "Late Build", kanban_stage: "Coding", duration: 4, dependencies: [], start_day: 2, end_day: 6, assignee_id: "M2", earliest_ready_day: 2, queue_wait_days: 0 },
      { id: "T3", name: "On Time", kanban_stage: "Coding", duration: 2, dependencies: [], start_day: 0, end_day: 2, assignee_id: "M1", earliest_ready_day: 0, queue_wait_days: 0 },
    ],
  };

  const lateSummary = analyzeKanbanTasks(tasks, MEMBERS, acceptedPlan, "2026-12-04");
  assert.deepEqual([...lateSummary.overdueIds].sort(), ["T1", "T2"]);

  const onTimeSummary = analyzeKanbanTasks(tasks, MEMBERS, acceptedPlan, "2026-12-10");
  assert.deepEqual([...onTimeSummary.overdueIds], []);
});
