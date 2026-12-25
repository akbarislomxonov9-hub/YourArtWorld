import { Hand, Play, Search, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { HAND_GESTURE_GROUPS, HAND_GESTURES, HandGestureDef, HandGestureGroup } from '../data/handGestures';

interface HandGesturesDrawerProps {
  open: boolean;
  cameraActive: boolean;
  activeGestureCode: string | null;
  enabledIds: Set<number>;
  onToggleEnabled: (id: number) => void;
  onTrigger: (gesture: HandGestureDef) => void;
  onToggleCamera: () => void;
  onClose: () => void;
}

export const HandGesturesDrawer: React.FC<HandGesturesDrawerProps> = ({
  open,
  cameraActive,
  activeGestureCode,
  enabledIds,
  onToggleEnabled,
  onTrigger,
  onToggleCamera,
  onClose,
}) => {
  const [group, setGroup] = useState<HandGestureGroup | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HAND_GESTURES.filter((g) => {
      if (group !== 'all' && g.group !== group) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.pose.toLowerCase().includes(q) && !g.action.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [group, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-stone-950/35" onClick={onClose}>
      <aside
        className="w-full max-w-md bg-white h-full shadow-2xl border-l border-stone-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <Hand className="w-4 h-4 text-amber-600" />
            <div>
              <h2 className="font-display text-base font-semibold text-stone-900">
                50 ta qo‘l funksiyasi
              </h2>
              <p className="text-[11px] text-stone-500">
                {enabledIds.size}/50 faol · kamera {cameraActive ? 'yoqilgan' : 'o‘chirilgan'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCamera}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                cameraActive
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              {cameraActive ? 'Kamera yoniq' : 'Kamerani yoqish'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-stone-100 flex items-center justify-center text-stone-600 cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search + Group filter */}
        <div className="px-4 py-2.5 border-b border-stone-100 space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Funksiya yoki ishora qidirish..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setGroup('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                group === 'all' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Barchasi (50)
            </button>
            {HAND_GESTURE_GROUPS.map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setGroup(grp.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  group === grp.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>
        </div>

        {/* List of 50 Hand Functions */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
          {filtered.map((g) => {
            const isActive = activeGestureCode === g.code;
            const enabled = enabledIds.has(g.id);
            return (
              <div
                key={g.id}
                className={`p-2.5 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-amber-50 border-amber-400'
                    : enabled
                    ? 'bg-white border-stone-200'
                    : 'bg-stone-50 border-stone-200/70 opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-md tabular-nums">
                        #{g.id}
                      </span>
                      <span className="text-xs font-semibold text-stone-900 truncate">
                        {g.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">
                      <span className="font-medium text-stone-700">Ishora:</span> {g.pose}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">{g.action}</p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleEnabled(g.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                        enabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {enabled ? 'Faol' : 'O‘chiq'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onTrigger(g)}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-900 hover:bg-amber-600 text-white text-[10px] font-medium cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5" />
                      <span>Sinash</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
