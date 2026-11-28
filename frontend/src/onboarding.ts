export type TourStepId = "preset" | "goto-planning" | "solve" | "accept";
export type TourPhase = "hidden" | "welcome" | "active" | "complete";

export interface TourStep {
  id: TourStepId;
  workspace: "setup" | "planning";
  selector: string;
  fallbackSelector?: string;
  title: string;
  description: string;
  hint: string;
  fallbackHint?: string;
}

export interface TourProgressSignals {
  workspace: "setup" | "planning" | "recovery";
  setupReady: boolean;
  hasProposal: boolean;
  hasAccepted: boolean;
  presetSelectCount: number;
}

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface PopoverPlacement {
  top: number;
  left: number;
  side: "bottom" | "top" | "center";
  arrowLeft: number | null;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "preset",
    workspace: "setup",
    selector: '[data-tour="preset-select"]',
    title: "Chọn mẫu chạy thử nhanh",
    description: "Chọn 1 mẫu chạy thử (đủ công việc, ngày & thành viên) hoặc tự điền ở bên dưới. Hoàn tất bước này hướng dẫn sẽ tự trượt tiếp.",
    hint: "Gợi ý: chọn \"Dự án chuẩn · 6 việc\" để xem lịch ngay.",
  },
  {
    id: "goto-planning",
    workspace: "setup",
    selector: '[data-tour="goto-planning"]',
    title: "Chuyển sang không gian Kế hoạch",
    description: "Mở tab Kế hoạch để xem bảng phân công công việc và chuẩn bị chạy bộ giải tối ưu CP-SAT.",
    hint: "Bấm trực tiếp vào nút đang sáng để chuyển tab.",
  },
  {
    id: "solve",
    workspace: "planning",
    selector: '[data-tour="solve-initial"]',
    title: "Tính lịch tối ưu bằng CP-SAT",
    description: "Bấm nút này để CP-SAT tự xếp thứ tự công việc theo ràng buộc phụ thuộc và không trùng người phụ trách.",
    hint: "Lịch đề xuất kèm biểu đồ Gantt sẽ xuất hiện ngay bên dưới.",
  },
  {
    id: "accept",
    workspace: "planning",
    selector: '[data-tour="accept-proposal"]',
    fallbackSelector: '[data-tour="schedule-section"]',
    title: "Xem Gantt & Chấp nhận lịch",
    description: "Kiểm tra biểu đồ Gantt (có thể bấm từng thẻ để xem chuỗi phụ thuộc), rồi bấm Chấp nhận lịch để chốt mốc tham chiếu.",
    hint: "Chấp nhận xong là bạn đã có lịch đầu tiên hoàn chỉnh.",
    fallbackHint: "Nếu chưa thấy nút Chấp nhận lịch, hãy quay lại bước 3 để bấm Tính lịch ban đầu.",
  },
];

export function computeAutoAdvance(
  currentIndex: number,
  prev: TourProgressSignals,
  next: TourProgressSignals,
): number | "complete" | null {
  if (currentIndex === 0) {
    if ((!prev.setupReady && next.setupReady) || next.presetSelectCount > prev.presetSelectCount) {
      return next.workspace === "planning" ? 2 : 1;
    }
    return null;
  }
  if (currentIndex === 1) {
    return prev.workspace !== "planning" && next.workspace === "planning" ? 2 : null;
  }
  if (currentIndex === 2) {
    return !prev.hasProposal && next.hasProposal ? 3 : null;
  }
  if (currentIndex === 3) {
    return (!prev.hasAccepted && next.hasAccepted) || (prev.hasProposal && !next.hasProposal && next.hasAccepted)
      ? "complete"
      : null;
  }
  return null;
}

export function computeSpotlightRect(
  target: RectBox,
  viewport: { width: number; height: number },
  padding = 8,
): RectBox {
  const edge = 4;
  const maxWidth = Math.max(0, viewport.width - edge * 2);
  const maxHeight = Math.max(0, viewport.height - edge * 2);
  const rawLeft = target.left - padding;
  const rawTop = target.top - padding;
  const rawRight = target.left + target.width + padding;
  const rawBottom = target.top + target.height + padding;
  const left = Math.max(edge, Math.min(rawLeft, viewport.width - edge));
  const top = Math.max(edge, Math.min(rawTop, viewport.height - edge));
  const right = Math.min(viewport.width - edge, Math.max(rawRight, left));
  const bottom = Math.min(viewport.height - edge, Math.max(rawBottom, top));
  return {
    top,
    left,
    width: Math.min(maxWidth, right - left),
    height: Math.min(maxHeight, bottom - top),
  };
}

export function computePopoverPlacement(
  spotlight: RectBox | null,
  viewport: { width: number; height: number },
  popoverSize: { width: number; height: number },
  gap = 14,
): PopoverPlacement {
  const margin = 12;
  if (spotlight === null) {
    return {
      top: Math.max(margin, Math.round((viewport.height - popoverSize.height) / 2)),
      left: Math.max(margin, Math.round((viewport.width - popoverSize.width) / 2)),
      side: "center",
      arrowLeft: null,
    };
  }
  const spaceBelow = viewport.height - margin - (spotlight.top + spotlight.height + gap);
  const spaceAbove = spotlight.top - gap - margin;
  let side: "bottom" | "top";
  let rawTop: number;
  if (spaceBelow >= popoverSize.height) {
    side = "bottom";
    rawTop = spotlight.top + spotlight.height + gap;
  } else if (spaceAbove >= popoverSize.height) {
    side = "top";
    rawTop = spotlight.top - gap - popoverSize.height;
  } else if (spaceBelow >= spaceAbove) {
    side = "bottom";
    rawTop = spotlight.top + spotlight.height + gap;
  } else {
    side = "top";
    rawTop = spotlight.top - gap - popoverSize.height;
  }
  const maxTop = Math.max(margin, viewport.height - popoverSize.height - margin);
  const top = Math.round(Math.max(margin, Math.min(rawTop, maxTop)));

  const centerX = spotlight.left + spotlight.width / 2;
  const maxLeft = Math.max(margin, viewport.width - popoverSize.width - margin);
  const left = Math.round(Math.max(margin, Math.min(centerX - popoverSize.width / 2, maxLeft)));

  const arrowMin = 20;
  const arrowMax = Math.max(arrowMin, popoverSize.width - 20);
  const arrowLeft = Math.round(Math.max(arrowMin, Math.min(centerX - left, arrowMax)));

  return { top, left, side, arrowLeft };
}
