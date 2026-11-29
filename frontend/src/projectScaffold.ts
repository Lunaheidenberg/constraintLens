import type { Task } from "./types.ts";

export const MAX_SCAFFOLD_TASKS = 30;

export function parseScaffoldCount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_SCAFFOLD_TASKS) return null;
  return parsed;
}

export function parseScaffoldDuration(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 1;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function parseScaffoldLines(raw: string): string[] {
  const lines: string[] = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const cleaned = rawLine.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, "").trim();
    if (cleaned) {
      lines.push(cleaned);
      if (lines.length >= MAX_SCAFFOLD_TASKS) break;
    }
  }
  return lines;
}

export function buildScaffoldTasks(options: {
  existingTasks: readonly Task[];
  usedTaskIds: ReadonlySet<string>;
  defaultCategory: string;
  mode: "count" | "list";
  count: number;
  lines: readonly string[];
  defaultDuration: number;
}): Task[] {
  const taken = new Set<string>(options.usedTaskIds);
  for (const task of options.existingTasks) {
    taken.add(task.id);
  }
  const names = options.mode === "list"
    ? options.lines.slice(0, MAX_SCAFFOLD_TASKS)
    : Array.from(
        { length: Math.max(0, Math.min(options.count, MAX_SCAFFOLD_TASKS)) },
        (_, index) => `Công việc ${options.existingTasks.length + index + 1}`,
      );

  const created: Task[] = [];
  let nextNum = options.existingTasks.length + 1;
  for (const name of names) {
    while (taken.has(`T${nextNum}`)) {
      nextNum += 1;
    }
    const id = `T${nextNum}`;
    taken.add(id);
    nextNum += 1;
    created.push({
      id,
      name,
      duration: Math.max(1, options.defaultDuration),
      dependencies: [],
      kanban_stage: options.defaultCategory,
      category: options.defaultCategory,
      status: "To Do",
      assignee_id: null,
    });
  }
  return created;
}
