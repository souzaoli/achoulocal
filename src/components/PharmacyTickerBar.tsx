import { Lock, MessageCircle, Phone } from 'lucide-react';
import { buildPhoneHref, buildWhatsAppLink, hasDirectWhatsApp, type StoreItem } from '../data/stores';
import type { PharmacyDutyEntry } from '../data/pharmacyDuty2027';

interface DutyTodayPillProps {
  entry: PharmacyDutyEntry | null | undefined;
  isDay: boolean;
  onSelect?: (entry: PharmacyDutyEntry) => void;
}

function DutyTodayPill({ entry, isDay, onSelect }: DutyTodayPillProps) {
  if (!entry) return null;

  const isInteractive = Boolean(entry.storeId && onSelect);
  const label = `Plantão hoje: ${entry.displayName}`;
  const baseClass = [
    'inline-flex items-center gap-1.5 h-5 sm:h-6 px-2 rounded-full text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors',
    isDay
      ? 'bg-amber-300 text-slate-950 border-amber-500/70'
      : 'bg-rose-500/25 text-rose-100 border-rose-400/55',
    isInteractive ? 'cursor-pointer hover:brightness-110' : '',
  ].join(' ');

  if (isInteractive) {
    return (
      <button
        type="button"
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
        className={[
          'w-1.5 h-1.5 rounded-full shrink-0',
          isDay ? 'bg-rose-600' : 'bg-rose-400',
        ].join(' ')}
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

      <div className="flex-1 min-w-0 h-full overflow-x-auto no-scrollbar flex items-center">
        <div
          className={[
            'flex w-max min-w-full items-center gap-5 px-3 sm:px-4 text-[11px] sm:text-xs',
            isDay ? 'text-blue-50' : 'text-cyan-100',
          ].join(' ')}
        >
          <DutyTodayPill entry={dutyEntry} isDay={isDay} onSelect={onSelectDuty} />
          {stores.length === 0 ? (
            <span className={isDay ? 'text-blue-100/85 whitespace-nowrap' : 'text-cyan-200/80 whitespace-nowrap'}>
              Consulte estabelecimentos selecionando a cidade no topo.
            </span>
          ) : (
            stores.map((item) => {
              const phoneText =
                item.landlineDisplay ??
                item.telefone ??
                item.whatsappDisplay ??
                '';
              const phoneHref = buildPhoneHref(
                item.telefone ?? item.landlineDisplay ?? item.whatsappNumber
              );
              const waUrl = hasDirectWhatsApp(item) ? buildWhatsAppLink(item) : '';

              return (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => onFocusStore(item)}
                    className="font-bold text-white hover:text-cyan-200 transition-colors cursor-pointer"
                  >
                    {item.name}
                  </button>
                  {phoneText && phoneHref ? (
                    <a
                      href={phoneHref}
                      className={[
                        'inline-flex items-center gap-1 font-mono tabular-nums hover:text-white transition-colors',
                        isDay ? 'text-blue-100' : 'text-cyan-200',
                      ].join(' ')}
                    >
                      <Phone className={['w-3 h-3 shrink-0', isDay ? 'text-white' : 'text-cyan-300'].join(' ')} />
                      <span>{phoneText}</span>
                    </a>
                  ) : waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-200 hover:text-white font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3 h-3 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  ) : null}
                  <span aria-hidden="true" className={isDay ? 'text-blue-200/55 pl-2' : 'text-cyan-400/50 pl-2'}>
                    •
                  </span>
                </div>
              );
            })
          )}
        </div>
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
