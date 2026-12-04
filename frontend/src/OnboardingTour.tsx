import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, X } from "lucide-react";
import { QuickStartIcon } from "./PastelIcons";
import {
  computeAutoAdvance,
  computePopoverPlacement,
  computeSpotlightRect,
  evaluateStepGuard,
  getTourSteps,
  type PopoverPlacement,
  type RectBox,
  type TourId,
  type TourPhase,
  type TourProgressSignals,
} from "./onboarding";

function AnimatedLens() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tour-lens-rim" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4338ca" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <radialGradient id="tour-lens-glass" cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.38)" />
          <stop offset="58%" stopColor="rgba(110,231,183,0.16)" />
          <stop offset="100%" stopColor="rgba(37,99,235,0.10)" />
        </radialGradient>
      </defs>
      <line x1="29.4" y1="29.4" x2="33.0" y2="33.0" stroke="#94a3b8" strokeWidth="3.6" strokeLinecap="round" />
      <line x1="32.6" y1="32.6" x2="42.2" y2="42.2" stroke="url(#tour-lens-rim)" strokeWidth="6" strokeLinecap="round" />
      <line x1="33.2" y1="33.2" x2="40.8" y2="40.8" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="20" cy="20" r="12.5" fill="url(#tour-lens-glass)" stroke="url(#tour-lens-rim)" strokeWidth="3.4" />
      <circle cx="20" cy="20" r="10.4" stroke="rgba(255,255,255,0.75)" strokeWidth="1.1" />
      <path d="M 12.6 15.8 A 8.4 8.4 0 0 1 19.6 11.4" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
      <g className="tour-lens-glint">
        <path d="M 14 9.6 L 14.7 11.3 L 16.4 12 L 14.7 12.7 L 14 14.4 L 13.3 12.7 L 11.6 12 L 13.3 11.3 Z" fill="#6ee7b7" />
      </g>
    </svg>
  );
}

function findVisibleTarget(selector: string | undefined): HTMLElement | null {
  if (!selector) return null;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  if (el.closest("[hidden]")) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return el;
}

function sameRect(a: RectBox | null, b: RectBox | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

export function OnboardingTour({
  tourId,
  phase,
  stepIndex,
  workspace,
  paused: pausedByApp = false,
  signals,
  onStart,
  onDismiss,
  onSoftHide,
  onStepChange,
  onComplete,
  onNavigateWorkspace,
  onRevisePlan,
  onStartNextTour,
}: {
  tourId: TourId;
  phase: TourPhase;
  stepIndex: number;
  workspace: "setup" | "planning" | "recovery";
  paused?: boolean;
  signals: TourProgressSignals;
  onStart: () => void;
  onDismiss: () => void;
  onSoftHide: () => void;
  onStepChange: (nextIndex: number) => void;
  onComplete: (completion?: "complete-without-acceptance") => void;
  onNavigateWorkspace: (view: "setup" | "planning" | "recovery") => void;
  onRevisePlan: () => void;
  onStartNextTour?: () => void;
}) {
  const steps = getTourSteps(tourId);
  const step = steps[stepIndex] ?? steps[0];
  const comparingRecovery = step.id === "compare-recovery";
  const workspaceAway = workspace !== step.workspace;
  const paused = pausedByApp || workspaceAway;
  const [previewedProposal, setPreviewedProposal] = useState<TourProgressSignals["proposalPlan"]>(null);
  const showingAcceptance = comparingRecovery && signals.hasRecoveryProposal &&
    previewedProposal !== null && previewedProposal === signals.proposalPlan;
  const acceptanceTarget = showingAcceptance ? `${step.selector} [data-tour="accept-proposal"]` : undefined;
  const finishedWithoutAcceptance = phase === "complete-without-acceptance";
  const tourCompleted = phase === "complete" || finishedWithoutAcceptance;
  const guard = evaluateStepGuard(tourId, step.id, signals);
  const canFinishWithoutAcceptance = comparingRecovery &&
    (!signals.hasRecoveryProposal || (showingAcceptance && guard.revisePlan));
  const fixIndex = guard.fixStepId ? steps.findIndex((item) => item.id === guard.fixStepId) : -1;
  const [focusedSelector, setFocusedSelector] = useState<string>();
  const fixTask = guard.fixTask;
  const fixSelector = fixTask && (fixTask.field === "status"
    ? `[data-tour="recovery-kanban"] [data-kanban-task-id="${CSS.escape(fixTask.id)}"]`
    : `[data-tour="progress-table"] [data-progress-task-id="${CSS.escape(fixTask.id)}"]`);
  const focusTarget = focusedSelector === fixSelector ? focusedSelector : undefined;
  const prevSignalsRef = useRef<TourProgressSignals>(signals);
  const popoverRef = useRef<HTMLElement>(null);
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [popoverSize, setPopoverSize] = useState<{ width: number; height: number }>({ width: 356, height: 240 });
  const [lensNudgeKey, setLensNudgeKey] = useState(0);
  const [nudged, setNudged] = useState(false);
  const nudgeTimerRef = useRef<number | null>(null);

  function triggerLensNudge() {
    if (nudgeTimerRef.current !== null) {
      window.clearTimeout(nudgeTimerRef.current);
    }
    setLensNudgeKey((prev) => prev + 1);
    setNudged(true);
    nudgeTimerRef.current = window.setTimeout(() => {
      setNudged(false);
      nudgeTimerRef.current = null;
    }, 440);
  }

  function handleBlockedInteraction(event: SyntheticEvent) {
    event.preventDefault();
    event.stopPropagation();
    triggerLensNudge();
  }

  useEffect(() => {
    if (phase === "active" && !paused) return;
    if (nudgeTimerRef.current !== null) {
      window.clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
    setNudged(false);
  }, [phase, paused]);

  useEffect(() => {
    return () => {
      if (nudgeTimerRef.current !== null) {
        window.clearTimeout(nudgeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const prev = prevSignalsRef.current;
    prevSignalsRef.current = signals;
    if (phase === "welcome") {
      if (workspace !== tourId) {
        onSoftHide();
      }
      return;
    }
    if (phase !== "active") return;
    const next = computeAutoAdvance(tourId, stepIndex, prev, signals);
    if (next === "complete") {
      onComplete();
    } else if (typeof next === "number") {
      onStepChange(next);
    }
  }, [tourId, phase, stepIndex, workspace, signals, onSoftHide, onComplete, onStepChange]);

  useEffect(() => {
    if (phase !== "active" || !focusTarget) setFocusedSelector(undefined);
  }, [phase, focusTarget]);

  useEffect(() => {
    if (phase !== "active" || !showingAcceptance) setPreviewedProposal(null);
  }, [phase, showingAcceptance]);

  useEffect(() => {
    if (phase !== "active" && phase !== "welcome" && !tourCompleted) return;
    if (phase === "active" && workspaceAway) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onDismiss();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, workspaceAway, tourCompleted, onDismiss]);

  useLayoutEffect(() => {
    if (phase !== "active" || paused) {
      setSpotlight(null);
      setUsingFallback(false);
      return;
    }

    let rafId = 0;
    let trackUntil = 0;
    let observedTarget: HTMLElement | null = null;
    let observer: ResizeObserver | null = null;

    const observeTargetChain = (target: HTMLElement | null) => {
      if (!observer || target === observedTarget) return;
      observedTarget = target;
      observer.disconnect();
      observer.observe(document.body);
      let node: HTMLElement | null = target;
      while (node) {
        observer.observe(node);
        if (node === document.body) break;
        node = node.parentElement;
      }
    };

    const measure = () => {
      const primary = findVisibleTarget(acceptanceTarget ?? focusTarget) ?? findVisibleTarget(step.selector);
      const fallback = !primary ? findVisibleTarget(step.fallbackSelector) : null;
      const target = primary ?? fallback;
      setUsingFallback(!primary && Boolean(fallback));
      observeTargetChain(target);
      if (!target) {
        setSpotlight((prev) => (prev === null ? prev : null));
        return null;
      }
      const rect = target.getBoundingClientRect();
      const box = computeSpotlightRect(
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      );
      setSpotlight((prev) => (sameRect(prev, box) ? prev : box));
      return target;
    };

    const tick = () => {
      rafId = 0;
      measure();
      if (performance.now() < trackUntil) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const trackFor = (durationMs: number) => {
      measure();
      const nextDeadline = performance.now() + durationMs;
      if (nextDeadline > trackUntil) trackUntil = nextDeadline;
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => trackFor(320)) : null;

    const targetEl = measure();
    if (targetEl) {
      const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      targetEl.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
        inline: "nearest",
      });
    }

    if (popoverRef.current) {
      const pRect = popoverRef.current.getBoundingClientRect();
      if (pRect.width > 0 && pRect.height > 0) {
        setPopoverSize({ width: Math.round(pRect.width), height: Math.round(pRect.height) });
      }
    }

    trackFor(560);

    const handleMotionEnd = () => trackFor(180);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", handleMotionEnd);
    window.addEventListener("animationend", handleMotionEnd, true);
    window.addEventListener("transitionend", handleMotionEnd, true);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", handleMotionEnd);
      window.removeEventListener("animationend", handleMotionEnd, true);
      window.removeEventListener("transitionend", handleMotionEnd, true);
    };
  }, [
    tourId,
    phase,
    paused,
    stepIndex,
    workspace,
    signals.setupWizardOpen,
    signals.setupStep,
    signals.hasAllProgressEntries,
    signals.needsTodoConfirmation,
    signals.hasPlanningProposal,
    signals.hasRecoveryProposal,
    signals.setupReady,
    step.id,
    step.selector,
    step.fallbackSelector,
    focusTarget,
    acceptanceTarget,
  ]);

  useLayoutEffect(() => {
    if (phase !== "active" || paused || !acceptanceTarget) return;
    const acceptButton = findVisibleTarget(acceptanceTarget);
    if (acceptButton instanceof HTMLButtonElement && !acceptButton.disabled) {
      acceptButton.focus({ preventScroll: true });
    } else {
      popoverRef.current?.focus({ preventScroll: true });
    }
  }, [phase, paused, acceptanceTarget]);

  useLayoutEffect(() => {
    if (phase !== "active" || paused || !popoverRef.current) return;
    const pRect = popoverRef.current.getBoundingClientRect();
    if (pRect.width > 0 && pRect.height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.width - pRect.width) > 2 || Math.abs(prev.height - pRect.height) > 2
          ? { width: Math.round(pRect.width), height: Math.round(pRect.height) }
          : prev,
      );
    }
  }, [phase, paused, tourId, stepIndex, step.id, usingFallback, showingAcceptance, guard.ready, guard.warning]);

  if (phase === "hidden") return null;
  if (phase === "active" && paused) return null;

  if (phase === "welcome") {
    const welcomeBadge = tourId === "recovery"
      ? `Hướng dẫn Tiến độ · ${steps.length} bước`
      : tourId === "planning"
        ? `Hướng dẫn Kế hoạch · ${steps.length} bước`
        : `Hướng dẫn Thiết lập · ${steps.length} bước`;
    const welcomeTitle = tourId === "recovery"
      ? "Cập nhật thực tế & lập lại lịch"
      : tourId === "planning"
        ? "Phân công & tính lịch tối ưu CP-SAT"
        : "Tạo dự án nhanh cùng ConstraintLens";
    const welcomeDesc = tourId === "recovery"
      ? "Hướng dẫn 3 bước: đổi trạng thái Kanban, điền báo cáo tiến độ và đối chiếu lịch mới đề xuất."
      : tourId === "planning"
        ? "Hướng dẫn 3 bước: rà soát bảng công việc, tính lịch CP-SAT và chốt mốc trên biểu đồ Gantt."
        : "Hướng dẫn 3 bước ngắn: chọn điểm bắt đầu, đặt ngày & thành viên, rồi chọn cách tạo công việc.";
    return (
      <section className="panel tour-welcome-card" role="dialog" aria-modal="false" aria-label="Hướng dẫn bắt đầu nhanh">
        <div className="flex items-start justify-between gap-2">
          <span className="badge badge-accent">
            <QuickStartIcon size={16} /> {welcomeBadge}
          </span>
          <button type="button" className="button quiet icon-button" aria-label="Đóng thẻ chào" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h3 className="mt-2 text-base font-semibold">{welcomeTitle}</h3>
        <p className="helper mt-1">{welcomeDesc}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="button primary" onClick={onStart}>
            Bắt đầu hướng dẫn <ArrowRight size={15} aria-hidden="true" />
          </button>
          <button type="button" className="button quiet" onClick={onDismiss}>
            Để sau
          </button>
        </div>
      </section>
    );
  }

  if (tourCompleted) {
    const completedTitle = finishedWithoutAcceptance
      ? "Bạn đã xem hết hướng dẫn."
      : tourId === "recovery"
        ? "Bạn đã nắm xong phần Tiến độ!"
        : tourId === "planning"
          ? "Bạn đã nắm xong phần Kế hoạch!"
          : "Bạn đã nắm xong phần Thiết lập!";
    const completedDesc = finishedWithoutAcceptance
      ? signals.hasRecoveryProposal ? "Lịch đề xuất chưa được áp dụng." : "Bạn có thể mở lại hướng dẫn trong tab Tiến độ."
      : tourId === "recovery"
        ? "Bạn có thể tiếp tục cập nhật Kanban, điều chỉnh ngày báo cáo và xem lịch sử các bản lịch đã chấp nhận."
        : tourId === "planning"
          ? "Hãy bấm vào từng thẻ trên biểu đồ Gantt để xem chuỗi phụ thuộc, hoặc chuyển sang tab Tiến độ khi dự án bắt đầu thực thi."
          : "Danh sách công việc đã sẵn sàng để bạn phân công và tối ưu lịch ở tab Kế hoạch.";
    const nextTourLabel = tourId === "setup" ? "Hướng dẫn Kế hoạch" : tourId === "planning" ? "Hướng dẫn Tiến độ" : null;
    return (
      <section className="panel tour-welcome-card is-complete" role="status" aria-label="Hoàn thành hướng dẫn">
        <div className="flex items-start justify-between gap-2">
          <span className="badge badge-success">
            <CheckCircle2 size={13} aria-hidden="true" /> Hoàn thành {steps.length}/{steps.length} bước
          </span>
          <button type="button" className="button quiet icon-button" aria-label="Đóng thông báo hoàn thành" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h3 className="mt-2 text-base font-semibold">{completedTitle}</h3>
        <p className="helper mt-1">{completedDesc}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="button primary" onClick={onDismiss}>
            Bắt đầu làm việc
          </button>
          {nextTourLabel && onStartNextTour && (
            <button type="button" className="button guide-trigger" onClick={onStartNextTour}>
              {nextTourLabel} <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  const viewport = typeof window !== "undefined"
    ? { width: window.innerWidth, height: window.innerHeight }
    : { width: 1280, height: 800 };
  const placement: PopoverPlacement = computePopoverPlacement(spotlight, viewport, popoverSize);
  const title = showingAcceptance ? "Chấp nhận lịch" : step.title;

  function goToStep(nextIndex: number) {
    const targetStep = steps[nextIndex];
    if (!targetStep) return;
    if (targetStep.workspace !== workspace) {
      onNavigateWorkspace(targetStep.workspace);
    }
    onStepChange(nextIndex);
  }

  function focusTaskField() {
    const target = findVisibleTarget(fixSelector);
    const control = target?.querySelector(fixTask?.field === "status" ? "select" : "input");
    if (!control) return;
    control.scrollIntoView({ block: "center", inline: "nearest" });
    control.focus({ preventScroll: true });
    setFocusedSelector(fixSelector);
  }

  const scanX = spotlight ? -Math.round(Math.min(Math.max(spotlight.width * 0.52, 52), 220)) : 0;
  const scanY = spotlight
    ? Math.round(Math.min(Math.max(spotlight.height * 0.34, 24), 96)) * (spotlight.top < 24 ? -1 : 1)
    : 0;

  return (
    <>
      {spotlight ? (
        <>
          <div
            aria-hidden="true"
            className="tour-blocker"
            style={{ top: 0, left: 0, right: 0, height: Math.max(0, spotlight.top) }}
            onPointerDown={handleBlockedInteraction}
            onClick={handleBlockedInteraction}
          />
          <div
            aria-hidden="true"
            className="tour-blocker"
            style={{ top: Math.max(0, spotlight.top + spotlight.height), left: 0, right: 0, bottom: 0 }}
            onPointerDown={handleBlockedInteraction}
            onClick={handleBlockedInteraction}
          />
          <div
            aria-hidden="true"
            className="tour-blocker"
            style={{ top: Math.max(0, spotlight.top), left: 0, width: Math.max(0, spotlight.left), height: Math.max(0, spotlight.height) }}
            onPointerDown={handleBlockedInteraction}
            onClick={handleBlockedInteraction}
          />
          <div
            aria-hidden="true"
            className="tour-blocker"
            style={{ top: Math.max(0, spotlight.top), left: Math.max(0, spotlight.left + spotlight.width), right: 0, height: Math.max(0, spotlight.height) }}
            onPointerDown={handleBlockedInteraction}
            onClick={handleBlockedInteraction}
          />
          <div
            aria-hidden="true"
            className={`tour-spotlight-ring ${nudged ? "is-nudged" : ""}`}
            style={{
              top: spotlight.top,
              left: spotlight.left,
              width: spotlight.width,
              height: spotlight.height,
            }}
          >
            <span className="tour-lens-surface" aria-hidden="true">
              <span key={`${tourId}-${step.id}-${showingAcceptance}-${lensNudgeKey}`} className="tour-lens-sheen" />
            </span>
            <span
              className={`tour-lens-dock ${spotlight.top < 24 ? "is-bottom" : ""} ${spotlight.left + spotlight.width > viewport.width - 24 ? "is-inside-right" : ""}`}
              style={{ "--lens-scan-x": `${scanX}px`, "--lens-scan-y": `${scanY}px` } as CSSProperties}
              aria-hidden="true"
            >
              <span key={`lens-${tourId}-${step.id}-${showingAcceptance}`} className="tour-lens-mover">
                <span className="tour-lens-float">
                  <AnimatedLens />
                </span>
              </span>
            </span>
          </div>
        </>
      ) : (
        <div
          aria-hidden="true"
          className="tour-blocker"
          style={{ inset: 0 }}
          onPointerDown={handleBlockedInteraction}
          onClick={handleBlockedInteraction}
        />
      )}
      <section
        ref={popoverRef}
        className={`panel tour-popover ${nudged && !spotlight ? "is-nudged" : ""}`}
        role="dialog"
        aria-modal="false"
        aria-label={title}
        tabIndex={showingAcceptance ? -1 : undefined}
        style={{ top: placement.top, left: placement.left }}
      >
        {placement.side !== "center" && placement.arrowLeft !== null && (
          <span
            aria-hidden="true"
            className={`tour-popover-arrow ${placement.side === "bottom" ? "is-top" : "is-bottom"}`}
            style={{ left: placement.arrowLeft }}
          />
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="eyebrow">Bước {stepIndex + 1} / {steps.length}</span>
            <div className="tour-progress-dots" aria-hidden="true">
              {steps.map((item, idx) => (
                <span key={item.id} className={`tour-dot ${idx === stepIndex ? "is-active" : ""}`} />
              ))}
            </div>
          </div>
          <button type="button" className="button quiet icon-button" aria-label="Đóng hướng dẫn từng bước" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h4 className="mt-2 text-base font-semibold">{title}</h4>
        {!showingAcceptance && <p className="helper mt-1">{step.description}</p>}
        {step.paths && step.paths.length > 0 && (
          <ul className="tour-paths">
            {step.paths.map((option) => (
              <li key={option.label} className={`tour-path-item ${option.primary ? "is-primary" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="tour-path-title">{option.label}</span>
                  {option.primary && <span className="badge badge-accent">Cơ bản</span>}
                </div>
                <p className="helper mt-0.5">{option.detail}</p>
              </li>
            ))}
          </ul>
        )}
        {usingFallback && step.fallbackHint ? (
          <p className="tour-hint mt-2">{step.fallbackHint}</p>
        ) : !guard.ready && guard.warning ? (
          <div className="tour-guard mt-2" role="status">
            <span>{showingAcceptance && "Nút «Chấp nhận lịch» đang khóa. "}{guard.warning}</span>
            {(guard.revisePlan || fixSelector || fixIndex >= 0) && guard.fixLabel && (
              <button type="button" className="button guide-trigger"
                onClick={guard.revisePlan ? onRevisePlan : fixSelector ? focusTaskField : () => goToStep(fixIndex)}>
                {guard.fixLabel}
              </button>
            )}
          </div>
        ) : (
          <p className="tour-hint mt-2">{step.hint}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="button quiet" onClick={onDismiss}>
            Bỏ qua
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {stepIndex > 0 && (
              <button type="button" className="button"
                onClick={() => showingAcceptance ? setPreviewedProposal(null) : goToStep(stepIndex - 1)}>
                <ArrowLeft size={14} aria-hidden="true" /> Quay lại
              </button>
            )}
            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                className={guard.ready ? "button primary" : "button"}
                onClick={() => goToStep(stepIndex + 1)}
              >
                {guard.ready ? "Tiếp theo" : "Xem trước bước sau"} <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : !comparingRecovery && (
              <button type="button" className="button primary" onClick={() => onComplete()}>
                Hoàn tất
              </button>
            )}
            {comparingRecovery && signals.hasRecoveryProposal && !showingAcceptance && (
              <button type="button" className="button primary" onClick={() => setPreviewedProposal(signals.proposalPlan)}>
                Tiếp tục <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
            {canFinishWithoutAcceptance && (
              <button type="button" className={signals.hasRecoveryProposal ? "button guide-trigger" : "button primary"}
                onClick={() => onComplete("complete-without-acceptance")}>
                {signals.hasRecoveryProposal ? "Kết thúc hướng dẫn" : "Hoàn thành hướng dẫn"}
              </button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
