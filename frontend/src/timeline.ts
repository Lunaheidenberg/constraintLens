import { dateAtOffset, formatDate } from "./calendar.ts";

// A single scale places dates at day boundaries, with room for complete tick labels.
export function timelineAxis(start: string, span: number) {
  const crossesYear = start.slice(0, 4) !== dateAtOffset(start, Math.max(0, span - 1)).slice(0, 4);
  const compactDaily = span >= 2 && span <= 16 && !crossesYear;
  const tickStep = compactDaily ? 1 : Math.ceil(span / 6);
  const width = compactDaily
    ? Math.min(1520, Math.max(760, 208 + span * 54))
    : Math.min(1520, Math.max(760, 208 + span * 23));
  const tickCount = Math.ceil(span / tickStep);
  // If a final tick lands close to the edge, omit its label to avoid clipping.
  const minLabelSpace = compactDaily ? 42 : 76;
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const day = index * tickStep;
    const hasRoom = (span - day) * (width - 208) / span >= minLabelSpace;
    const iso = dateAtOffset(start, day);
    const shortLabel = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    return { day, label: hasRoom ? (compactDaily ? shortLabel : formatDate(iso)) : null };
  });
  return { width, ticks, position: (day: number) => `${day * 100 / span}%` };
}
