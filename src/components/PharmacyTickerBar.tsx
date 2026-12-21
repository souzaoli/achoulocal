import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Lock, MessageCircle, Phone } from 'lucide-react';
import { buildPhoneHref, buildWhatsAppLink, hasDirectWhatsApp, type StoreItem } from '../data/stores';
import type { PharmacyDutyEntry } from '../data/pharmacyDuty2027';

const TICKER_SPEED_PX_PER_SEC = 42;
const RESUME_AFTER_INTERACTION_MS = 1800;

interface DutyTodayPillProps {
  entry: PharmacyDutyEntry | null | undefined;
  isDay: boolean;
  onSelect?: (entry: PharmacyDutyEntry) => void;
  isDuplicate?: boolean;
}

function DutyTodayPill({ entry, isDay, onSelect, isDuplicate = false }: DutyTodayPillProps) {
  if (!entry) return null;

  const isInteractive = Boolean(entry.storeId && onSelect);
  const label = `PLANTÃO HOJE: ${entry.displayName}`;
  const baseClass = [
    'inline-flex items-center gap-1.5 h-5 sm:h-6 px-2.5 rounded-full text-[10px] sm:text-[11px] font-extrabold tracking-wide whitespace-nowrap shrink-0 border transition-colors shadow-sm',
    isDay
      ? 'bg-rose-600 text-white border-rose-700'
      : 'bg-rose-500 text-white border-rose-300/80 shadow-[0_0_12px_rgba(244,63,94,0.45)]',
    isInteractive ? 'cursor-pointer hover:brightness-110' : '',
  ].join(' ');

  if (isInteractive) {
    return (
      <button
        type="button"
        tabIndex={isDuplicate ? -1 : undefined}
        onClick={() => onSelect?.(entry)}
        title={`Focar ${entry.displayName} no mapa`}
        className={baseClass}
      >
        <span
          aria-hidden="true"
          className={[
            'w-1.5 h-1.5 rounded-full shrink-0 animate-pulse',
            isDay ? 'bg-rose-600' : 'bg-rose-400',
          ].join(' ')}
        />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <span className={baseClass}>
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-300 animate-pulse"
      />
      <span>{label}</span>
    </span>
  );
}

interface PharmacyTickerBarProps {
  title?: string;
  stores: StoreItem[];
  isDay?: boolean;
  dutyEntry?: PharmacyDutyEntry | null;
  onSelectDuty?: (entry: PharmacyDutyEntry) => void;
  onFocusStore: (store: StoreItem) => void;
  onOpenAdmin?: () => void;
}

export function PharmacyTickerBar({
  title = 'FARMÁCIAS',
  stores,
  isDay = false,
  dutyEntry = null,
  onSelectDuty,
  onFocusStore,
  onOpenAdmin,
}: PharmacyTickerBarProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const moverRef = useRef<HTMLDivElement | null>(null);
  const halfTrackRef = useRef<HTMLDivElement | null>(null);
  const singleSeqRef = useRef<HTMLDivElement | null>(null);

  const [copiesPerHalf, setCopiesPerHalf] = useState(1);

  const offsetRef = useRef(0);
  const halfWidthRef = useRef(0);
  const pausedRef = useRef(false);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);

  const hasScrollingContent = stores.length > 0 || Boolean(dutyEntry);

  const applyTransform = useCallback(() => {
    const mover = moverRef.current;
    if (!mover) return;
    mover.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
  }, []);

  const syncPausedState = useCallback(() => {
    pausedRef.current = hoveredRef.current || focusedRef.current || draggingRef.current;
  }, []);

  const scheduleResumeAfterTouch = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    pausedRef.current = true;
    resumeTimerRef.current = window.setTimeout(() => {
      resumeTimerRef.current = null;
      syncPausedState();
    }, RESUME_AFTER_INTERACTION_MS);
  }, [syncPausedState]);

  const wrapOffset = useCallback((value: number) => {
    const width = halfWidthRef.current;
    if (width <= 0) return 0;
    const mod = value % width;
    return mod < 0 ? mod + width : mod;
  }, []);

  useEffect(() => {
    if (!hasScrollingContent) {
      offsetRef.current = 0;
      halfWidthRef.current = 0;
      applyTransform();
      return;
    }

    const measure = () => {
      const viewportWidth = viewportRef.current?.clientWidth ?? 0;
      const singleWidth = singleSeqRef.current?.getBoundingClientRect().width ?? 0;
      if (viewportWidth > 0 && singleWidth > 0) {
        const needed = Math.max(1, Math.ceil(viewportWidth / singleWidth));
        setCopiesPerHalf((prev) => (prev === needed ? prev : needed));
      }
      const measuredHalf = halfTrackRef.current?.getBoundingClientRect().width ?? 0;
      if (measuredHalf > 0) {
        halfWidthRef.current = measuredHalf;
        offsetRef.current = wrapOffset(offsetRef.current);
        applyTransform();
      }
    };

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) {
      if (viewportRef.current) ro.observe(viewportRef.current);
      if (singleSeqRef.current) ro.observe(singleSeqRef.current);
      if (halfTrackRef.current) ro.observe(halfTrackRef.current);
    }
    window.addEventListener('resize', measure);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [hasScrollingContent, stores, dutyEntry, copiesPerHalf, applyTransform, wrapOffset]);

  // Loop contínuo via requestAnimationFrame (independe de @keyframes CSS e de prefers-reduced-motion)
  useEffect(() => {
    if (!hasScrollingContent) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;

      const measuredHalf = halfTrackRef.current?.getBoundingClientRect().width ?? 0;
      if (measuredHalf > 0) {
        halfWidthRef.current = measuredHalf;
      }

      if (!pausedRef.current && halfWidthRef.current > 0) {
        offsetRef.current = wrapOffset(offsetRef.current + TICKER_SPEED_PX_PER_SEC * dt);
        applyTransform();
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    };
  }, [hasScrollingContent, applyTransform, wrapOffset]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    syncPausedState();
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 4 && halfWidthRef.current > 0) {
      offsetRef.current = wrapOffset(dragStartOffsetRef.current - dx);
      applyTransform();
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      scheduleResumeAfterTouch();
    } else {
      syncPausedState();
    }
  };

  const renderSequence = (keyPrefix: string, isDuplicate: boolean) => (
    <div
      key={keyPrefix}
      ref={keyPrefix === 'half0-0' ? singleSeqRef : undefined}
      className={[
        'inline-flex items-center gap-5 pr-5 text-[11px] sm:text-xs shrink-0 whitespace-nowrap',
        isDay ? 'text-blue-50' : 'text-cyan-100',
      ].join(' ')}
    >
      <DutyTodayPill
        entry={dutyEntry}
        isDay={isDay}
        onSelect={onSelectDuty}
        isDuplicate={isDuplicate}
      />
      {stores.map((item) => {
        const phoneText =
          item.landlineDisplay ?? item.telefone ?? item.whatsappDisplay ?? '';
        const phoneHref = buildPhoneHref(
          item.telefone ?? item.landlineDisplay ?? item.whatsappNumber
        );
        const waUrl = hasDirectWhatsApp(item) ? buildWhatsAppLink(item) : '';

        const isDutyItem = Boolean(dutyEntry?.storeId && item.id === dutyEntry.storeId);

        return (
          <div
            key={`${keyPrefix}-${item.id}`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isDutyItem && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9.5px] font-extrabold tracking-wide uppercase shadow-sm">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                <span>PLANTÃO HOJE</span>
              </span>
            )}
            <button
              type="button"
              tabIndex={isDuplicate ? -1 : undefined}
              onClick={() => onFocusStore(item)}
              className="font-bold text-white hover:text-cyan-200 transition-colors cursor-pointer"
            >
              {item.name}
            </button>
            {phoneText && phoneHref ? (
              <a
                href={phoneHref}
                tabIndex={isDuplicate ? -1 : undefined}
                className={[
                  'inline-flex items-center gap-1 font-mono tabular-nums hover:text-white transition-colors',
                  isDay ? 'text-blue-100' : 'text-cyan-200',
                ].join(' ')}
              >
                <Phone
                  className={['w-3 h-3 shrink-0', isDay ? 'text-white' : 'text-cyan-300'].join(' ')}
                />
                <span>{phoneText}</span>
              </a>
            ) : waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={isDuplicate ? -1 : undefined}
                className="inline-flex items-center gap-1 text-emerald-200 hover:text-white font-semibold transition-colors"
              >
                <MessageCircle className="w-3 h-3 shrink-0" />
                <span>WhatsApp</span>
              </a>
            ) : null}
            <span
              aria-hidden="true"
              className={isDay ? 'text-blue-200/55 pl-2' : 'text-cyan-400/50 pl-2'}
            >
              •
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <aside
      aria-label={`Barra de utilidade pública: ${title}`}
      className={[
        'w-full min-w-0 max-w-full shrink-0 h-8 sm:h-9 border-t flex items-center overflow-hidden z-30 transition-colors duration-300',
        isDay
          ? 'bg-[#1D4ED8] border-blue-400/45 text-white'
          : 'bg-[#082f49] border-cyan-400/35',
      ].join(' ')}
    >
      <div
        className={[
          'h-full px-2.5 sm:px-3.5 text-white text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase flex items-center shrink-0 whitespace-nowrap',
          isDay ? 'bg-[#1E3A8A]' : 'bg-pink-600',
        ].join(' ')}
      >
        {title.trim() || 'FARMÁCIAS'}
      </div>

      <div
        ref={viewportRef}
        onMouseEnter={() => {
          hoveredRef.current = true;
          syncPausedState();
        }}
        onMouseLeave={() => {
          hoveredRef.current = false;
          syncPausedState();
        }}
        onFocusCapture={() => {
          focusedRef.current = true;
          syncPausedState();
        }}
        onBlurCapture={() => {
          focusedRef.current = false;
          syncPausedState();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="flex-1 min-w-0 h-full overflow-hidden flex items-center select-none touch-pan-y cursor-grab active:cursor-grabbing"
      >
        {!hasScrollingContent ? (
          <span
            className={[
              'px-3 sm:px-4 text-[11px] sm:text-xs whitespace-nowrap',
              isDay ? 'text-blue-100/85' : 'text-cyan-200/80',
            ].join(' ')}
          >
            Consulte estabelecimentos selecionando a cidade no topo.
          </span>
        ) : (
          <div
            ref={moverRef}
            className="flex w-max items-center will-change-transform pl-3 sm:pl-4"
          >
            <div ref={halfTrackRef} className="flex items-center shrink-0">
              {Array.from({ length: copiesPerHalf }, (_, idx) =>
                renderSequence(`half0-${idx}`, idx > 0)
              )}
            </div>
            <div aria-hidden="true" className="flex items-center shrink-0">
              {Array.from({ length: copiesPerHalf }, (_, idx) =>
                renderSequence(`half1-${idx}`, true)
              )}
            </div>
          </div>
        )}
      </div>

      {onOpenAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          aria-label="Abrir painel do administrador"
          title="Painel do Administrador (/admin)"
          className={[
            'h-full w-9 sm:w-10 border-l flex items-center justify-center shrink-0 transition-colors cursor-pointer',
            isDay
              ? 'bg-[#1E40AF] hover:bg-[#1E3A8A] border-blue-300/30 text-blue-100 hover:text-white'
              : 'bg-[#062238] hover:bg-[#0B3352] border-cyan-400/25 text-cyan-300/75 hover:text-[#00D2FF]',
          ].join(' ')}
        >
          <Lock className="w-3.5 h-3.5" />
        </button>
      )}
    </aside>
  );
}
