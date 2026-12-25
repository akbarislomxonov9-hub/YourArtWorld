import { useEffect, useState } from 'react';
import { PendingStroke, RecognitionCandidate } from '../types/world';
import { EntityPreviewCanvas } from './EntityPreviewCanvas';

interface Props {
  pending: PendingStroke;
  cameraX: number;
  viewportWidth: number;
  viewportHeight: number;
  autoSelectMs: number;
  onSelect: (index: number) => void;
  onCancel: () => void;
}

export function ChoiceOverlay({
  pending,
  cameraX,
  viewportWidth,
  viewportHeight,
  autoSelectMs,
  onSelect,
  onCancel,
}: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (pending.phase !== 'choosing') return;
    let raf = 0;
    const tick = () => {
      const elapsed = performance.now() - pending.choiceStartedAt;
      const pct = Math.min(1, elapsed / autoSelectMs);
      setProgress(pct);
      if (pct < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pending, autoSelectMs]);

  if (pending.phase !== 'choosing') return null;

  const anchorX = pending.analysis.centerX - cameraX;
  const anchorY = pending.analysis.centerY;

  const cardWidth = Math.min(viewportWidth - 24, 384);
  const left = Math.max(12, Math.min(viewportWidth - cardWidth - 12, anchorX - cardWidth / 2));
  const preferAbove = anchorY > viewportHeight * 0.56;
  const top = preferAbove
    ? Math.max(68, anchorY - 152)
    : Math.min(viewportHeight - 210, anchorY + 46);

  return (
    <div
      style={{ left, top, width: cardWidth }}
      className="fixed z-30 bg-white border border-stone-200 rounded-2xl shadow-xl p-3 animate-fade-up"
    >
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <span className="text-xs font-medium text-stone-600">
          Nimani chizdingiz?
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-stone-400 hover:text-stone-700 transition-colors px-1.5 py-0.5 cursor-pointer"
        >
          Bekor qilish
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {pending.candidates.map((cand: RecognitionCandidate, idx: number) => (
          <button
            key={`${cand.id}-${idx}`}
            type="button"
            onClick={() => onSelect(idx)}
            className={`relative flex flex-col items-center justify-center rounded-xl p-2 border transition-all cursor-pointer min-h-[96px] ${
              idx === 0
                ? 'border-amber-400 bg-amber-50/70 hover:bg-amber-50'
                : 'border-stone-200 bg-stone-50/60 hover:bg-stone-100/80'
            }`}
          >
            <EntityPreviewCanvas
              def={cand.def}
              mystery={cand.mystery}
              primary={cand.primary}
              secondary={cand.secondary}
              accent={cand.accent}
              size={48}
              animate={false}
            />
            <span className="text-[11px] font-semibold text-stone-800 leading-tight text-center line-clamp-2 mt-1">
              {cand.name}
            </span>
            {cand.id === 0 && (
              <span className="text-[9px] text-stone-500 mt-0.5">
                {cand.mystery?.temperament}
              </span>
            )}
            {idx === 0 && (
              <div className="absolute bottom-0 left-2 right-2 h-0.5 bg-amber-200 overflow-hidden rounded-full">
                <div
                  className="h-full bg-amber-500 transition-none"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
