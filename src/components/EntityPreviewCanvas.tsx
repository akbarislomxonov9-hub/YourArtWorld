import { useEffect, useRef } from 'react';
import { drawEntityArtwork } from '../engine/renderer';
import { EntityDef, MysteryDNA, WorldEntity } from '../types/world';

interface Props {
  def?: EntityDef;
  mystery?: MysteryDNA;
  primary?: string;
  secondary?: string;
  accent?: string;
  size?: number;
  animate?: boolean;
}

export function EntityPreviewCanvas({
  def,
  mystery,
  primary,
  secondary,
  accent,
  size = 56,
  animate = false,
}: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const mock: WorldEntity = def
      ? {
          uid: `prev-${def.id}`,
          defId: def.id,
          name: def.name,
          category: def.category,
          zone: def.zone,
          x: 0,
          y: 0,
          size: 1,
          vx: 0,
          facing: 1,
          primary: primary || def.primary,
          secondary: secondary || def.secondary,
          accent: accent || def.accent,
          pattern: def.pattern,
          gait: def.gait,
          sound: def.sound,
          behavior: def.behavior,
          form: def.form,
          phase: def.id * 0.7,
          birthTime: 0,
          paintOriginX: 0,
          paintOriginY: 0,
        }
      : {
          uid: 'prev-mystery',
          defId: 0,
          name: mystery?.name || 'Yangi jonzot',
          category: 'mystery',
          zone: 'land',
          x: 0,
          y: 0,
          size: 1,
          vx: 0,
          facing: 1,
          primary: primary || '#F97316',
          secondary: mystery?.secondary || '#1E293B',
          accent: mystery?.accent || '#FACC15',
          pattern: mystery?.pattern || 'spots',
          gait: 'hop',
          sound: 'mystery',
          behavior: mystery?.temperament || 'qiziquvchan',
          form: 'mystery',
          phase: 1,
          birthTime: 0,
          paintOriginX: 0,
          paintOriginY: 0,
          mystery,
        };

    const draw = (tSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.translate(size / 2, size / 2 + 2);
      const scale = (size / 96) * (def?.category === 'plants' ? 0.92 : 0.95);
      ctx.scale(scale, scale);
      drawEntityArtwork(ctx, mock, tSec);
      ctx.restore();
    };

    if (!animate) {
      draw(0.8);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      draw((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [def, mystery, primary, secondary, accent, size, animate]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className="shrink-0 pointer-events-none"
    />
  );
}
