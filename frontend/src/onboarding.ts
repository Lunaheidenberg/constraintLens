export type TourId = "getting-started" | "recovery";
export type TourStepId =
  | "setup-step-1"
  | "setup-step-2"
  | "goto-planning"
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
    id: "setup-step-1",
    workspace: "setup",
    selector: '[data-tour="setup-step-1"]',
    fallbackSelector: '[data-tour="setup-hub"]',
    title: "Bước 1: Chọn ngày & thêm thành viên",
    description: "Đặt «Ngày bắt đầu dự án» (có thể thêm hạn chót tùy chọn) và thêm ít nhất 1 thành viên để sẵn sàng giao việc.",
    hint: "Mẹo: bấm nút «Hôm nay» ở ô ngày bắt đầu rồi thêm thành viên — xong bước này hướng dẫn sẽ tự trượt qua Bước 2.",
  },
  {
    id: "setup-step-2",
    workspace: "setup",
    selector: '[data-tour="setup-step-2"]',
    fallbackSelector: '[data-tour="setup-hub"]',
    title: "Bước 2: Tạo danh sách công việc",
    description: "Bạn có 2 luồng để đưa công việc vào dự án. Hãy chọn 1 cách phù hợp:",
    paths: [
      {
        label: "Thủ công & Tạo khung dự án",
        detail: "Sinh nhanh khung N công việc (T1..TN) rồi sang Kế hoạch điền tên & thời lượng, hoặc bấm «+ Thêm thủ công» từng việc.",
        primary: true,
      },
      {
        label: "Mô tả dự án cho AI",
        detail: "Chuyển sang mục «Mô tả cho AI» để Gemini AI hỏi làm rõ và tạo bản nháp công việc tự động.",
      },
    ],
    hint: "Tạo xong công việc đầu tiên (hoặc tạo khung), hướng dẫn sẽ tự đi tiếp.",
  },
  {
    id: "goto-planning",
    workspace: "setup",
    selector: '[data-tour="goto-planning"]',
    title: "Chuyển sang không gian Kế hoạch",
    description: "Mở tab Kế hoạch để gán người phụ trách, điền tên/thời lượng chi tiết và chuẩn bị chạy bộ giải CP-SAT.",
    hint: "Bấm trực tiếp vào nút «Đến kế hoạch» đang sáng để chuyển tab.",
  },
  {
    id: "solve-initial",
    workspace: "planning",
    selector: '[data-tour="solve-initial"]',
    fallbackSelector: '[data-tour="planning-tasks"]',
    title: "Phân công & Tính lịch tối ưu CP-SAT",
    description: "Đảm bảo mỗi việc ở bảng phía trên đã có người phụ trách, rồi bấm «Tính lịch ban đầu» để CP-SAT tự xếp lịch không trùng người và đúng thứ tự tiên quyết.",
    hint: "Lịch đề xuất kèm biểu đồ Gantt sẽ xuất hiện ngay bên dưới.",
  },
  {
    id: "accept-initial",
    workspace: "planning",
    selector: '[data-tour="accept-proposal"]',
    fallbackSelector: '[data-tour="schedule-section"]',
    title: "Xem Gantt & Chấp nhận lịch",
    description: "Kiểm tra biểu đồ Gantt (bấm vào từng thẻ việc để xem chuỗi phụ thuộc), sau đó bấm «Chấp nhận lịch» để chốt mốc tham chiếu.",
    hint: "Chốt xong lịch tham chiếu là bạn sẵn sàng theo dõi ở tab Tiến độ.",
    fallbackHint: "Nếu chưa thấy nút Chấp nhận lịch, hãy quay lại bước 4 để bấm Tính lịch ban đầu.",
  },
];

export const RECOVERY_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "update-status",
    workspace: "recovery",
    selector: '[data-tour="recovery-kanban"]',
    title: "Cập nhật trạng thái thực tế",
    description: "Khi dự án bắt đầu chạy, hãy chuyển các việc đang làm sang «Doing» hoặc đã xong sang «Done» bằng 1 trong 2 cách:",
    paths: [
      {
        label: "Kéo thả thẻ trên Bảng Kanban",
        detail: "Kéo thẻ sang cột Doing / Done (hoặc dùng nút Di chuyển trên thẻ) — trực quan nhất khi cập nhật nhiều việc.",
        primary: true,
      },
      {
        label: "Đổi nhanh trong Bảng báo cáo",
        detail: "Chọn trực tiếp To Do / Doing / Done ở cột Trạng thái ngay trong bảng Báo cáo tiến độ phía dưới.",
      },
    ],
    hint: "Lưu ý quy tắc: việc sau chỉ sang Doing/Done khi các việc tiên quyết của nó đã Done.",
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
      if (!prev.hasBasicsReady && next.hasBasicsReady) {
        return next.taskCount > 0 ? (next.workspace === "planning" ? 3 : 2) : 1;
      }
      return null;
    }
    if (currentIndex === 1) {
      if (prev.taskCount === 0 && next.taskCount > 0) {
        return next.workspace === "planning" ? 3 : 2;
      }
      return null;
    }
    if (currentIndex === 2) {
      return prev.workspace !== "planning" && next.workspace === "planning" ? 3 : null;
    }
    if (currentIndex === 3) {
      return !prev.hasPlanningProposal && next.hasPlanningProposal ? 4 : null;
    }
    if (currentIndex === 4) {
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
