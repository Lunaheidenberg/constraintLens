import { dayOffset, isCalendarDate } from "./calendar.ts";
import type { Plan } from "./plans.ts";
import type { ProjectMember, Task } from "./types.ts";

export type KanbanFilterId = "all" | "ready" | "blocked" | "overdue";

export interface KanbanFilterSummary {
  readyIds: Set<string>;
  blockedIds: Set<string>;
  overdueIds: Set<string>;
  blockersByTask: Map<string, string[]>;
  blockerSummary: string[];
}

export function analyzeKanbanTasks(
  tasks: Task[],
  members: ProjectMember[],
  acceptedPlan: Plan | null,
  deadline: string | null,
): KanbanFilterSummary {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const memberById = new Map(members.map((member) => [member.id, member.name]));

  const readyIds = new Set<string>();
  const blockedIds = new Set<string>();
  const blockersByTask = new Map<string, string[]>();
  const blockerIdsOrdered: string[] = [];
  const seenBlockerIds = new Set<string>();

  for (const task of tasks) {
    if ((task.status ?? "To Do") !== "To Do") continue;
    const unfinished = task.dependencies.filter((depId) => {
      const dep = taskById.get(depId);
      return (dep?.status ?? "To Do") !== "Done";
    });
    if (unfinished.length === 0) {
      readyIds.add(task.id);
    } else {
      blockedIds.add(task.id);
      blockersByTask.set(task.id, unfinished);
      for (const depId of unfinished) {
        if (!seenBlockerIds.has(depId)) {
          seenBlockerIds.add(depId);
          blockerIdsOrdered.push(depId);
        }
      }
    }
  }

  const blockerSummary = blockerIdsOrdered.map((depId) => {
    const dep = taskById.get(depId);
    const assigneeName = dep?.assignee_id ? memberById.get(dep.assignee_id) : undefined;
    return assigneeName ? `${depId} (${assigneeName})` : depId;
  });

  const overdueIds = new Set<string>();
  if (acceptedPlan && deadline && isCalendarDate(deadline)) {
    const start = acceptedPlan.calendar.project_start_date;
    if (start && isCalendarDate(start) && deadline >= start) {
      const deadlineBoundary = dayOffset(start, deadline) + 1;
      for (const scheduled of acceptedPlan.scheduledTasks) {
        if (scheduled.end_day > deadlineBoundary && taskById.has(scheduled.id)) {
          overdueIds.add(scheduled.id);
        }
      }
      for (const completed of acceptedPlan.recovery?.completed_tasks ?? []) {
        if (completed.actual_end_day_exclusive > deadlineBoundary && taskById.has(completed.id)) {
          overdueIds.add(completed.id);
        }
      }
    }
  }

  return {
    readyIds,
    blockedIds,
    overdueIds,
    blockersByTask,
    blockerSummary,
  };
}
