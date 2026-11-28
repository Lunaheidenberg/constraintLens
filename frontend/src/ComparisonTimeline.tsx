import { useState } from "react";
import { dayOffset, formatDate } from "./calendar";
import type { ScheduleComparison, TaskComparison } from "./comparison";
import { splitDeadlineInterval } from "./scheduleView";
import { timelineAxis, type TimelineScale } from "./timeline";

const SCALE_OPTIONS: readonly { value: TimelineScale; label: string }[] = [
  { value: "auto", label: "Tự động" },
  { value: "day", label: "1 ngày" },
  { value: "twoDays", label: "2 ngày" },
  { value: "week", label: "Tuần" },
];

function shortDay(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function shortDateRange(startIso: string, endIso: string, baseYear: string) {
  const [y1, m1, d1] = startIso.split("-");
  const [y2, m2, d2] = endIso.split("-");
  if (y1 === baseYear && y2 === baseYear) return `${d1}/${m1}–${d2}/${m2}`;
  return `${formatDate(startIso)}–${formatDate(endIso)}`;
}

export function taskTiming(task: TaskComparison["revised"]) {
  if (!task) return "Không có trong lịch";
  if (task.actualFinish) return `Hoàn thành thực tế · ${formatDate(task.actualFinish)}`;
  if (!task.interval) return task.done ? "Done · Thiếu ngày hoàn thành" : "Thiếu ngày dự kiến";
  return `${formatDate(task.interval.start)} – ${formatDate(task.interval.finalWorkDate)}`;
}

export function ComparisonTimeline({ comparison, labels }: {
  comparison: ScheduleComparison;
  labels: { previous: string; revised: string };
}) {
  const [scale, setScale] = useState<TimelineScale>("auto");
  const { tasks, previousFinish, revisedFinish, deadline, replanningDate, progressAsOf } = comparison;
  const dates = [previousFinish.finalDate, revisedFinish.finalDate, deadline?.target, replanningDate];
  for (const task of tasks) {
    for (const snapshot of [task.previous, task.revised]) {
      dates.push(snapshot?.interval?.start, snapshot?.interval?.finalWorkDate, snapshot?.actualFinish);
    }
  }
  const calendarDates = dates.filter((date): date is string => !!date).sort();
  if (calendarDates.length === 0) return <p className="notice text-zinc-400">Không có ngày hợp lệ để vẽ biểu đồ.</p>;
  const start = calendarDates[0];
  const last = calendarDates[calendarDates.length - 1];
  const span = dayOffset(start, last) + 1;
  const deadlineBoundaryDay = deadline && deadline.target >= start ? dayOffset(start, deadline.target) + 1 : null;
  const replanDay = replanningDate && replanningDate >= start ? dayOffset(start, replanningDate) : null;
  const hasOverdueRevised = deadlineBoundaryDay !== null && tasks.some((task) => {
    const interval = task.revised?.interval;
    if (interval) {
      return dayOffset(start, interval.start) + interval.duration > deadlineBoundaryDay;
    }
    return task.revised?.actualFinish ? dayOffset(start, task.revised.actualFinish) + 1 > deadlineBoundaryDay : false;
  });
  const { width, ticks, position: percent } = timelineAxis(start, span, scale);
  const position = (date: string, fraction = 0) => percent(dayOffset(start, date) + fraction);
  const laneTrackPx = Math.max(480, width - 208);
  const hasFlags = Boolean(deadline || replanningDate);
  const baseYear = start.slice(0, 4);

  const grid = <>
    {ticks.slice(1).map(({ day }) => (
      <span key={day} className="absolute inset-y-0 border-l border-zinc-700/60" style={{ left: percent(day) }} />
    ))}
    {deadline && <span className="absolute inset-y-0 z-10 border-l border-dashed border-amber-400/90"
      style={deadline.target === last ? { right: 0 } : { left: position(deadline.target, 1) }} />}
    {replanningDate && <span className="absolute inset-y-0 z-10 border-l-2 border-sky-400/70"
      style={{ left: position(replanningDate) }} />}
  </>;

  return (
    <div className="space-y-3">
      <div className="gantt-toolbar">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300" aria-label="Chú giải biểu đồ">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="gantt-cmp-swatch is-previous" />{labels.previous}</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="gantt-cmp-swatch is-revised" />{labels.revised}</li>
          {hasOverdueRevised && (
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="gantt-bar-overdue h-3 w-4 rounded border" />Vượt hạn chót</li>
          )}
          {tasks.some((task) => task.previous?.actualFinish || task.revised?.actualFinish) && (
            <li className="flex items-center gap-1.5"><span aria-hidden="true" className="mx-1 size-2 rotate-45 bg-emerald-400" />Ngày hoàn thành thực tế</li>
          )}
          {deadline && <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="mx-1.5 h-3 border-l border-dashed border-amber-400" />Hết hạn ngày {formatDate(deadline.target)}
          </li>}
          {replanningDate && <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="mx-1.5 h-3 border-l-2 border-sky-400" />
            Lập lại lịch từ {formatDate(replanningDate)}{progressAsOf && ` · Tiến độ đến hết ${formatDate(progressAsOf)}`}
          </li>}
        </ul>
        <div className="gantt-segmented" role="group" aria-label="Khoảng chia ngày Gantt so sánh">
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
      </div>
      <p className="helper min-[760px]:hidden">Cuộn ngang để xem thêm ngày.</p>
      <div className="panel overflow-x-auto" role="region" aria-label="Biểu đồ Gantt so sánh" tabIndex={0}>
        <div className="divide-y divide-zinc-800" style={{ minWidth: width }}>
          <div className="gantt-row gantt-row-schedule gantt-axis">
            <div className="gantt-label px-3 py-2.5 text-xs font-semibold text-zinc-300">Công việc · Người phụ trách</div>
            <div className={`gantt-lane font-mono text-xs text-zinc-300 ${hasFlags ? "has-flags" : "min-h-9"}`}>
              <div aria-hidden="true">{grid}</div>
              {replanDay !== null && replanningDate && (
                <span className={`gantt-axis-flag is-replan ${replanDay / span > 0.8 ? "is-right-aligned" : ""}`}
                  style={{ left: percent(replanDay) }}>
                  Lập lại {shortDay(replanningDate)}
                </span>
              )}
              {deadlineBoundaryDay !== null && deadline && (
                <span className={`gantt-axis-flag is-deadline ${deadlineBoundaryDay / span > 0.8 ? "is-right-aligned" : ""}`}
                  style={deadline.target === last ? { right: "4px" } : { left: percent(deadlineBoundaryDay) }}>
                  Hạn {shortDay(deadline.target)}
                </span>
              )}
              {ticks.map(({ day, label }) => label && (
                <span key={day} className="gantt-axis-tick whitespace-nowrap pl-1.5" style={{ left: percent(day) }}>
                  {label}
                </span>
              ))}
            </div>
          </div>
          {tasks.map((task) => {
            const name = task.revised?.name ?? task.previous?.name;
            const beforeAssignee = task.previous?.assignee ?? "Chưa phân công";
            const afterAssignee = task.revised?.assignee ?? "Chưa phân công";
            const assignee = task.assigneeChanged ? `${beforeAssignee} → ${afterAssignee}` : task.revised ? afterAssignee : beforeAssignee;
            return (
              <div key={task.id} className="gantt-row gantt-row-schedule">
                <div className="gantt-label gantt-label-compact">
                  <div className="gantt-title-wrap">
                    <span translate="no" className="gantt-id">{task.id}</span>
                    <span className="gantt-name">{name}</span>
                  </div>
                  <div className="truncate text-xs text-zinc-400">{assignee}</div>
                </div>
                <div className="gantt-lane gantt-lane-compare" role="img" tabIndex={0}
                  aria-label={`${name}. ${labels.previous}: ${taskTiming(task.previous)}. ${labels.revised}: ${taskTiming(task.revised)}.`}>
                  <div aria-hidden="true">{grid}</div>
                  {([["previous", task.previous], ["revised", task.revised]] as const).map(([side, snapshot]) => {
                    const previous = side === "previous";
                    const label = labels[side];
                    const lanePos = previous ? "is-previous" : "is-revised";
                    const interval = snapshot?.interval;
                    if (snapshot?.actualFinish) return <span key={side} aria-hidden="true"
                      className={`absolute ${previous ? "bottom-1/2 mb-1.5" : "top-1/2 mt-1.5"} size-2.5 -translate-x-1/2 rotate-45 rounded-[1px] border border-emerald-300 ${previous ? "bg-[var(--panel)]" : "bg-emerald-400"}`}
                      style={{ left: position(snapshot.actualFinish, 0.5) }} title={`${label} · ${taskTiming(snapshot)}`} />;
                    if (!interval) return null;
                    const barPx = (interval.duration / span) * laneTrackPx;
                    const compactDates = shortDateRange(interval.start, interval.finalWorkDate, baseYear);
                    const inlineText = barPx >= 115
                      ? `${compactDates} · ${interval.duration}n`
                      : barPx >= 72
                        ? compactDates
                        : "";
                    const intervalStartDay = dayOffset(start, interval.start);
                    const split = !previous && deadlineBoundaryDay !== null
                      ? splitDeadlineInterval(intervalStartDay, intervalStartDay + interval.duration, deadlineBoundaryDay)
                      : null;
                    const overdueLeftPct = split?.overdue ? ((split.overdue.start - intervalStartDay) / interval.duration) * 100 : 0;
                    const overdueWidthPct = split?.overdue ? (split.overdue.width / interval.duration) * 100 : 0;
                    const barTitle = split?.overdueDays
                      ? `${label} · ${taskTiming(snapshot)} (Vượt hạn ${split.overdueDays} ngày)`
                      : `${label} · ${taskTiming(snapshot)}`;

                    return (
                      <span
                        key={side}
                        aria-hidden="true"
                        className={`gantt-cmp-bar ${lanePos}`}
                        style={{ left: position(interval.start), width: percent(interval.duration) }}
                        title={barTitle}
                      >
                        {split?.overdue && (
                          <span
                            className="gantt-card-overdue-overlay"
                            style={{ left: `${overdueLeftPct}%`, width: `${overdueWidthPct}%` }}
                          />
                        )}
                        {inlineText && <span className="gantt-cmp-label tabular-nums">{inlineText}</span>}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
