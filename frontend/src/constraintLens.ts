import { dateAtOffset, dayOffset, formatDate, isCalendarDate } from "./calendar.ts";
import type { Plan } from "./plans.ts";
import type { ProjectMember, Task } from "./types.ts";

export type LensTone = "indigo" | "amber" | "rose" | "emerald";

export interface ConstraintLensItem {
  id: string;
  kind: "critical-chain" | "overdue" | "queue-wait" | "dependency-conflict" | "bottleneck-member";
  label: string;
  meta: string;
  summary: string;
  tone: LensTone;
  taskIds: string[];
}

interface ChainCandidate {
  ids: string[];
  totalDuration: number;
  tightEdges: number;
  endDay: number;
}

function isBetterScheduleChain(a: ChainCandidate, b: ChainCandidate): boolean {
  if (a.endDay !== b.endDay) return a.endDay > b.endDay;
  if (a.tightEdges !== b.tightEdges) return a.tightEdges > b.tightEdges;
  if (a.totalDuration !== b.totalDuration) return a.totalDuration > b.totalDuration;
  return a.ids.length > b.ids.length;
}

function findCriticalScheduleChain(plan: Plan): ChainCandidate | null {
  const byId = new Map(plan.scheduledTasks.map((task) => [task.id, task]));
  const memo = new Map<string, ChainCandidate>();
  const visiting = new Set<string>();

  function bestEndingAt(taskId: string): ChainCandidate | null {
    const cached = memo.get(taskId);
    if (cached) return cached;
    const task = byId.get(taskId);
    if (!task || visiting.has(taskId)) return null;

    visiting.add(taskId);
    let best: ChainCandidate = {
      ids: [task.id],
      totalDuration: task.duration,
      tightEdges: 0,
      endDay: task.end_day,
    };

    for (const depId of task.dependencies) {
      const predTask = byId.get(depId);
      if (!predTask) continue;
      const predChain = bestEndingAt(depId);
      if (!predChain) continue;
      const isTight = predTask.end_day === task.start_day ? 1 : 0;
      const candidate: ChainCandidate = {
        ids: [...predChain.ids, task.id],
        totalDuration: predChain.totalDuration + task.duration,
        tightEdges: predChain.tightEdges + isTight,
        endDay: task.end_day,
      };
      if (
        candidate.tightEdges !== best.tightEdges
          ? candidate.tightEdges > best.tightEdges
          : candidate.totalDuration !== best.totalDuration
            ? candidate.totalDuration > best.totalDuration
            : candidate.ids.length > best.ids.length
      ) {
        best = candidate;
      }
    }

    visiting.delete(taskId);
    memo.set(taskId, best);
    return best;
  }

  let winner: ChainCandidate | null = null;
  for (const task of plan.scheduledTasks) {
    const chain = bestEndingAt(task.id);
    if (!chain || chain.ids.length < 2) continue;
    if (!winner || isBetterScheduleChain(chain, winner)) {
      winner = chain;
    }
  }
  return winner;
}

function findLongestTaskChain(tasks: Task[]): { ids: string[]; totalDuration: number } | null {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const memo = new Map<string, { ids: string[]; totalDuration: number }>();
  const visiting = new Set<string>();

  function bestEndingAt(taskId: string): { ids: string[]; totalDuration: number } | null {
    const cached = memo.get(taskId);
    if (cached) return cached;
    const task = byId.get(taskId);
    if (!task || visiting.has(taskId)) return null;

    visiting.add(taskId);
    let best = { ids: [task.id], totalDuration: task.duration };
    for (const depId of task.dependencies) {
      const pred = bestEndingAt(depId);
      if (!pred) continue;
      const candidate = {
        ids: [...pred.ids, task.id],
        totalDuration: pred.totalDuration + task.duration,
      };
      if (
        candidate.totalDuration !== best.totalDuration
          ? candidate.totalDuration > best.totalDuration
          : candidate.ids.length > best.ids.length
      ) {
        best = candidate;
      }
    }
    visiting.delete(taskId);
    memo.set(taskId, best);
    return best;
  }

  let winner: { ids: string[]; totalDuration: number } | null = null;
  for (const task of tasks) {
    const chain = bestEndingAt(task.id);
    if (!chain || chain.ids.length < 2) continue;
    if (
      !winner ||
      (chain.totalDuration !== winner.totalDuration
        ? chain.totalDuration > winner.totalDuration
        : chain.ids.length > winner.ids.length)
    ) {
      winner = chain;
    }
  }
  return winner;
}

function formatChainLabel(prefix: string, ids: string[]): string {
  if (ids.length <= 4) return `${prefix} ${ids.join(" → ")}`;
  return `${prefix} ${ids[0]} → … → ${ids[ids.length - 1]}`;
}

export function deriveScheduleLenses(
  plan: Plan,
  members: ProjectMember[],
  deadline: string | null,
): ConstraintLensItem[] {
  const lenses: ConstraintLensItem[] = [];
  const start = plan.calendar.project_start_date;
  const completedTasks = plan.recovery?.completed_tasks ?? [];
  const memberById = new Map([...plan.members, ...members].map((member) => [member.id, member.name]));

  // 1. Vượt hạn mục tiêu
  if (start && deadline && isCalendarDate(start) && isCalendarDate(deadline) && deadline >= start) {
    const deadlineBoundary = dayOffset(start, deadline) + 1;
    const overdueScheduled = plan.scheduledTasks.filter((task) => task.end_day > deadlineBoundary);
    const overdueCompleted = completedTasks.filter((task) => task.actual_end_day_exclusive > deadlineBoundary);
    if (overdueScheduled.length > 0 || overdueCompleted.length > 0) {
      const maxEnd = Math.max(
        ...overdueScheduled.map((task) => task.end_day),
        ...overdueCompleted.map((task) => task.actual_end_day_exclusive),
      );
      const daysLate = maxEnd - deadlineBoundary;
      const ids = [
        ...overdueScheduled.map((task) => task.id),
        ...overdueCompleted.map((task) => task.id),
      ];
      lenses.push({
        id: "overdue",
        kind: "overdue",
        label: "Vượt hạn mục tiêu",
        meta: `+${daysLate}n · ${ids.length} việc`,
        summary: `Có ${ids.length} công việc (${ids.join(", ")}) kết thúc sau hạn ${formatDate(deadline)}, khiến dự án trễ ${daysLate} ngày.`,
        tone: "rose",
        taskIds: ids,
      });
    }
  }

  // 2. Chuỗi phụ thuộc găng
  const criticalChain = findCriticalScheduleChain(plan);
  if (criticalChain) {
    const endIso = start && isCalendarDate(start)
      ? formatDate(dateAtOffset(start, criticalChain.endDay - 1))
      : `ngày ${criticalChain.endDay}`;
    lenses.push({
      id: "critical-chain",
      kind: "critical-chain",
      label: formatChainLabel("Chuỗi găng", criticalChain.ids),
      meta: `${criticalChain.totalDuration}n`,
      summary: `Chuỗi phụ thuộc dài nhất (${criticalChain.ids.join(" → ")}) với tổng ${criticalChain.totalDuration} ngày thực hiện, kết thúc ${endIso}.`,
      tone: "indigo",
      taskIds: criticalChain.ids,
    });
  }

  // 3. Đợi phân bổ (hàng đợi / bận nhân sự / WIP)
  const waiting = plan.scheduledTasks
    .filter((task) => task.queue_wait_days > 0)
    .sort((a, b) => b.queue_wait_days - a.queue_wait_days || a.id.localeCompare(b.id));
  if (waiting.length > 0) {
    const totalWait = waiting.reduce((sum, task) => sum + task.queue_wait_days, 0);
    const ids = waiting.map((task) => task.id);
    const preview = ids.length <= 4 ? ids.join(", ") : `${ids.slice(0, 4).join(", ")}…`;
    lenses.push({
      id: "queue-wait",
      kind: "queue-wait",
      label: `Đợi lịch (${ids.length} việc)`,
      meta: `${totalWait}n chờ`,
      summary: `${preview} phải chờ tổng cộng ${totalWait} ngày sau khi xong tiên quyết do bận nhân sự hoặc giới hạn song song.`,
      tone: "amber",
      taskIds: ids,
    });
  }

  // 4. Thành viên gánh tải cao nhất
  const byMember = new Map<string, { duration: number; wait: number; ids: string[] }>();
  for (const task of plan.scheduledTasks) {
    if (!task.assignee_id) continue;
    const entry = byMember.get(task.assignee_id) ?? { duration: 0, wait: 0, ids: [] };
    entry.duration += task.duration;
    entry.wait += task.queue_wait_days;
    entry.ids.push(task.id);
    byMember.set(task.assignee_id, entry);
  }
  if (byMember.size >= 2) {
    let topMemberId = "";
    let topStats: { duration: number; wait: number; ids: string[] } | null = null;
    for (const [memberId, stats] of byMember.entries()) {
      if (
        !topStats ||
        stats.duration > topStats.duration ||
        (stats.duration === topStats.duration && stats.wait > topStats.wait) ||
        (stats.duration === topStats.duration && stats.wait === topStats.wait && stats.ids.length > topStats.ids.length)
      ) {
        topMemberId = memberId;
        topStats = stats;
      }
    }
    if (topStats) {
      const memberName = memberById.get(topMemberId) ?? topMemberId;
      lenses.push({
        id: "bottleneck-member",
        kind: "bottleneck-member",
        label: `Tải cao: ${memberName}`,
        meta: `${topStats.duration}n · ${topStats.ids.length} việc`,
        summary: `${memberName} đang phụ trách nhiều nhất trong lịch (${topStats.ids.length} việc, tổng ${topStats.duration} ngày${topStats.wait > 0 ? `, chờ ${topStats.wait} ngày` : ""}).`,
        tone: "emerald",
        taskIds: topStats.ids,
      });
    }
  }

  return lenses;
}

export function deriveKanbanLenses(
  tasks: Task[],
  members: ProjectMember[],
  acceptedPlan: Plan | null,
  deadline: string | null,
  dependencyConflicts: ReadonlyMap<string, { dependencies: readonly { id: string }[] }>,
): ConstraintLensItem[] {
  const lenses: ConstraintLensItem[] = [];
  const taskIdSet = new Set(tasks.map((task) => task.id));
  const memberById = new Map(members.map((member) => [member.id, member.name]));

  // 1. Xung đột tiên quyết trên Kanban
  if (dependencyConflicts.size > 0) {
    const conflictIds: string[] = [];
    const involved = new Set<string>();
    for (const [taskId, conflict] of dependencyConflicts.entries()) {
      conflictIds.push(taskId);
      involved.add(taskId);
      for (const dep of conflict.dependencies) {
        if (taskIdSet.has(dep.id)) involved.add(dep.id);
      }
    }
    lenses.push({
      id: "dependency-conflict",
      kind: "dependency-conflict",
      label: "Chặn tiên quyết",
      meta: `${dependencyConflicts.size} xung đột`,
      summary: `${conflictIds.join(", ")} đang ở Doing/Done dù công việc tiên quyết chưa hoàn tất.`,
      tone: "rose",
      taskIds: [...involved],
    });
  }

  const scheduleLenses = acceptedPlan ? deriveScheduleLenses(acceptedPlan, members, deadline) : [];

  // 2. Vượt hạn mục tiêu (theo lịch đang áp dụng)
  const overdueLens = scheduleLenses.find((item) => item.kind === "overdue");
  if (overdueLens) {
    const visibleIds = overdueLens.taskIds.filter((id) => taskIdSet.has(id));
    if (visibleIds.length > 0) {
      lenses.push({ ...overdueLens, taskIds: visibleIds });
    }
  }

  // 3. Chuỗi phụ thuộc chính
  const scheduleChain = scheduleLenses.find((item) => item.kind === "critical-chain");
  if (scheduleChain) {
    const visibleIds = scheduleChain.taskIds.filter((id) => taskIdSet.has(id));
    if (visibleIds.length >= 2) {
      lenses.push({ ...scheduleChain, taskIds: visibleIds });
    }
  } else {
    const rawChain = findLongestTaskChain(tasks);
    if (rawChain) {
      lenses.push({
        id: "critical-chain",
        kind: "critical-chain",
        label: formatChainLabel("Chuỗi việc", rawChain.ids),
        meta: `${rawChain.totalDuration}n`,
        summary: `Chuỗi phụ thuộc dài nhất hiện có (${rawChain.ids.join(" → ")}) với tổng thời lượng ${rawChain.totalDuration} ngày.`,
        tone: "indigo",
        taskIds: rawChain.ids,
      });
    }
  }

  // 4. Đợi lịch (từ lịch đang áp dụng)
  const waitLens = scheduleLenses.find((item) => item.kind === "queue-wait");
  if (waitLens) {
    const visibleIds = waitLens.taskIds.filter((id) => taskIdSet.has(id));
    if (visibleIds.length > 0) {
      lenses.push({ ...waitLens, taskIds: visibleIds });
    }
  }

  // 5. Thành viên gánh tải cao nhất trên bảng Kanban
  const byMember = new Map<string, { duration: number; ids: string[] }>();
  for (const task of tasks) {
    if (!task.assignee_id) continue;
    const entry = byMember.get(task.assignee_id) ?? { duration: 0, ids: [] };
    entry.duration += task.duration;
    entry.ids.push(task.id);
    byMember.set(task.assignee_id, entry);
  }
  if (byMember.size >= 2) {
    let topMemberId = "";
    let topStats: { duration: number; ids: string[] } | null = null;
    for (const [memberId, stats] of byMember.entries()) {
      if (
        !topStats ||
        stats.duration > topStats.duration ||
        (stats.duration === topStats.duration && stats.ids.length > topStats.ids.length)
      ) {
        topMemberId = memberId;
        topStats = stats;
      }
    }
    if (topStats) {
      const memberName = memberById.get(topMemberId) ?? topMemberId;
      lenses.push({
        id: "bottleneck-member",
        kind: "bottleneck-member",
        label: `Tải cao: ${memberName}`,
        meta: `${topStats.duration}n · ${topStats.ids.length} việc`,
        summary: `${memberName} đang phụ trách ${topStats.ids.length} việc trên Kanban (tổng ước tính ${topStats.duration} ngày).`,
        tone: "emerald",
        taskIds: topStats.ids,
      });
    }
  }

  return lenses;
}
