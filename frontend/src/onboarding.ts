import { formatDate } from "./calendar.ts";
import type { assessDeadline, Plan } from "./plans";
import type { CompletionDateConflict } from "./progressReport";
import type { StatusDependencyConflict } from "./progressReview";

export type TourId = "setup" | "planning" | "recovery";
export type TourStepId =
  | "setup-start"
  | "setup-basics"
  | "setup-tasks"
  | "planning-tasks"
  | "solve-initial"
  | "accept-initial"
  | "update-status"
  | "report-progress"
  | "compare-recovery";
export type TourPhase = "hidden" | "welcome" | "active" | "complete" | "complete-without-acceptance";

export interface TourPathOption {
  label: string;
  detail: string;
  primary?: boolean;
  selector?: string;
  fallbackSelector?: string;
}

export interface TourStep {
  id: TourStepId;
  workspace: "setup" | "planning" | "recovery";
  modalStage?: "closed" | "step-1" | "step-2";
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
  taskCreateMode?: "manual" | "ai";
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
  side: "bottom" | "top" | "left" | "right" | "center";
  arrowLeft: number | null;
  arrowTop?: number | null;
}

export const SETUP_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "setup-start",
    workspace: "setup",
    modalStage: "closed",
    selector: '[data-tour="open-setup-modal"]',
    fallbackSelector: '[data-tour="setup-hub"]',
    title: "Chọn điểm bắt đầu dự án",
    description: "Bạn có thể bắt đầu ngay theo 1 trong 3 cách tại màn hình này:",
    paths: [
      {
        label: "Thiết lập dự án mới",
        detail: "Bấm «Thiết lập dự án» để mở cửa sổ 2 bước đặt ngày, thêm thành viên và tạo việc.",
        primary: true,
        selector: '[data-tour="open-setup-modal"]',
      },
      {
        label: "Mở dự án mẫu",
        detail: "Mở «Kịch bản & mẫu chạy thử» bên dưới để nạp nhanh dự án mẫu.",
        selector: '[data-tour="setup-presets"]',
      },
      {
        label: "Nhập / Xuất JSON",
        detail: "Mở lại tệp dự án đã lưu trước đó hoặc sao lưu bản hiện tại.",
        selector: '[data-tour="setup-json"]',
      },
    ],
    hint: "Bấm «Thiết lập dự án» (hoặc bấm «Tiếp theo» để mở nhanh cửa sổ thiết lập).",
  },
  {
    id: "setup-basics",
    workspace: "setup",
    modalStage: "step-1",
    selector: '[data-tour="setup-step-1"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Đặt ngày dự án & thêm thành viên",
    description:
      "Đặt Ngày bắt đầu dự án (có nút «Hôm nay»), thêm Hạn chót nếu cần, và thêm ít nhất 1 thành viên ngay trong Bước 1/2.",
    hint: "Xong cả ngày bắt đầu và thành viên, bấm «Tiếp theo: Tạo công việc» (hoặc «Tiếp theo» trên thẻ này).",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
  {
    id: "setup-tasks",
    workspace: "setup",
    modalStage: "step-2",
    selector: '[data-tour="setup-step-2"]',
    fallbackSelector: '[data-tour="open-setup-modal"]',
    title: "Tạo danh sách công việc",
    description: "Chọn 1 trong 3 cách tạo công việc ngay tại Bước 2/2 (không cần tách nhánh):",
    paths: [
      {
        label: "Tạo khung nhanh (Thủ công)",
        detail: "Chọn «Theo số lượng» hoặc «Dán danh sách» để sinh hàng loạt việc và sang thẳng Kế hoạch.",
        primary: true,
        selector: '[data-tour="setup-scaffold-mode"]',
        fallbackSelector: '[data-tour="setup-mode-switch"]',
      },
      {
        label: "Thêm từng việc (Thủ công)",
        detail: "Bấm «+ Thêm thủ công» để nhập đầy đủ tên, thời lượng, tiên quyết và người phụ trách.",
        selector: '[data-tour="setup-manual-add"]',
        fallbackSelector: '[data-tour="setup-mode-switch"]',
      },
      {
        label: "Mô tả cho AI (Gemini)",
        detail: "Chuyển sang tab «Mô tả cho AI», viết 1–3 câu để Gemini gợi ý danh sách việc & phụ thuộc.",
        selector: '[data-tour="setup-ai-tab"]',
        fallbackSelector: '[data-tour="setup-mode-switch"]',
      },
    ],
    hint: "Tạo xong ít nhất 1 việc rồi bấm «Xong · Sang Kế hoạch» (hoặc «Hoàn tất» để đóng hướng dẫn).",
    fallbackHint: "Cửa sổ thiết lập đang đóng — bấm «Thiết lập dự án» để mở lại.",
  },
];

export const PLANNING_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "planning-tasks",
    workspace: "planning",
    selector: '[data-tour="planning-tasks"]',
    title: "Rà soát bảng công việc & phân công",
    description: "Cập nhật kế hoạch nhanh ngay tại tab này theo 2 cách:",
    paths: [
      {
        label: "Sửa trực tiếp trên bảng",
        detail: "Bấm từng ô để đổi tên, số ngày, việc tiên quyết và chọn Người phụ trách.",
        primary: true,
        selector: '[data-tour="planning-tasks"]',
      },
      {
        label: "Thêm việc hoặc đổi ngày dự án",
        detail: "Dùng «+ Thêm công việc» ở góc trên hoặc chỉnh Ngày bắt đầu / Hạn chót ngay khung Lập lịch.",
        selector: '[data-tour="planning-add-task"]',
      },
    ],
    hint: "Đảm bảo mọi công việc đều đã có người phụ trách rồi bấm «Tiếp theo».",
  },
  {
    id: "solve-initial",
    workspace: "planning",
    selector: '[data-tour="solve-initial"]',
    fallbackSelector: '[data-tour="planning-tasks"]',
    title: "Kiểm tra & Tính lịch tối ưu CP-SAT",
    description: "Chọn 1 trong 2 nút trong khung Lập lịch:",
    paths: [
      {
        label: "Tính lịch ban đầu / Lập lịch lại",
        detail: "Kiểm tra và chạy CP-SAT xếp lịch ngắn nhất, không trùng người và đúng thứ tự tiên quyết.",
        primary: true,
        selector: '[data-tour="solve-initial"]',
      },
      {
        label: "Kiểm tra",
        detail: "Chỉ rà soát lỗi ràng buộc (vòng lặp, thiếu người) mà chưa tính lịch.",
        selector: '[data-tour="validate-initial"]',
      },
    ],
    hint: "Biểu đồ Gantt đề xuất sẽ hiện ngay phía dưới sau khi tính xong.",
  },
  {
    id: "accept-initial",
    workspace: "planning",
    selector: '[data-tour="accept-proposal"]',
    fallbackSelector: '[data-tour="schedule-section"]',
    title: "Xem biểu đồ Gantt & Chấp nhận lịch",
    description: "Kiểm tra lịch đề xuất trước khi chốt làm mốc theo dõi:",
    paths: [
      {
        label: "Soi Gantt & giải thích lịch",
        detail: "Bấm vào thẻ Gantt để xem chuỗi phụ thuộc, đổi góc nhìn (việc / thành viên) hoặc mở Trợ lý phân tích lịch.",
        selector: '[data-tour="schedule-section"]',
      },
      {
        label: "Chấp nhận lịch",
        detail: "Chốt mốc tham chiếu để mở khóa tab Tiến độ (hoặc «Hủy đề xuất» để chỉnh lại bảng).",
        primary: true,
        selector: '[data-tour="accept-proposal"]',
        fallbackSelector: '[data-tour="schedule-section"]',
      },
    ],
    hint: "Chấp nhận lịch xong là bạn sẵn sàng theo dõi thực tế ở tab Tiến độ.",
    fallbackHint: "Hãy bấm «Tính lịch ban đầu» ở bước trước để tạo lịch đề xuất rồi chấp nhận.",
  },
];

export const RECOVERY_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "update-status",
    workspace: "recovery",
    selector: '[data-tour="recovery-kanban"]',
    title: "Cập nhật trạng thái thực tế",
    description: "Cập nhật các việc đang làm hoặc đã xong theo 1 trong 2 cách (đồng bộ nhau):",
    paths: [
      {
        label: "Kéo thả trên Bảng Kanban",
        detail: "Kéo thẻ sang Doing / Done (hoặc chọn «Di chuyển») và lọc nhanh theo Sẵn sàng / Đang chờ / Quá hạn.",
        primary: true,
        selector: '[data-tour="recovery-kanban"]',
      },
      {
        label: "Đổi trực tiếp trong bảng báo cáo",
        detail: "Chuyển cột Trạng thái ngay ở bảng Báo cáo tiến độ phía dưới.",
        selector: '[data-tour="progress-table"]',
        fallbackSelector: '[data-tour="progress-editor"]',
      },
    ],
    hint: "Việc sau chỉ sang Doing/Done khi các việc tiên quyết của nó đã Done.",
  },
  {
    id: "report-progress",
    workspace: "recovery",
    selector: '[data-tour="progress-editor"]',
    title: "Điền báo cáo tiến độ & Đề xuất lịch mới",
    description: "Hoàn tất báo cáo tại khung này rồi kiểm tra hoặc lập lại lịch:",
    paths: [
      {
        label: "Ngày báo cáo & chi tiết từng việc",
        detail:
          "Chọn ngày báo cáo («Hôm nay»), nhập ngày hoàn thành (việc Done), ngày còn lại (việc Doing) và tích xác nhận việc To Do nếu khung vàng hiện lên.",
        primary: true,
        selector: '[data-tour="progress-date"]',
        fallbackSelector: '[data-tour="progress-editor"]',
      },
      {
        label: "Kiểm tra hoặc Đề xuất lịch mới",
        detail: "Bấm «Kiểm tra tiến độ» để soát lỗi dữ liệu, hoặc «Đề xuất lịch mới» để CP-SAT sắp lại phần việc còn lại.",
        selector: '[data-tour="progress-actions"]',
        fallbackSelector: '[data-tour="progress-editor"]',
      },
    ],
    hint: "Lịch mới sẽ giữ nguyên việc đã Done và tính lại từ ngày sau ngày báo cáo.",
  },
  {
    id: "compare-recovery",
    workspace: "recovery",
    selector: '[data-tour="recovery-comparison"]',
    title: "So sánh trước/sau & Chấp nhận lịch",
    description: "Đối chiếu tác động của tiến độ thực tế lên hạn chót trước khi áp dụng:",
    paths: [
      {
        label: "Soi biểu đồ & hỏi Trợ lý",
        detail: "Bật «Xem lịch mới» để xem Gantt hoặc mở «Trợ lý phân tích lịch» để xem tóm tắt nguyên nhân thay đổi.",
        selector: '[data-tour="recovery-comparison"]',
      },
      {
        label: "Chấp nhận hoặc Hủy đề xuất",
        detail: "Bấm «Chấp nhận lịch» để áp dụng mốc mới, hoặc «Hủy đề xuất» để sửa lại báo cáo.",
        primary: true,
        selector: '[data-tour="proposal-actions"]',
        fallbackSelector: '[data-tour="recovery-comparison"]',
      },
    ],
    hint: "Bấm «Tiếp tục» để chuyển tới nút Chấp nhận lịch, hoặc «Hủy đề xuất» để điều chỉnh báo cáo.",
  },
];

export const TOUR_STEPS = SETUP_TOUR_STEPS;

export function getTourSteps(tourId: TourId): readonly TourStep[] {
  if (tourId === "planning") return PLANNING_TOUR_STEPS;
  if (tourId === "recovery") return RECOVERY_TOUR_STEPS;
  return SETUP_TOUR_STEPS;
}

export function computeAutoAdvance(
  tourId: TourId,
  currentIndex: number,
  prev: TourProgressSignals,
  next: TourProgressSignals,
): number | "complete" | null {
  if (tourId === "setup") {
    if (currentIndex === 0) {
      if (!prev.setupWizardOpen && next.setupWizardOpen) {
        return next.setupStep === 2 ? 2 : 1;
      }
      return null;
    }
    if (currentIndex === 1) {
      return prev.setupStep === 1 && next.setupStep === 2 ? 2 : null;
    }
    if (currentIndex === 2) {
      return prev.workspace !== "planning" && next.workspace === "planning" ? "complete" : null;
    }
    return null;
  }

  if (tourId === "planning") {
    if (currentIndex === 0 || currentIndex === 1) {
      return !prev.hasPlanningProposal && next.hasPlanningProposal ? 2 : null;
    }
    if (currentIndex === 2) {
      return (!prev.hasAccepted && next.hasAccepted) ||
        (prev.hasPlanningProposal && !next.hasPlanningProposal && next.hasAccepted)
        ? "complete"
        : null;
    }
    return null;
  }

  if (currentIndex === 0) {
    if (!next.hasAccepted || next.statusDependencyConflict || next.completionDateConflict) return null;
    return next.hasProgressStatusChange &&
      (!prev.hasProgressStatusChange || prev.statusDependencyConflict || prev.completionDateConflict)
      ? 1
      : null;
  }
  if (currentIndex === 1) {
    return !prev.hasRecoveryProposal && next.hasRecoveryProposal ? 2 : null;
  }
  if (currentIndex === 2) {
    return prev.proposalPlan &&
      !next.proposalPlan &&
      next.acceptedPlan === prev.proposalPlan &&
      next.acceptedPlan !== prev.acceptedPlan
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
  if (tourId === "setup") {
    if (stepId === "setup-basics") {
      if (!signals.hasStartDate) {
        return {
          ready: false,
          warning: "Chưa xong: hãy đặt Ngày bắt đầu dự án hợp lệ (hoặc bấm «Hôm nay»).",
        };
      }
      if (signals.memberCount === 0) {
        return {
          ready: false,
          warning: "Chưa xong: hãy thêm ít nhất 1 thành viên tham gia.",
        };
      }
    }
    if (stepId === "setup-tasks") {
      if (!signals.hasBasicsReady) {
        return {
          ready: false,
          warning: !signals.hasStartDate
            ? "Chưa mở khóa Bước 2: còn thiếu Ngày bắt đầu dự án hợp lệ."
            : "Chưa mở khóa Bước 2: cần thêm ít nhất 1 thành viên.",
          fixStepId: "setup-basics",
          fixLabel: "Quay lại Bước 1/2",
        };
      }
      if (signals.taskCount === 0) {
        return {
          ready: false,
          warning: "Dự án chưa có công việc nào — hãy tạo ít nhất 1 việc trước khi sang Kế hoạch.",
        };
      }
    }
    return { ready: true };
  }

  if (tourId === "planning") {
    if (stepId === "planning-tasks") {
      if (signals.taskCount === 0) {
        return {
          ready: false,
          warning: "Chưa có công việc nào trong bảng — hãy thêm việc hoặc quay lại Thiết lập.",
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
          warning: "Chưa thể tính lịch: còn thiếu Ngày bắt đầu dự án ở khung Lập lịch.",
        };
      }
      if (signals.memberCount === 0) {
        return {
          ready: false,
          warning: "Chưa thể tính lịch: cần thêm ít nhất 1 thành viên ở tab Thiết lập.",
        };
      }
      if (signals.taskCount === 0) {
        return {
          ready: false,
          warning: "Chưa thể tính lịch: chưa có công việc nào.",
          fixStepId: "planning-tasks",
          fixLabel: "Quay lại bảng công việc",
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
  const checksProgress = stepId === "update-status" || stepId === "report-progress";
  if (checksProgress && signals.statusDependencyConflict) {
    const { task, dependencies } = signals.statusDependencyConflict;
    const details = dependencies
      .slice(0, 3)
      .map(({ id, task: dependency }) =>
        dependency ? `${id} – ${dependency.name} (${dependency.status ?? "To Do"})` : `${id} (không tồn tại)`,
      )
      .join(", ");
    const more = dependencies.length > 3 ? ` (+${dependencies.length - 3} việc)` : "";
    return {
      ready: false,
      warning: `${task.id} – ${task.name} đang ở ${task.status}, nhưng công việc tiên quyết chưa xong: ${details}${more}.`,
      fixTask: { id: task.id, field: "status" },
      fixLabel: `Đến thẻ ${task.id}`,
    };
  }
  if (checksProgress && signals.completionDateConflict) {
    const { task, finish, referenceDate, reason } = signals.completionDateConflict;
    const date = formatDate(referenceDate);
    const requirement =
      reason === "dependency"
        ? `phải sau ngày hoàn thành của ${signals.completionDateConflict.dependency.id} – ${signals.completionDateConflict.dependency.name} (${date})`
        : reason === "before-start"
          ? `phải từ ngày bắt đầu dự án (${date}) trở đi`
          : `không được sau ngày báo cáo (${date})`;
    const warning = `Ngày hoàn thành của ${task.id} – ${task.name} (${formatDate(finish)}) ${requirement}.`;
    if (!signals.lockedTasks.has(task.id)) {
      return {
        ready: false,
        warning,
        fixTask: { id: task.id, field: "finish" },
        fixLabel: `Đến ngày hoàn thành của ${task.id}`,
      };
    }
    if (reason === "after-report") {
      return { ready: false, warning, fixStepId: "report-progress", fixLabel: "Đến ngày báo cáo" };
    }
    return { ready: false, warning };
  }
  if (stepId === "report-progress") {
    if (!signals.hasReportDate) {
      return {
        ready: false,
        warning: "Chưa xong: hãy chọn ngày báo cáo hợp lệ (hoặc bấm «Hôm nay»).",
      };
    }
    if (signals.missingProgressTaskIds.length > 0) {
      return {
        ready: false,
        warning: `Chưa xong: còn thiếu/sai dữ liệu ở ${formatTaskIdList(signals.missingProgressTaskIds)}.`,
      };
    }
    if (signals.needsTodoConfirmation) {
      return {
        ready: false,
        warning: "Chưa xong: hãy tích ô «Tôi xác nhận các công việc trên chưa bắt đầu».",
      };
    }
  }
  if (stepId === "compare-recovery") {
    if (!signals.hasRecoveryProposal) {
      return {
        ready: false,
        warning: "Chưa có lịch đề xuất mới để so sánh.",
        fixStepId: "report-progress",
        fixLabel: "Quay lại Báo cáo tiến độ",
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
      return {
        ready: false,
        warning: "Chưa thể chấp nhận lịch đề xuất hiện tại. Kiểm tra trạng thái đề xuất để biết thêm chi tiết.",
      };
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

function overlapArea(a: RectBox, b: RectBox): number {
  const x = Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));
  return x * y;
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
      arrowTop: null,
    };
  }
  const spaceBelow = viewport.height - margin - (spotlight.top + spotlight.height + gap);
  const spaceAbove = spotlight.top - gap - margin;
  const spaceRight = viewport.width - margin - (spotlight.left + spotlight.width + gap);
  const spaceLeft = spotlight.left - gap - margin;

  const maxTop = Math.max(margin, viewport.height - popoverSize.height - margin);
  const maxLeft = Math.max(margin, viewport.width - popoverSize.width - margin);
  const centerX = spotlight.left + spotlight.width / 2;
  const centerY = spotlight.top + spotlight.height / 2;
  const centeredLeft = Math.round(clamp(centerX - popoverSize.width / 2, margin, maxLeft));
  const centeredTop = Math.round(clamp(centerY - popoverSize.height / 2, margin, maxTop));

  const arrowMinX = 20;
  const arrowMaxX = Math.max(arrowMinX, popoverSize.width - 20);
  const arrowMinY = 20;
  const arrowMaxY = Math.max(arrowMinY, popoverSize.height - 20);

  if (spaceBelow >= popoverSize.height) {
    const top = Math.round(clamp(spotlight.top + spotlight.height + gap, margin, maxTop));
    return {
      top,
      left: centeredLeft,
      side: "bottom",
      arrowLeft: Math.round(clamp(centerX - centeredLeft, arrowMinX, arrowMaxX)),
      arrowTop: null,
    };
  }
  if (spaceAbove >= popoverSize.height) {
    const top = Math.round(clamp(spotlight.top - gap - popoverSize.height, margin, maxTop));
    return {
      top,
      left: centeredLeft,
      side: "top",
      arrowLeft: Math.round(clamp(centerX - centeredLeft, arrowMinX, arrowMaxX)),
      arrowTop: null,
    };
  }
  if (spaceRight >= popoverSize.width) {
    const left = Math.round(clamp(spotlight.left + spotlight.width + gap, margin, maxLeft));
    return {
      top: centeredTop,
      left,
      side: "right",
      arrowLeft: null,
      arrowTop: Math.round(clamp(centerY - centeredTop, arrowMinY, arrowMaxY)),
    };
  }
  if (spaceLeft >= popoverSize.width) {
    const left = Math.round(clamp(spotlight.left - gap - popoverSize.width, margin, maxLeft));
    return {
      top: centeredTop,
      left,
      side: "left",
      arrowLeft: null,
      arrowTop: Math.round(clamp(centerY - centeredTop, arrowMinY, arrowMaxY)),
    };
  }

  const candidates: Array<{ side: "bottom" | "top" | "left" | "right"; left: number; top: number }> = [
    { side: "right", left: maxLeft, top: centeredTop },
    { side: "right", left: maxLeft, top: margin },
    { side: "right", left: maxLeft, top: maxTop },
    { side: "left", left: margin, top: centeredTop },
    { side: "left", left: margin, top: margin },
    { side: "bottom", left: centeredLeft, top: maxTop },
    { side: "top", left: centeredLeft, top: margin },
  ];

  let best = candidates[0];
  let bestOverlap = Infinity;
  for (const candidate of candidates) {
    const area = overlapArea(
      { top: candidate.top, left: candidate.left, width: popoverSize.width, height: popoverSize.height },
      spotlight,
    );
    if (area < bestOverlap) {
      bestOverlap = area;
      best = candidate;
    }
  }

  return {
    top: best.top,
    left: best.left,
    side: best.side,
    arrowLeft: null,
    arrowTop: null,
  };
}

export interface ScrollRevealInput {
  target: RectBox;
  container: { top: number; bottom: number };
  popover?: RectBox | null;
  padding?: number;
}

export function computeRevealScrollDelta({
  target,
  container,
  popover = null,
  padding = 12,
}: ScrollRevealInput): number {
  const safeTop = container.top + padding;
  const safeBottom = container.bottom - padding;
  const safeHeight = safeBottom - safeTop;
  if (safeHeight <= 0) return 0;

  let bandTop = safeTop;
  let bandBottom = safeBottom;

  if (popover) {
    const horizOverlap =
      Math.min(target.left + target.width, popover.left + popover.width) -
      Math.max(target.left, popover.left);
    if (horizOverlap > 16) {
      const aboveTop = safeTop;
      const aboveBottom = Math.min(safeBottom, popover.top - padding);
      const spaceAbove = Math.max(0, aboveBottom - aboveTop);

      const belowTop = Math.max(safeTop, popover.top + popover.height + padding);
      const belowBottom = safeBottom;
      const spaceBelow = Math.max(0, belowBottom - belowTop);

      if (spaceAbove >= target.height && spaceBelow >= target.height) {
        const targetCenter = target.top + target.height / 2;
        const aboveMid = (aboveTop + aboveBottom) / 2;
        const belowMid = (belowTop + belowBottom) / 2;
        if (Math.abs(targetCenter - aboveMid) <= Math.abs(targetCenter - belowMid)) {
          bandTop = aboveTop;
          bandBottom = aboveBottom;
        } else {
          bandTop = belowTop;
          bandBottom = belowBottom;
        }
      } else if (spaceBelow >= target.height) {
        bandTop = belowTop;
        bandBottom = belowBottom;
      } else if (spaceAbove >= target.height) {
        bandTop = aboveTop;
        bandBottom = aboveBottom;
      } else if (Math.max(spaceAbove, spaceBelow) >= Math.min(target.height, 88)) {
        if (spaceBelow >= spaceAbove) {
          bandTop = belowTop;
          bandBottom = belowBottom;
        } else {
          bandTop = aboveTop;
          bandBottom = aboveBottom;
        }
      }
    }
  }

  const bandHeight = bandBottom - bandTop;
  if (bandHeight <= 0) return 0;

  if (target.height <= bandHeight) {
    if (target.top >= bandTop && target.top + target.height <= bandBottom) {
      return 0;
    }
    const desiredTop = bandTop + (bandHeight - target.height) / 2;
    return Math.round(target.top - desiredTop);
  }

  const fillsBand = target.top <= bandTop + 16 && target.top + target.height >= bandBottom - 16;
  const startsNearTop = target.top >= bandTop && target.top <= bandTop + Math.min(80, bandHeight * 0.25);
  if (fillsBand || startsNearTop) {
    return 0;
  }
  return Math.round(target.top - bandTop);
}
