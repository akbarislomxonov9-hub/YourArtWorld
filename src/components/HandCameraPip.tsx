import { Maximize2, Minimize2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { DrawFingerMode } from '../engine/handTracker';

interface HandCameraPipProps {
  open: boolean;
  status: 'loading' | 'ready' | 'error';
  statusMessage: string;
  gestureLabel: string;
  drawMode: DrawFingerMode;
  onChangeDrawMode: (mode: DrawFingerMode) => void;
  onMountElements: (video: HTMLVideoElement, canvas: HTMLCanvasElement) => void;
  onClose: () => void;
}

export const HandCameraPip: React.FC<HandCameraPipProps> = ({
  open,
  status,
  statusMessage,
  gestureLabel,
  drawMode,
  onChangeDrawMode,
  onMountElements,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (open && videoRef.current && canvasRef.current) {
      onMountElements(videoRef.current, canvasRef.current);
    }
  }, [open, onMountElements]);

  if (!open) return null;

  return (
    <div
      className={`fixed bottom-20 left-3 sm:left-4 z-30 rounded-2xl overflow-hidden bg-stone-950 border border-stone-700/90 shadow-2xl transition-all ${
        expanded ? 'w-[248px] sm:w-[300px]' : 'w-[156px] sm:w-[196px]'
      }`}
    >
      {/* Compact Video + 21-point Skeleton Overlay */}
      <div className="relative aspect-[4/3] w-full bg-stone-900 overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover -scale-x-100"
        />
        <canvas
          ref={canvasRef}
          width={240}
          height={180}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Top control strip */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Kichraytirish' : 'Kattalashtirish'}
            className="w-6 h-6 rounded-lg bg-stone-900/80 hover:bg-stone-800 text-white flex items-center justify-center cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Kamerani yopish"
            className="w-6 h-6 rounded-lg bg-stone-900/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Status / error overlay */}
        {status !== 'ready' && (
          <div className="absolute inset-0 bg-stone-950/82 flex items-center justify-center p-2 text-center">
            <p className={`text-[10px] sm:text-xs font-medium leading-snug ${status === 'error' ? 'text-rose-300' : 'text-amber-200'}`}>
              {statusMessage}
            </p>
          </div>
        )}

        {/* Active gesture label */}
        {status === 'ready' && (
          <div className="absolute bottom-1 left-1 right-1 bg-stone-950/78 text-amber-200 text-[10px] font-medium px-2 py-0.5 rounded-md truncate text-center">
            {gestureLabel}
          </div>
        )}
      </div>

      {/* Draw Finger Selector */}
      <div className="flex items-center justify-between gap-1 p-1 bg-stone-900 border-t border-stone-800">
        {([
          ['thumb', 'Bosh b.'],
          ['index', 'Ko‘rs.'],
          ['pinch', 'Chimch.'],
        ] as [DrawFingerMode, string][]).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChangeDrawMode(mode)}
            className={`flex-1 py-1 text-[10px] font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              drawMode === mode
                ? 'bg-amber-500 text-stone-950 font-semibold'
                : 'text-stone-300 hover:bg-stone-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
