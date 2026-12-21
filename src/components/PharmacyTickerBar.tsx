import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Calendar, Lock, MessageCircle, Phone, RotateCcw, X } from 'lucide-react';
import { buildPhoneHref, buildWhatsAppLink, hasDirectWhatsApp, type StoreItem } from '../data/stores';
import {
  DUTY_SIMULATION_PRESETS,
  getPharmacyDutyForDate,
  isUnregisteredDutyPharmacy,
  type PharmacyDutyEntry,
} from '../data/pharmacyDuty2027';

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
  simulatedDutyDate?: string | null;
  onChangeSimulatedDutyDate?: (isoDate: string | null) => void;
  onSelectDuty?: (entry: PharmacyDutyEntry) => void;
  onFocusStore: (store: StoreItem) => void;
  onOpenAdmin?: () => void;
}

function formatIsoShortBr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

export function PharmacyTickerBar({
  title = 'FARMÁCIAS',
  stores,
  isDay = false,
  dutyEntry = null,
  simulatedDutyDate = null,
  onChangeSimulatedDutyDate,
  onSelectDuty,
  onFocusStore,
  onOpenAdmin,
}: PharmacyTickerBarProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const moverRef = useRef<HTMLDivElement | null>(null);
  const halfTrackRef = useRef<HTMLDivElement | null>(null);
  const singleSeqRef = useRef<HTMLDivElement | null>(null);
  const simPopoverRef = useRef<HTMLDivElement | null>(null);

  const [copiesPerHalf, setCopiesPerHalf] = useState(1);
  const [simMenuOpen, setSimMenuOpen] = useState(false);

  const simulatedPreview = simulatedDutyDate
    ? getPharmacyDutyForDate(simulatedDutyDate)
    : null;

  useEffect(() => {
    if (!simMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        simPopoverRef.current &&
        !simPopoverRef.current.contains(event.target as Node)
      ) {
        setSimMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [simMenuOpen]);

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
        const isUnregistered = isUnregisteredDutyPharmacy(item);
        const phoneText = isUnregistered
          ? ''
          : (item.landlineDisplay ?? item.telefone ?? item.whatsappDisplay ?? '');
        const phoneHref = isUnregistered
          ? ''
          : buildPhoneHref(item.telefone ?? item.landlineDisplay ?? item.whatsappNumber);
        const waUrl =
          !isUnregistered && hasDirectWhatsApp(item) ? buildWhatsAppLink(item) : '';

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
            {!isUnregistered && phoneText && phoneHref ? (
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
            ) : !isUnregistered && waUrl ? (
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

      {onChangeSimulatedDutyDate && (
        <div ref={simPopoverRef} className="relative h-full shrink-0 flex items-center">
          <button
            type="button"
            onClick={() => setSimMenuOpen((prev) => !prev)}
            aria-expanded={simMenuOpen}
            aria-label="Simular data de plantão (teste)"
            title={
              simulatedDutyDate
                ? `Simulação ativa: ${formatIsoShortBr(simulatedDutyDate)}`
                : 'Simular data de plantão (teste)'
            }
            className={[
              'h-full border-l flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer px-2',
              simulatedDutyDate
                ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950 font-extrabold text-[10px] tabular-nums'
                : isDay
                  ? 'bg-[#1E40AF] hover:bg-[#1E3A8A] border-blue-300/30 text-blue-100 hover:text-white'
                  : 'bg-[#062238] hover:bg-[#0B3352] border-cyan-400/25 text-cyan-300/75 hover:text-[#00D2FF]',
            ].join(' ')}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            {simulatedDutyDate && (
              <span className="hidden sm:inline">{formatIsoShortBr(simulatedDutyDate)}</span>
            )}
          </button>

          {simMenuOpen && (
            <div
              role="dialog"
              aria-label="Simular data de plantão"
              className="fixed bottom-10 right-2 sm:right-3 z-[800] w-[280px] max-w-[calc(100vw-1rem)] rounded-2xl bg-[#0F172A] border border-cyan-400/35 shadow-2xl p-3 text-slate-100"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    Simular data de plantão
                  </p>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">
                    Teste temporário — desligado por padrão.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSimMenuOpen(false)}
                  aria-label="Fechar simulador"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2.5">
                <label
                  htmlFor="sim-duty-date-input"
                  className="block text-[10px] font-semibold uppercase tracking-wide text-slate-300 mb-1"
                >
                  Data exata (dez/2026 a jan/2028)
                </label>
                <input
                  id="sim-duty-date-input"
                  type="date"
                  min="2026-12-25"
                  max="2028-01-01"
                  value={simulatedDutyDate ?? ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    onChangeSimulatedDutyDate(value ? value : null);
                  }}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="mt-2.5 rounded-xl bg-slate-900/90 border border-white/10 px-2.5 py-2 text-[11px]">
                {simulatedDutyDate ? (
                  simulatedPreview ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-rose-300 truncate">
                        {simulatedPreview.displayName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[9.5px] font-bold shrink-0">
                        {simulatedPreview.isRegistered ? 'Cadastrada' : 'Escala'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400">
                      Sem plantão escalado nesta data.
                    </span>
                  )
                ) : (
                  <span className="text-slate-400">
                    Usando data real (America/Sao_Paulo).
                  </span>
                )}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {DUTY_SIMULATION_PRESETS.map((preset) => {
                  const isActive = simulatedDutyDate === preset.isoDate;
                  return (
                    <button
                      key={preset.isoDate}
                      type="button"
                      onClick={() => onChangeSimulatedDutyDate(preset.isoDate)}
                      className={[
                        'px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer',
                        isActive
                          ? 'bg-rose-500/25 border-rose-400 text-white'
                          : 'bg-slate-800/80 border-white/10 text-slate-200 hover:bg-slate-700',
                      ].join(' ')}
                    >
                      <span className="block text-[10.5px] font-bold tabular-nums leading-tight">
                        {preset.label}
                      </span>
                      <span className="block text-[9.5px] text-slate-300 truncate leading-tight">
                        {preset.expectedName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {simulatedDutyDate && (
                <button
                  type="button"
                  onClick={() => onChangeSimulatedDutyDate(null)}
                  className="mt-2.5 w-full h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Desligar simulação (data real)</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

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
