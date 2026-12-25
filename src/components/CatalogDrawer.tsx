import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATALOG, CATEGORY_META } from '../data/catalog';
import { CategoryId, EntityDef } from '../types/world';
import { EntityPreviewCanvas } from './EntityPreviewCanvas';

interface Props {
  open: boolean;
  discoveredIds: Set<number>;
  onClose: () => void;
  onSpawn: (def: EntityDef) => void;
}

export function CatalogDrawer({ open, discoveredIds, onClose, onSpawn }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.behavior.toLowerCase().includes(q) ||
        String(item.id) === q
      );
    });
  }, [query, category]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-stone-900/25">
      <div className="w-full max-w-md h-full bg-white border-l border-stone-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-stone-200">
          <div>
            <h2 className="font-display text-xl font-semibold text-stone-900">
              Dunyo katalogi
            </h2>
            <p className="text-xs text-stone-500 tabular-nums mt-0.5">
              {discoveredIds.size} / 500 kashf etildi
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
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Narsa yoki raqam qidiring..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400/60"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === 'all'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Hammasi (500)
            </button>
            {CATEGORY_META.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  category === cat.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5 content-start">
          {filtered.map((item) => {
            const found = discoveredIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSpawn(item);
                  onClose();
                }}
                className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer flex items-center gap-2.5 ${
                  found
                    ? 'border-amber-200 bg-amber-50/40 hover:bg-amber-50'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <EntityPreviewCanvas def={item} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-stone-900 truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate mt-0.5">
                    {item.behavior}
                  </div>
                  <div className="text-[10px] text-stone-400 tabular-nums mt-0.5">
                    #{item.id} {found ? '· bor' : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
