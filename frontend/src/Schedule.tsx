import { useState } from "react";
import { X } from "lucide-react";
import { ConstraintFocusStrip } from "./ConstraintFocusStrip";
import { deriveScheduleLenses } from "./constraintLens";
import { dateAtOffset, dayOffset, formatDate } from "./calendar";
import { localTodayIso } from "./demoPresets";
import { assessDeadline, type Plan } from "./plans";
import type { ProjectMember } from "./types";
import { taskCategory } from "./ProjectEditor";
import { groupTasksByMember, memberColorIndex, splitDeadlineInterval } from "./scheduleView";
import { timelineAxis, type TimelineScale } from "./timeline";

const SCALE_OPTIONS: readonly { value: TimelineScale; label: string }[] = [
  { value: "auto", label: "Tự động" },
  { value: "day", label: "1 ngày" },
  { value: "twoDays", label: "2 ngày" },
  { value: "week", label: "Tuần" },
];

function shortDateRange(startIso: string, endIso: string, baseYear: string) {
  const [y1, m1, d1] = startIso.split("-");
  const [y2, m2, d2] = endIso.split("-");
  if (y1 === baseYear && y2 === baseYear) return `${d1}/${m1} – ${d2}/${m2}`;
  return `${formatDate(startIso)} – ${formatDate(endIso)}`;
}

function shortDay(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function flagAlignClass(ratio: number) {
  if (ratio < 0.14) return "is-left-aligned";
  if (ratio > 0.84) return "is-right-aligned";
  return "";
}

function memberInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return (words[0].slice(0, 1) + words[words.length - 1].slice(0, 1)).toUpperCase();
}

export function Schedule({ plan, members, deadline, compact = false }: {
  plan: Plan;
  members: ProjectMember[];
  deadline: string | null;
  compact?: boolean;
}) {
  const [viewMode, setViewMode] = useState<"tasks" | "members">("tasks");
  const [scale, setScale] = useState<TimelineScale>("auto");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [activeLensId, setActiveLensId] = useState<string | null>(null);
  const { calendar, recovery, scheduledTasks } = plan;
  const start = calendar.project_start_date;
  const finish = calendar.project_finish_day_exclusive;
  const replanningDay = recovery?.replanning_start_day ?? null;
  // Both reference lines show boundaries. The deadline line is after the inclusive deadline date.
  const deadlineBoundary = deadline === null || deadline < start ? null : dayOffset(start, deadline) + 1;
  const endDay = Math.max(1, finish ?? 0, deadlineBoundary ?? 0, (replanningDay ?? 0) + 1);
  const { ticks, width, position } = timelineAxis(start, endDay, scale);
  const taskById = new Map(plan.tasks.map((task) => [task.id, task]));
  const allMembers = [...plan.members, ...members];
  const memberById = new Map(allMembers.map((member) => [member.id, member.name]));
  const queueWait = scheduledTasks.reduce((total, task) => total + task.queue_wait_days, 0);
  const daysLate = assessDeadline(plan, deadline)?.daysLate;
  const completionLabel = recovery?.remaining_horizon_days === 0 ? "Hoàn thành thực tế" : "Ngày làm việc cuối";
  const completedTasks = recovery?.completed_tasks ?? [];
  const hasOverdue = deadlineBoundary !== null && (
    scheduledTasks.some((task) => task.end_day > deadlineBoundary) ||
    completedTasks.some((task) => task.actual_end_day_exclusive > deadlineBoundary)
  );
  const activeMembers = allMembers.length ? members : plan.members;
  const lenses = deriveScheduleLenses(plan, activeMembers, deadline);
  const activeLens = activeLensId ? lenses.find((item) => item.id === activeLensId) ?? null : null;
  const lensTaskIds = activeLens ? new Set(activeLens.taskIds) : null;

  function lensProps(taskId: string) {
    if (!activeLens || !lensTaskIds) return {};
    return lensTaskIds.has(taskId)
      ? { "data-lens-state": "match" as const, "data-lens-tone": activeLens.tone }
      : { "data-lens-state": "dimmed" as const };
  }

  function laneLensProps(lane: ReturnType<typeof groupTasksByMember>[number]) {
    if (!activeLens || !lensTaskIds) return {};
    const matched =
      lane.scheduled.some((task) => lensTaskIds.has(task.id)) ||
      lane.completed.some((task) => lensTaskIds.has(task.id));
    return matched
      ? { "data-lens-state": "match" as const, "data-lens-tone": activeLens.tone }
      : { "data-lens-state": "dimmed" as const };
  }
  const swimlanes = viewMode === "members"
    ? groupTasksByMember(scheduledTasks, completedTasks, activeMembers, deadlineBoundary)
    : [];
  const selectedScheduled = selectedTaskId
    ? scheduledTasks.find((task) => task.id === selectedTaskId) ?? null
    : null;
  const directPrereqs = new Set(selectedScheduled?.dependencies ?? []);
  const directSuccessors = new Set(
    selectedScheduled
      ? scheduledTasks.filter((task) => task.dependencies.includes(selectedScheduled.id)).map((task) => task.id)
      : [],
  );
  const todayIso = localTodayIso();
  const todayOffset = dayOffset(start, todayIso);
  const todayDayIndex = todayOffset >= 0 && todayOffset < endDay ? todayOffset : null;
  const hasAxisFlags = deadlineBoundary !== null || todayDayIndex !== null;
  const laneTrackPx = Math.max(480, width - 208);

  const metrics = [
    [completionLabel, calendar.final_work_date ? formatDate(calendar.final_work_date) : "Chưa rõ"],
    ["Thời gian dự án", finish === null ? "Chưa rõ" : `${finish} ngày`],
    ["Công việc trong lịch", plan.tasks.length],
    ["Trạng thái CP-SAT", plan.status],
    ["Hạn mục tiêu", deadline === null ? "Chưa đặt" : daysLate === undefined ? "Chưa rõ" : daysLate ? `Trễ ${daysLate} ngày` : "Đúng hạn"],
  ];
  const grid = <>
    {ticks.slice(1).map(({ day }) => (
      <span key={day} aria-hidden="true" className="absolute inset-y-0 border-l border-zinc-700/60" style={{ left: position(day) }} />
    ))}
    {todayDayIndex !== null && <span aria-hidden="true" className="gantt-today-band"
      style={{ left: position(todayDayIndex), width: position(1) }} />}
    {deadlineBoundary !== null && <span aria-hidden="true" className="absolute inset-y-0 z-[2] border-l border-dashed border-amber-400/80"
      style={deadlineBoundary === endDay ? { right: 0 } : { left: position(deadlineBoundary) }} />}
    {replanningDay !== null && <span aria-hidden="true" className="absolute inset-y-0 z-[2] border-l-2 border-sky-400/80"
      style={{ left: position(replanningDay) }} />}
  </>;

  function renderScheduleCard(
    task: (typeof scheduledTasks)[number],
    tone: number,
    variant: "task" | "swimlane",
  ) {
    const plannedTask = taskById.get(task.id);
    const category = plannedTask ? taskCategory(plannedTask) : task.kanban_stage;
    const member = memberById.get(task.assignee_id ?? "") ?? "Chưa phân công";
    const split = splitDeadlineInterval(task.start_day, task.end_day, deadlineBoundary);
    const startIso = dateAtOffset(start, task.start_day);
    const endIso = dateAtOffset(start, task.end_day - 1);
    const dates = `${formatDate(startIso)} – ${formatDate(endIso)}`;
    const compactDates = shortDateRange(startIso, endIso, start.slice(0, 4));
    const duration = recovery && plannedTask?.status === "Doing"
      ? `Còn ${task.duration} ngày · Ước tính ban đầu: ${plannedTask.duration} ngày`
      : `Dự kiến ${task.duration} ngày`;
    const compactDuration = recovery && plannedTask?.status === "Doing"
      ? `Còn ${task.duration} ngày`
      : `${task.duration} ngày`;
    const tip = `${task.id} · ${task.name}\n${category} · ${member} · ${dates} (${duration})${task.dependencies.length ? `\nTiên quyết: ${task.dependencies.join(", ")}` : ""}${split.overdueDays > 0 ? `\nVượt hạn chót ${split.overdueDays} ngày` : ""}`;
    const spanDays = Math.max(1, task.end_day - task.start_day);
    const barPx = (spanDays / endDay) * laneTrackPx;
    const showFull = barPx >= 120;
    const showCompact = barPx >= 76;
    const isSelected = selectedTaskId === task.id;
    const relation = !selectedScheduled
      ? undefined
      : isSelected
        ? "selected"
        : directPrereqs.has(task.id)
          ? "prerequisite"
          : directSuccessors.has(task.id)
            ? "successor"
            : "dimmed";
    const overdueLeftPct = split.overdue ? ((split.overdue.start - task.start_day) / spanDays) * 100 : 0;
    const overdueWidthPct = split.overdue ? (split.overdue.width / spanDays) * 100 : 0;

    return (
      <button
        type="button"
        data-tone={tone}
        data-selected={isSelected || undefined}
        data-relation={relation}
        {...lensProps(task.id)}
        className={variant === "task" ? "gantt-task-card" : "gantt-swimlane-card"}
        style={{
          left: `calc(${position(task.start_day)} + 4px)`,
          width: `calc(${position(spanDays)} - 8px)`,
        }}
        title={tip}
        aria-pressed={isSelected}
        aria-label={`${task.id} ${task.name} · ${member} · ${dates} · ${compactDuration}`}
        onClick={() => {
          setActiveLensId(null);
          setSelectedTaskId((current) => current === task.id ? null : task.id);
        }}
      >
        {split.overdue && (
          <span
            aria-hidden="true"
            className="gantt-card-overdue-overlay"
            style={{ left: `${overdueLeftPct}%`, width: `${overdueWidthPct}%` }}
          />
        )}
        <span className="gantt-card-body">
          <span className="gantt-card-top">
            <span className="gantt-card-person">
              {variant === "task" ? (
                <span className="gantt-mini-avatar" aria-hidden="true">{memberInitials(member)}</span>
              ) : (
                <span translate="no" className="font-mono text-[11px] font-bold opacity-85">{task.id}</span>
              )}
              {showCompact ? (
                <span className="gantt-card-member">
                  {variant === "task" ? member : task.name}
                </span>
              ) : (
                <span className="gantt-card-member tabular-nums">{task.duration}n</span>
              )}
            </span>
            {variant === "task" && showFull && category && (
              <span className="gantt-card-tag">{category}</span>
            )}
            {variant === "swimlane" && showFull && category && (
              <span className="gantt-card-tag">{category}</span>
            )}
          </span>
          {showCompact && (
            <span className="gantt-card-meta">
              <span className="tabular-nums">
                {variant === "task" ? `${compactDates} · ${compactDuration}` : compactDates}
              </span>
              {showFull && task.dependencies.length > 0 && (
                <span translate="no" className="gantt-card-deps">← {task.dependencies.join(", ")}</span>
              )}
            </span>
          )}
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-3">
      {!compact && (
        <dl className="metric-strip">
          {metrics.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={`text-sm font-semibold tabular-nums ${label === "Hạn mục tiêu" && daysLate !== undefined
                ? daysLate ? "text-amber-200" : "text-emerald-300" : ""}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="helper">
        Bắt đầu {formatDate(start)} · Tổng số ngày chờ của các công việc: {queueWait} · Thời gian giải: {plan.solveTimeMs.toFixed(1)} ms
        {plan.status === "FEASIBLE" && " · Có lịch khả thi, chưa chứng minh tối ưu"}
        {recovery && ` · Khoảng lịch còn lại: ${recovery.remaining_horizon_days} ngày`}
        {" · Bấm vào từng thẻ trên biểu đồ để xem chi tiết."}
      </p>
      {recovery?.remaining_horizon_days === 0 && <p className="notice success">Không còn công việc cần lập lịch.</p>}
      <ConstraintFocusStrip
        items={lenses}
        activeId={activeLens?.id ?? null}
        onSelect={(id) => {
          setActiveLensId(id);
          setSelectedTaskId(null);
        }}
      />
      <div className="gantt-toolbar">
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-zinc-300" aria-label="Chú giải biểu đồ">
          <li className="flex items-center gap-1.5"><span className="gantt-legend-swatch h-3 w-4 rounded border" aria-hidden="true" /> Công việc dự kiến</li>
          {hasOverdue && <li className="flex items-center gap-1.5"><span className="gantt-bar-overdue h-3 w-4 rounded border" aria-hidden="true" /> Vượt hạn chót</li>}
          {queueWait > 0 && <li className="flex items-center gap-1.5"><span className="gantt-wait h-3 w-4 rounded" aria-hidden="true" /> Thời gian chờ</li>}
          {!!completedTasks.length && <li className="flex items-center gap-1.5"><span className="mx-1 size-2 rotate-45 bg-emerald-400" aria-hidden="true" /> Hoàn thành thực tế</li>}
          {todayDayIndex !== null && <li className="flex items-center gap-1.5"><span className="gantt-today-swatch" aria-hidden="true" /> Hôm nay ({shortDay(todayIso)})</li>}
          {deadlineBoundary !== null && deadline !== null && <li className="flex items-center gap-1.5"><span className="mx-1 h-3 border-l border-dashed border-amber-400" aria-hidden="true" /> Hết hạn ngày {formatDate(deadline)}</li>}
          {recovery?.replanning_start_date && <li className="flex items-center gap-1.5"><span className="mx-1 h-3 border-l-2 border-sky-400" aria-hidden="true" />
            Lập lại lịch từ {formatDate(recovery.replanning_start_date)} · Tiến độ đến hết {formatDate(recovery.progress_as_of_date)}
          </li>}
        </ul>
        <div className="gantt-toolbar-controls">
          <div className="gantt-segmented" role="group" aria-label="Khoảng chia ngày Gantt">
            {SCALE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="button quiet gantt-seg-btn"
                aria-pressed={scale === option.value}
                onClick={() => setScale(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="gantt-segmented" role="group" aria-label="Chế độ xem Gantt">
            <button type="button" className="button quiet gantt-seg-btn"
              aria-pressed={viewMode === "tasks"} onClick={() => setViewMode("tasks")}>Theo công việc</button>
            <button type="button" className="button quiet gantt-seg-btn"
              aria-pressed={viewMode === "members"} onClick={() => setViewMode("members")}>Theo thành viên</button>
          </div>
        </div>
      </div>
      <p className="helper min-[760px]:hidden">Cuộn ngang để xem thêm ngày.</p>
      <div className="panel overflow-x-auto" role="region" aria-label="Biểu đồ Gantt" tabIndex={0}>
        <div className="divide-y divide-zinc-800" style={{ minWidth: width }}>
          <div className="gantt-row gantt-row-schedule gantt-axis">
            <span className="gantt-label px-3 py-2.5 text-xs font-semibold text-zinc-300">
              {viewMode === "members" ? "Thành viên · Khối lượng" : "Công việc"}
            </span>
            <div className={`gantt-lane font-mono text-xs text-zinc-300 ${hasAxisFlags ? "has-flags" : "min-h-9"}`}>
              {grid}
              {todayDayIndex !== null && (() => {
                const align = flagAlignClass((todayDayIndex + 0.5) / endDay);
                return (
                  <span className={`gantt-axis-flag is-today ${align}`}
                    style={{ left: position(align === "is-left-aligned" ? todayDayIndex : todayDayIndex + 0.5) }}>
                    Hôm nay
                  </span>
                );
              })()}
              {deadlineBoundary !== null && deadline !== null && (
                <span className={`gantt-axis-flag is-deadline ${flagAlignClass(deadlineBoundary / endDay)}`}
                  style={{ left: deadlineBoundary === endDay ? "100%" : position(deadlineBoundary) }}>
                  Hạn {shortDay(deadline)}
                </span>
              )}
              {ticks.map(({ day, label }) => label && (
                <span key={day} className="gantt-axis-tick whitespace-nowrap pl-1.5" style={{ left: position(day) }}>{label}</span>
              ))}
            </div>
          </div>
          {viewMode === "members" ? (
            swimlanes.map((lane) => (
              <div key={lane.memberId} className="gantt-row gantt-row-schedule">
                <div className="gantt-label gantt-label-compact" {...laneLensProps(lane)}>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="member-dot" data-tone={lane.colorIndex} aria-hidden="true" />
                    <span className="truncate">{lane.memberName}</span>
                  </div>
                  <div className="mt-0.5 text-zinc-400">
                    {lane.scheduled.length + lane.completed.length} việc · {lane.totalDays} ngày
                    {lane.totalWaitDays > 0 && ` · Chờ ${lane.totalWaitDays} ngày`}
                  </div>
                  {lane.overdueTaskCount > 0 && (
                    <span className="badge badge-danger mt-1">{lane.overdueTaskCount} việc vượt hạn</span>
                  )}
                </div>
                <div className="gantt-lane gantt-lane-swim" role="region" tabIndex={0}
                  aria-label={`${lane.memberName} · ${lane.scheduled.length + lane.completed.length} công việc · ${lane.totalDays} ngày`}>
                  {grid}
                  {lane.scheduled.map((task) => (
                    <span key={task.id} className="contents">
                      {task.queue_wait_days > 0 && (
                        <span className="gantt-wait absolute top-1/2 h-8 -translate-y-1/2 rounded-lg"
                          title={`${task.id} chờ ${task.queue_wait_days} ngày`}
                          style={{ left: position(task.earliest_ready_day), width: position(task.queue_wait_days) }} />
                      )}
                      {renderScheduleCard(task, lane.colorIndex, "swimlane")}
                    </span>
                  ))}
                  {lane.completed.map((task) => (
                    <span key={task.id} aria-hidden="true" {...lensProps(task.id)}
                      className="gantt-completed-diamond absolute top-1/2 z-[6] size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] bg-emerald-400"
                      title={`${task.id} · ${task.name} · Hoàn thành ${formatDate(task.actual_finish_date)}`}
                      style={{ left: position(task.actual_end_day_exclusive - 0.5) }} />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <>
              {completedTasks.map((task) => {
                const overdue = deadlineBoundary !== null && task.actual_end_day_exclusive > deadlineBoundary;
                return (
                  <div key={task.id} className="gantt-row gantt-row-schedule">
                    <div className="gantt-label gantt-label-compact" {...lensProps(task.id)}
                      title={`${task.id} · ${task.name}\n${memberById.get(task.assignee_id) ?? ""} · Hoàn thành thực tế ${formatDate(task.actual_finish_date)}`}>
                      <div className="gantt-title-wrap">
                        <span translate="no" className="gantt-id">{task.id}</span>
                        <span className="gantt-name">{task.name}</span>
                      </div>
                      <span className={`text-xs tabular-nums ${overdue ? "text-rose-300" : "text-emerald-300"}`}>
                        Done {formatDate(task.actual_finish_date)}
                      </span>
                    </div>
                    <div className="gantt-lane" role="img" tabIndex={0} title={`Hoàn thành thực tế · ${formatDate(task.actual_finish_date)}`}
                      aria-label={`${task.name} · Hoàn thành thực tế ${formatDate(task.actual_finish_date)}`}>
                      {grid}
                      <span aria-hidden="true" {...lensProps(task.id)} className={`gantt-completed-diamond absolute top-1/2 z-[6] size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] ${overdue ? "bg-rose-400" : "bg-emerald-400"}`}
                        style={{ left: position(task.actual_end_day_exclusive - 0.5) }} />
                    </div>
                  </div>
                );
              })}
              {scheduledTasks.map((task) => {
                const tone = memberColorIndex(task.assignee_id, activeMembers);
                const split = splitDeadlineInterval(task.start_day, task.end_day, deadlineBoundary);
                const startIso = dateAtOffset(start, task.start_day);
                const endIso = dateAtOffset(start, task.end_day - 1);
                const dates = `${formatDate(startIso)} – ${formatDate(endIso)}`;
                return (
                  <div key={task.id} className="gantt-row gantt-row-schedule">
                    <div className="gantt-label gantt-label-compact" {...lensProps(task.id)} title={`${task.id} · ${task.name} (${dates})`}>
                      <div className="gantt-title-wrap">
                        <span translate="no" className="gantt-id">{task.id}</span>
                        <span className="gantt-name">{task.name}</span>
                      </div>
                      {split.overdueDays > 0 && (
                        <span className="badge badge-danger w-fit">Trễ {split.overdueDays}n</span>
                      )}
                    </div>
                    <div className="gantt-lane gantt-lane-card">
                      {grid}
                      {task.queue_wait_days > 0 && (
                        <span className="gantt-wait absolute top-1/2 h-10 -translate-y-1/2 rounded-lg"
                          title={`Chờ ${task.queue_wait_days} ngày kể từ khi sẵn sàng`}
                          style={{ left: position(task.earliest_ready_day), width: position(task.queue_wait_days) }} />
                      )}
                      {renderScheduleCard(task, tone, "task")}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {selectedScheduled && (() => {
        const plannedTask = taskById.get(selectedScheduled.id);
        const category = plannedTask ? taskCategory(plannedTask) : selectedScheduled.kanban_stage;
        const member = memberById.get(selectedScheduled.assignee_id ?? "") ?? "Chưa phân công";
        const tone = memberColorIndex(selectedScheduled.assignee_id, activeMembers);
        const split = splitDeadlineInterval(selectedScheduled.start_day, selectedScheduled.end_day, deadlineBoundary);
        const startIso = dateAtOffset(start, selectedScheduled.start_day);
        const endIso = dateAtOffset(start, selectedScheduled.end_day - 1);
        return (
          <section className="gantt-detail-card" aria-label={`Chi tiết ${selectedScheduled.id}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span data-tone={tone} className="gantt-mini-avatar" style={{ background: "var(--card-avatar-bg)", color: "var(--card-avatar-ink)" }} aria-hidden="true">
                  {memberInitials(member)}
                </span>
                <span translate="no" className="font-mono text-xs text-zinc-400">{selectedScheduled.id}</span>
                <h5 className="font-semibold">{selectedScheduled.name}</h5>
                {category && <span className="gantt-cat">{category}</span>}
                {split.overdueDays > 0 && <span className="badge badge-danger">Vượt hạn {split.overdueDays} ngày</span>}
              </div>
              <button type="button" className="button quiet icon-button" aria-label="Đóng chi tiết công việc"
                onClick={() => setSelectedTaskId(null)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <dl className="gantt-detail-grid">
              <div>
                <dt className="helper">Người phụ trách</dt>
                <dd className="font-medium">{member}</dd>
              </div>
              <div>
                <dt className="helper">Khoảng ngày</dt>
                <dd className="font-medium tabular-nums">{formatDate(startIso)} – {formatDate(endIso)}</dd>
              </div>
              <div>
                <dt className="helper">Thời lượng</dt>
                <dd className="font-medium tabular-nums">
                  {recovery && plannedTask?.status === "Doing"
                    ? `Còn ${selectedScheduled.duration} ngày (ước tính ${plannedTask.duration} ngày)`
                    : `${selectedScheduled.duration} ngày`}
                </dd>
              </div>
              <div>
                <dt className="helper">Chuỗi phụ thuộc &amp; chờ</dt>
                <dd className="flex flex-wrap items-center gap-1.5 font-medium">
                  {selectedScheduled.dependencies.map((depId) => (
                    <button key={`pre-${depId}`} type="button" translate="no" className="gantt-chain-chip is-pre"
                      onClick={() => { if (scheduledTasks.some((t) => t.id === depId)) { setActiveLensId(null); setSelectedTaskId(depId); } }}>
                      ← {depId}
                    </button>
                  ))}
                  {[...directSuccessors].map((succId) => (
                    <button key={`suc-${succId}`} type="button" translate="no" className="gantt-chain-chip is-suc"
                      onClick={() => { setActiveLensId(null); setSelectedTaskId(succId); }}>
                      → {succId}
                    </button>
                  ))}
                  {!selectedScheduled.dependencies.length && !directSuccessors.size && <span>Độc lập</span>}
                  {selectedScheduled.queue_wait_days > 0 && <span className="helper">· Chờ {selectedScheduled.queue_wait_days} ngày</span>}
                </dd>
              </div>
            </dl>
          </section>
        );
      })()}
    </div>
  );
}
