export type TourId = "getting-started" | "recovery";
export type TourStepId =
  | "open-setup"
  | "setup-calendar"
  | "setup-members"
  | "setup-mode-switch"
  | "setup-create-tasks"
  | "planning-tasks"
  | "solve-initial"
  | "accept-initial"
  | "update-status"
  | "report-progress"
  | "propose-recovery"
  | "compare-recovery";
export type TourPhase = "hidden" | "welcome" | "active" | "complete";

export interface TourPathOption {
  label: string;
  detail: string;
  primary?: boolean;
}

export interface TourStep {
  id: TourStepId;
  workspace: "setup" | "planning" | "recovery";
  selector: string;
  fallbackSelector?: string;
  title: string;
  description: string;
  paths?: readonly TourPathOption[];
  hint: string;
  fallbackHint?: string;
}

export interface TourProgressSignals {
  workspace: "setup" | "planning" | "recovery";
  setupWizardOpen: boolean;
  setupStep: 1 | 2;
  taskCreateMode: "manual" | "ai";
  hasStartDate: boolean;
  hasBasicsReady: boolean;
  taskCount: number;
  setupReady: boolean;
  hasPlanningProposal: boolean;
  hasAccepted: boolean;
  hasProgressStatusChange: boolean;
  hasReportDate: boolean;
  hasRecoveryProposal: boolean;
  acceptedRevision: number;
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

export const GETTING_STARTED_STEPS: readonly TourStep[] = [
  {
    id: "open-setup",
    workspace: "setup",
    selector: '[data-tour="open-setup-modal"]',
    fallbackSelector: '[data-tour="setup-hub"]',
    title: "Mở cửa sổ Thiết lập dự án",
    description: "Bấm nút này để mở cửa sổ thiết lập lịch, thành viên và công việc cho dự án.",
    hint: "Bấm trực tiếp nút đang sáng (hoặc bấm «Tiếp theo» để mở nhanh).",
  },
  {
    id: "setup-calendar",
    workspace: "setup",
    selector: '[data-tour="setup-calendar"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Chọn ngày bắt đầu & hạn chót",
    description: "Đặt Ngày bắt đầu dự án (có thể bấm nhanh nút «Hôm nay») và thêm Hạn chót nếu cần.",
    hint: "Sau khi chọn ngày bắt đầu, hướng dẫn sẽ tự trượt xuống mục Thành viên.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-members",
    workspace: "setup",
    selector: '[data-tour="setup-members"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Thêm thành viên tham gia",
    description: "Nhập tên từng người rồi bấm «+ Thêm». Cần ít nhất 1 thành viên để phân công công việc.",
    hint: "Thêm đủ thành viên rồi bấm «Tiếp theo: Tạo công việc» ở góc dưới cửa sổ.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-mode-switch",
    workspace: "setup",
    selector: '[data-tour="setup-mode-switch"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Chuyển giữa Thủ công và AI",
    description: "Dùng thanh chuyển này để tự tạo công việc thủ công, hoặc chọn «Mô tả cho AI» để Gemini AI gợi ý bản nháp từ mô tả tiếng Việt.",
    hint: "Bạn có thể thử bấm qua lại 2 chế độ rồi bấm «Tiếp theo».",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-create-tasks",
    workspace: "setup",
    selector: '[data-tour="setup-scaffold-btn"], [data-tour="setup-ai-pane"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Tạo khung nhanh hoặc thêm thủ công",
    description: "Bấm «Tạo khung & sang Kế hoạch» để sinh nhanh nhiều việc cùng lúc, hoặc bấm «+ Thêm thủ công» bên cạnh để nhập chi tiết từng việc.",
    hint: "Khi tạo xong công việc đầu tiên, hướng dẫn sẽ tự dẫn bạn sang tab Kế hoạch.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "planning-tasks",
    workspace: "planning",
    selector: '[data-tour="planning-tasks"]',
    title: "Chỉnh tên & phân công trong bảng",
    description: "Bấm trực tiếp vào từng ô để sửa tên việc, thời lượng, công việc tiên quyết và chọn người phụ trách.",
    hint: "Khi mọi việc đã có người phụ trách, bấm «Tiếp theo» để tính lịch.",
  },
  {
    id: "solve-initial",
    workspace: "planning",
    selector: '[data-tour="solve-initial"]',
    fallbackSelector: '[data-tour="planning-tasks"]',
    title: "Tính lịch tối ưu bằng CP-SAT",
    description: "Bấm «Tính lịch ban đầu» để bộ giải tự động sắp lịch không trùng người và đúng thứ tự tiên quyết.",
    hint: "Biểu đồ Gantt đề xuất sẽ xuất hiện ngay phía dưới.",
  },
  {
    id: "accept-initial",
    workspace: "planning",
    selector: '[data-tour="accept-proposal"]',
    fallbackSelector: '[data-tour="schedule-section"]',
    title: "Xem Gantt & Chấp nhận lịch",
    description: "Bấm vào từng thẻ Gantt để kiểm tra chuỗi phụ thuộc, rồi bấm «Chấp nhận lịch» để chốt mốc tham chiếu.",
    hint: "Chốt xong lịch là bạn sẵn sàng theo dõi ở tab Tiến độ.",
    fallbackHint: "Hãy bấm «Tính lịch ban đầu» ở bước trước để tạo lịch đề xuất rồi chấp nhận.",
  },
];

export const RECOVERY_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "update-status",
    workspace: "recovery",
    selector: '[data-tour="recovery-kanban"]',
    title: "Cập nhật trạng thái thực tế",
    description: "Kéo thả thẻ trên Bảng Kanban sang cột «Doing» hoặc «Done» (hoặc đổi nhanh ở cột Trạng thái trong bảng báo cáo bên dưới).",
    hint: "Việc sau chỉ chuyển sang Doing/Done khi các việc tiên quyết của nó đã Done.",
  },
  {
    id: "report-progress",
    workspace: "recovery",
    selector: '[data-tour="progress-editor"]',
    title: "Chọn ngày báo cáo & nhập thực tế",
    description: "Điền đầy đủ thông tin để bộ giải tái lập lịch chính xác: chọn ngày báo cáo, nhập số ngày còn lại cho việc «Doing», và ngày hoàn thành thực tế cho việc «Done».",
    hint: "Mẹo nhanh: dùng nút «Hôm nay», «Theo kế hoạch» (cho Doing) và «Dùng ngày báo cáo» (cho Done) để khỏi gõ tay.",
  },
  {
    id: "propose-recovery",
    workspace: "recovery",
    selector: '[data-tour="progress-actions"]',
    fallbackSelector: '[data-tour="progress-editor"]',
    title: "Kiểm tra tiến độ & Đề xuất lịch mới",
    description: "Bấm «Kiểm tra tiến độ» nếu chỉ muốn soát lỗi dữ liệu, hoặc bấm «Đề xuất lịch mới» để CP-SAT giữ nguyên các việc đã xong và sắp lại phần còn lại.",
    hint: "Nếu các việc sau trễ hạn, lịch đề xuất mới sẽ tự dời nối tiếp hợp lệ.",
  },
  {
    id: "compare-recovery",
    workspace: "recovery",
    selector: '[data-tour="recovery-comparison"]',
    title: "So sánh trước/sau & Chấp nhận lịch mới",
    description: "Đối chiếu ngày hoàn thành cũ – mới trên biểu đồ, bật «Xem lịch mới» để xem dạng Gantt đầy đủ, hỏi «Trợ lý phân tích lịch» lý do trễ, rồi bấm «Chấp nhận lịch» khi đồng ý.",
    hint: "Nếu chưa ưng ý, bạn có thể bấm «Hủy đề xuất» để điều chỉnh lại báo cáo.",
  },
];

export const TOUR_STEPS = GETTING_STARTED_STEPS;

export function getTourSteps(tourId: TourId): readonly TourStep[] {
  return tourId === "recovery" ? RECOVERY_TOUR_STEPS : GETTING_STARTED_STEPS;
}

export function computeAutoAdvance(
  tourId: TourId,
  currentIndex: number,
  prev: TourProgressSignals,
  next: TourProgressSignals,
): number | "complete" | null {
  if (tourId === "getting-started") {
    if (currentIndex === 0) {
      if (!prev.setupWizardOpen && next.setupWizardOpen) {
        return next.setupStep === 2 ? 3 : 1;
      }
      return null;
    }
    if (currentIndex === 1) {
      if (!prev.hasStartDate && next.hasStartDate) return 2;
      if (prev.setupStep === 1 && next.setupStep === 2) return 3;
      return null;
    }
    if (currentIndex === 2) {
      return prev.setupStep === 1 && next.setupStep === 2 ? 3 : null;
    }
    if (currentIndex === 3 || currentIndex === 4) {
      if (prev.taskCount === 0 && next.taskCount > 0) return 5;
      if (prev.workspace !== "planning" && next.workspace === "planning") return 5;
      return null;
    }
    if (currentIndex === 5 || currentIndex === 6) {
      return !prev.hasPlanningProposal && next.hasPlanningProposal ? 7 : null;
    }
    if (currentIndex === 7) {
      return (!prev.hasAccepted && next.hasAccepted) || (prev.hasPlanningProposal && !next.hasPlanningProposal && next.hasAccepted)
        ? "complete"
        : null;
    }
    return null;
  }

  if (currentIndex === 0) {
    return !prev.hasProgressStatusChange && next.hasProgressStatusChange ? 1 : null;
  }
  if (currentIndex === 1) {
    return !prev.hasReportDate && next.hasReportDate ? 2 : null;
  }
  if (currentIndex === 2) {
    return !prev.hasRecoveryProposal && next.hasRecoveryProposal ? 3 : null;
  }
  if (currentIndex === 3) {
    return prev.hasRecoveryProposal && !next.hasRecoveryProposal && next.acceptedRevision > prev.acceptedRevision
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
