export type TourId = "getting-started" | "recovery";
export type TourStepId =
  | "open-setup"
  | "setup-calendar"
  | "setup-members"
  | "setup-next-step"
  | "setup-mode-switch"
  | "manual-scaffold-mode"
  | "manual-scaffold-create"
  | "manual-single-add"
  | "ai-description"
  | "ai-generate-btn"
  | "ai-finish-flow"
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
  modalStage?: "closed" | "step-1" | "step-2";
  branch?: "manual" | "ai";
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

const GETTING_STARTED_SHARED_PREFIX: readonly TourStep[] = [
  {
    id: "open-setup",
    workspace: "setup",
    modalStage: "closed",
    selector: '[data-tour="open-setup-modal"]',
    fallbackSelector: '[data-tour="setup-hub"]',
    title: "Mở cửa sổ Thiết lập dự án",
    description: "Bấm nút này để mở cửa sổ thiết lập lịch, thành viên và công việc cho dự án.",
    hint: "Bấm trực tiếp nút đang sáng (hoặc bấm «Tiếp theo» để mở nhanh).",
  },
  {
    id: "setup-calendar",
    workspace: "setup",
    modalStage: "step-1",
    selector: '[data-tour="setup-calendar"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Bước 1/2 · Chọn ngày dự án",
    description: "Đặt Ngày bắt đầu dự án (bấm nhanh nút «Hôm nay») và thêm Hạn chót nếu dự án có mốc kết thúc.",
    hint: "Sau khi chọn ngày bắt đầu, hướng dẫn sẽ tự trượt xuống mục Thành viên.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-members",
    workspace: "setup",
    modalStage: "step-1",
    selector: '[data-tour="setup-members"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Bước 1/2 · Thêm thành viên",
    description: "Nhập tên từng người vào ô bên dưới rồi bấm «+ Thêm». Có thể sửa tên hoặc xóa thành viên chưa được giao việc.",
    hint: "Cần ít nhất 1 thành viên để mở khóa bước Tạo công việc.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-next-step",
    workspace: "setup",
    modalStage: "step-1",
    selector: '[data-tour="setup-next-step"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Sang Bước 2: Tạo công việc",
    description: "Khi đã có ngày bắt đầu hợp lệ và ít nhất 1 thành viên, nút này sẽ sáng lên để chuyển sang màn Tạo công việc.",
    hint: "Bấm «Tiếp theo: Tạo công việc» (hoặc bấm «Tiếp theo» trên thẻ này để xem trước Bước 2).",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
];

const GETTING_STARTED_SHARED_SUFFIX: readonly TourStep[] = [
  {
    id: "planning-tasks",
    workspace: "planning",
    modalStage: "closed",
    selector: '[data-tour="planning-tasks"]',
    title: "Chỉnh tên & phân công trong bảng",
    description: "Bấm trực tiếp vào từng ô để sửa tên việc, thời lượng, công việc tiên quyết và chọn người phụ trách.",
    hint: "Khi mọi việc đã có người phụ trách, bấm «Tiếp theo» để tính lịch.",
  },
  {
    id: "solve-initial",
    workspace: "planning",
    modalStage: "closed",
    selector: '[data-tour="solve-initial"]',
    fallbackSelector: '[data-tour="planning-tasks"]',
    title: "Tính lịch tối ưu bằng CP-SAT",
    description: "Bấm «Tính lịch ban đầu» để bộ giải tự động sắp lịch không trùng người và đúng thứ tự tiên quyết.",
    hint: "Biểu đồ Gantt đề xuất sẽ xuất hiện ngay phía dưới.",
  },
  {
    id: "accept-initial",
    workspace: "planning",
    modalStage: "closed",
    selector: '[data-tour="accept-proposal"]',
    fallbackSelector: '[data-tour="schedule-section"]',
    title: "Xem Gantt & Chấp nhận lịch",
    description: "Bấm vào từng thẻ Gantt để kiểm tra chuỗi phụ thuộc, rồi bấm «Chấp nhận lịch» để chốt mốc tham chiếu.",
    hint: "Chốt xong lịch là bạn sẵn sàng theo dõi ở tab Tiến độ.",
    fallbackHint: "Hãy bấm «Tính lịch ban đầu» ở bước trước để tạo lịch đề xuất rồi chấp nhận.",
  },
];

export const GETTING_STARTED_MANUAL_STEPS: readonly TourStep[] = [
  ...GETTING_STARTED_SHARED_PREFIX,
  {
    id: "setup-mode-switch",
    workspace: "setup",
    modalStage: "step-2",
    branch: "manual",
    selector: '[data-tour="setup-mode-switch"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Chọn cách tạo: Thủ công hoặc AI",
    description: "Bạn đang mở nhánh «Thủ công». Bấm sang «Mô tả cho AI» nếu muốn xem hướng dẫn lập kế hoạch bằng Gemini AI.",
    hint: "Đang theo nhánh Thủ công · Bấm «Tiếp theo» để xem chi tiết 3 nút tạo việc thủ công.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "manual-scaffold-mode",
    workspace: "setup",
    modalStage: "step-2",
    branch: "manual",
    selector: '[data-tour="setup-scaffold-mode"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Thủ công · Chọn kiểu tạo khung",
    description: "Chọn «Theo số lượng» để sinh nhanh 3, 5 hoặc 8 việc trống, hoặc chọn «Dán danh sách» để dán mỗi dòng 1 tên công việc.",
    hint: "Bạn có thể đặt sẵn thời lượng mặc định (ngày) trước khi sinh khung.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "manual-scaffold-create",
    workspace: "setup",
    modalStage: "step-2",
    branch: "manual",
    selector: '[data-tour="setup-scaffold-btn"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Thủ công · Tạo khung & sang Kế hoạch",
    description: "Bấm nút này để tạo ngay hàng loạt công việc nối tiếp và chuyển thẳng sang bảng Kế hoạch điền tên, thời lượng và người làm.",
    hint: "Phù hợp nhất khi bạn muốn dựng nhanh toàn bộ khung dự án trong vài giây.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "manual-single-add",
    workspace: "setup",
    modalStage: "step-2",
    branch: "manual",
    selector: '[data-tour="setup-manual-add"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Thủ công · Thêm từng việc chi tiết",
    description: "Hoặc bấm «+ Thêm thủ công» để mở biểu mẫu nhập đầy đủ tên, danh mục, thời lượng, công việc tiên quyết và người phụ trách cho từng việc một.",
    hint: "Xong phần tạo việc, bấm «Tiếp theo» để sang xem bảng Kế hoạch.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  ...GETTING_STARTED_SHARED_SUFFIX,
];

export const GETTING_STARTED_AI_STEPS: readonly TourStep[] = [
  ...GETTING_STARTED_SHARED_PREFIX,
  {
    id: "setup-mode-switch",
    workspace: "setup",
    modalStage: "step-2",
    branch: "ai",
    selector: '[data-tour="setup-mode-switch"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Chọn cách tạo: Thủ công hoặc AI",
    description: "Bạn đang mở nhánh «Mô tả cho AI». Bấm lại «Thủ công» nếu muốn xem hướng dẫn tạo khung hoặc thêm từng việc.",
    hint: "Đang theo nhánh Mô tả cho AI · Bấm «Tiếp theo» để xem cách viết mô tả và gọi AI.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "ai-description",
    workspace: "setup",
    modalStage: "step-2",
    branch: "ai",
    selector: '[data-tour="setup-ai-input"]',
    fallbackSelector: '[data-tour="setup-ai-pane"]',
    title: "Mô tả cho AI · Nhập yêu cầu dự án",
    description: "Viết 1–3 câu tiếng Việt mô tả mục tiêu, sản phẩm cần làm và các hạng mục chính. Mô tả càng rõ thì AI chia công việc càng sát.",
    hint: "Nếu dự án hiện tại đã có dữ liệu, bấm «Tạo dự án mới» để có thể áp dụng bản nháp AI.",
    fallbackHint: "Đang ở bước làm rõ yêu cầu của AI — hãy trả lời câu hỏi hoặc bấm «Sửa mô tả».",
  },
  {
    id: "ai-generate-btn",
    workspace: "setup",
    modalStage: "step-2",
    branch: "ai",
    selector: '[data-tour="setup-ai-submit"]',
    fallbackSelector: '[data-tour="setup-ai-pane"]',
    title: "Mô tả cho AI · Gọi Gemini lập bản nháp",
    description: "Bấm «AI giúp lập kế hoạch» (hoặc Ctrl+Enter) để Gemini hỏi thêm 1–3 câu làm rõ rồi đề xuất danh sách công việc, thời lượng và thứ tự tiên quyết.",
    hint: "Nếu nút chưa hoạt động, hãy kiểm tra trạng thái «Gemini» trên thanh công cụ để nhập API key.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "ai-finish-flow",
    workspace: "setup",
    modalStage: "step-2",
    branch: "ai",
    selector: '[data-tour="setup-finish-btn"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Mô tả cho AI · Duyệt bản nháp & sang Kế hoạch",
    description: "Sau khi AI tạo xong, bạn sẽ kiểm tra/chỉnh sửa bản nháp rồi bấm «Áp dụng bản nháp» để đưa việc vào dự án — hoặc bấm «Xong · Sang Kế hoạch» bất cứ lúc nào.",
    hint: "Bấm «Tiếp theo» để xem cách phân công và tính lịch ở tab Kế hoạch.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  ...GETTING_STARTED_SHARED_SUFFIX,
];

export const GETTING_STARTED_STEPS = GETTING_STARTED_MANUAL_STEPS;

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

export const TOUR_STEPS = GETTING_STARTED_MANUAL_STEPS;

export function getTourSteps(
  tourId: TourId,
  taskCreateMode: "manual" | "ai" = "manual",
): readonly TourStep[] {
  if (tourId === "recovery") return RECOVERY_TOUR_STEPS;
  return taskCreateMode === "ai" ? GETTING_STARTED_AI_STEPS : GETTING_STARTED_MANUAL_STEPS;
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
        return next.setupStep === 2 ? 4 : 1;
      }
      return null;
    }
    if (currentIndex === 1) {
      if (!prev.hasStartDate && next.hasStartDate) return 2;
      if (prev.setupStep === 1 && next.setupStep === 2) return 4;
      return null;
    }
    if (currentIndex === 2 || currentIndex === 3) {
      return prev.setupStep === 1 && next.setupStep === 2 ? 4 : null;
    }
    if (currentIndex === 4) {
      if (prev.taskCount === 0 && next.taskCount > 0) return 8;
      if (prev.workspace !== "planning" && next.workspace === "planning") return 8;
      return null;
    }
    if (currentIndex >= 5 && currentIndex <= 7) {
      if (prev.taskCount === 0 && next.taskCount > 0) return 8;
      if (prev.workspace !== "planning" && next.workspace === "planning") return 8;
      if (prev.taskCreateMode !== next.taskCreateMode && currentIndex !== 5) return 5;
      return null;
    }
    if (currentIndex === 8 || currentIndex === 9) {
      return !prev.hasPlanningProposal && next.hasPlanningProposal ? 10 : null;
    }
    if (currentIndex === 10) {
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
