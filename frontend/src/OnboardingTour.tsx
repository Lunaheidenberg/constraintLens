import { useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Crosshair, X } from "lucide-react";
import { QuickStartIcon } from "./PastelIcons";
import {
  computeAutoAdvance,
  computePopoverPlacement,
  computeRevealScrollDelta,
  computeSpotlightRect,
  evaluateStepGuard,
  getTourSteps,
  type PopoverPlacement,
  type RectBox,
  type TourId,
  type TourPhase,
  type TourProgressSignals,
} from "./onboarding";

function findScrollContainer(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") && node.scrollHeight > node.clientHeight + 2) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function scrollTargetIntoView(el: HTMLElement, popoverRect: RectBox | null): boolean {
  const scrollContainer = findScrollContainer(el);
  if (!scrollContainer && el.closest(".setup-modal-backdrop, dialog")) {
    return false;
  }
  let container: { top: number; bottom: number };
  if (scrollContainer) {
    const cRect = scrollContainer.getBoundingClientRect();
    container = {
      top: Math.max(0, cRect.top),
      bottom: Math.min(window.innerHeight, cRect.bottom),
    };
  } else {
    const topbar = document.querySelector<HTMLElement>(".project-bar");
    const topbarBottom = topbar ? Math.max(0, topbar.getBoundingClientRect().bottom) : 0;
    container = { top: topbarBottom, bottom: window.innerHeight };
  }
  const rect = el.getBoundingClientRect();
  const delta = computeRevealScrollDelta({
    target: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    container,
    popover: popoverRect,
  });
  if (Math.abs(delta) <= 4) {
    return false;
  }
  const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
  if (scrollContainer) {
    scrollContainer.scrollBy({ top: delta, behavior });
  } else {
    window.scrollBy({ top: delta, behavior });
  }
  return true;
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
  const lastScrolledTargetRef = useRef<HTMLElement | null>(null);
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<RectBox | null>(null);
  const [hoveredPathIndex, setHoveredPathIndex] = useState<number | null>(null);
  const [selectedPathIndex, setSelectedPathIndex] = useState<number | null>(null);
  const [frozenPlacement, setFrozenPlacement] = useState<PopoverPlacement | null>(null);
  const [isTargetingOption, setIsTargetingOption] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const [popoverSize, setPopoverSize] = useState<{ width: number; height: number }>({ width: 356, height: 240 });
  const [nudged, setNudged] = useState(false);
  const nudgeTimerRef = useRef<number | null>(null);
  const activePathIndex = !showingAcceptance ? (hoveredPathIndex ?? selectedPathIndex) : null;
  const activePath = activePathIndex !== null ? step.paths?.[activePathIndex] : undefined;

  function triggerLensNudge() {
    if (nudgeTimerRef.current !== null) {
      window.clearTimeout(nudgeTimerRef.current);
    }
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
    setHoveredPathIndex(null);
    setSelectedPathIndex(null);
    setFrozenPlacement(null);
    lastScrolledTargetRef.current = null;
  }, [tourId, stepIndex, phase, paused, showingAcceptance, focusTarget]);

  useEffect(() => {
    const handleWindowResize = () => setFrozenPlacement(null);
    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, []);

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
      setPopoverAnchor(null);
      setIsTargetingOption(false);
      setUsingFallback(false);
      lastScrolledTargetRef.current = null;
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
      const basePrimary = findVisibleTarget(acceptanceTarget ?? focusTarget) ?? findVisibleTarget(step.selector);
      const baseFallback = !basePrimary ? findVisibleTarget(step.fallbackSelector) : null;
      const baseTarget = basePrimary ?? baseFallback;
      const hoverTarget = activePath
        ? (findVisibleTarget(activePath.selector) ?? findVisibleTarget(activePath.fallbackSelector))
        : null;
      const target = hoverTarget ?? baseTarget;
      const targeting = Boolean(hoverTarget);
      setIsTargetingOption(targeting);
      setUsingFallback(!basePrimary && Boolean(baseFallback));
      observeTargetChain(target);

      const viewportBox = { width: window.innerWidth, height: window.innerHeight };
      const anchorSource = selectedPathIndex !== null && hoveredPathIndex === null && target ? target : baseTarget;
      if (anchorSource) {
        const bRect = anchorSource.getBoundingClientRect();
        const bBox = computeSpotlightRect(
          { top: bRect.top, left: bRect.left, width: bRect.width, height: bRect.height },
          viewportBox,
        );
        setPopoverAnchor((prev) => (sameRect(prev, bBox) ? prev : bBox));
      } else {
        setPopoverAnchor((prev) => (prev === null ? prev : null));
      }

      if (!target) {
        setSpotlight((prev) => (prev === null ? prev : null));
        return { target: null, targeting };
      }
      const rect = target.getBoundingClientRect();
      const box = computeSpotlightRect(
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        viewportBox,
      );
      setSpotlight((prev) => (sameRect(prev, box) ? prev : box));
      return { target, targeting };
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

    const { target: targetEl, targeting } = measure();
    let scrolled = false;
    if (targetEl && targetEl !== lastScrolledTargetRef.current) {
      lastScrolledTargetRef.current = targetEl;
      let popoverRect: RectBox | null = null;
      if (targeting && popoverRef.current) {
        const pRect = popoverRef.current.getBoundingClientRect();
        if (pRect.width > 0 && pRect.height > 0) {
          popoverRect = { top: pRect.top, left: pRect.left, width: pRect.width, height: pRect.height };
        }
      }
      scrolled = scrollTargetIntoView(targetEl, popoverRect);
    }

    if (popoverRef.current) {
      const pRect = popoverRef.current.getBoundingClientRect();
      if (pRect.width > 0 && pRect.height > 0) {
        setPopoverSize({ width: Math.round(pRect.width), height: Math.round(pRect.height) });
      }
    }

    trackFor(scrolled ? 760 : 560);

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
    activePath?.selector,
    activePath?.fallbackSelector,
    selectedPathIndex,
    hoveredPathIndex,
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
  const livePlacement: PopoverPlacement = computePopoverPlacement(popoverAnchor ?? spotlight, viewport, popoverSize);
  const placement: PopoverPlacement = frozenPlacement ?? livePlacement;
  const title = showingAcceptance ? "Chấp nhận lịch" : step.title;

  function beginOptionPreview(idx: number) {
    setFrozenPlacement((prev) => prev ?? livePlacement);
    setHoveredPathIndex(idx);
  }

  function toggleOptionLock(idx: number) {
    setSelectedPathIndex((prev) => (prev === idx ? null : idx));
  }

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
            className={`tour-spotlight-ring ${isTargetingOption ? "is-targeting" : ""} ${nudged ? "is-nudged" : ""}`}
            style={{
              top: spotlight.top,
              left: spotlight.left,
              width: spotlight.width,
              height: spotlight.height,
            }}
          >
            {isTargetingOption && (
              <>
                <span className="tour-reticle-corner is-tl" />
                <span className="tour-reticle-corner is-tr" />
                <span className="tour-reticle-corner is-bl" />
                <span className="tour-reticle-corner is-br" />
              </>
            )}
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
        onPointerLeave={() => {
          setHoveredPathIndex(null);
          setFrozenPlacement(null);
        }}
      >
        {(placement.side === "bottom" || placement.side === "top") && placement.arrowLeft !== null && (
          <span
            aria-hidden="true"
            className={`tour-popover-arrow ${placement.side === "bottom" ? "is-top" : "is-bottom"}`}
            style={{ left: placement.arrowLeft }}
          />
        )}
        {(placement.side === "right" || placement.side === "left") && placement.arrowTop != null && (
          <span
            aria-hidden="true"
            className={`tour-popover-arrow ${placement.side === "right" ? "is-left" : "is-right"}`}
            style={{ top: placement.arrowTop }}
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
          <ul className="tour-paths" onMouseLeave={() => setHoveredPathIndex(null)}>
            {step.paths.map((option, idx) => {
              const interactive = Boolean(option.selector);
              const isLockedOption = selectedPathIndex === idx;
              const targetingThis = activePathIndex === idx && isTargetingOption;
              return (
                <li
                  key={option.label}
                  tabIndex={interactive ? 0 : undefined}
                  aria-pressed={interactive ? isLockedOption : undefined}
                  title={interactive ? "Di chuột để cuộn tới mục tiêu · Bấm để khóa khung vào mục này" : undefined}
                  className={`tour-path-item ${option.primary ? "is-primary" : ""} ${interactive ? "is-interactive" : ""} ${targetingThis ? "is-targeting" : ""} ${isLockedOption ? "is-locked-option" : ""}`}
                  onMouseEnter={interactive ? () => beginOptionPreview(idx) : () => setHoveredPathIndex(null)}
                  onFocus={interactive ? () => beginOptionPreview(idx) : undefined}
                  onBlur={interactive ? () => setHoveredPathIndex((prev) => (prev === idx ? null : prev)) : undefined}
                  onClick={interactive ? () => toggleOptionLock(idx) : undefined}
                  onKeyDown={interactive ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleOptionLock(idx);
                    }
                  } : undefined}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tour-path-title">{option.label}</span>
                    <span className="inline-flex items-center gap-1.5">
                      {option.primary && <span className="badge badge-accent">Cơ bản</span>}
                      {interactive && <Crosshair size={13} className="tour-path-crosshair" aria-hidden="true" />}
                    </span>
                  </div>
                  <p className="helper mt-0.5">{option.detail}</p>
                </li>
              );
            })}
          </ul>
        )}
        {!guard.ready && guard.warning ? (
          <div className="tour-guard mt-2" role="status">
            <span>{showingAcceptance && "Nút «Chấp nhận lịch» đang khóa. "}{guard.warning}</span>
            {(guard.revisePlan || fixSelector || fixIndex >= 0) && guard.fixLabel && (
              <button type="button" className="button guide-trigger"
                onClick={guard.revisePlan ? onRevisePlan : fixSelector ? focusTaskField : () => goToStep(fixIndex)}>
                {guard.fixLabel}
              </button>
            )}
          </div>
        ) : usingFallback && step.fallbackHint ? (
          <p className="tour-hint mt-2">{step.fallbackHint}</p>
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
