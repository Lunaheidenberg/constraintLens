import { dateAtOffset, isCalendarDate } from "./calendar.ts";
import type { Plan } from "./plans";
import type { Task } from "./types";

export function statusDependencyConflicts(tasks: readonly Task[], lockedTasks: ReadonlySet<string>) {
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const conflicts = new Map<string, StatusDependencyConflict>();
  for (const task of tasks) {
    if (lockedTasks.has(task.id) || (task.status !== "Doing" && task.status !== "Done")) continue;
    const dependencies = task.dependencies.map((id) => ({ id, task: tasksById.get(id) }))
      .filter((dependency) => dependency.task?.status !== "Done");
    if (dependencies.length > 0) conflicts.set(task.id, { task, dependencies });
  }
  return conflicts;
}

export interface StatusDependencyConflict {
  task: Task;
  dependencies: readonly { id: string; task: Task | undefined }[];
}

export function hasUnscheduledStatusChanges(accepted: Plan | null, tasks: Task[]) {
  if (!accepted) return false;
  const acceptedStatuses = new Map(accepted.tasks.map((task) => [task.id, task.status ?? "To Do"]));
  return tasks.some((task) => acceptedStatuses.has(task.id) &&
    acceptedStatuses.get(task.id) !== (task.status ?? "To Do"));
}

export function todoTasksDueForReview(accepted: Plan | null, tasks: Task[], reportingDate: string) {
  if (!accepted || !isCalendarDate(reportingDate)) return [];
  const starts = new Map(accepted.scheduledTasks.map((task) => [task.id, task.start_day]));

  return tasks.flatMap((task) => {
    const offset = starts.get(task.id);
    if ((task.status ?? "To Do") !== "To Do" || offset === undefined) return [];
    const plannedStart = dateAtOffset(accepted.calendar.project_start_date, offset);
    return plannedStart <= reportingDate ? [{ id: task.id, name: task.name, plannedStart }] : [];
  });
}
