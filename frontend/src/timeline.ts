import { dateAtOffset, formatDate } from "./calendar.ts";

export type TimelineScale = "auto" | "day" | "twoDays" | "week";

// A single scale places dates at day boundaries, with room for complete tick labels.
export function timelineAxis(start: string, span: number, scale: TimelineScale = "auto") {
  const crossesYear = start.slice(0, 4) !== dateAtOffset(start, Math.max(0, span - 1)).slice(0, 4);
  let tickStep: number;
  let width: number;
  let compactLabel: boolean;

  if (scale === "day") {
    tickStep = 1;
    compactLabel = !crossesYear && span >= 2;
    const dayPx = compactLabel ? 64 : 88;
    width = Math.min(4800, Math.max(760, 208 + span * dayPx));
  } else if (scale === "twoDays") {
    tickStep = 2;
    compactLabel = !crossesYear;
    const dayPx = compactLabel ? 36 : 48;
    width = Math.min(3600, Math.max(760, 208 + span * dayPx));
  } else if (scale === "week") {
    tickStep = 7;
    compactLabel = !crossesYear;
    width = Math.min(2400, Math.max(760, 208 + span * 20));
  } else {
    compactLabel = span >= 2 && span <= 16 && !crossesYear;
    tickStep = compactLabel ? 1 : Math.ceil(span / 6);
    width = compactLabel
      ? Math.min(1520, Math.max(760, 208 + span * 54))
      : Math.min(1520, Math.max(760, 208 + span * 23));
  }

  const tickCount = Math.ceil(span / tickStep);
  // If a final tick lands close to the edge, omit its label to avoid clipping.
  const minLabelSpace = compactLabel ? 42 : 76;
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const day = index * tickStep;
    const hasRoom = (span - day) * (width - 208) / span >= minLabelSpace;
    const iso = dateAtOffset(start, day);
    const shortLabel = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    return { day, label: hasRoom ? (compactLabel ? shortLabel : formatDate(iso)) : null };
  });
  return { width, ticks, position: (day: number) => `${day * 100 / span}%` };
}
