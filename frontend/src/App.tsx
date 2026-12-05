import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type ChangeEvent, type ComponentType, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  AlertTriangle, ArrowDown, ArrowRight, CalendarDays, Check, ChevronDown, ChevronUp,
  Download, ExternalLink, Eye, EyeOff, Flag, Info, KeyRound, ListChecks, LoaderCircle, Lock, Moon,
  PanelLeftClose, PanelLeftOpen, Pencil, Play, Plus, RefreshCw, Settings, ShieldCheck, Sun, Upload, Users, X,
} from "lucide-react";
import {
  CalendarSectionIcon, CompassTourIcon, GanttSectionIcon, HelpSectionIcon, KanbanSectionIcon,
  MembersSectionIcon, NewProjectIcon, PlanningTabIcon, ProgressTabIcon, QuickStartIcon, SetupHubIcon,
  SetupTabIcon, TasksSectionIcon,
} from "./PastelIcons";
import { ApplicationGuide, HelpButton, type HelpApi } from "./ApplicationGuide";
import { BYOK_MODEL_PRESETS, DEFAULT_BYOK_MODEL, normalizeModelId, verifyByokKey, type ByokConfig } from "./byokGemini";
import { formatDate, isCalendarDate, parseDateInput } from "./calendar";
import { DateField } from "./DateField";
import { DeadlineWarning } from "./DeadlineWarning";
import { readyDemoPresets, type ReadyDemoPreset } from "./demoPresets";
import { DraftEditor } from "./DraftEditor";
import { OnboardingTour } from "./OnboardingTour";
import { getTourSteps, type TourId, type TourPhase } from "./onboarding";
import { PlanComparison } from "./PlanComparison";
import { PlanningInput, usePlanningAssistant } from "./PlanningAssistant";
import { mergeConfirmedMembers, planningApplyBlock } from "./planning";
import { assessDeadline, canAcceptProposal, comparisonPair, hasSolution, initialPlans, planReducer, type PlanState } from "./plans";
import { ProgressEditor } from "./ProgressEditor";
import { collectTaskProgress, findCompletionDateConflict, hasProgressReportEdits, matchesReportedStatuses, parseRemainingDuration, progressFromPlan } from "./progressReport";
import { hasUnscheduledStatusChanges, statusDependencyConflicts, todoTasksDueForReview } from "./progressReview";
import {
  clearStoredWorkspace, exportFileName, loadOnboardingSeen, loadQuickStartCollapsed, loadRecoveryOnboardingSeen,
  loadSidebarCollapsed, loadStoredTheme, loadStoredWorkspace, parseWorkspaceJson, saveOnboardingSeen,
  saveQuickStartCollapsed, saveRecoveryOnboardingSeen, saveSidebarCollapsed, saveStoredTheme, saveStoredWorkspace,
  serializeWorkspace, type ThemeMode,
} from "./projectStorage";
import { buildScaffoldTasks, MAX_SCAFFOLD_TASKS, parseScaffoldCount, parseScaffoldDuration, parseScaffoldLines } from "./projectScaffold";
import { RecoveryAssistant } from "./RecoveryAssistant";
import { acceptedRecoveryContext, recoveryContext } from "./recoveryContext";
import { durationDeadlineWarnings, memberColorIndex } from "./scheduleView";
import { prepareScheduleResult } from "./schedulingFeedback";
import { Kanban, Members, TaskDialog, TaskTable, taskCategory } from "./ProjectEditor";
import { Schedule } from "./Schedule";
import type { AiStatus, PresetsMap, ProgressSnapshot, ProjectCalendar, RescheduleRequest, RescheduleResult, SchedulingIR, SolveRequest, SolveResponse, Task, ValidateResponse, Workspace } from "./types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const VALID_WORKSPACES = new Set<Workspace>(["setup", "planning", "recovery"]);

function projectInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "DA";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0].slice(0, 1) + words[1].slice(0, 1)).toUpperCase();
}

function memberInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return (words[0].slice(0, 1) + words[words.length - 1].slice(0, 1)).toUpperCase();
}

function readWorkspaceFromUrl(): Workspace {
  try {
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab && VALID_WORKSPACES.has(tab as Workspace) ? (tab as Workspace) : "setup";
  } catch {
    return "setup";
  }
}

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.classList.toggle("dark", mode === "dark");
  const meta = document.getElementById("theme-color-meta");
  if (meta) meta.setAttribute("content", mode === "light" ? "#f4f4f5" : "#09090b");
}

const EMPTY_PROJECT: SchedulingIR = {
  project_name: "Dự án mới",
  team_capacity: 1,
  kanban_config: { stages: ["Coding"], wip_limits: {} },
  members: [],
  tasks: [],
};
const EMPTY_DATES = { start: "", deadline: "" };

interface ProjectState {
  ir: SchedulingIR;
  usedTaskIds: ReadonlySet<string>;
  instance: number;
  scheduleRevision: number;
  dirty: boolean;
}

interface Feedback {
  message: string;
  errors: string[];
}

function schedulingFeedback(message: string, errors: string[], retainedProposal: boolean): Feedback {
  return { message, errors: retainedProposal && errors.length ? [...errors, "Đề xuất từ lần tính trước vẫn được giữ."] : errors };
}

function calendarErrors(calendar: ProjectCalendar, deadlineInput: string) {
  const { project_start_date: start, target_deadline_date: deadline } = calendar;
  if (!start) return ["Nhập ngày bắt đầu dự án theo định dạng DD/MM/YYYY."];
  if (deadlineInput.trim() && !deadline) return ["Nhập hạn chót theo định dạng DD/MM/YYYY hoặc để trống."];
  if (deadline && deadline < start) return ["Hạn chót mục tiêu không được trước ngày bắt đầu dự án."];
  return [];
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_BASE + path, options);
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new Error("Không kết nối được API. Kiểm tra máy chủ rồi thử lại.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail = data?.detail;
    if (typeof detail === "string") throw new Error(detail);
    if (Array.isArray(detail)) {
      throw new Error(detail.map((item) => [item.loc?.slice(1).join("."), item.msg].filter(Boolean).join(" · ")).join("\n"));
    }
    throw new Error(`API trả về lỗi HTTP ${response.status}. Hãy thử lại.`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error("API trả về dữ liệu không đọc được. Hãy thử lại.");
  }
}

function post<T>(path: string, body: unknown, signal?: AbortSignal) {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

const helpApi: HelpApi = {
  topics: (workspace, signal) => request(`/api/help/topics?workspace=${workspace}`, { signal }),
  ask: (workspace, question, signal) => post("/api/help/ask", { workspace, question }, signal),
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function schedulingErrors(ir: SchedulingIR) {
  const errors: string[] = [];
  const memberIds = new Set(ir.members?.map((member) => member.id));
  if (!ir.tasks.length) errors.push("Thêm ít nhất một công việc.");
  if (!memberIds.size) errors.push("Thêm ít nhất một thành viên.");
  const unassigned = ir.tasks.filter((task) => task.assignee_id == null);
  if (unassigned.length) errors.push(`Chọn người phụ trách cho ${unassigned.map((task) => task.id).join(", ")}.`);
  for (const task of ir.tasks) {
    if (task.assignee_id != null && !memberIds.has(task.assignee_id)) {
      errors.push(`Chọn thành viên hiện có cho ${task.id}.`);
    }
    if (!Number.isSafeInteger(task.duration) || task.duration < 1) {
      errors.push(`Sửa thời lượng của ${task.id} thành số nguyên dương.`);
    }
  }
  return errors;
}

function newTask(ir: SchedulingIR, usedTaskIds: ReadonlySet<string>): Task {
  let number = ir.tasks.length + 1;
  while (usedTaskIds.has(`T${number}`)) number += 1;
  const category = ir.kanban_config.stages[0] ?? "Coding";
  return { id: `T${number}`, name: "", duration: 1, dependencies: [], kanban_stage: category, category, status: "To Do", assignee_id: null };
}

const WORKSPACES = [
  { id: "setup", label: "Thiết lập", icon: SetupTabIcon },
  { id: "planning", label: "Kế hoạch", icon: PlanningTabIcon },
  { id: "recovery", label: "Tiến độ", icon: ProgressTabIcon },
] as const;

const REQUEST_STATUS = {
  validating: "Đang kiểm tra dự án…",
  validatingSchedule: "Đang kiểm tra dự án…",
  solving: "Đang tính lịch…",
  preparingSchedule: "Đang hiển thị kết quả…",
  checkingProgress: "Đang kiểm tra tiến độ…",
  rescheduling: "Đang tính lịch mới…",
  preparingRecovery: "Đang hiển thị kết quả…",
};

type SchedulePhase = keyof typeof REQUEST_STATUS;

function BrandLensMark() {
  return (
    <svg width="32" height="32" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="constraintlens-brand-grad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4338ca" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#constraintlens-brand-grad)" />
      <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="11.25" stroke="rgba(255,255,255,0.24)" strokeWidth="1.2" />
      <line x1="29.0" y1="29.0" x2="32.1" y2="32.1" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="32.2" y1="32.2" x2="37.6" y2="37.6" stroke="#ffffff" strokeWidth="4.8" strokeLinecap="round" />
      <circle cx="21.2" cy="21.2" r="11.2" fill="rgba(255,255,255,0.16)" stroke="#ffffff" strokeWidth="2.6" />
      <path d="M 14.0 17.2 A 8.2 8.2 0 0 1 20.4 12.8" stroke="rgba(255,255,255,0.72)" strokeWidth="1.5" strokeLinecap="round" />
      <g transform="translate(21.2 21.2) rotate(-45)">
        <path d="M 1.5 2.22 A 3.2 3.2 0 0 0 -0.8 -3.2 H -4.6 A 3.2 3.2 0 0 0 -4.6 3.2 H -1.3" stroke="#ffffff" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M -1.5 -2.22 A 3.2 3.2 0 0 0 0.8 3.2 H 4.6 A 3.2 3.2 0 0 0 4.6 -3.2 H 1.3" stroke="#6ee7b7" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function SectionTitle({ id, icon: Icon, children }: {
  id: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  children: ReactNode;
}) {
  return (
    <h3 id={id} tabIndex={-1} className="section-title">
      <Icon size={22} className="section-icon" /> {children}
    </h3>
  );
}

interface SetupNotice {
  kind: "success" | "error" | "warning";
  message: string;
  action?: { label: string; view?: Workspace; target?: string; openSetup?: boolean };
}

type AppPlanAction = Parameters<typeof planReducer>[1] | { type: "hydrate"; plans: PlanState };

function appPlanReducer(state: PlanState, action: AppPlanAction): PlanState {
  return action.type === "hydrate" ? action.plans : planReducer(state, action);
}

function AiSettingsDialog({
  aiStatus,
  loading,
  byok,
  onSaveByok,
  onRefreshStatus,
  onClose,
}: {
  aiStatus: AiStatus | null;
  loading: boolean;
  byok: ByokConfig;
  onSaveByok: (next: ByokConfig) => void;
  onRefreshStatus: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const checkAbort = useRef<AbortController | null>(null);
  const presetIds = useMemo(() => new Set<string>(BYOK_MODEL_PRESETS.map((item) => item.id)), []);
  const initialModel = normalizeModelId(byok.model);
  const [draftEnabled, setDraftEnabled] = useState(byok.enabled);
  const [draftKey, setDraftKey] = useState(byok.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState(presetIds.has(initialModel) ? initialModel : "__custom__");
  const [customModel, setCustomModel] = useState(presetIds.has(initialModel) ? "" : initialModel);
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [checkState, setCheckState] = useState<{ status: "idle" | "checking" | "ok" | "error"; message?: string }>({ status: "idle" });

  const resolvedModel = selectedModel === "__custom__"
    ? normalizeModelId(customModel || DEFAULT_BYOK_MODEL)
    : selectedModel;
  const usingByok = byok.enabled && Boolean(byok.apiKey.trim());
  const extraModels = discoveredModels.filter((id) => !presetIds.has(id));

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
  }, []);

  useEffect(() => () => checkAbort.current?.abort(), []);

  async function verifyDirectKey() {
    if (!draftKey.trim() || checkState.status === "checking") return;
    checkAbort.current?.abort();
    const controller = new AbortController();
    checkAbort.current = controller;
    setCheckState({ status: "checking" });
    try {
      const result = await verifyByokKey(draftKey, resolvedModel, controller.signal);
      if (controller.signal.aborted) return;
      if (result.availableModels?.length) {
        setDiscoveredModels(result.availableModels);
      }
      if (result.ok) {
        setCheckState({
          status: "ok",
          message: `Khóa hợp lệ khi gọi trực tiếp Google Gemini (${resolvedModel}).`,
        });
      } else {
        setCheckState({ status: "error", message: result.error ?? "Không kiểm tra được khóa Gemini." });
      }
    } catch {
      if (!controller.signal.aborted) {
        setCheckState({ status: "error", message: "Không kiểm tra được khóa trực tiếp tới Google." });
      }
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="ai-settings-heading" className="panel ai-settings-dialog" onClose={onClose}>
      <header className="dialog-header flex items-center justify-between gap-2 px-4 py-3">
        <h2 id="ai-settings-heading" className="section-title">
          <KeyRound size={16} aria-hidden="true" className="text-[var(--accent)]" /> Cài đặt Gemini AI &amp; BYOK
        </h2>
        <button type="button" className="button icon-button" aria-label="Đóng cài đặt Gemini"
          onClick={() => dialog.current?.close()}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <form className="space-y-3 p-4" onSubmit={(event) => {
        event.preventDefault();
        if (draftEnabled && !draftKey.trim()) return;
        onSaveByok({
          enabled: draftEnabled,
          apiKey: draftKey.trim(),
          model: resolvedModel,
        });
        dialog.current?.close();
      }}>
        <div className={`notice ${usingByok || aiStatus?.configured ? "success" : "warning"} flex flex-wrap items-center justify-between gap-2`}>
          <div>
            <p className="font-semibold">
              {usingByok
                ? "Đang dùng khóa cá nhân (BYOK · Gọi trực tiếp Google)"
                : loading && !aiStatus
                  ? "Đang kiểm tra AI máy chủ…"
                  : aiStatus?.configured
                    ? "Đang dùng AI mặc định của máy chủ"
                    : "Máy chủ chưa bật AI mặc định"}
            </p>
            <p className="helper mt-0.5">
              Model đang áp dụng:{" "}
              <code translate="no" className="font-mono text-zinc-200">{usingByok ? byok.model : (aiStatus?.model ?? "gemini-3.6-flash")}</code>
            </p>
          </div>
          <button type="button" className="button" disabled={loading} onClick={onRefreshStatus}>
            <RefreshCw size={13} className={loading ? "busy-icon" : undefined} aria-hidden="true" /> Kiểm tra máy chủ
          </button>
        </div>

        <fieldset className="space-y-2">
          <legend className="field">Chế độ gọi Gemini</legend>
          <div className="ai-mode-grid">
            <button type="button" className={`ai-mode-card ${!draftEnabled ? "is-active" : ""}`}
              aria-pressed={!draftEnabled} onClick={() => setDraftEnabled(false)}>
              <span className="font-semibold text-zinc-100">AI mặc định của máy chủ</span>
              <span className="helper">Dùng hạn mức của hệ thống (không cần nhập khóa).</span>
            </button>
            <button type="button" className={`ai-mode-card ${draftEnabled ? "is-active" : ""}`}
              aria-pressed={draftEnabled} onClick={() => setDraftEnabled(true)}>
              <span className="flex items-center gap-1.5 font-semibold text-zinc-100">
                <ShieldCheck size={14} aria-hidden="true" className="text-[var(--success)]" /> Khóa cá nhân (BYOK)
              </span>
              <span className="helper">Trình duyệt gọi thẳng Google API, máy chủ không thấy khóa.</span>
            </button>
          </div>
        </fieldset>

        {draftEnabled ? (
          <div className="section-rule space-y-3">
            <label className="field">Phiên bản model Gemini
              <select className="control w-full" value={selectedModel} onChange={(event) => {
                setSelectedModel(event.target.value);
                setCheckState({ status: "idle" });
              }}>
                <optgroup label="Phiên bản phổ biến">
                  {BYOK_MODEL_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>{preset.label}</option>
                  ))}
                </optgroup>
                {extraModels.length > 0 && (
                  <optgroup label="Phát hiện từ khóa của bạn">
                    {extraModels.map((id) => (
                      <option key={id} value={id}>{id}</option>
                    ))}
                  </optgroup>
                )}
                <option value="__custom__">Nhập mã model khác (tùy chỉnh)…</option>
              </select>
            </label>

            {selectedModel === "__custom__" && (
              <label className="field">Mã model Gemini tùy chỉnh
                <input type="text" autoComplete="off" spellCheck={false} className="control w-full font-mono" placeholder="Ví dụ: gemini-3.8-flash"
                  value={customModel} onChange={(event) => {
                    setCustomModel(event.target.value);
                    setCheckState({ status: "idle" });
                  }} />
              </label>
            )}

            <label className="field">Khóa Gemini API cá nhân (chỉ giữ trong RAM tab này)
              <div className="password-input-wrap">
                <input type={showKey ? "text" : "password"} autoComplete="off" spellCheck={false} className="control w-full font-mono"
                  placeholder="Dán khóa API bắt đầu bằng AIza…"
                  value={draftKey} onChange={(event) => {
                    setDraftKey(event.target.value);
                    if (checkState.status !== "idle") setCheckState({ status: "idle" });
                  }} />
                <button type="button" className="button quiet icon-button password-toggle-btn"
                  aria-label={showKey ? "Ẩn khóa API" : "Hiện khóa API"}
                  aria-pressed={showKey}
                  onClick={() => setShowKey((current) => !current)}>
                  {showKey ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              </div>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="button" disabled={!draftKey.trim() || checkState.status === "checking"}
                onClick={() => void verifyDirectKey()}>
                {checkState.status === "checking" && <LoaderCircle size={13} className="busy-icon" aria-hidden="true" />}
                Kiểm tra khóa trực tiếp
              </button>
              <span className="helper">Chỉ gọi thẳng tới Google AI, 0 token.</span>
            </div>

            {checkState.status !== "idle" && checkState.message && (
              <p role="status" className={`notice ${checkState.status === "ok" ? "success" : "error"}`}>
                {checkState.message}
              </p>
            )}

            <p className="helper">
              Chế độ BYOK áp dụng cho luồng <strong>AI giúp lập kế hoạch</strong> (gửi trực tiếp tới{" "}
              <code translate="no" className="font-mono text-zinc-200">generativelanguage.googleapis.com</code> qua header{" "}
              <code translate="no" className="font-mono text-zinc-200">x-goog-api-key</code>, không đi qua máy chủ ConstraintLens và không lưu xuống{" "}
              <code translate="no" className="font-mono text-zinc-200">localStorage</code>).
            </p>

            <details className="ai-key-guide">
              <summary className="text-link cursor-pointer font-medium">
                Hướng dẫn lấy Gemini API Key miễn phí (Google AI Studio)
              </summary>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-zinc-300">
                <li>
                  Truy cập{" "}
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer"
                    className="text-link inline-flex items-center gap-1 underline">
                    Google AI Studio (API Keys) <ExternalLink size={11} aria-hidden="true" />
                  </a>{" "}
                  và đăng nhập bằng tài khoản Google của bạn.
                </li>
                <li>
                  Bấm <strong>Create API key</strong>, chọn một Google Cloud Project có sẵn (hoặc tạo nhanh project mới) rồi sao chép chuỗi khóa dạng <code translate="no" className="font-mono text-zinc-100">AIza…</code>.
                </li>
                <li>
                  Dán vào ô trên và bấm <strong>Kiểm tra khóa trực tiếp</strong>. Khi đóng tab hoặc tải lại trang, khóa sẽ tự xóa sạch khỏi bộ nhớ; bạn có thể kiểm chứng bằng <code translate="no" className="font-mono text-zinc-100">F12 → Network</code>.
                </li>
              </ol>
            </details>
          </div>
        ) : (
          <p className="helper">
            Ở chế độ mặc định, yêu cầu AI sử dụng cấu hình của máy chủ ConstraintLens. Nếu máy chủ hết hạn mức hoặc bạn muốn dùng model riêng (như Gemini 3.8 Flash / 3.7 Flash), hãy chuyển sang <strong>Khóa cá nhân (BYOK)</strong>.
          </p>
        )}

        <div className="section-rule flex flex-wrap items-center justify-end gap-2">
          {byok.apiKey && (
            <button type="button" className="button mr-auto text-rose-300" onClick={() => {
              setDraftKey("");
              setShowKey(false);
              setDraftEnabled(false);
              setCheckState({ status: "idle" });
              onSaveByok({ enabled: false, apiKey: "", model: DEFAULT_BYOK_MODEL });
            }}>Xóa khóa BYOK</button>
          )}
          <button type="button" className="button" onClick={() => dialog.current?.close()}>Đóng</button>
          <button type="submit" className="button primary" disabled={draftEnabled && !draftKey.trim()}>
            {draftEnabled ? "Áp dụng BYOK" : "Dùng AI máy chủ"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

interface PendingConfirm {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "warning";
  onConfirm: () => void;
}

function ConfirmDialog({
  confirm,
  onClose,
}: {
  confirm: PendingConfirm;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby="confirm-dialog-heading"
      aria-describedby="confirm-dialog-message"
      className="panel confirm-dialog"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
    >
      <div className="confirm-dialog-body">
        <span className={`confirm-dialog-icon ${confirm.tone === "danger" ? "is-danger" : ""}`} aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <div className="confirm-dialog-copy">
          <h2 id="confirm-dialog-heading" className="confirm-dialog-title">{confirm.title}</h2>
          <p id="confirm-dialog-message" className="confirm-dialog-message">{confirm.message}</p>
          {confirm.detail && <p className="helper mt-1.5">{confirm.detail}</p>}
        </div>
        <button
          type="button"
          className="button quiet icon-button"
          aria-label="Đóng hộp thoại xác nhận"
          onClick={() => dialog.current?.close()}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="dialog-footer confirm-dialog-footer">
        <button type="button" className="button" onClick={() => dialog.current?.close()}>
          {confirm.cancelLabel ?? "Hủy"}
        </button>
        <button
          type="button"
          className={`button ${confirm.tone === "danger" ? "danger" : "primary"}`}
          data-confirm-action="confirm"
          onClick={() => {
            confirm.onConfirm();
            onClose();
          }}
        >
          {confirm.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

export default function App() {
  const [restored] = useState(() => loadStoredWorkspace());
  const [project, setProject] = useState<ProjectState>(() => restored
    ? { ir: restored.ir, usedTaskIds: new Set(restored.usedTaskIds), instance: 0, scheduleRevision: 0, dirty: false }
    : { ir: EMPTY_PROJECT, usedTaskIds: new Set(), instance: 0, scheduleRevision: 0, dirty: false });
  const { ir, usedTaskIds, instance, scheduleRevision, dirty } = project;
  const members = ir.members ?? [];
  const [presets, setPresets] = useState<PresetsMap>({});
  const [presetError, setPresetError] = useState("");
  const [presetRequest, setPresetRequest] = useState(0);
  const [selectedPreset, setSelectedPreset] = useState("");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [hasPlanningResult, setHasPlanningResult] = useState(() => Boolean(restored?.plans.accepted));
  const [dateInputs, setDateInputs] = useState(() => restored?.dateInputs ?? EMPTY_DATES);
  const [asOfInput, setAsOfInput] = useState(() => restored?.asOfInput ?? "");
  const calendar: ProjectCalendar = {
    project_start_date: parseDateInput(dateInputs.start) ?? "",
    target_deadline_date: parseDateInput(dateInputs.deadline),
  };
  const asOf = parseDateInput(asOfInput) ?? "";
  const [entries, setEntries] = useState<ReadonlyMap<string, string>>(() => new Map(restored?.entries ?? []));
  const [plans, dispatchPlan] = useReducer(appPlanReducer, restored?.plans ?? initialPlans);
  const [phase, setPhase] = useState<SchedulePhase | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [progressFeedback, setProgressFeedback] = useState<Feedback | null>(null);
  const [setupNotice, setSetupNotice] = useState<SetupNotice | null>(null);
  const [importError, setImportError] = useState("");
  const [quickStartCollapsed, setQuickStartCollapsed] = useState(() => loadQuickStartCollapsed());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => loadSidebarCollapsed());
  const settingsMenuRef = useRef<HTMLDetailsElement>(null);
  const [setupWizardOpen, setSetupWizardOpen] = useState(false);
  const [setupStep, setSetupStep] = useState<1 | 2>(1);
  const [taskCreateMode, setTaskCreateMode] = useState<"manual" | "ai">("manual");
  const [scaffoldMode, setScaffoldMode] = useState<"count" | "list">("count");
  const [scaffoldCountInput, setScaffoldCountInput] = useState("4");
  const [scaffoldDurationInput, setScaffoldDurationInput] = useState("1");
  const [scaffoldNamesInput, setScaffoldNamesInput] = useState("");
  const [scaffoldError, setScaffoldError] = useState("");
  const [tourPhase, setTourPhase] = useState<TourPhase>(() =>
    !restored && !loadOnboardingSeen() && readWorkspaceFromUrl() === "setup" ? "welcome" : "hidden",
  );
  const [activeTourId, setActiveTourId] = useState<TourId>("setup");
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [renamingProject, setRenamingProject] = useState(false);
  const [projectNameDraft, setProjectNameDraft] = useState("");
  const [byok, setByok] = useState<ByokConfig>({ enabled: false, apiKey: "", model: DEFAULT_BYOK_MODEL });
  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());
  const themeResetTimer = useRef<number | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [aiStatusLoading, setAiStatusLoading] = useState(true);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const latestByok = useRef(byok);
  useLayoutEffect(() => { latestByok.current = byok; }, [byok]);
  const importInputRef = useRef<HTMLInputElement>(null);
  const readyDemos = readyDemoPresets();
  const activeRequest = useRef<AbortController | null>(null);
  const pendingScrollId = useRef<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace>(() => readWorkspaceFromUrl());
  const focusTarget = useRef<string | null>(null);
  const editVersion = useRef(0);
  const applyBlocked = planningApplyBlock(ir.tasks.length, plans, !!asOfInput || entries.size > 0, !!phase || editing !== null);
  const latestApplyBlock = useRef(applyBlocked);
  useLayoutEffect(() => { latestApplyBlock.current = applyBlocked; }, [applyBlocked]);
  const assistant = usePlanningAssistant(post, () => ({
    version: editVersion.current,
    blocked: latestApplyBlock.current || (activeRequest.current
      ? "Hãy hoàn tất thao tác dự án đang chạy trước khi áp dụng bản nháp." : ""),
  }), (confirmed) => {
    const conflict = confirmed.tasks.find(({ id }) => usedTaskIds.has(id));
    if (conflict) throw new Error(`Mã ${conflict.id} đã từng được dùng trong dự án. Hãy đổi mã trong bản nháp rồi áp dụng lại.`);
    changeProject((current) => mergeConfirmedMembers(current.members ?? [], confirmed));
    setSelectedPreset("");
    setHasPlanningResult(false);
    const memberCount = confirmed.members?.length ?? 0;
    setFeedback({
      message: memberCount
        ? `Đã áp dụng bản nháp cùng ${memberCount} thành viên gợi ý. Kiểm tra lại phân công trước khi tính lịch.`
        : "Đã áp dụng bản nháp. Chọn người phụ trách cho từng công việc.",
      errors: [],
    });
    goTo("planning");
  }, () => latestByok.current);
  const previousAssistantStep = useRef(assistant.step);

  function goTo(view: Workspace, target = `${view}-heading`) {
    if (view === workspace) {
      focusSection(target);
    } else {
      if (workspace === "setup") assistant.cancelRequest();
      focusTarget.current = target;
      setWorkspace(view);
    }
  }

  function focusSection(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    if (WORKSPACES.some((view) => id === `${view.id}-heading`)) window.scrollTo(0, 0);
    else target?.scrollIntoView({ block: "start" });
  }

  useEffect(() => {
    if (focusTarget.current) {
      focusSection(focusTarget.current);
      focusTarget.current = null;
    }
  }, [workspace]);
  useEffect(() => {
    if (previousAssistantStep.current !== assistant.step && workspace === "setup") {
      focusSection(assistant.step === "review" ? "draft-heading"
        : assistant.step === "clarify" ? "clarification-heading" : "planning-description");
    }
    previousAssistantStep.current = assistant.step;
  }, [assistant.step, workspace]);
  const nextMemberId = useRef(1);

  const dateErrors = calendarErrors(calendar, dateInputs.deadline);
  const localErrors = [...dateErrors, ...schedulingErrors(ir)];
  const { accepted, proposal, confirmedProgress } = plans;
  const planningProgress = plans.confirmedProgress?.snapshot ?? progressFromPlan(accepted);
  const acceptedDeadline = dateErrors.length ? accepted?.calendar.target_deadline_date : calendar.target_deadline_date;
  const acceptedAssessment = accepted ? assessDeadline(accepted, acceptedDeadline) : null;
  const outdated = accepted !== null && (accepted.scheduleRevision !== scheduleRevision ||
    accepted.calendar.project_start_date !== calendar.project_start_date);
  const statusChanges = hasUnscheduledStatusChanges(accepted, ir.tasks);
  const completed = new Map((confirmedProgress?.completedTasks ?? accepted?.recovery?.completed_tasks ?? []).map((task) => [task.id, task]));
  const lockedTasks = new Set(completed.keys());
  const dependencyConflicts = statusDependencyConflicts(ir.tasks, lockedTasks);
  const confirmedAsOf = planningProgress?.progress_as_of_date ?? "";
  const minimumAsOf = confirmedAsOf > calendar.project_start_date ? confirmedAsOf : calendar.project_start_date;
  const validReportingDate = !!asOf && asOf >= minimumAsOf && asOf < "9999-12-31";
  const todoReview = todoTasksDueForReview(accepted, ir.tasks, validReportingDate ? asOf : "");
  const reviewedTodoTaskIds = asOf === confirmedAsOf ? confirmedProgress?.reviewedTodoTaskIds ?? [] : [];
  const todoWasConfirmed = todoReview.length > 0 && todoReview.every(({ id }) => reviewedTodoTaskIds.includes(id));
  const todoConfirmed = todoReview.length > 0 && (plans.todoConfirmed ?? todoWasConfirmed);
  const draftProgress = collectTaskProgress(ir.tasks, entries, completed);
  const planningNeedsReport = accepted !== null && (
    !matchesReportedStatuses(ir.tasks, planningProgress) ||
    hasProgressReportEdits(asOfInput, draftProgress, planningProgress) ||
    todoConfirmed !== todoWasConfirmed
  );
  const hasCurrentProposal = proposal?.revision === plans.revision && !planningNeedsReport;
  const proposalDeadline = proposal ? assessDeadline(proposal.plan) : null;
  const proposalMeetsAcceptanceRules = canAcceptProposal(plans);
  const canAcceptCurrentProposal = !planningNeedsReport && proposalMeetsAcceptanceRules;
  const acceptProposalEnabled = !phase && canAcceptCurrentProposal;
  const progressPhase = phase === "checkingProgress" || phase === "rescheduling" || phase === "preparingRecovery" ? phase : null;
  const planningPhase = progressPhase ? null : phase;
  const editedTask = editing === "new" ? newTask(ir, usedTaskIds) : editing === null ? null : ir.tasks[editing];

  useEffect(() => {
    const controller = new AbortController();
    request<PresetsMap>("/api/presets", { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setPresets(data); })
      .catch((error) => { if (!controller.signal.aborted) setPresetError(errorMessage(error)); });
    return () => controller.abort();
  }, [presetRequest]);

  const refreshAiStatus = useCallback(() => {
    setAiStatusLoading(true);
    request<AiStatus>("/api/ai/status")
      .then((data) => setAiStatus(data))
      .catch(() => setAiStatus(null))
      .finally(() => setAiStatusLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setAiStatusLoading(true);
    request<AiStatus>("/api/ai/status", { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setAiStatus(data); })
      .catch(() => { if (!controller.signal.aborted) setAiStatus(null); })
      .finally(() => { if (!controller.signal.aborted) setAiStatusLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => () => {
    activeRequest.current?.abort();
    if (themeResetTimer.current !== null) window.clearTimeout(themeResetTimer.current);
  }, []);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  function toggleTheme(event: ReactMouseEvent<HTMLButtonElement>) {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark";
    saveStoredTheme(nextTheme);
    const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const maxRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    };

    if (!reducedMotion && typeof doc.startViewTransition === "function") {
      try {
        const transition = doc.startViewTransition(() => {
          flushSync(() => setTheme(nextTheme));
          applyThemeToDom(nextTheme);
        });
        transition.ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`] },
            { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
          );
        }).catch(() => {});
        return;
      } catch {
        // Bỏ qua nếu trình duyệt không kích hoạt được View Transitions.
      }
    }

    if (!reducedMotion) {
      document.documentElement.classList.add("theme-transitioning");
      if (themeResetTimer.current !== null) window.clearTimeout(themeResetTimer.current);
      themeResetTimer.current = window.setTimeout(() => {
        document.documentElement.classList.remove("theme-transitioning");
        themeResetTimer.current = null;
      }, 360);
    }
    setTheme(nextTheme);
    applyThemeToDom(nextTheme);
  }

  useEffect(() => {
    const onPopState = () => setWorkspace(readWorkspaceFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const current = url.searchParams.get("tab");
      if (current === workspace) return;
      if (!current && workspace === "setup") return;
      url.searchParams.set("tab", workspace);
      window.history.pushState({ workspace }, "", url.toString());
    } catch {
      // Bỏ qua trong ngữ cảnh hạn chế History API.
    }
  }, [workspace]);

  useEffect(() => {
    if (!setupWizardOpen || editing !== null || aiSettingsOpen || tourPhase === "active") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSetupWizardOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setupWizardOpen, editing, aiSettingsOpen, tourPhase]);

  useEffect(() => {
    if (assistant.step === "review" && assistant.draft) {
      setSetupWizardOpen(false);
    }
  }, [assistant.step, assistant.draft]);

  useEffect(() => {
    const targetId = pendingScrollId.current;
    if (!targetId || !plans.proposal) return;
    pendingScrollId.current = null;
    const target = document.getElementById(targetId);
    if (!target) return;
    const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }, [plans.proposal]);

  useEffect(() => {
    const isDefaultEmpty =
      !ir.tasks.length &&
      !(ir.members?.length) &&
      ir.project_name === EMPTY_PROJECT.project_name &&
      !dateInputs.start &&
      !dateInputs.deadline &&
      !asOfInput &&
      entries.size === 0 &&
      !plans.accepted &&
      !plans.baseline;
    if (isDefaultEmpty) {
      clearStoredWorkspace();
      return;
    }
    saveStoredWorkspace({
      version: 1,
      ir,
      usedTaskIds: [...usedTaskIds],
      dateInputs,
      asOfInput,
      entries: [...entries.entries()],
      plans,
    });
  }, [ir, usedTaskIds, dateInputs, asOfInput, entries, plans]);

  function cancelScheduling() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setPhase(null);
  }

  function invalidateProposal(todoConfirmed: boolean | null = null) {
    cancelScheduling();
    dispatchPlan({ type: "inputsChanged", todoConfirmed });
    setFeedback(null);
    setProgressFeedback(null);
  }

  function changeProject(update: (current: SchedulingIR) => SchedulingIR, affectsSchedule = true) {
    editVersion.current += 1;
    invalidateProposal();
    setProject((current) => {
      const next = update(current.ir);
      // Giữ mã đã dùng kể cả khi công việc không còn trong danh sách hiện tại.
      const newIds = next.tasks.map(({ id }) => id).filter((id) => !current.usedTaskIds.has(id));
      return {
        ...current,
        ir: next,
        usedTaskIds: newIds.length ? new Set([...current.usedTaskIds, ...newIds]) : current.usedTaskIds,
        scheduleRevision: current.scheduleRevision + Number(affectsSchedule),
        dirty: true,
      };
    });
  }

  function changeCalendar(field: keyof typeof EMPTY_DATES, value: string) {
    if (dateInputs[field] === value) return;
    changeProject((current) => current, false);
    setDateInputs((current) => ({ ...current, [field]: value }));
  }

  function loadProject(next: SchedulingIR, preset: string, nextDates = EMPTY_DATES) {
    editVersion.current += 1;
    cancelScheduling();
    setProject((current) => ({
      ir: next,
      usedTaskIds: new Set(next.tasks.map(({ id }) => id)),
      instance: current.instance + 1,
      scheduleRevision: current.scheduleRevision + 1,
      dirty: false,
    }));
    setSelectedPreset(preset);
    setHasPlanningResult(false);
    dispatchPlan({ type: "reset" });
    setFeedback(null);
    setProgressFeedback(null);
    setSetupNotice(null);
    setImportError("");
    setRenamingProject(false);
    setEditing(null);
    setDateInputs(nextDates);
    setAsOfInput("");
    setEntries(new Map());
  }

  const hasProjectContent = dirty || ir.tasks.length > 0 || members.length > 0 ||
    !!dateInputs.start || !!dateInputs.deadline || accepted !== null;

  function performResetProject() {
    assistant.describe();
    clearStoredWorkspace();
    loadProject(EMPTY_PROJECT, "", EMPTY_DATES);
    setSetupWizardOpen(false);
    setSetupStep(1);
    setWorkspace("setup");
  }

  function resetProject() {
    if (!hasProjectContent) {
      performResetProject();
      return;
    }
    setPendingConfirm({
      title: "Tạo dự án mới?",
      message: "Toàn bộ công việc, thành viên và lịch hiện tại sẽ bị xóa để bắt đầu dự án trống.",
      detail: "Nếu cần giữ lại dữ liệu hiện tại, hãy bấm «Xuất JSON» trước.",
      confirmLabel: "Xóa & tạo mới",
      cancelLabel: "Giữ lại",
      tone: "danger",
      onConfirm: performResetProject,
    });
  }

  function performLoadReadyDemo(demo: ReadyDemoPreset) {
    assistant.cancelRequest();
    loadProject(demo.ir, `ready:${demo.id}`, demo.dateInputs);
    setSetupNotice({
      kind: "success",
      message: `Đã nạp "${demo.ir.project_name}" kèm ngày bắt đầu, hạn chót, ${demo.ir.members?.length ?? 0} thành viên và phân công sẵn.`,
      action: { label: "Đến Kế hoạch để tính lịch", view: "planning", target: "solve-heading" },
    });
  }

  function loadReadyDemo(demo: ReadyDemoPreset) {
    if (!hasProjectContent) {
      performLoadReadyDemo(demo);
      return;
    }
    setPendingConfirm({
      title: "Nạp dự án mẫu?",
      message: `Nạp "${demo.ir.project_name}" và thay thế toàn bộ dữ liệu dự án hiện tại?`,
      confirmLabel: "Nạp dự án mẫu",
      cancelLabel: "Hủy",
      tone: "warning",
      onConfirm: () => performLoadReadyDemo(demo),
    });
  }

  function exportProject() {
    const content = serializeWorkspace({
      version: 1,
      ir,
      usedTaskIds: [...usedTaskIds],
      dateInputs,
      asOfInput,
      entries: [...entries.entries()],
      plans,
    });
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = exportFileName(ir.project_name);
    link.click();
    URL.revokeObjectURL(url);
  }

  function applyImportedWorkspace(data: ReturnType<typeof parseWorkspaceJson> extends infer R ? R extends { ok: true; data: infer D } ? D : never : never) {
    editVersion.current += 1;
    cancelScheduling();
    assistant.describe();
    setProject((current) => ({
      ir: data.ir,
      usedTaskIds: new Set(data.usedTaskIds),
      instance: current.instance + 1,
      scheduleRevision: current.scheduleRevision + 1,
      dirty: false,
    }));
    setSelectedPreset("");
    setHasPlanningResult(Boolean(data.plans.accepted));
    dispatchPlan({ type: "hydrate", plans: data.plans });
    setDateInputs(data.dateInputs);
    setAsOfInput(data.asOfInput);
    setEntries(new Map(data.entries));
    setFeedback(null);
    setProgressFeedback(null);
    setRenamingProject(false);
    setEditing(null);
    setSetupNotice({
      kind: "success",
      message: `Đã nhập dự án "${data.ir.project_name}" (${data.ir.tasks.length} công việc).`,
      action: { label: "Đến Kế hoạch", view: "planning", target: "tasks-heading" },
    });
  }

  async function importProjectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImportError("");
    try {
      const parsed = parseWorkspaceJson(await file.text());
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      if (!hasProjectContent) {
        applyImportedWorkspace(parsed.data);
        return;
      }
      setPendingConfirm({
        title: "Nhập tệp dự án?",
        message: `Nhập dự án "${parsed.data.ir.project_name}" và thay thế dự án hiện tại?`,
        confirmLabel: "Nhập & thay thế",
        cancelLabel: "Hủy",
        tone: "warning",
        onConfirm: () => applyImportedWorkspace(parsed.data),
      });
    } catch {
      setImportError("Không đọc được tệp đã chọn. Hãy thử lại.");
    }
  }

  async function validateProject(solve: boolean) {
    if (activeRequest.current || localErrors.length || (solve && planningNeedsReport)) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const { signal } = controller;
    const startedAt = performance.now();
    setPhase(solve ? "validatingSchedule" : "validating");
    setFeedback(null);
    if (solve) setProgressFeedback(null);
    const report = (message: string, errors: string[] = []) =>
      setFeedback(schedulingFeedback(message, errors, solve && hasCurrentProposal));
    try {
      const validation = await post<ValidateResponse>("/api/validate?require_assignments=true", ir, signal);
      if (signal.aborted) return;
      if (!validation.valid) {
        report("Sửa dữ liệu dự án", validation.errors);
        return;
      }
      if (!solve) {
        report("Dự án hợp lệ và có thể lập lịch.");
        return;
      }

      setPhase("solving");
      if (planningProgress) {
        await solveFromProgress(planningProgress, "planning", startedAt, signal, report);
        return;
      }
      const body: SolveRequest = { ir, scheduling_mode: "member", calendar };
      const { result: solved, calendar: solvedCalendar } = await post<SolveResponse>("/api/solve", body, signal);
      if (signal.aborted) return;
      if (solved.scheduling_mode !== "member") {
        report("Không thể hiển thị lịch", ["API cần trả về lịch theo thành viên. Kiểm tra phiên bản máy chủ."]);
      } else if (!hasSolution(solved.status)) {
        report(`Không thể lập lịch (${solved.status})`, solved.errors.length ? solved.errors : ["Kiểm tra dự án và thử lại."]);
      } else if (!solvedCalendar?.final_work_date || !isCalendarDate(solvedCalendar.final_work_date) || !solved.scheduled_tasks.length) {
        report("Không thể hiển thị lịch", ["API chưa trả về lịch theo ngày. Kiểm tra phiên bản máy chủ."]);
      } else {
        if (!(await prepareScheduleResult(startedAt, signal, () => setPhase("preparingSchedule")))) return;
        pendingScrollId.current = "schedule-proposal";
        dispatchPlan({ type: "propose", revision: plans.revision, plan: {
          calendar: solvedCalendar, status: solved.status, scheduledTasks: solved.scheduled_tasks,
          solveTimeMs: solved.solve_time_ms, tasks: ir.tasks, members, scheduleRevision, recovery: null,
        } });
        setHasPlanningResult(true);
        report("Đã tính xong lịch đề xuất.");
      }
    } catch (error) {
      if (!signal.aborted) report("Yêu cầu lập lịch chưa hoàn tất", [errorMessage(error)]);
    } finally {
      if (!signal.aborted && activeRequest.current === controller) {
        activeRequest.current = null;
        setPhase(null);
      }
    }
  }

  async function solveFromProgress(snapshot: ProgressSnapshot, source: "planning" | "progress", startedAt: number,
    signal: AbortSignal, report: (message: string, errors?: string[]) => void) {
    const revised = await post<RescheduleResult>("/api/reschedule", { ir, calendar, progress: snapshot }, signal);
    if (signal.aborted) return;
    if (!hasSolution(revised.status)) {
      const message = revised.status === "INVALID_INPUT" ? (source === "planning" ? "Kế hoạch không phù hợp với tiến độ đã xác nhận" : "Sửa thông tin tiến độ")
        : revised.status === "INFEASIBLE" ? "Không có lịch khả thi với các ràng buộc hiện tại (INFEASIBLE)"
        : `Chưa tìm được lịch đề xuất (${revised.status})`;
      report(message, [...revised.errors, "Lịch đang áp dụng vẫn được giữ."]);
      return;
    }
    if (!revised.final_work_date || !isCalendarDate(revised.final_work_date)) {
      report("Không thể hiển thị lịch", ["API chưa trả về ngày hoàn thành hợp lệ. Hãy thử lại."]);
      return;
    }
    if (revised.progress_as_of_date !== snapshot.progress_as_of_date ||
      (!revised.scheduled_tasks.length && !revised.completed_tasks.length)) {
      report("Không thể hiển thị lịch", ["Kết quả lập lịch không khớp với báo cáo đã gửi. Hãy thử lại."]);
      return;
    }
    const preparing = source === "planning" ? "preparingSchedule" : "preparingRecovery";
    if (!(await prepareScheduleResult(startedAt, signal, () => setPhase(preparing)))) return;
    const { status, scheduled_tasks, solve_time_ms, errors: _errors, ...rest } = revised;
    const { progress_as_of_date, replanning_start_day, replanning_start_date, remaining_horizon_days, completed_tasks, ...finish } = rest;
    const confirmation = source === "progress" ? {
      snapshot, completedTasks: completed_tasks, reviewedTodoTaskIds: todoReview.map(({ id }) => id),
    } : undefined;
    pendingScrollId.current = "schedule-proposal";
    dispatchPlan({ type: "propose", revision: plans.revision, confirmation, plan: {
      calendar: finish, status, scheduledTasks: scheduled_tasks, solveTimeMs: solve_time_ms,
      tasks: ir.tasks, members, scheduleRevision,
      recovery: { progress_as_of_date, replanning_start_day, replanning_start_date, remaining_horizon_days, completed_tasks },
    } });
    if (source === "planning") setHasPlanningResult(true);
    report("Đã tính xong lịch đề xuất.");
  }

  async function requestRecovery(solve: boolean) {
    if (activeRequest.current || !accepted || localErrors.length || !validReportingDate) return;
    if (solve && todoReview.length > 0 && !todoConfirmed) return;
    const { taskProgress, errors } = draftProgress;
    const report = (message: string, errors: string[] = []) =>
      setProgressFeedback(schedulingFeedback(message, errors, solve && hasCurrentProposal));
    if (errors.length) {
      report("Sửa thông tin tiến độ", errors);
      return;
    }

    const controller = new AbortController();
    activeRequest.current = controller;
    const { signal } = controller;
    const startedAt = performance.now();
    setPhase(solve ? "rescheduling" : "checkingProgress");
    setProgressFeedback(null);
    if (solve) setFeedback(null);
    const payload: RescheduleRequest = { ir, calendar, progress: { progress_as_of_date: asOf, task_progress: taskProgress } };
    try {
      if (!solve) {
        const validation = await post<ValidateResponse>("/api/reschedule/validate", payload, signal);
        if (!signal.aborted) report(validation.valid ? "Tiến độ hợp lệ." : "Sửa thông tin tiến độ", validation.errors);
        return;
      }
      await solveFromProgress(payload.progress, "progress", startedAt, signal, report);
    } catch (error) {
      if (!signal.aborted) report("Yêu cầu lập lại lịch chưa hoàn tất", [errorMessage(error)]);
    } finally {
      if (!signal.aborted && activeRequest.current === controller) {
        activeRequest.current = null;
        setPhase(null);
      }
    }
  }

  function addMember(name: string) {
    let id: string;
    do {
      id = `member-${nextMemberId.current++}`;
    } while (members.some((member) => member.id === id));
    changeProject((current) => ({ ...current, members: [...(current.members ?? []), { id, name }] }));
  }

  function updateTask(index: number, patch: Partial<Task>, affectsSchedule = true) {
    const task = ir.tasks[index];
    if (completed.has(task.id)) return;
    if (patch.status && patch.status !== (task.status ?? "To Do")) {
      setEntries((current) => { const next = new Map(current); next.delete(task.id); return next; });
    }
    changeProject((current) => ({
      ...current,
      tasks: current.tasks.map((task, taskIndex) => taskIndex === index ? { ...task, ...patch } : task),
    }), affectsSchedule);
  }

  function protectTaskIdentity(task: Task) {
    return (task.status ?? "To Do") !== "To Do" ||
      Object.prototype.hasOwnProperty.call(planningProgress?.task_progress ?? {}, task.id);
  }

  function saveTask(updated: Task) {
    if (editing === null) return;
    const original = editing === "new" ? null : ir.tasks[editing];
    if (updated.id !== original?.id && usedTaskIds.has(updated.id)) {
      return `Mã ${updated.id} đã từng được dùng trong dự án. Hãy chọn mã khác.`;
    }
    if (editing === "new") {
      changeProject((current) => ({ ...current, tasks: [...current.tasks, updated] }));
      if (workspace === "setup") {
        setSetupNotice({
          kind: "success",
          message: `Đã thêm công việc ${updated.id} (${updated.name}) vào tab Kế hoạch.`,
          action: { label: "Xem trong Kế hoạch", view: "planning", target: "tasks-heading" },
        });
      }
      return;
    }
    if (!original || completed.has(original.id) || (updated.id !== original.id && protectTaskIdentity(original))) return;
    const affectsSchedule = updated.id !== original.id || updated.name !== original.name ||
      updated.duration !== original.duration || taskCategory(updated) !== taskCategory(original) ||
      (updated.assignee_id ?? null) !== (original.assignee_id ?? null) ||
      JSON.stringify(updated.dependencies) !== JSON.stringify(original.dependencies);
    if (!affectsSchedule && (updated.status ?? "To Do") === (original.status ?? "To Do")) return;

    const sameStatus = (updated.status ?? "To Do") === (original.status ?? "To Do");
    if (!sameStatus || original.id !== updated.id) setEntries((current) => {
      const next = new Map(current);
      const previous = next.get(original.id);
      next.delete(original.id);
      if (previous !== undefined && sameStatus) next.set(updated.id, previous);
      return next;
    });
    changeProject((current) => {
      const renamed = original.id !== updated.id && !current.tasks.some((task, index) => index !== editing && task.id === original.id);
      const tasks = current.tasks.map((task, index) => {
        const next = index === editing ? updated : task;
        if (!renamed || !next.dependencies.includes(original.id)) return next;
        return { ...next, dependencies: next.dependencies.map((id) => id === original.id ? updated.id : id) };
      });
      return { ...current, tasks };
    }, affectsSchedule);
  }

  function removeTask(index: number) {
    const task = ir.tasks[index];
    if (completed.has(task.id) || protectTaskIdentity(task)) return;
    setEditing(null);
    setEntries((current) => { const next = new Map(current); next.delete(task.id); return next; });
    changeProject((current) => {
      const id = current.tasks[index].id;
      const remaining = current.tasks.filter((_, taskIndex) => taskIndex !== index);
      const tasks = remaining.some((task) => task.id === id) ? remaining : remaining.map((task) => ({
        ...task,
        dependencies: task.dependencies.filter((dependency) => dependency !== id),
      }));
      return { ...current, tasks };
    });
  }

  function openTaskEditor(selection: number | "new") {
    if (selection !== "new" && completed.has(ir.tasks[selection].id)) return;
    if (selection === "new") assistant.cancelRequest();
    editVersion.current += 1;
    setEditing(selection);
  }

  function revisePlan() {
    goTo("planning", "tasks-heading");
  }

  function changeProgress(update: () => void, todoConfirmed: boolean | null = null) {
    editVersion.current += 1;
    invalidateProposal(todoConfirmed);
    setProject((current) => ({ ...current, dirty: true }));
    update();
  }

  function changeProgressDate(value: string) {
    if (value.trim() === asOfInput.trim()) setAsOfInput(value);
    else changeProgress(() => setAsOfInput(value));
  }

  function changeProgressEntry(id: string, value: string) {
    const previous = entries.get(id) ?? "";
    if (previous === value) return;
    const parseEntry = ir.tasks.find((task) => task.id === id)?.status === "Doing" ? parseRemainingDuration : parseDateInput;
    const update = () => setEntries((current) => new Map(current).set(id, value));
    if ((parseEntry(previous) ?? previous.trim()) === (parseEntry(value) ?? value.trim())) update();
    else changeProgress(update, plans.todoConfirmed);
  }

  function renderProposal() {
    if (!proposal) return null;
    const fromProgress = proposal.source === "progress";
    const late = !!proposalDeadline?.daysLate;
    const recalculating = phase && phase !== "validating" && phase !== "checkingProgress";
    const context = recoveryContext(plans, instance);
    const explain = context ? (
      workspace === (fromProgress ? "recovery" : "planning") &&
      <RecoveryAssistant key={context.key} context={context} baseUrl={API_BASE} />
    ) : <p className="helper">Cần có dữ liệu lịch đầy đủ để giải thích đề xuất. Hãy tính lại lịch.</p>;
    return (
      <section id="schedule-proposal" tabIndex={-1} className="panel proposal grid-cols-[minmax(0,1fr)] result-enter" aria-labelledby="proposal-heading">
        <div className="section-bar proposal-sticky-bar">
          <div>
            <span className={`badge ${canAcceptCurrentProposal ? "badge-accent" : late ? "badge-danger" : "badge-warning"}`}>{canAcceptCurrentProposal ? "Chờ chấp nhận" : "Chưa thể chấp nhận"}</span>
            <h4 id="proposal-heading" className="mt-2 text-base font-semibold">{accepted ? "Lịch mới đề xuất" : "Lịch ban đầu đề xuất"}</h4>
            {accepted && <p className="helper mt-1">Lịch đang áp dụng được giữ đến khi bạn chấp nhận lịch mới.</p>}
          </div>
          <div className="flex flex-wrap gap-2" data-tour="proposal-actions">
            <button className="button" onClick={() => {
              cancelScheduling();
              dispatchPlan({ type: "cancel" });
              setFeedback(null);
              setProgressFeedback(null);
              focusSection(fromProgress ? "progress-heading" : "schedule-heading");
            }}>Hủy đề xuất</button>
            <button className="button primary" data-tour="accept-proposal" disabled={!acceptProposalEnabled} onClick={() => {
              if (activeRequest.current || !acceptProposalEnabled) return;
              dispatchPlan({ type: "accept" });
              editVersion.current += 1;
              const message = { message: "Đã chấp nhận lịch.", errors: [] };
              setFeedback(fromProgress ? null : message);
              setProgressFeedback(fromProgress ? message : null);
              focusSection(fromProgress ? "recovery-comparison-heading" : "schedule-heading");
            }}>Chấp nhận lịch</button>
          </div>
        </div>
        {recalculating && <p className="notice notice-info" role="status">Đang tính lại. Bạn đang xem đề xuất từ lần tính trước.</p>}
        {late && proposalDeadline && <DeadlineWarning assessment={proposalDeadline} onRevise={revisePlan} />}
        {!late && !proposalMeetsAcceptanceRules && <p className="notice warning" role="status">Chưa xác định được lịch có đáp ứng hạn chót. Hãy lập lịch lại.</p>}
        {accepted ? <PlanComparison plans={plans} proposalExplanation={explain} /> : <>
          {explain}
          <Schedule plan={proposal.plan} members={members} deadline={proposal.plan.calendar.target_deadline_date} />
        </>}
      </section>
    );
  }

  const unassigned = ir.tasks.filter((task) => task.assignee_id == null).length;
  const durationWarnings = dateErrors.length ? [] : durationDeadlineWarnings(ir.tasks, calendar);
  const currentFeedback = workspace === "planning" ? feedback : workspace === "recovery" ? progressFeedback : null;
  const announcement = workspace === "setup" && assistant.pendingMessage ? assistant.pendingMessage
    : phase ? REQUEST_STATUS[phase] : currentFeedback && !currentFeedback.errors.length ? currentFeedback.message : "";
  const progressNotice = statusChanges && (
    <div className="notice notice-info">
      <Info size={16} aria-hidden="true" />
      <p role="status">Tiến độ đã thay đổi. Lịch hiện tại chưa phản ánh những cập nhật mới nhất.</p>
      <button type="button" className="text-link" onClick={() => goTo("recovery", "progress-heading")}>
        Đến báo cáo tiến độ <ArrowRight size={14} aria-hidden="true" />
      </button>
    </div>
  );
  const hasBasicsReady = members.length > 0 && !!calendar.project_start_date && !dateErrors.length;
  const projectInitialized = ir.tasks.length > 0 && members.length > 0;
  const setupReady = ir.tasks.length > 0 && hasBasicsReady;
  const setupMissingItems: string[] = [];
  if (!calendar.project_start_date || dateErrors.length > 0) setupMissingItems.push("ngày bắt đầu");
  if (members.length === 0) setupMissingItems.push("thành viên");
  if (ir.tasks.length === 0) setupMissingItems.push("công việc");

  const lockWorkspaceBodyRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    (el as HTMLDivElement & { inert?: boolean }).inert = !projectInitialized;
  }, [projectInitialized]);

  function openSetupFromGate() {
    setWorkspace("setup");
    setSetupWizardOpen(true);
    setSetupStep(hasBasicsReady ? 2 : 1);
  }

  function renderSetupGate(tabLabel: string) {
    return (
      <section className="panel workspace-setup-gate" role="status" aria-label={`Cần thiết lập dự án trước khi dùng ${tabLabel}`}>
        <div className="workspace-setup-gate-copy">
          <span className="workspace-setup-gate-icon" aria-hidden="true"><Lock size={18} /></span>
          <div>
            <h3 className="text-sm font-semibold">Hãy thiết lập dự án trước khi dùng {tabLabel}</h3>
            <p className="helper mt-0.5">
              Bạn chưa thể điền hoặc chỉnh sửa tại đây vì còn thiếu: {setupMissingItems.join(", ")}. Hãy mở Thiết lập dự án hoặc nạp dự án mẫu trước.
            </p>
          </div>
        </div>
        <button type="button" className="button primary" onClick={openSetupFromGate}>
          Mở Thiết lập dự án <ArrowRight size={15} aria-hidden="true" />
        </button>
      </section>
    );
  }
  const byokActive = byok.enabled && Boolean(byok.apiKey.trim());
  const geminiConfigured = byokActive || Boolean(aiStatus?.configured);
  const aiStatusText = byokActive
    ? "Gemini: BYOK (trực tiếp)"
    : aiStatusLoading && !aiStatus
      ? "Gemini: Đang kiểm tra…"
      : geminiConfigured ? "Gemini: Sẵn sàng" : "Gemini: Chưa cấu hình key";

  function handleCreateScaffold() {
    const parsedCount = parseScaffoldCount(scaffoldCountInput);
    const parsedLines = parseScaffoldLines(scaffoldNamesInput);
    if (scaffoldMode === "count" && parsedCount === null) {
      setScaffoldError(`Nhập số lượng công việc từ 1 đến ${MAX_SCAFFOLD_TASKS}.`);
      return;
    }
    if (scaffoldMode === "list" && parsedLines.length === 0) {
      setScaffoldError("Nhập ít nhất 1 dòng tên công việc.");
      return;
    }
    const created = buildScaffoldTasks({
      existingTasks: ir.tasks,
      usedTaskIds,
      defaultCategory: ir.kanban_config.stages[0] ?? "Coding",
      mode: scaffoldMode,
      count: parsedCount ?? 1,
      lines: parsedLines,
      defaultDuration: parseScaffoldDuration(scaffoldDurationInput),
    });
    if (created.length === 0) return;
    changeProject((current) => ({ ...current, tasks: [...current.tasks, ...created] }));
    setScaffoldError("");
    setScaffoldNamesInput("");
    setSetupWizardOpen(false);
    setFeedback({
      message: `Đã tạo khung ${created.length} công việc (${created[0].id}–${created[created.length - 1].id}). Bạn có thể sửa tên, thời lượng và gán người phụ trách ngay trên bảng.`,
      errors: [],
    });
    goTo("planning", "tasks-heading");
  }

  const startSetupTour = useCallback(() => {
    setActiveTourId("setup");
    setTourStepIndex(0);
    setTourPhase("active");
    setSetupWizardOpen(false);
    setSetupStep(1);
    if (workspace !== "setup") goTo("setup");
  }, [workspace]);

  const startPlanningTour = useCallback(() => {
    setActiveTourId("planning");
    setTourStepIndex(0);
    setTourPhase("active");
    setSetupWizardOpen(false);
    if (workspace !== "planning") goTo("planning");
  }, [workspace]);

  const startRecoveryTour = useCallback(() => {
    setActiveTourId("recovery");
    setTourStepIndex(0);
    setTourPhase("active");
    setSetupWizardOpen(false);
    if (workspace !== "recovery") goTo("recovery");
  }, [workspace]);

  const dismissOnboardingTour = useCallback(() => {
    setTourPhase("hidden");
    if (activeTourId === "recovery") saveRecoveryOnboardingSeen(true);
    else if (activeTourId === "setup") saveOnboardingSeen(true);
  }, [activeTourId]);

  const softHideOnboardingTour = useCallback(() => {
    setTourPhase("hidden");
  }, []);

  const completeOnboardingTour = useCallback((completion: "complete" | "complete-without-acceptance" = "complete") => {
    setTourPhase(completion);
    if (activeTourId === "recovery") saveRecoveryOnboardingSeen(true);
    else if (activeTourId === "setup") saveOnboardingSeen(true);
  }, [activeTourId]);

  useEffect(() => {
    if (tourPhase !== "active" || activeTourId !== "setup") return;
    const activeStep = getTourSteps(activeTourId)[tourStepIndex];
    if (!activeStep) return;
    if (activeStep.modalStage === "closed") {
      setSetupWizardOpen(false);
    } else if (activeStep.modalStage === "step-1") {
      setSetupWizardOpen(true);
      setSetupStep(1);
    } else if (activeStep.modalStage === "step-2") {
      setSetupWizardOpen(true);
      setSetupStep(2);
    }
  }, [tourPhase, activeTourId, tourStepIndex]);

  useEffect(() => {
    if (workspace === "recovery" && accepted && tourPhase === "hidden" && !loadRecoveryOnboardingSeen()) {
      setActiveTourId("recovery");
      setTourStepIndex(0);
      setTourPhase("welcome");
    }
  }, [workspace, accepted, tourPhase]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const menu = settingsMenuRef.current;
      if (!menu?.open) return;
      if (event.target instanceof Node && !menu.contains(event.target)) {
        menu.removeAttribute("open");
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && settingsMenuRef.current?.open) {
        settingsMenuRef.current.removeAttribute("open");
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const stepDone: Record<Workspace, boolean> = {
    setup: setupReady,
    planning: accepted !== null,
    recovery: confirmedProgress !== null,
  };
  const completedStepsCount = Number(stepDone.setup) + Number(stepDone.planning) + Number(stepDone.recovery);
  const sidebarLateDays = proposalDeadline?.daysLate || acceptedAssessment?.daysLate || 0;
  const projectStatusPill = sidebarLateDays > 0
    ? { label: `Trễ ${sidebarLateDays} ngày`, tone: "badge-danger" }
    : accepted !== null
      ? { label: calendar.target_deadline_date ? "Đúng hạn" : "Đã chốt lịch", tone: "badge-success" }
      : proposal !== null
        ? { label: "Chờ chấp nhận", tone: "badge-accent" }
        : projectInitialized
          ? { label: "Chưa tính lịch", tone: "" }
          : { label: "Chưa thiết lập", tone: "" };
  const projectView = (
    <div
      className={`app-shell ${sidebarCollapsed ? "is-sidebar-collapsed" : ""}`}
      onChangeCapture={(event) => {
        if (!(event.target instanceof Element && event.target.closest("[data-recovery-assistant]"))) editVersion.current += 1;
      }}
    >
      <a className="skip-link" href="#project-heading">Đến nội dung dự án</a>
      <p role="status" className="sr-only">{announcement}</p>
      <aside className="app-sidebar" aria-label="Điều hướng dự án">
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-mark"><BrandLensMark /></span>
            <span className="brand-copy">
              <span className="brand-name">Constraint<span className="brand-name-accent">Lens</span></span>
              <span className="brand-tagline">Lập lịch theo ràng buộc</span>
            </span>
          </div>
          <button
            type="button"
            className="button quiet icon-button sidebar-collapse-btn"
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            title={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            onClick={() => {
              const next = !sidebarCollapsed;
              setSidebarCollapsed(next);
              saveSidebarCollapsed(next);
            }}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
          </button>
        </div>

        <div className="sidebar-nav-section">
          <p className="eyebrow sidebar-section-label">Quy trình</p>
          <nav aria-label="Không gian dự án" className="workspace-nav">
            {WORKSPACES.map(({ id, label, icon: Icon }, index) => {
              const locked = id !== "setup" && !projectInitialized;
              return (
                <button
                  key={id}
                  type="button"
                  data-step={String(index + 1)}
                  aria-current={workspace === id ? "page" : undefined}
                  aria-controls={`workspace-${id}`}
                  title={locked ? "Chưa thiết lập dự án — bấm để xem hướng dẫn thiết lập" : `${index + 1}. ${label}`}
                  className={`workspace-link ${locked ? "is-locked" : ""} ${stepDone[id] ? "is-done" : ""}`}
                  onClick={() => goTo(id)}
                >
                  <Icon />
                  <span className="workspace-link-label">{label}</span>
                  {locked ? (
                    <Lock size={13} aria-hidden="true" className="nav-lock" />
                  ) : (
                    stepDone[id] && <Check size={14} aria-hidden="true" className="nav-check" />
                  )}
                  {(id === "setup" && assistant.draft || id === "planning" && proposal && !proposal.plan.recovery ||
                    id === "recovery" && proposal?.plan.recovery) &&
                    <span className="nav-indicator"><span className="sr-only">Có bản xem trước</span></span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-overview">
          <div className="sidebar-project-card">
            <div className="sidebar-project-head">
              <span className="eyebrow">Tiến độ thiết lập</span>
              <span className="sidebar-progress-count tabular-nums">{completedStepsCount}/3</span>
            </div>
            <div className="sidebar-progress-track" aria-hidden="true">
              <span className={stepDone.setup ? "is-done" : ""} />
              <span className={stepDone.planning ? "is-done" : ""} />
              <span className={stepDone.recovery ? "is-done" : ""} />
            </div>
            <div className="project-counts">
              <span><TasksSectionIcon size={15} /> {ir.tasks.length} công việc</span>
              <span><MembersSectionIcon size={15} /> {members.length} thành viên</span>
            </div>
            <div className="sidebar-deadline-row">
              {sidebarLateDays > 0 ? (
                <span className="badge badge-danger">Trễ {sidebarLateDays} ngày</span>
              ) : calendar.target_deadline_date ? (
                <span className="sidebar-deadline-text tabular-nums">Hạn chót: {formatDate(calendar.target_deadline_date)}</span>
              ) : calendar.project_start_date ? (
                <span className="sidebar-deadline-text tabular-nums">Bắt đầu: {formatDate(calendar.project_start_date)}</span>
              ) : (
                <span className="sidebar-deadline-text">Chưa đặt ngày dự án</span>
              )}
            </div>
          </div>

          <div className="sidebar-quick-actions">
            <button
              type="button"
              className="button sidebar-action-btn"
              onClick={resetProject}
              title="Xóa dự án hiện tại để bắt đầu dự án mới"
            >
              <NewProjectIcon size={17} /> <span className="sidebar-label">Dự án mới</span>
            </button>
            <div className="sidebar-json-pair">
              <button
                type="button"
                className="button"
                onClick={() => importInputRef.current?.click()}
                title="Nhập dự án từ tệp JSON"
              >
                <Upload size={14} aria-hidden="true" /> Nhập JSON
              </button>
              <button
                type="button"
                className="button"
                onClick={exportProject}
                title="Xuất dự án ra tệp JSON"
              >
                <Download size={14} aria-hidden="true" /> Xuất JSON
              </button>
            </div>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label="Chọn tệp dự án JSON"
              onChange={(event) => void importProjectFile(event)}
            />
          </div>
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="button sidebar-collapsed-new"
            onClick={resetProject}
            aria-label="Dự án mới"
            title="Xóa dự án hiện tại để bắt đầu dự án mới"
          >
            <NewProjectIcon size={17} />
          </button>
          <details ref={settingsMenuRef} className="sidebar-settings">
            <summary className="sidebar-settings-trigger" title="Cài đặt">
              <span className="sidebar-settings-label-group">
                <Settings size={17} aria-hidden="true" className="sidebar-item-icon" />
                <span className="sidebar-label">Cài đặt</span>
              </span>
              <span className="sidebar-settings-meta">
                <span className={`ai-status-dot ${geminiConfigured ? "is-ready" : "is-missing"}`} aria-hidden="true" />
                <ChevronUp size={14} aria-hidden="true" className="sidebar-settings-chevron" />
              </span>
            </summary>
            <div className="sidebar-settings-panel" role="group" aria-label="Cài đặt ứng dụng">
              <button
                type="button"
                className="sidebar-settings-item ai-status-btn"
                aria-haspopup="dialog"
                title={byokActive ? `BYOK trực tiếp · Model: ${byok.model}` : aiStatus?.model ? `Model máy chủ: ${aiStatus.model} · Bấm để cấu hình BYOK` : "Cài đặt Gemini AI & BYOK"}
                onClick={() => {
                  settingsMenuRef.current?.removeAttribute("open");
                  setAiSettingsOpen(true);
                }}
              >
                <span className="sidebar-settings-item-main">
                  <KeyRound size={15} aria-hidden="true" className="text-[var(--accent)]" />
                  <span>Cài đặt Gemini AI</span>
                </span>
                <span className="sidebar-settings-item-sub">
                  <span className={`ai-status-dot ${geminiConfigured ? "is-ready" : "is-missing"}`} aria-hidden="true" />
                  <span>{aiStatusText}</span>
                </span>
              </button>
              <button
                type="button"
                className="sidebar-settings-item"
                aria-pressed={theme === "light"}
                onClick={toggleTheme}
              >
                <span className="sidebar-settings-item-main">
                  {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
                  <span>Giao diện {theme === "dark" ? "Sáng" : "Tối"}</span>
                </span>
                <span className="sidebar-settings-item-sub">
                  Đang dùng chế độ {theme === "dark" ? "Tối" : "Sáng"}
                </span>
              </button>
            </div>
          </details>
        </div>
      </aside>

      <div className="app-main">
        <header className="project-bar">
          <div className="topbar-primary">
            <div className="project-title-group">
              <span className="project-monogram" aria-hidden="true">{projectInitials(ir.project_name)}</span>
              {renamingProject ? (
                <form className="project-rename-form" onSubmit={(event) => {
                  event.preventDefault();
                  const trimmed = projectNameDraft.trim();
                  if (!trimmed) return;
                  if (trimmed !== ir.project_name) {
                    changeProject((current) => ({ ...current, project_name: trimmed }), false);
                  }
                  setRenamingProject(false);
                }}>
                  <input autoFocus aria-label="Tên dự án" className="control project-rename-input" maxLength={120}
                    value={projectNameDraft} onChange={(event) => setProjectNameDraft(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Escape") setRenamingProject(false); }} />
                  <button className="button" type="submit" disabled={!projectNameDraft.trim()}>Lưu tên</button>
                  <button className="button quiet" type="button" onClick={() => setRenamingProject(false)}>Hủy</button>
                </form>
              ) : (
                <>
                  <h1 id="project-heading" tabIndex={-1} className="min-w-0 break-words text-sm font-semibold">{ir.project_name}</h1>
                  <button type="button" className="button quiet icon-button" aria-label="Đổi tên dự án" title="Đổi tên dự án"
                    onClick={() => { setProjectNameDraft(ir.project_name); setRenamingProject(true); }}>
                    <Pencil size={13} aria-hidden="true" />
                  </button>
                  <span className={`badge project-status-pill ${projectStatusPill.tone}`}>
                    <span className="project-status-dot" aria-hidden="true" />
                    {projectStatusPill.label}
                  </span>
                </>
              )}
            </div>
            <div className="project-bar-actions">
              {members.length > 0 && (
                <div className="project-avatar-stack" aria-label={`${members.length} thành viên tham gia`}>
                  {members.slice(0, 3).map((member) => (
                    <span
                      key={member.id}
                      className="project-avatar"
                      data-tone={memberColorIndex(member.id, members)}
                      title={member.name}
                    >
                      {memberInitials(member.name)}
                    </span>
                  ))}
                  {members.length > 3 && (
                    <span
                      className="project-avatar is-overflow"
                      title={members.slice(3).map((member) => member.name).join(", ")}
                    >
                      +{members.length - 3}
                    </span>
                  )}
                </div>
              )}
              <button type="button" className="button theme-toggle-btn"
                aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                aria-pressed={theme === "light"}
                title={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                onClick={toggleTheme}>
                {theme === "dark" ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
                {theme === "dark" ? "Sáng" : "Tối"}
              </button>
              <HelpButton />
            </div>
          </div>
          {importError && (
            <div className="project-bar-alert">
              <div role="alert" className="notice error flex items-center justify-between gap-3">
                <span>{importError}</span>
                <button type="button" className="button quiet icon-button" aria-label="Đóng thông báo lỗi"
                  onClick={() => setImportError("")}><X size={14} aria-hidden="true" /></button>
              </div>
            </div>
          )}
        </header>

      <main className="min-w-0">

        <div className="workspace">
          <section id="workspace-setup" aria-labelledby="setup-heading" hidden={workspace !== "setup"} className="workspace-view setup-view">
            <div className="panel page-heading setup-hero-card">
              <div>
                <h2 id="setup-heading" tabIndex={-1}>Thiết lập dự án</h2>
                <p>Nhập thông tin, ràng buộc và nhân sự để tự động xếp lịch tối ưu.</p>
              </div>
              <button
                type="button"
                className="button primary setup-hero-cta"
                data-tour="open-setup-modal"
                onClick={() => {
                  setSetupWizardOpen(true);
                  setSetupStep(1);
                }}
              >
                Thiết lập dự án <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
            {setupNotice && (
              <div role={setupNotice.kind === "error" ? "alert" : "status"}
                className={`notice ${setupNotice.kind} flex flex-wrap items-center justify-between gap-3`}>
                <p className="font-medium">{setupNotice.message}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {setupNotice.action && (
                    <button type="button" className="button" onClick={() => {
                      const action = setupNotice.action!;
                      if (action.openSetup) {
                        setSetupNotice(null);
                        setSetupWizardOpen(true);
                        setSetupStep(hasBasicsReady ? 2 : 1);
                        return;
                      }
                      if (action.view) goTo(action.view, action.target);
                    }}>
                      {setupNotice.action.label} <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" className="button quiet icon-button" aria-label="Đóng thông báo"
                    onClick={() => setSetupNotice(null)}><X size={14} aria-hidden="true" /></button>
                </div>
              </div>
            )}
            <section className="panel quickstart-card" aria-labelledby="quickstart-heading">
              <div className="section-bar">
                <div className="min-w-0">
                  <h3 id="quickstart-heading" className="section-title">
                    <QuickStartIcon size={22} className="section-icon" /> Hướng dẫn nhanh · Quy trình 3 bước
                  </h3>
                  {!quickStartCollapsed && (
                    <p className="helper mt-1">
                      Chuẩn bị công việc &amp; ngày ở Thiết lập, phân công &amp; tối ưu lịch bằng CP-SAT ở Kế hoạch, rồi cập nhật thực tế ở Tiến độ. Dữ liệu tự lưu trên trình duyệt.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="button guide-trigger" onClick={startSetupTour}>
                    <CompassTourIcon size={18} /> Hướng dẫn thiết lập
                  </button>
                  <button type="button" className="button quiet" aria-expanded={!quickStartCollapsed}
                    onClick={() => {
                      const next = !quickStartCollapsed;
                      setQuickStartCollapsed(next);
                      saveQuickStartCollapsed(next);
                    }}>
                    {quickStartCollapsed ? <><ChevronDown size={15} aria-hidden="true" /> Mở hướng dẫn</> : <><ChevronUp size={15} aria-hidden="true" /> Thu gọn</>}
                  </button>
                </div>
              </div>
              {!quickStartCollapsed && (
                <ol className="quickstart-steps" aria-label="Tiến trình thiết lập và lập lịch">
                  {[
                    { id: "setup" as const, step: "Bước 1", title: "Thiết lập", detail: setupReady ? "Đã đủ công việc, ngày & thành viên" : "Thêm việc, ngày bắt đầu & thành viên" },
                    { id: "planning" as const, step: "Bước 2", title: "Kế hoạch", detail: accepted ? "Đã chấp nhận lịch tham chiếu" : "Phân công & bấm Tính lịch ban đầu" },
                    { id: "recovery" as const, step: "Bước 3", title: "Tiến độ", detail: confirmedProgress ? "Đã ghi nhận báo cáo tiến độ" : "Cập nhật Kanban & lập lại lịch" },
                  ].map((item) => (
                    <li key={item.id} className={`quickstart-step ${stepDone[item.id] ? "is-done" : ""}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="eyebrow">{item.step}</span>
                        <span className={`badge ${stepDone[item.id] ? "badge-success" : ""}`}>
                          {stepDone[item.id] ? "Hoàn tất" : "Chưa xong"}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold">{item.title}</p>
                      <p className="helper mt-0.5">{item.detail}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="panel setup-hub-card" data-tour="setup-hub" aria-labelledby="setup-hub-heading">
              <div className="section-bar">
                <div>
                  <h3 id="setup-hub-heading" className="section-title">
                    <SetupHubIcon size={22} className="section-icon" /> Tổng quan dự án
                  </h3>
                  <p className="helper mt-1">
                    Tóm tắt thông tin hiện tại và quản lý sao lưu dự án bằng tệp JSON.
                  </p>
                </div>
              </div>
              <dl className="setup-summary-strip">
                <div className="setup-summary-item" data-stat="members">
                  <dt><Users size={14} aria-hidden="true" className="setup-summary-icon" /> Thành viên</dt>
                  <dd className="tabular-nums">{members.length > 0 ? `${members.length} người` : "Chưa thêm"}</dd>
                </div>
                <div className="setup-summary-item" data-stat="start">
                  <dt><CalendarDays size={14} aria-hidden="true" className="setup-summary-icon" /> Ngày bắt đầu</dt>
                  <dd className="tabular-nums">{calendar.project_start_date ? formatDate(calendar.project_start_date) : "Chưa đặt"}</dd>
                </div>
                <div className="setup-summary-item" data-stat="deadline">
                  <dt><Flag size={14} aria-hidden="true" className="setup-summary-icon" /> Hạn chót</dt>
                  <dd className="tabular-nums">{calendar.target_deadline_date ? formatDate(calendar.target_deadline_date) : "Tùy chọn"}</dd>
                </div>
                <div className="setup-summary-item" data-stat="tasks">
                  <dt><ListChecks size={14} aria-hidden="true" className="setup-summary-icon" /> Công việc</dt>
                  <dd className="tabular-nums">{ir.tasks.length} việc</dd>
                </div>
              </dl>
              <div className="setup-json-bar" data-tour="setup-json">
                <div>
                  <p className="text-xs font-semibold">Tệp dự án (JSON)</p>
                  <p className="helper">Khôi phục nhanh toàn bộ dự án từ tệp đã lưu hoặc tải bản sao dự phòng.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="button" onClick={() => importInputRef.current?.click()}>
                    <Upload size={14} aria-hidden="true" /> Nhập JSON
                  </button>
                  <button type="button" className="button" onClick={exportProject}>
                    <Download size={14} aria-hidden="true" /> Xuất JSON
                  </button>
                </div>
              </div>
            </section>
            {assistant.step === "review" && assistant.draft && (
              <DraftEditor result={assistant.draft} confirming={assistant.phase === "confirming"} error={assistant.error}
                blocked={applyBlocked} onChange={assistant.changeDraft} onConfirm={() => void assistant.confirm()}
                onClose={() => {
                  assistant.describe();
                  setSetupWizardOpen(true);
                  setSetupStep(2);
                  setTaskCreateMode("ai");
                }}
                onBack={() => {
                  assistant.revisitQuestions();
                  setSetupWizardOpen(true);
                  setSetupStep(2);
                  setTaskCreateMode("ai");
                }}
                onStop={assistant.cancelRequest} />
            )}
            <details className="setup-presets-disclosure" data-tour="setup-presets">
              <summary className="setup-presets-summary">
                <span>Kịch bản &amp; mẫu chạy thử (dành cho giai đoạn kiểm thử)</span>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className="setup-source setup-presets-body">
                <label className="field">Kịch bản & mẫu chạy thử
                  <select className="control w-full" value={selectedPreset} onChange={(event) => {
                    const key = event.target.value;
                    if (key.startsWith("ready:")) {
                      const demo = readyDemos.find((item) => `ready:${item.id}` === key);
                      if (demo) loadReadyDemo(demo);
                      return;
                    }
                    const selected = presets[key];
                    if (!selected) return;
                    if (!dirty) {
                      assistant.cancelRequest();
                      loadProject(selected, key);
                      return;
                    }
                    setPendingConfirm({
                      title: "Thay thế dự án hiện tại?",
                      message: `Nạp kịch bản "${key}" và bỏ các thay đổi đang chỉnh sửa?`,
                      confirmLabel: "Thay thế dự án",
                      cancelLabel: "Hủy",
                      tone: "warning",
                      onConfirm: () => {
                        assistant.cancelRequest();
                        loadProject(selected, key);
                      },
                    });
                  }}>
                    <option value="" disabled>Chọn mẫu chạy thử hoặc kịch bản mẫu</option>
                    <optgroup label="Mẫu chạy thử ngay (đủ ngày & phân công)">
                      {readyDemos.map((demo) => (
                        <option key={demo.id} value={`ready:${demo.id}`}>{demo.label}</option>
                      ))}
                    </optgroup>
                    {Object.keys(presets).length > 0 && (
                      <optgroup label="Kịch bản mẫu ban đầu (từ máy chủ)">
                        {Object.keys(presets).map((name) => <option key={name} value={name}>{name}</option>)}
                      </optgroup>
                    )}
                  </select>
                </label>
                <p className="helper -mt-2">
                  {selectedPreset.startsWith("ready:")
                    ? readyDemos.find((item) => `ready:${item.id}` === selectedPreset)?.summary
                    : "Gồm 2 mẫu chạy ngay (có sẵn ngày, thành viên & phân công) và 4 kịch bản mẫu ban đầu (luồng chuẩn, nghẽn cổ chai, vòng lặp DAG, microservices)."}
                </p>
                {presetError && (
                  <div role="alert" className="notice error">
                    <p>{presetError}</p>
                    <button className="button mt-2" onClick={() => {
                      setPresetError("");
                      setPresetRequest((number) => number + 1);
                    }}>Tải lại kịch bản</button>
                  </div>
                )}
              </div>
            </details>
          </section>

          <section id="workspace-planning" aria-labelledby="planning-heading" hidden={workspace !== "planning"} className="workspace-view">
            <div className="page-heading">
              <div>
                <h2 id="planning-heading" tabIndex={-1}>Kế hoạch</h2>
                <p>Phân công công việc và xem lịch dự kiến của nhóm.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="button guide-trigger" onClick={startPlanningTour}>
                  <CompassTourIcon size={18} /> Hướng dẫn kế hoạch
                </button>
                <button className="button" data-tour="planning-add-task" disabled={!projectInitialized} onClick={() => openTaskEditor("new")}><Plus size={16} aria-hidden="true" /> Thêm công việc</button>
              </div>
            </div>
            {!projectInitialized && renderSetupGate("Kế hoạch")}
            <div ref={lockWorkspaceBodyRef} className={`workspace-body space-y-6 ${!projectInitialized ? "is-locked" : ""}`} aria-disabled={!projectInitialized || undefined}>
            <section className="panel section-pad space-y-3" aria-labelledby="solve-heading">
              <div className="section-bar">
                <div>
                  <SectionTitle id="solve-heading" icon={GanttSectionIcon}>Lập lịch</SectionTitle>
                  <p className="helper mt-1">Chỉnh ngày trực tiếp tại đây (đồng bộ với Thiết lập), tính theo ngày dương lịch kể cả cuối tuần.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button className="button" data-tour="validate-initial" disabled={!!phase || localErrors.length > 0}
                    aria-describedby={localErrors.length ? "solve-requirements" : undefined} onClick={() => void validateProject(false)}>Kiểm tra</button>
                  <button className="button primary schedule-action" data-tour="solve-initial" disabled={!!phase || localErrors.length > 0 || planningNeedsReport}
                    aria-describedby={planningNeedsReport ? "planning-progress-required" : localErrors.length ? "solve-requirements" : undefined}
                    onClick={() => void validateProject(true)}>
                    {planningPhase && planningPhase !== "validating" ? <LoaderCircle size={15} className="busy-icon" aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
                    {planningPhase && planningPhase !== "validating" ? REQUEST_STATUS[planningPhase]
                      : accepted || hasPlanningResult ? "Lập lịch lại" : "Tính lịch ban đầu"}
                  </button>
                </div>
              </div>
              <div className="planning-calendar-fields">
                <DateField label="Ngày bắt đầu dự án" value={dateInputs.start} required quickToday
                  onChange={(value) => changeCalendar("start", value)} />
                <DateField label="Hạn chót (tùy chọn)" value={dateInputs.deadline} min={calendar.project_start_date || undefined}
                  onChange={(value) => changeCalendar("deadline", value)} />
              </div>
              {planningPhase === "validating" && <p className="helper">{REQUEST_STATUS.validating}</p>}
              {confirmedAsOf && <p className="helper">Báo cáo dùng để lập lại lịch: đã xác nhận đến hết <time dateTime={confirmedAsOf}>{formatDate(confirmedAsOf)}</time>.</p>}
              {planningNeedsReport && <div id="planning-progress-required" className="notice warning">
                <p role="status">Báo cáo tiến độ có thay đổi chưa được áp dụng.</p>
                <button className="text-link underline" onClick={() => goTo("recovery", "progress-heading")}>
                  Đến báo cáo tiến độ
                </button>
              </div>}
              {durationWarnings.length > 0 && (
                <div className="notice warning" role="status">
                  <p className="font-semibold">Cảnh báo thời lượng vượt hạn chót (vẫn có thể lập lịch để xem số ngày trễ)</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {durationWarnings.map((warning, index) => <li key={index}>{warning}</li>)}
                  </ul>
                </div>
              )}
              {localErrors.length > 0 && (
                <div id="solve-requirements" className="notice warning">
                  <p className="font-semibold">Cần hoàn tất trước khi lập lịch</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4" aria-label="Điều kiện lập lịch">
                    {localErrors.map((error, index) => <li key={index}>{error}</li>)}
                  </ul>
                </div>
              )}
              {feedback && (
                <div className={`notice ${feedback.errors.length ? "error" : "success"}`}
                  role={feedback.errors.length ? "alert" : undefined}>
                  <p className="font-medium">{feedback.message}</p>
                  {feedback.errors.length > 0 && (
                    <ul className="mt-1 list-disc space-y-1 whitespace-pre-line pl-4">
                      {feedback.errors.map((error, index) => <li key={index}>{error}</li>)}
                    </ul>
                  )}
                  {(accepted || proposal) && !feedback.errors.length && (
                    <a href={proposal?.source === "planning" ? "#schedule-proposal" : "#schedule-heading"} className="text-link mt-1 inline-flex items-center gap-1">
                      Xem lịch <ArrowDown size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </section>
            <section aria-labelledby="tasks-heading" data-tour="planning-tasks" className="space-y-2">
              <div className="section-bar">
                <SectionTitle id="tasks-heading" icon={TasksSectionIcon}>Công việc</SectionTitle>
                {unassigned > 0 && <span className="badge badge-warning">{unassigned} chưa phân công</span>}
              </div>
              <TaskTable tasks={ir.tasks} members={members} lockedTasks={lockedTasks} onEdit={openTaskEditor} onAdd={() => openTaskEditor("new")}
                onInlineUpdate={(index, patch) => updateTask(index, patch)}
                onAssign={(index, assignee_id) => updateTask(index, { assignee_id })} />
            </section>
            <section aria-labelledby="schedule-heading" data-tour="schedule-section" className="space-y-3">
              <SectionTitle id="schedule-heading" icon={GanttSectionIcon}>Gantt · Lịch dự kiến</SectionTitle>
              {plans.stale && <p className="notice warning" role="status">Đã bỏ đề xuất vì dữ liệu thay đổi. Hãy lập lịch lại.</p>}
              {proposal?.source === "planning" && renderProposal()}
              {accepted ? (() => {
                const acceptedContext = workspace === "planning" && proposal?.source !== "planning"
                  ? acceptedRecoveryContext(plans, instance)
                  : null;
                return (
                  <section className="panel section-pad space-y-3" aria-labelledby="accepted-heading">
                    <div className="section-bar">
                      <h4 id="accepted-heading" className="text-sm font-semibold">Lịch đang áp dụng</h4>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`badge ${outdated || acceptedAssessment?.daysLate ? "badge-warning" : "badge-success"}`}>{outdated ? "Cần cập nhật" : "Đã chấp nhận"}</span>
                        {acceptedContext && <RecoveryAssistant key={acceptedContext.key} context={acceptedContext} baseUrl={API_BASE} />}
                      </div>
                    </div>
                    {!!acceptedAssessment?.daysLate && <DeadlineWarning assessment={acceptedAssessment} accepted onRevise={revisePlan} />}
                    {outdated && <p className="notice warning">Dữ liệu dự án đã thay đổi. Chọn Lập lịch lại để xem lịch cập nhật.</p>}
                    {progressNotice}
                    <Schedule plan={accepted} members={members} deadline={acceptedDeadline ?? null} />
                  </section>
                );
              })() : !proposal && (
                <div className="empty-state" role="status">
                  <HelpSectionIcon size={22} />
                  <div><p className="font-medium text-zinc-100">Chưa có lịch dự kiến</p><p>Chọn ngày bắt đầu, phân công công việc rồi tính lịch ban đầu.</p></div>
                </div>
              )}
            </section>
            </div>
          </section>

          <section id="workspace-recovery" aria-labelledby="recovery-heading" hidden={workspace !== "recovery"} className="workspace-view">
            <div className="page-heading">
              <div>
                <h2 id="recovery-heading" tabIndex={-1}>Tiến độ và lập lại lịch</h2>
                <p>Cập nhật công việc thực tế và xem tác động đến lịch dự án.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="button guide-trigger" onClick={startRecoveryTour}>
                  <CompassTourIcon size={18} /> Hướng dẫn tiến độ
                </button>
                {accepted && <a className="button" href="#progress-heading">Báo cáo tiến độ <ArrowDown size={15} aria-hidden="true" /></a>}
              </div>
            </div>
            {!projectInitialized && renderSetupGate("Tiến độ")}
            <div ref={lockWorkspaceBodyRef} className={`workspace-body space-y-6 ${!projectInitialized ? "is-locked" : ""}`} aria-disabled={!projectInitialized || undefined}>
            <section aria-labelledby="kanban-heading" data-tour="recovery-kanban" className="space-y-3">
              <div className="section-bar">
                <SectionTitle id="kanban-heading" icon={KanbanSectionIcon}>Bảng Kanban</SectionTitle>
                <p className="helper">Kéo thẻ hoặc chọn Di chuyển để cập nhật trạng thái.</p>
              </div>
              {progressNotice}
              <Kanban key={instance} tasks={ir.tasks} members={members} lockedTasks={lockedTasks} onEdit={openTaskEditor}
                dependencyConflicts={dependencyConflicts} acceptedPlan={accepted} deadline={acceptedDeadline ?? null}
                onMove={(index, status) => updateTask(index, { status }, false)} />
            </section>
            <ProgressEditor key={instance} calendar={calendar} tasks={ir.tasks} asOf={asOf} asOfInput={asOfInput} entries={entries} completed={completed}
              acceptedPlan={accepted} minimumAsOf={minimumAsOf} canRequest={!phase && !localErrors.length && validReportingDate}
              projectNeedsCorrections={localErrors.length > 0} onOpenPlanning={() => goTo("planning", "solve-heading")}
              phase={progressPhase} pendingMessage={progressPhase ? REQUEST_STATUS[progressPhase] : ""}
              feedback={progressFeedback} hasProposal={proposal?.source === "progress"}
              hasPendingEdits={planningNeedsReport} confirmedAsOf={confirmedAsOf}
              todoReview={todoReview} todoConfirmed={todoConfirmed} onOpenKanban={() => goTo("recovery", "kanban-heading")}
              onConfirmTodo={invalidateProposal}
              onStatusChange={(index, status) => updateTask(index, { status }, false)}
              onDateChange={changeProgressDate}
              onEntryChange={changeProgressEntry}
              onRequest={(solve) => void requestRecovery(solve)} />
            <section aria-labelledby="recovery-comparison-heading" data-tour="recovery-comparison" className="space-y-3">
              <div className="section-bar">
                <SectionTitle id="recovery-comparison-heading" icon={GanttSectionIcon}>So sánh kế hoạch</SectionTitle>
                <div className="flex flex-wrap items-center gap-3">
                  {workspace === "recovery" && accepted && proposal?.source !== "progress" && !comparisonPair({ ...plans, proposal: null }) && (() => {
                    const singleAcceptedContext = acceptedRecoveryContext(plans, instance);
                    return singleAcceptedContext && <RecoveryAssistant key={singleAcceptedContext.key} context={singleAcceptedContext} baseUrl={API_BASE} />;
                  })()}
                  {accepted && <button className="text-link" onClick={() => goTo("planning", "schedule-heading")}>Xem lịch đang áp dụng</button>}
                </div>
              </div>
              {plans.stale && accepted && <p className="notice warning" role="status">Đã bỏ đề xuất vì dữ liệu thay đổi. Hãy tính lại lịch.</p>}
              {proposal?.source === "progress" ? renderProposal() : (
                <PlanComparison plans={{ ...plans, proposal: null }}
                  historyExplanation={(reference) => {
                    if (workspace !== "recovery") return null;
                    const context = acceptedRecoveryContext(plans, instance, reference);
                    return context && <RecoveryAssistant key={context.key} context={context} baseUrl={API_BASE} />;
                  }} />
              )}
            </section>
            </div>
          </section>
        </div>
      </main>
      </div>
      {setupWizardOpen && editing === null && (
        <div
          className="setup-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSetupWizardOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-modal-title"
            className="panel setup-modal"
          >
            <header className="section-bar">
              <div>
                <h3 id="setup-modal-title" className="section-title">
                  <SetupHubIcon size={22} className="section-icon" /> Thiết lập dự án
                </h3>
                <p className="helper mt-0.5">
                  {setupStep === 1
                    ? "Bước 1/2 · Nhập ngày dự án và danh sách thành viên trước khi tạo công việc."
                    : "Bước 2/2 · Tạo khung công việc nhanh hoặc nhờ Gemini AI lập bản nháp."}
                </p>
              </div>
              <button
                type="button"
                className="button quiet icon-button"
                aria-label="Đóng cửa sổ thiết lập"
                onClick={() => setSetupWizardOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <div className="setup-modal-progress" aria-hidden="true">
              <div className="setup-modal-progress-bar" style={{ width: setupStep === 1 ? "50%" : "100%" }} />
            </div>

            <div className="setup-stepper">
              <div className="setup-step-tabs" role="tablist" aria-label="Các bước thiết lập dự án">
                <button
                  type="button"
                  className="setup-step-btn"
                  aria-current={setupStep === 1 ? "step" : undefined}
                  onClick={() => setSetupStep(1)}
                >
                  <span>1. Thành viên &amp; Ngày</span>
                  {hasBasicsReady && <Check size={14} aria-hidden="true" className="text-[var(--success)]" />}
                </button>
                <button
                  type="button"
                  className="setup-step-btn"
                  disabled={!hasBasicsReady}
                  aria-current={setupStep === 2 ? "step" : undefined}
                  title={!hasBasicsReady ? "Hoàn tất ngày bắt đầu và ít nhất 1 thành viên trước" : undefined}
                  onClick={() => setSetupStep(2)}
                >
                  <span>2. Tạo công việc</span>
                  {ir.tasks.length > 0 && <span className="badge badge-success">{ir.tasks.length} việc</span>}
                </button>
              </div>
            </div>

            {setupStep === 1 ? (
              <div key="step-1" data-tour="setup-step-1" className="setup-wizard-panel setup-stage-enter is-from-left">
                <section aria-labelledby="calendar-heading" data-tour="setup-calendar">
                  <SectionTitle id="calendar-heading" icon={CalendarSectionIcon}>Lịch dự án</SectionTitle>
                  <div className="setup-calendar-fields">
                    <DateField label="Ngày bắt đầu dự án" value={dateInputs.start} required quickToday
                      onChange={(value) => changeCalendar("start", value)} />
                    <DateField label="Hạn chót (tùy chọn)" value={dateInputs.deadline} min={calendar.project_start_date || undefined}
                      onChange={(value) => changeCalendar("deadline", value)} />
                  </div>
                  <p className="helper mt-2">Lịch tính theo ngày dương lịch, kể cả cuối tuần.</p>
                </section>
                <div className="section-rule" data-tour="setup-members">
                  <Members key={instance} members={members} tasks={ir.tasks} onAdd={addMember}
                    onRename={(id, name) => {
                      if (members.find((member) => member.id === id)?.name === name) return;
                      changeProject((current) => ({
                        ...current,
                        members: current.members?.map((member) => member.id === id ? { ...member, name } : member),
                      }), false);
                    }}
                    onRemove={(id) => {
                      if (ir.tasks.some((task) => task.assignee_id === id)) return;
                      changeProject((current) => ({ ...current, members: current.members?.filter((member) => member.id !== id) }));
                    }} />
                </div>
                <div className="setup-wizard-footer">
                  <span className="helper">
                    {!hasBasicsReady
                      ? !calendar.project_start_date || dateErrors.length > 0
                        ? members.length === 0
                          ? "Hãy đặt ngày bắt đầu hợp lệ và thêm ít nhất 1 thành viên để tiếp tục."
                          : "Hãy đặt ngày bắt đầu hợp lệ để tiếp tục."
                        : "Hãy thêm ít nhất 1 thành viên để tiếp tục."
                      : "Đã đủ thông tin cơ bản. Sang bước tạo công việc."}
                  </span>
                  <button
                    type="button"
                    className="button primary"
                    data-tour="setup-next-step"
                    disabled={!hasBasicsReady}
                    onClick={() => setSetupStep(2)}
                  >
                    Tiếp theo: Tạo công việc <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div key="step-2" data-tour="setup-step-2" className="setup-wizard-panel setup-stage-enter is-from-right">
                <div className="section-bar">
                  <SectionTitle id="source-heading" icon={TasksSectionIcon}>Tạo công việc</SectionTitle>
                  <div
                    className="setup-mode-switch"
                    data-tour="setup-mode-switch"
                    data-active={taskCreateMode === "ai" ? "1" : "0"}
                    role="group"
                    aria-label="Cách tạo công việc"
                  >
                    <span className="setup-mode-thumb" aria-hidden="true" />
                    <button
                      type="button"
                      className="setup-mode-btn"
                      aria-pressed={taskCreateMode === "manual"}
                      onClick={() => setTaskCreateMode("manual")}
                    >
                      Thủ công
                    </button>
                    <button
                      type="button"
                      className="setup-mode-btn"
                      data-tour="setup-ai-tab"
                      aria-pressed={taskCreateMode === "ai"}
                      onClick={() => setTaskCreateMode("ai")}
                    >
                      Mô tả cho AI
                    </button>
                  </div>
                </div>
                {!hasBasicsReady && (
                  <p className="notice warning">
                    Bạn chưa đặt ngày bắt đầu hoặc thành viên ở Bước 1 — hãy quay lại Bước 1 để bổ sung trước khi lập lịch.
                  </p>
                )}

                <div
                  key={taskCreateMode}
                  className={`setup-pane-enter ${taskCreateMode === "ai" ? "is-from-right" : "is-from-left"}`}
                >
                  {taskCreateMode === "manual" ? (
                    <div className="setup-manual-grid">
                      <section className="setup-scaffold-card" aria-labelledby="scaffold-heading">
                        <div className="section-bar">
                          <h4 id="scaffold-heading" className="text-sm font-semibold">Tạo khung dự án</h4>
                          <div
                            className="setup-mode-switch is-compact"
                            data-tour="setup-scaffold-mode"
                            data-active={scaffoldMode === "list" ? "1" : "0"}
                            role="group"
                            aria-label="Kiểu tạo khung"
                          >
                            <span className="setup-mode-thumb" aria-hidden="true" />
                            <button
                              type="button"
                              className="setup-mode-btn"
                              aria-pressed={scaffoldMode === "count"}
                              onClick={() => { setScaffoldMode("count"); setScaffoldError(""); }}
                            >
                              Theo số lượng
                            </button>
                            <button
                              type="button"
                              className="setup-mode-btn"
                              aria-pressed={scaffoldMode === "list"}
                              onClick={() => { setScaffoldMode("list"); setScaffoldError(""); }}
                            >
                              Dán danh sách
                            </button>
                          </div>
                        </div>
                        <p className="helper">
                          Sinh sẵn nhiều công việc nối tiếp rồi chuyển sang bảng Kế hoạch để điền tên, thời lượng và người phụ trách trực tiếp trên từng ô.
                        </p>
                        <div
                          key={scaffoldMode}
                          className={`setup-pane-enter ${scaffoldMode === "list" ? "is-from-right" : "is-from-left"}`}
                        >
                          {scaffoldMode === "count" ? (
                            <div className="space-y-2">
                              <div className="setup-scaffold-fields">
                                <label className="field">Số lượng công việc (1–{MAX_SCAFFOLD_TASKS})
                                  <input type="number" min={1} max={MAX_SCAFFOLD_TASKS} step={1} inputMode="numeric"
                                    className="control tabular-nums" value={scaffoldCountInput}
                                    onChange={(event) => { setScaffoldCountInput(event.target.value); setScaffoldError(""); }} />
                                </label>
                                <label className="field">Thời lượng mặc định (ngày)
                                  <input type="number" min={1} step={1} inputMode="numeric"
                                    className="control tabular-nums" value={scaffoldDurationInput}
                                    onChange={(event) => setScaffoldDurationInput(event.target.value)} />
                                </label>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="helper">Chọn nhanh:</span>
                                {["3", "5", "8"].map((presetCount) => (
                                  <button key={presetCount} type="button" className="button quiet gantt-seg-btn"
                                    onClick={() => { setScaffoldCountInput(presetCount); setScaffoldError(""); }}>
                                    {presetCount} việc
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <label className="field">Danh sách tên công việc (mỗi dòng 1 việc)
                                <textarea rows={4} className="control w-full" value={scaffoldNamesInput}
                                  placeholder={"Thiết kế giao diện\nXây dựng API\nKiểm thử tích hợp"}
                                  onChange={(event) => { setScaffoldNamesInput(event.target.value); setScaffoldError(""); }} />
                              </label>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="flex items-center gap-2 text-xs text-zinc-400">Thời lượng mặc định (ngày)
                                  <input type="number" min={1} step={1} inputMode="numeric"
                                    className="control w-20 tabular-nums" value={scaffoldDurationInput}
                                    onChange={(event) => setScaffoldDurationInput(event.target.value)} />
                                </label>
                                <span className="badge tabular-nums">{parseScaffoldLines(scaffoldNamesInput).length} dòng hợp lệ</span>
                              </div>
                            </div>
                          )}
                        </div>
                        {scaffoldError && <p role="alert" className="date-error">{scaffoldError}</p>}
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" className="button primary" data-tour="setup-scaffold-btn" onClick={handleCreateScaffold}>
                            Tạo khung &amp; sang Kế hoạch <ArrowRight size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </section>

                      <section className="setup-manual-card" aria-labelledby="single-manual-heading">
                        <h4 id="single-manual-heading" className="text-sm font-semibold">Thêm từng công việc chi tiết</h4>
                        <p className="helper">
                          Mở biểu mẫu để nhập đầy đủ tên, thời lượng, danh mục, công việc tiên quyết và người phụ trách cho từng việc.
                        </p>
                        <button type="button" className="button" data-tour="setup-manual-add" aria-label="Thêm công việc thủ công" onClick={() => openTaskEditor("new")}>
                          <Plus size={15} aria-hidden="true" /> Thêm thủ công
                        </button>
                      </section>
                    </div>
                  ) : (
                    <div data-tour="setup-ai-pane">
                      <PlanningInput assistant={assistant} applyBlocked={applyBlocked} onResetProject={resetProject} />
                    </div>
                  )}
                </div>

                <div className="setup-wizard-footer">
                  <button type="button" className="button" onClick={() => setSetupStep(1)}>
                    Quay lại Bước 1
                  </button>
                  <button type="button" className="button primary" data-tour="setup-finish-btn" onClick={() => {
                    setSetupWizardOpen(false);
                    goTo("planning");
                  }}>
                    Xong · Sang Kế hoạch <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {editedTask && (
        <TaskDialog task={editedTask} tasks={ir.tasks} members={members} onSave={saveTask} planningOnly={workspace !== "recovery"}
          lockId={typeof editing === "number" && protectTaskIdentity(editedTask)}
          onRemove={typeof editing === "number" && !protectTaskIdentity(editedTask) ? () => removeTask(editing) : undefined}
          onClose={() => setEditing(null)} />
      )}
      {aiSettingsOpen && (
        <AiSettingsDialog
          aiStatus={aiStatus}
          loading={aiStatusLoading}
          byok={byok}
          onSaveByok={(next) => setByok(next)}
          onRefreshStatus={() => refreshAiStatus()}
          onClose={() => setAiSettingsOpen(false)}
        />
      )}
      {pendingConfirm && (
        <ConfirmDialog
          confirm={pendingConfirm}
          onClose={() => setPendingConfirm(null)}
        />
      )}
      {(() => {
        const unconfirmedActiveTasks = ir.tasks.filter(
          (task) => !completed.has(task.id) && (task.status === "Done" || task.status === "Doing"),
        );
        const missingProgressTaskIds = unconfirmedActiveTasks
          .filter((task) =>
            task.status === "Done"
              ? !parseDateInput(entries.get(task.id) ?? "")
              : parseRemainingDuration(entries.get(task.id) ?? "") === null,
          )
          .map((task) => task.id);
        const hasAllProgressEntries = unconfirmedActiveTasks.length > 0 && missingProgressTaskIds.length === 0;
        const needsTodoConfirmation = todoReview.length > 0 && !todoConfirmed;
        return (
          <OnboardingTour
            tourId={activeTourId}
            phase={tourPhase}
            stepIndex={tourStepIndex}
            workspace={workspace}
            paused={editing !== null || aiSettingsOpen || pendingConfirm !== null}
            signals={{
              workspace,
              setupWizardOpen,
              setupStep,
              taskCreateMode,
              hasStartDate: Boolean(calendar.project_start_date) && dateErrors.length === 0,
              hasBasicsReady,
              memberCount: members.length,
              taskCount: ir.tasks.length,
              unassignedCount: unassigned,
              localErrorCount: localErrors.length,
              setupReady,
              hasPlanningProposal: proposal?.source === "planning",
              hasAccepted: Boolean(accepted),
              statusDependencyConflict: dependencyConflicts.values().next().value,
              completionDateConflict: activeTourId === "recovery" && tourPhase === "active"
                ? findCompletionDateConflict(ir.tasks, draftProgress.taskProgress, calendar.project_start_date, asOf)
                : undefined,
              lockedTasks,
              hasProgressStatusChange:
                ir.tasks.some((task) => task.status === "Doing" || task.status === "Done") ||
                !matchesReportedStatuses(ir.tasks, planningProgress),
              hasReportDate: Boolean(asOf),
              hasAllProgressEntries,
              missingProgressTaskIds,
              needsTodoConfirmation,
              hasRecoveryProposal: proposal?.source === "progress",
              acceptProposalEnabled,
              proposalDeadline,
              proposalPlan: proposal?.plan ?? null,
              acceptedPlan: accepted,
            }}
            onStart={activeTourId === "recovery" ? startRecoveryTour : activeTourId === "planning" ? startPlanningTour : startSetupTour}
            onDismiss={dismissOnboardingTour}
            onSoftHide={softHideOnboardingTour}
            onStepChange={setTourStepIndex}
            onComplete={completeOnboardingTour}
            onNavigateWorkspace={(view) => goTo(view)}
            onRevisePlan={revisePlan}
            onStartNextTour={activeTourId === "setup" ? startPlanningTour : activeTourId === "planning" ? startRecoveryTour : undefined}
          />
        );
      })()}
    </div>
  );
  // Help fields are siblings of the project edit-capture boundary, even when launched from a task dialog.
  return <ApplicationGuide workspace={workspace} api={helpApi}>{projectView}</ApplicationGuide>;
}
