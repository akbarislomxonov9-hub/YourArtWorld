import { Play, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EVENT_GROUPS, WORLD_EVENTS } from '../data/events';
import { EventDef, EventGroupId } from '../types/world';

interface Props {
  open: boolean;
  triggeredIds: Set<number>;
  userName: string;
  onChangeUserName: (name: string) => void;
  onClose: () => void;
  onTrigger: (ev: EventDef) => void;
}

export function EventsDrawer({
  open,
  triggeredIds,
  userName,
  onChangeUserName,
  onClose,
  onTrigger,
}: Props) {
  const [group, setGroup] = useState<EventGroupId | 'all'>('all');

  const list = useMemo(
    () => (group === 'all' ? WORLD_EVENTS : WORLD_EVENTS.filter((e) => e.group === group)),
    [group]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-stone-900/25">
      <div className="w-full max-w-md h-full bg-white border-l border-stone-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-stone-200">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900">
              Dunyo voqealari
            </h2>
            <p className="text-xs text-stone-500 tabular-nums mt-0.5">
              {triggeredIds.size} / 150 sodir bo‘ldi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="w-10 h-10 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-stone-100 space-y-2.5">
          <div>
            <label className="text-[11px] font-medium text-stone-500 block mb-1">
              Yulduzlarda yoziladigan ismingiz (#148)
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => onChangeUserName(e.target.value)}
              placeholder="Ismingizni yozing..."
              maxLength={28}
              className="w-full px-3 py-1.5 text-sm bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400/60"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setGroup('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                group === 'all'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Hammasi (150)
            </button>
            {EVENT_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroup(g.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  group === g.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          {list.map((ev) => {
            const seen = triggeredIds.has(ev.id);
            return (
              <div
                key={ev.id}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-stone-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                      #{ev.id}
                    </span>
                    <span className="text-sm font-medium text-stone-900 truncate">
                      {ev.title}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 truncate mt-0.5">
                    {ev.caption}
                  </p>
                  {seen && (
                    <span className="text-[10px] text-amber-700 font-medium">
                      Sodir bo‘lgan
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTrigger(ev);
                    onClose();
                  }}
                  aria-label={`${ev.title} boshlash`}
                  className="shrink-0 w-9 h-9 rounded-xl bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-800 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
