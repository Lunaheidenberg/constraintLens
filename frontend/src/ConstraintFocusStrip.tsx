import type { ConstraintLensItem } from "./constraintLens";
import { LensFocusIcon } from "./PastelIcons";

export function ConstraintFocusStrip({ items, activeId, onSelect }: {
  items: ConstraintLensItem[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
}) {
  if (!items.length) return null;
  const activeItem = activeId ? items.find((item) => item.id === activeId) ?? null : null;

  return (
    <div className="lens-strip" role="region" aria-label="Soi ràng buộc">
      <div className="lens-strip-header">
        <span className="lens-strip-title">
          <LensFocusIcon size={16} />
          <span>Soi ràng buộc:</span>
        </span>
        <div className="lens-chips">
          <button
            type="button"
            className="lens-chip"
            aria-pressed={activeItem === null}
            onClick={() => onSelect(null)}
          >
            Tất cả
          </button>
          {items.map((item) => {
            const pressed = activeItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="lens-chip"
                data-lens-tone={item.tone}
                aria-pressed={pressed}
                onClick={() => onSelect(pressed ? null : item.id)}
              >
                <span>{item.label}</span>
                <span className="lens-chip-meta">{item.meta}</span>
              </button>
            );
          })}
        </div>
      </div>
      {activeItem && (
        <div className="lens-diagnostic" data-lens-tone={activeItem.tone} role="status">
          <span className="lens-diagnostic-dot" aria-hidden="true" />
          <span className="lens-diagnostic-text">{activeItem.summary}</span>
          <button type="button" className="lens-reset-btn" onClick={() => onSelect(null)}>
            Tắt thấu kính
          </button>
        </div>
      )}
    </div>
  );
}
