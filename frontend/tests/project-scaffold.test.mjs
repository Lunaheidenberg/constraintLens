import assert from "node:assert/strict";
import test from "node:test";
import {
  buildScaffoldTasks,
  MAX_SCAFFOLD_TASKS,
  parseScaffoldCount,
  parseScaffoldDuration,
  parseScaffoldLines,
} from "../src/projectScaffold.ts";

test("parseScaffoldCount validates positive integer count up to MAX_SCAFFOLD_TASKS", () => {
  assert.equal(parseScaffoldCount("4"), 4);
  assert.equal(parseScaffoldCount(` ${MAX_SCAFFOLD_TASKS} `), MAX_SCAFFOLD_TASKS);
  assert.equal(parseScaffoldCount("0"), null);
  assert.equal(parseScaffoldCount("-2"), null);
  assert.equal(parseScaffoldCount(String(MAX_SCAFFOLD_TASKS + 1)), null);
  assert.equal(parseScaffoldCount("3.5"), null);
  assert.equal(parseScaffoldCount("abc"), null);
});

test("parseScaffoldDuration defaults invalid values to 1", () => {
  assert.equal(parseScaffoldDuration("3"), 3);
  assert.equal(parseScaffoldDuration("0"), 1);
  assert.equal(parseScaffoldDuration("-1"), 1);
  assert.equal(parseScaffoldDuration(""), 1);
});

test("parseScaffoldLines strips bullets, skips blanks, and caps at MAX_SCAFFOLD_TASKS", () => {
  const lines = parseScaffoldLines("\n - Thiết kế API \n2. Dựng giao diện\n• Kiểm thử \n   \n");
  assert.deepEqual(lines, ["Thiết kế API", "Dựng giao diện", "Kiểm thử"]);

  const many = Array.from({ length: MAX_SCAFFOLD_TASKS + 5 }, (_, i) => `Task ${i + 1}`).join("\n");
  assert.equal(parseScaffoldLines(many).length, MAX_SCAFFOLD_TASKS);
});

test("buildScaffoldTasks continues numbering and respects historical usedTaskIds", () => {
  const existing = [
    { id: "T1", name: "Existing", duration: 2, dependencies: [], kanban_stage: "Coding", category: "Coding", status: "To Do", assignee_id: null },
  ];
  const used = new Set(["T1", "T2", "T3"]);

  const countCreated = buildScaffoldTasks({
    existingTasks: existing,
    usedTaskIds: used,
    defaultCategory: "Design",
    mode: "count",
    count: 2,
    lines: [],
    defaultDuration: 3,
  });
  assert.deepEqual(countCreated.map((t) => [t.id, t.name, t.duration, t.category]), [
    ["T4", "Công việc 2", 3, "Design"],
    ["T5", "Công việc 3", 3, "Design"],
  ]);

  const listCreated = buildScaffoldTasks({
    existingTasks: [],
    usedTaskIds: new Set(["T1"]),
    defaultCategory: "Coding",
    mode: "list",
    count: 5,
    lines: ["Phân tích", "Thực hiện"],
    defaultDuration: 1,
  });
  assert.deepEqual(listCreated.map((t) => [t.id, t.name, t.duration]), [
    ["T2", "Phân tích", 1],
    ["T3", "Thực hiện", 1],
  ]);
});
