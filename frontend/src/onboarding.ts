import { formatDate } from "./calendar.ts";
import type { assessDeadline, Plan } from "./plans";
import type { CompletionDateConflict } from "./progressReport";
import type { StatusDependencyConflict } from "./progressReview";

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
  | "manual-finish-flow"
  | "ai-description"
  | "ai-generate-btn"
  | "ai-finish-flow"
  | "planning-tasks"
  | "solve-initial"
  | "accept-initial"
  | "update-status"
  | "report-date"
  | "report-entries"
  | "confirm-todo"
  | "propose-recovery"
  | "compare-recovery";
export type TourPhase = "hidden" | "welcome" | "active" | "complete" | "complete-without-acceptance";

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
  memberCount: number;
  taskCount: number;
  unassignedCount: number;
  localErrorCount: number;
  setupReady: boolean;
  hasPlanningProposal: boolean;
  hasAccepted: boolean;
  hasProgressStatusChange: boolean;
  statusDependencyConflict: StatusDependencyConflict | undefined;
  completionDateConflict: CompletionDateConflict | undefined;
  lockedTasks: ReadonlySet<string>;
  hasReportDate: boolean;
  hasAllProgressEntries: boolean;
  missingProgressTaskIds: readonly string[];
  needsTodoConfirmation: boolean;
  hasRecoveryProposal: boolean;
  acceptProposalEnabled: boolean;
  proposalDeadline: ReturnType<typeof assessDeadline>;
  proposalPlan: Plan | null;
  acceptedPlan: Plan | null;
}

export interface StepGuardState {
  ready: boolean;
  warning?: string;
  fixStepId?: TourStepId;
  fixTask?: { id: string; field: "status" | "finish" };
  revisePlan?: boolean;
  fixLabel?: string;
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
    hint: "Lưu xong công việc đầu tiên, hướng dẫn sẽ chỉ tới nút «Xong · Sang Kế hoạch».",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "manual-finish-flow",
    workspace: "setup",
    modalStage: "step-2",
    branch: "manual",
    selector: '[data-tour="setup-finish-btn"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Thủ công · Sang tab Kế hoạch",
    description: "Bạn có thể tiếp tục bấm «+ Thêm thủ công» nếu muốn tạo thêm việc, hoặc bấm «Xong · Sang Kế hoạch» khi đã đủ danh sách công việc.",
    hint: "Bấm trực tiếp nút «Xong · Sang Kế hoạch» đang sáng để đóng cửa sổ và sang bảng Kế hoạch.",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại hoặc chuyển sang tab Kế hoạch.",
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
    id: "report-date",
    workspace: "recovery",
    selector: '[data-tour="progress-date"]',
    fallbackSelector: '[data-tour="progress-editor"]',
    title: "Chọn ngày báo cáo tiến độ",
    description: "Đặt «Tiến độ xác nhận đến hết ngày» (có thể bấm nhanh nút «Hôm nay»). Lịch mới sẽ bắt đầu tính từ ngày kế tiếp.",
    hint: "Chọn xong ngày báo cáo, hướng dẫn sẽ trượt xuống bảng nhập chi tiết từng việc.",
  },
  {
    id: "report-entries",
    workspace: "recovery",
    selector: '[data-tour="progress-table"]',
    fallbackSelector: '[data-tour="progress-editor"]',
    title: "Nhập đủ ngày hoàn thành & ngày còn lại",
    description: "Nhập «Ngày hoàn thành thực tế» cho TẤT CẢ việc đã Done (dùng nút «Dùng ngày báo cáo») và «Số ngày còn lại» cho mọi việc đang Doing (dùng nút «Theo kế hoạch» hoặc +/−).",
    hint: "Phải điền đủ hết các việc Done/Doing thì mới tránh báo lỗi khi đề xuất lịch mới.",
  },
  {
    id: "confirm-todo",
    workspace: "recovery",
    selector: '[data-tour="progress-todo-confirm"]',
    fallbackSelector: '[data-tour="progress-actions"]',
    title: "Xác nhận công việc chưa bắt đầu",
    description: "Nếu có khung vàng liệt kê các việc đến ngày dự kiến nhưng vẫn ở «To Do», hãy kiểm tra lại rồi tích ô «Tôi xác nhận các công việc trên chưa bắt đầu».",
    hint: "Tích xác nhận xong, nút «Đề xuất lịch mới» sẽ mở khóa ngay bên dưới.",
    fallbackHint: "Hiện không có việc «To Do» nào cần xác nhận thêm — bấm «Tiếp theo» để sang bước Đề xuất lịch mới.",
  },
  {
    id: "propose-recovery",
    workspace: "recovery",
    selector: '[data-tour="progress-actions"]',
    fallbackSelector: '[data-tour="progress-editor"]',
    title: "Kiểm tra tiến độ & Đề xuất lịch mới",
    description: "Bấm «Kiểm tra tiến độ» nếu chỉ muốn soát lỗi dữ liệu, hoặc bấm «Đề xuất lịch mới» để CP-SAT giữ nguyên các việc đã xong và sắp lại phần còn lại.",
    hint: "Nếu các việc sau bị ảnh hưởng, lịch đề xuất mới sẽ tự dời nối tiếp hợp lệ.",
  },
  {
    id: "compare-recovery",
    workspace: "recovery",
    selector: '[data-tour="recovery-comparison"]',
    title: "So sánh trước/sau & Chấp nhận lịch mới",
    description: "Đối chiếu ngày hoàn thành cũ – mới trên biểu đồ. Bạn có thể bật «Xem lịch mới» để xem Gantt hoặc hỏi «Trợ lý phân tích lịch» về thay đổi.",
    hint: "Bấm «Chấp nhận lịch» để áp dụng lịch mới và hoàn tất hướng dẫn. Nếu cần sửa báo cáo, bấm «Hủy đề xuất».",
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

function indexOfStep(steps: readonly TourStep[], id: TourStepId): number | null {
  const idx = steps.findIndex((step) => step.id === id);
  return idx >= 0 ? idx : null;
}

export function computeAutoAdvance(
  tourId: TourId,
  currentIndex: number,
  prev: TourProgressSignals,
  next: TourProgressSignals,
): number | "complete" | null {
  if (tourId === "getting-started") {
    const prevSteps = getTourSteps("getting-started", prev.taskCreateMode);
    const steps = getTourSteps("getting-started", next.taskCreateMode);
    const current = prevSteps[currentIndex];
    if (!current) return null;

    if (current.id === "open-setup") {
      if (!prev.setupWizardOpen && next.setupWizardOpen) {
        return indexOfStep(steps, next.setupStep === 2 ? "setup-mode-switch" : "setup-calendar");
      }
      return null;
    }
    if (current.id === "setup-calendar") {
      if (!prev.hasStartDate && next.hasStartDate) return indexOfStep(steps, "setup-members");
      if (prev.setupStep === 1 && next.setupStep === 2) return indexOfStep(steps, "setup-mode-switch");
      return null;
    }
    if (current.id === "setup-members" || current.id === "setup-next-step") {
      return prev.setupStep === 1 && next.setupStep === 2 ? indexOfStep(steps, "setup-mode-switch") : null;
    }
    if (
      current.id === "setup-mode-switch" ||
      current.id === "manual-scaffold-mode" ||
      current.id === "manual-scaffold-create" ||
      current.id === "manual-single-add" ||
      current.id === "manual-finish-flow" ||
      current.id === "ai-description" ||
      current.id === "ai-generate-btn" ||
      current.id === "ai-finish-flow"
    ) {
      if (prev.workspace !== "planning" && next.workspace === "planning") {
        return indexOfStep(steps, "planning-tasks");
      }
      if (prev.taskCount === 0 && next.taskCount > 0) {
        if (next.workspace === "planning") return indexOfStep(steps, "planning-tasks");
        return indexOfStep(steps, next.taskCreateMode === "ai" ? "ai-finish-flow" : "manual-finish-flow");
      }
      if (current.branch && prev.taskCreateMode !== next.taskCreateMode) {
        return indexOfStep(steps, next.taskCreateMode === "ai" ? "ai-description" : "manual-scaffold-mode");
      }
      return null;
    }
    if (current.id === "planning-tasks" || current.id === "solve-initial") {
      return !prev.hasPlanningProposal && next.hasPlanningProposal ? indexOfStep(steps, "accept-initial") : null;
    }
    if (current.id === "accept-initial") {
      return (!prev.hasAccepted && next.hasAccepted) || (prev.hasPlanningProposal && !next.hasPlanningProposal && next.hasAccepted)
        ? "complete"
        : null;
    }
    return null;
  }

  if (currentIndex === 0) {
    if (!next.hasAccepted || next.statusDependencyConflict || next.completionDateConflict) return null;
    return next.hasProgressStatusChange &&
      (!prev.hasProgressStatusChange || prev.statusDependencyConflict || prev.completionDateConflict) ? 1 : null;
  }
  if (currentIndex === 1) {
    return !prev.hasReportDate && next.hasReportDate ? 2 : null;
  }
  if (currentIndex === 2) {
    if (next.completionDateConflict) return null;
    if (next.hasAllProgressEntries && (!prev.hasAllProgressEntries || prev.completionDateConflict)) {
      return next.needsTodoConfirmation ? 3 : 4;
    }
    return null;
  }
  if (currentIndex === 3) {
    return prev.needsTodoConfirmation && !next.needsTodoConfirmation ? 4 : null;
  }
  if (currentIndex === 4) {
    return !prev.hasRecoveryProposal && next.hasRecoveryProposal ? 5 : null;
  }
  if (currentIndex === 5) {
    return prev.proposalPlan && !next.proposalPlan &&
      next.acceptedPlan === prev.proposalPlan && next.acceptedPlan !== prev.acceptedPlan
      ? "complete"
      : null;
  }
  return null;
}

function formatTaskIdList(ids: readonly string[]): string {
  if (ids.length <= 3) return ids.join(", ");
  return `${ids.slice(0, 3).join(", ")} (+${ids.length - 3} việc)`;
}

export function evaluateStepGuard(
  tourId: TourId,
  stepId: TourStepId,
  signals: TourProgressSignals,
): StepGuardState {
  if (tourId === "getting-started") {
    if (stepId === "setup-calendar" && !signals.hasStartDate) {
      return {
        ready: false,
        warning: "Chưa xong: hãy đặt Ngày bắt đầu dự án hợp lệ (hoặc bấm «Hôm nay»).",
      };
    }
    if (stepId === "setup-members" && signals.memberCount === 0) {
      return {
        ready: false,
        warning: "Chưa xong: hãy thêm ít nhất 1 thành viên tham gia.",
      };
    }
    if (stepId === "setup-next-step" && !signals.hasBasicsReady) {
      return {
        ready: false,
        warning: !signals.hasStartDate
          ? "Chưa mở khóa Bước 2: còn thiếu Ngày bắt đầu dự án hợp lệ."
          : "Chưa mở khóa Bước 2: cần thêm ít nhất 1 thành viên.",
        fixStepId: !signals.hasStartDate ? "setup-calendar" : "setup-members",
        fixLabel: !signals.hasStartDate ? "Quay lại chọn ngày" : "Quay lại thêm thành viên",
      };
    }
    if ((stepId === "manual-finish-flow" || stepId === "ai-finish-flow") && signals.taskCount === 0) {
      return {
        ready: false,
        warning: "Dự án chưa có công việc nào — hãy tạo ít nhất 1 việc trước khi sang Kế hoạch.",
      };
    }
    if (stepId === "planning-tasks") {
      if (signals.taskCount === 0) {
        return {
          ready: false,
          warning: "Chưa có công việc nào trong bảng.",
          fixStepId: "open-setup",
          fixLabel: "Quay lại tạo việc",
        };
      }
      if (signals.unassignedCount > 0) {
        return {
          ready: false,
          warning: `Chưa xong: còn ${signals.unassignedCount} việc chưa chọn người phụ trách.`,
        };
      }
    }
    if (stepId === "solve-initial") {
      if (!signals.hasStartDate) {
        return {
          ready: false,
          warning: "Chưa thể tính lịch: còn thiếu Ngày bắt đầu dự án.",
          fixStepId: "setup-calendar",
          fixLabel: "Quay lại chọn ngày",
        };
      }
      if (signals.memberCount === 0) {
        return {
          ready: false,
          warning: "Chưa thể tính lịch: cần thêm ít nhất 1 thành viên.",
          fixStepId: "setup-members",
          fixLabel: "Quay lại thêm thành viên",
        };
      }
      if (signals.taskCount === 0) {
        return {
          ready: false,
          warning: "Chưa thể tính lịch: chưa có công việc nào.",
          fixStepId: "open-setup",
          fixLabel: "Quay lại tạo việc",
        };
      }
      if (signals.unassignedCount > 0) {
        return {
          ready: false,
          warning: `Chưa thể tính lịch: còn ${signals.unassignedCount} việc chưa phân công.`,
          fixStepId: "planning-tasks",
          fixLabel: "Quay lại phân công",
        };
      }
      if (signals.localErrorCount > 0) {
        return {
          ready: false,
          warning: `Chưa thể tính lịch: còn ${signals.localErrorCount} lỗi dữ liệu cần sửa ở bảng phía trên.`,
          fixStepId: "planning-tasks",
          fixLabel: "Quay lại kiểm tra bảng",
        };
      }
    }
    if (stepId === "accept-initial" && !signals.hasPlanningProposal && !signals.hasAccepted) {
      return {
        ready: false,
        warning: "Chưa có lịch đề xuất để chấp nhận.",
        fixStepId: "solve-initial",
        fixLabel: "Quay lại Tính lịch",
      };
    }
    return { ready: true };
  }

  if (stepId === "update-status" && !signals.hasAccepted) {
    return {
      ready: false,
      warning: "Cần chấp nhận lịch ban đầu ở tab Kế hoạch trước khi báo cáo tiến độ.",
    };
  }
  const checksProgress = stepId === "update-status" || stepId === "propose-recovery";
  if (checksProgress && signals.statusDependencyConflict) {
    const { task, dependencies } = signals.statusDependencyConflict;
    const details = dependencies.slice(0, 3).map(({ id, task: dependency }) =>
      dependency ? `${id} – ${dependency.name} (${dependency.status ?? "To Do"})` : `${id} (không tồn tại)`,
    ).join(", ");
    const more = dependencies.length > 3 ? ` (+${dependencies.length - 3} việc)` : "";
    return {
      ready: false,
      warning: `${task.id} – ${task.name} đang ở ${task.status}, nhưng công việc tiên quyết chưa xong: ${details}${more}.`,
      fixTask: { id: task.id, field: "status" },
      fixLabel: `Đến thẻ ${task.id}`,
    };
  }
  if ((checksProgress || stepId === "report-entries") && signals.completionDateConflict) {
    const { task, finish, referenceDate, reason } = signals.completionDateConflict;
    const date = formatDate(referenceDate);
    const requirement = reason === "dependency"
      ? `phải sau ngày hoàn thành của ${signals.completionDateConflict.dependency.id} – ${signals.completionDateConflict.dependency.name} (${date})`
      : reason === "before-start"
        ? `phải từ ngày bắt đầu dự án (${date}) trở đi`
        : `không được sau ngày báo cáo (${date})`;
    const warning = `Ngày hoàn thành của ${task.id} – ${task.name} (${formatDate(finish)}) ${requirement}.`;
    if (!signals.lockedTasks.has(task.id)) {
      return { ready: false, warning, fixTask: { id: task.id, field: "finish" }, fixLabel: `Đến ngày hoàn thành của ${task.id}` };
    }
    if (reason === "after-report") {
      return { ready: false, warning, fixStepId: "report-date", fixLabel: "Đến ngày báo cáo" };
    }
    return { ready: false, warning };
  }
  if (stepId === "report-date" && !signals.hasReportDate) {
    return {
      ready: false,
      warning: "Chưa xong: hãy chọn ngày báo cáo hợp lệ (hoặc bấm «Hôm nay»).",
    };
  }
  if (stepId === "report-entries" && signals.missingProgressTaskIds.length > 0) {
    return {
      ready: false,
      warning: `Chưa xong: còn thiếu/sai dữ liệu ở ${formatTaskIdList(signals.missingProgressTaskIds)}.`,
    };
  }
  if (stepId === "confirm-todo" && signals.needsTodoConfirmation) {
    return {
      ready: false,
      warning: "Chưa xong: hãy tích ô «Tôi xác nhận các công việc trên chưa bắt đầu».",
    };
  }
  if (stepId === "propose-recovery") {
    if (!signals.hasReportDate) {
      return {
        ready: false,
        warning: "Chưa thể đề xuất lịch mới: chưa chọn ngày báo cáo.",
        fixStepId: "report-date",
        fixLabel: "Quay lại chọn ngày",
      };
    }
    if (signals.missingProgressTaskIds.length > 0) {
      return {
        ready: false,
        warning: `Chưa thể đề xuất lịch mới: còn thiếu dữ liệu ở ${formatTaskIdList(signals.missingProgressTaskIds)}.`,
        fixStepId: "report-entries",
        fixLabel: "Quay lại nhập đủ",
      };
    }
    if (signals.needsTodoConfirmation) {
      return {
        ready: false,
        warning: "Chưa thể đề xuất lịch mới: cần tích ô xác nhận công việc To Do trước.",
        fixStepId: "confirm-todo",
        fixLabel: "Quay lại xác nhận",
      };
    }
  }
  if (stepId === "compare-recovery") {
    if (!signals.hasRecoveryProposal) {
      return {
        ready: false,
        warning: "Chưa có lịch đề xuất mới để so sánh.",
        fixStepId: "propose-recovery",
        fixLabel: "Quay lại Đề xuất lịch",
      };
    }
    if (!signals.acceptProposalEnabled) {
      const deadline = signals.proposalDeadline;
      if (deadline && deadline.daysLate > 0) {
        return {
          ready: false,
          warning: `Lịch đề xuất hoàn thành ngày ${formatDate(deadline.finalDate)}, trễ ${deadline.daysLate} ngày so với hạn chót ${formatDate(deadline.deadline)}.`,
          revisePlan: true,
          fixLabel: "Điều chỉnh kế hoạch",
        };
      }
      return { ready: false, warning: "Chưa thể chấp nhận lịch đề xuất hiện tại. Kiểm tra trạng thái đề xuất để biết thêm chi tiết." };
    }
  }
  return { ready: true };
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
