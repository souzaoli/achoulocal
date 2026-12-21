import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  MoveHorizontal,
  Pause,
  Play,
} from 'lucide-react';
import type { PanoramaHotspot } from '../data/stores';

interface Panorama360ViewerProps {
  imageUrl: string;
  caption: string;
  initialHeading: number;
  hotspots: PanoramaHotspot[];
  storeName: string;
}

function normalizeDeg(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function shortestAngleDiff(a: number, b: number): number {
  let diff = normalizeDeg(a) - normalizeDeg(b);
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

export function Panorama360Viewer({
  imageUrl,
  caption,
  initialHeading,
  hotspots,
  storeName,
}: Panorama360ViewerProps) {
  const [heading, setHeading] = useState<number>(initialHeading);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [activeHotspotId, setActiveHotspotId] = useState<string>(
    hotspots[0]?.id ?? ''
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ startX: number; startHeading: number } | null>(
    null
  );

  useEffect(() => {
    setHeading(initialHeading);
    setActiveHotspotId(hotspots[0]?.id ?? '');
    setAutoRotate(false);
  }, [imageUrl, initialHeading, hotspots]);

  useEffect(() => {
    if (!autoRotate || isDragging) return;
    const timer = window.setInterval(() => {
      setHeading((prev) => normalizeDeg(prev + 0.45));
    }, 30);
    return () => window.clearInterval(timer);
  }, [autoRotate, isDragging]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setAutoRotate(false);
    setIsDragging(true);
    dragStateRef.current = {
      startX: e.clientX,
      startHeading: heading,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    // Dragging left moves heading right (natural camera pan)
    const nextHeading = normalizeDeg(dragStateRef.current.startHeading - dx * 0.28);
    setHeading(nextHeading);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragStateRef.current = null;
  }

  function handleFocusHotspot(spot: PanoramaHotspot) {
    setAutoRotate(false);
    setActiveHotspotId(spot.id);
    setHeading(spot.angleDeg);
  }

  const activeHotspot =
    hotspots.find((h) => h.id === activeHotspotId) ?? hotspots[0] ?? null;

  // Map 0..360 heading cleanly across a 2-tile seamless mirrored loop (-50% to 0%)
  const translatePct = -((heading / 360) * 50);

  const safeImageUrl = imageUrl?.trim() ?? '';

  if (!safeImageUrl) {
    return (
      <div className="rounded-2xl overflow-hidden bg-slate-950 text-white border border-stone-200 shadow-sm h-[220px] flex flex-col items-center justify-center gap-2 px-4 text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Visão panorâmica 360° indisponível
        </span>
        <p className="text-xs text-slate-500">
          {storeName} ainda não possui imagem panorâmica cadastrada.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden bg-slate-950 text-white border border-stone-200 shadow-sm">
      {/* Interactive Panoramic Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="region"
        aria-label={`Visualização panorâmica 360° de ${storeName}`}
        className={[
          'relative w-full h-[300px] sm:h-[380px] lg:h-[420px] overflow-hidden select-none touch-pan-y',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
        ].join(' ')}
      >
        {/* Seamless 360° dual-mirrored panorama track (400% width = 2 full 360° cycles) */}
        <div
          className="absolute inset-y-0 left-0 flex h-full w-[400%] will-change-transform"
          style={{
            transform: `translate3d(${translatePct}%, 0, 0)`,
            transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <img
            src={safeImageUrl}
            alt={`Panorâmica 360° de ${storeName}`}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-1/4 h-full object-cover shrink-0"
          />
          <img
            src={safeImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-1/4 h-full object-cover shrink-0 -scale-x-100"
          />
          <img
            src={safeImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-1/4 h-full object-cover shrink-0"
          />
          <img
            src={safeImageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-1/4 h-full object-cover shrink-0 -scale-x-100"
          />
        </div>

        {/* Vignette overlay */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/70" />

        {/* Top HUD: 360° Compass & Drag Hint */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/80 backdrop-blur-md border border-white/15 text-xs font-semibold">
            <Compass className="w-4 h-4 text-amber-400" />
            <span>Visão 360°</span>
            <span className="font-mono text-emerald-400 tabular-nums">
              {Math.round(heading)}°
            </span>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/10 text-xs text-slate-200">
            <MoveHorizontal className="w-3.5 h-3.5 text-slate-300" />
            <span>Arraste para explorar a loja</span>
          </div>
        </div>

        {/* Interactive 360° Hotspots inside the viewport */}
        {hotspots.map((spot) => {
          const diff = shortestAngleDiff(spot.angleDeg, heading);
          if (Math.abs(diff) > 65) return null;
          const leftPercent = 50 + (diff / 65) * 42;
          const isCurrent = spot.id === activeHotspot?.id;

          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => handleFocusHotspot(spot)}
              style={{ left: `${leftPercent}%` }}
              className={[
                'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 px-3 py-1.5 rounded-xl text-xs font-semibold backdrop-blur-md border shadow-xl transition-all duration-150 whitespace-nowrap cursor-pointer',
                isCurrent
                  ? 'bg-emerald-600/95 border-white/60 text-white scale-105'
                  : 'bg-slate-950/85 border-white/25 text-slate-100 hover:bg-slate-900',
              ].join(' ')}
            >
              {spot.label}
            </button>
          );
        })}

        {/* Bottom Interactive Controls */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setHeading((prev) => normalizeDeg(prev - 35));
              }}
              aria-label="Girar visão para a esquerda"
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoRotate(false);
                setHeading((prev) => normalizeDeg(prev + 35));
              }}
              aria-label="Girar visão para a direita"
              className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              className="min-h-[38px] px-3 rounded-lg bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {autoRotate ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-amber-400" />
                  <span>Pausar giro</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Girar 360°</span>
                </>
              )}
            </button>
          </div>

          {/* Hotspot quick-jump tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
            {hotspots.map((spot) => (
              <button
                key={spot.id}
                type="button"
                onClick={() => handleFocusHotspot(spot)}
                className={[
                  'min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  activeHotspot?.id === spot.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-950/80 text-slate-200 border border-white/15 hover:bg-slate-900',
                ].join(' ')}
              >
                {spot.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Hotspot Caption Footer */}
      <div className="px-5 py-3.5 bg-slate-900 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            {activeHotspot ? activeHotspot.label : 'Exploração do ambiente'}
          </span>
          <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
            {activeHotspot ? activeHotspot.description : caption}
          </p>
        </div>
        <span className="text-[11px] text-slate-400 shrink-0">{caption}</span>
      </div>
    </div>
  );
}
