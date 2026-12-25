import { Brush, Eye, Palette, RotateCw, Smile, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import { EyeStyle, FaceConfig, MouthStyle, PatternType, WorldEntity } from '../types/world';

interface SurfacePainterPanelProps {
  entity: WorldEntity;
  paintActive: boolean;
  brushColor: string;
  brushSize: number;
  onTogglePaintActive: (active: boolean) => void;
  onChangeBrushColor: (c: string) => void;
  onChangeBrushSize: (s: number) => void;
  onUpdateEntity: (patch: Partial<WorldEntity>) => void;
  onClearMarks: () => void;
  onRotateBy: (dyaw: number) => void;
  onClose: () => void;
}

const SWATCHES = [
  '#1C1917', '#FFFFFF', '#DC2626', '#EA580C', '#F59E0B', '#FACC15',
  '#16A34A', '#10B981', '#06B6D4', '#0284C7', '#2563EB', '#7C3AED',
  '#EC4899', '#92400E',
];

const EYE_STYLES: { id: EyeStyle; label: string }[] = [
  { id: 'round', label: 'Dumaloq' },
  { id: 'happy', label: 'Quvnoq' },
  { id: 'fierce', label: 'Ayyor' },
  { id: 'sleepy', label: 'Uyquchan' },
  { id: 'star', label: 'Yulduz' },
  { id: 'glasses', label: 'Ko‘zoynak' },
];

const MOUTH_STYLES: { id: MouthStyle; label: string }[] = [
  { id: 'smile', label: 'Tabassum' },
  { id: 'open', label: 'Ochiq' },
  { id: 'teeth', label: 'Tishli' },
  { id: 'ooh', label: 'Hayron' },
  { id: 'beak', label: 'Tumshuq' },
  { id: 'serious', label: 'Jiddiy' },
];

const PATTERNS: { id: PatternType; label: string }[] = [
  { id: 'solid', label: 'Tekis' },
  { id: 'stripes', label: 'Yo‘l-yo‘l' },
  { id: 'spots', label: 'Dog‘li' },
  { id: 'rosettes', label: 'Qoplon' },
  { id: 'scales', label: 'Tangacha' },
  { id: 'suzani', label: 'So‘zana' },
  { id: 'floral', label: 'Gulli' },
  { id: 'wood', label: 'Yog‘och' },
  { id: 'brick', label: 'G‘isht' },
  { id: 'bands', label: 'Halqali' },
  { id: 'rings', label: 'Aylana' },
  { id: 'swirl', label: 'Spiral' },
];

export const SurfacePainterPanel: React.FC<SurfacePainterPanelProps> = ({
  entity,
  paintActive,
  brushColor,
  brushSize,
  onTogglePaintActive,
  onChangeBrushColor,
  onChangeBrushSize,
  onUpdateEntity,
  onClearMarks,
  onRotateBy,
  onClose,
}) => {
  const [tab, setTab] = useState<'face' | 'color' | 'brush'>('face');

  const face: FaceConfig = entity.face || {
    eyeStyle: 'round',
    eyeCount: 2,
    eyeColor: '#111827',
    mouthStyle: 'smile',
    mouthColor: '#7F1D1D',
    blush: true,
  };

  const patchFace = (next: Partial<FaceConfig>) => {
    onUpdateEntity({ face: { ...face, ...next } });
  };

  return (
    <div className="fixed top-16 right-3 sm:right-4 z-30 w-[292px] sm:w-[318px] max-h-[76vh] bg-white border border-stone-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-stone-50 border-b border-stone-200">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold text-stone-900 truncate">
            {entity.name} — 3D ustaxona
          </h3>
          <p className="text-[10px] text-stone-500">
            2-qo‘l bilan burib, yuzasini bezang
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onRotateBy(1)}
            title="3D aylantirish"
            className="w-7 h-7 rounded-lg hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-stone-200 flex items-center justify-center text-stone-600 cursor-pointer"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1.5 bg-stone-100/80 border-b border-stone-200">
        <button
          type="button"
          onClick={() => {
            setTab('face');
            onTogglePaintActive(false);
          }}
          className={`py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            tab === 'face' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
          }`}
        >
          <Smile className="w-3.5 h-3.5" />
          <span>Ko‘z/Og‘iz</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('color');
            onTogglePaintActive(false);
          }}
          className={`py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            tab === 'color' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Rang/Naqsh</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('brush');
            onTogglePaintActive(true);
          }}
          className={`py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
            tab === 'brush' ? 'bg-amber-500 text-stone-950 shadow-xs' : 'text-stone-600'
          }`}
        >
          <Brush className="w-3.5 h-3.5" />
          <span>Yuzaga chiz</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {tab === 'face' && (
          <>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-stone-800 flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-sky-600" />
                  Ko‘z shakli
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => patchFace({ eyeCount: cnt })}
                      className={`w-5 h-5 rounded-md text-[10px] font-bold cursor-pointer ${
                        face.eyeCount === cnt ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {EYE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => patchFace({ eyeStyle: st.id })}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      face.eyeStyle === st.id
                        ? 'bg-sky-50 border-sky-500 text-sky-900'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="text-[10px] text-stone-500 mr-1">Ko‘z rangi:</span>
                {['#111827', '#2563EB', '#16A34A', '#D97706', '#DC2626', '#7C3AED'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => patchFace({ eyeColor: c })}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      face.eyeColor === c ? 'ring-2 ring-amber-400 border-stone-500' : 'border-stone-200'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <div className="font-semibold text-stone-800 mb-1.5">Og‘iz shakli</div>
              <div className="grid grid-cols-3 gap-1">
                {MOUTH_STYLES.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => patchFace({ mouthStyle: ms.id })}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      face.mouthStyle === ms.id
                        ? 'bg-rose-50 border-rose-500 text-rose-900'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {ms.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-stone-500 mr-1">Og‘iz:</span>
                  {['#7F1D1D', '#DC2626', '#EC4899', '#F59E0B', '#1C1917'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => patchFace({ mouthColor: c })}
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        face.mouthColor === c ? 'ring-2 ring-amber-400 border-stone-500' : 'border-stone-200'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => patchFace({ blush: !face.blush })}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                    face.blush ? 'bg-pink-100 text-pink-800' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  Yanoq: {face.blush ? 'Bor' : 'Yo‘q'}
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'color' && (
          <>
            {(
              [
                ['Asosiy tana rangi', 'primary'],
                ['Ikkinchi rang (yoli/qanot/tom)', 'secondary'],
                ['Aksent rang (naqsh/detal)', 'accent'],
              ] as [string, 'primary' | 'secondary' | 'accent'][]
            ).map(([label, key]) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-semibold text-stone-700">{label}</span>
                  <input
                    type="color"
                    value={entity[key]}
                    onChange={(e) => onUpdateEntity({ [key]: e.target.value })}
                    className="w-6 h-5 rounded border border-stone-300 cursor-pointer"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onUpdateEntity({ [key]: c })}
                      className={`w-5 h-5 rounded-full border cursor-pointer ${
                        entity[key].toLowerCase() === c.toLowerCase()
                          ? 'ring-2 ring-amber-400 border-stone-500'
                          : 'border-stone-200'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            ))}

            <div className="pt-2 border-t border-stone-100">
              <div className="text-[11px] font-semibold text-stone-700 mb-1.5">3D naqsh</div>
              <div className="grid grid-cols-3 gap-1">
                {PATTERNS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateEntity({ pattern: p.id })}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      entity.pattern === p.id
                        ? 'bg-amber-50 border-amber-500 text-amber-900'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'brush' && (
          <>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
              {paintActive
                ? 'Chizish faol! Sichqoncha, barmoq yoki kamera orqali 3D obyekt yuzasiga chizing. 2-qo‘l bilan uni aylantiring!'
                : 'Yuzaga chizishni boshlash uchun tugmani yoqing.'}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeBrushColor(c)}
                  className={`w-6 h-6 rounded-full border cursor-pointer ${
                    brushColor === c ? 'ring-2 ring-amber-400 scale-110 border-stone-500' : 'border-stone-200'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={brushColor}
                onChange={(e) => onChangeBrushColor(e.target.value)}
                className="w-6 h-6 rounded-full border border-stone-300 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-stone-600 mb-1">
                <span>Mo‘yqalam qalinligi</span>
                <span className="font-semibold tabular-nums">{brushSize.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={3.5}
                step={0.1}
                value={brushSize}
                onChange={(e) => onChangeBrushSize(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={onClearMarks}
              className="w-full py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Yuzadagi chiziqlarni tozalash</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
