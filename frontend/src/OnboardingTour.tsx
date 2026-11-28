import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from "lucide-react";
import {
  TOUR_STEPS,
  computeAutoAdvance,
  computePopoverPlacement,
  computeSpotlightRect,
  type PopoverPlacement,
  type RectBox,
  type TourPhase,
  type TourProgressSignals,
} from "./onboarding";

function findVisibleTarget(selector: string | undefined): HTMLElement | null {
  if (!selector) return null;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  if (el.closest("[hidden]")) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return el;
}

export function OnboardingTour({
  phase,
  stepIndex,
  workspace,
  signals,
  onStart,
  onDismiss,
  onSoftHide,
  onStepChange,
  onComplete,
  onNavigateWorkspace,
}: {
  phase: TourPhase;
  stepIndex: number;
  workspace: "setup" | "planning" | "recovery";
  signals: TourProgressSignals;
  onStart: () => void;
  onDismiss: () => void;
  onSoftHide: () => void;
  onStepChange: (nextIndex: number) => void;
  onComplete: () => void;
  onNavigateWorkspace: (view: "setup" | "planning") => void;
}) {
  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const prevSignalsRef = useRef<TourProgressSignals>(signals);
  const popoverRef = useRef<HTMLElement>(null);
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [popoverSize, setPopoverSize] = useState<{ width: number; height: number }>({ width: 344, height: 220 });

  useEffect(() => {
    const prev = prevSignalsRef.current;
    prevSignalsRef.current = signals;
    if (phase === "welcome") {
      if (workspace !== "setup" || signals.hasAccepted) {
        onSoftHide();
      }
      return;
    }
    if (phase !== "active") return;
    const next = computeAutoAdvance(stepIndex, prev, signals);
    if (next === "complete") {
      onComplete();
    } else if (typeof next === "number") {
      onStepChange(next);
    }
  }, [phase, stepIndex, workspace, signals, onSoftHide, onComplete, onStepChange]);

  useEffect(() => {
    if (phase !== "active" && phase !== "welcome" && phase !== "complete") return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onDismiss();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, onDismiss]);

  useLayoutEffect(() => {
    if (phase !== "active") {
      setSpotlight(null);
      setUsingFallback(false);
      return;
    }

    const measure = () => {
      const primary = findVisibleTarget(step.selector);
      const fallback = !primary ? findVisibleTarget(step.fallbackSelector) : null;
      const target = primary ?? fallback;
      setUsingFallback(!primary && Boolean(fallback));
      if (!target) {
        setSpotlight(null);
        return null;
      }
      const rect = target.getBoundingClientRect();
      const box = computeSpotlightRect(
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      );
      setSpotlight(box);
      return target;
    };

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

    let rafId = 0;
    const startTime = performance.now();
    const tick = () => {
      measure();
      if (performance.now() - startTime < 420) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
    if (observer) {
      if (targetEl) observer.observe(targetEl);
      observer.observe(document.body);
    }

    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [phase, stepIndex, workspace, signals.hasProposal, signals.setupReady, step.selector, step.fallbackSelector]);

  useLayoutEffect(() => {
    if (phase !== "active" || !popoverRef.current) return;
    const pRect = popoverRef.current.getBoundingClientRect();
    if (pRect.width > 0 && pRect.height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.width - pRect.width) > 2 || Math.abs(prev.height - pRect.height) > 2
          ? { width: Math.round(pRect.width), height: Math.round(pRect.height) }
          : prev,
      );
    }
  }, [phase, stepIndex, usingFallback]);

  if (phase === "hidden") return null;

  if (phase === "welcome") {
    return (
      <section className="panel tour-welcome-card" role="dialog" aria-modal="false" aria-label="Hướng dẫn bắt đầu nhanh">
        <div className="flex items-start justify-between gap-2">
          <span className="badge badge-accent">
            <Sparkles size={13} aria-hidden="true" /> Làm quen nhanh · 4 bước
          </span>
          <button type="button" className="button quiet icon-button" aria-label="Đóng thẻ chào" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h3 className="mt-2 text-base font-semibold">Tạo lịch đầu tiên cùng ConstraintLens</h3>
        <p className="helper mt-1">
          Khung sáng chuyển động sẽ trỏ trực tiếp từng nút trên màn hình giúp bạn nạp mẫu và chạy tối ưu CP-SAT trong ~20 giây.
        </p>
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

  if (phase === "complete") {
    return (
      <section className="panel tour-welcome-card is-complete" role="status" aria-label="Hoàn thành hướng dẫn">
        <div className="flex items-start justify-between gap-2">
          <span className="badge badge-success">
            <CheckCircle2 size={13} aria-hidden="true" /> Hoàn thành 4/4 bước
          </span>
          <button type="button" className="button quiet icon-button" aria-label="Đóng thông báo hoàn thành" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h3 className="mt-2 text-base font-semibold">Bạn đã tạo xong lịch đầu tiên!</h3>
        <p className="helper mt-1">
          Hãy thử bấm vào từng thẻ trên biểu đồ Gantt để xem chuỗi phụ thuộc, hoặc sang tab Tiến độ khi cập nhật thực tế.
        </p>
        <div className="mt-3">
          <button type="button" className="button primary" onClick={onDismiss}>
            Bắt đầu làm việc
          </button>
        </div>
      </section>
    );
  }

  const viewport = typeof window !== "undefined"
    ? { width: window.innerWidth, height: window.innerHeight }
    : { width: 1280, height: 800 };
  const placement: PopoverPlacement = computePopoverPlacement(spotlight, viewport, popoverSize);

  function goToStep(nextIndex: number) {
    const targetStep = TOUR_STEPS[nextIndex];
    if (!targetStep) return;
    if (targetStep.workspace !== workspace) {
      onNavigateWorkspace(targetStep.workspace);
    }
    onStepChange(nextIndex);
  }

  return (
    <>
      {spotlight && (
        <div
          aria-hidden="true"
          className="tour-spotlight-ring"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      )}
      <section
        ref={popoverRef}
        className="panel tour-popover"
        role="dialog"
        aria-modal="false"
        aria-label={step.title}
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
            <span className="eyebrow">Bước {stepIndex + 1} / {TOUR_STEPS.length}</span>
            <div className="tour-progress-dots" aria-hidden="true">
              {TOUR_STEPS.map((item, idx) => (
                <span key={item.id} className={`tour-dot ${idx === stepIndex ? "is-active" : ""}`} />
              ))}
            </div>
          </div>
          <button type="button" className="button quiet icon-button" aria-label="Đóng hướng dẫn từng bước" onClick={onDismiss}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h4 className="mt-2 text-base font-semibold">{step.title}</h4>
        <p className="helper mt-1">{step.description}</p>
        <p className="tour-hint mt-2">
          {usingFallback && step.fallbackHint ? step.fallbackHint : step.hint}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="button quiet" onClick={onDismiss}>
            Bỏ qua
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button type="button" className="button" onClick={() => goToStep(stepIndex - 1)}>
                <ArrowLeft size={14} aria-hidden="true" /> Quay lại
              </button>
            )}
            {stepIndex < TOUR_STEPS.length - 1 ? (
              <button type="button" className="button primary" onClick={() => goToStep(stepIndex + 1)}>
                Tiếp theo <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="button primary" onClick={onComplete}>
                Hoàn tất
              </button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
