import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  MessageCircle,
  Navigation,
  Sparkles,
  X,
} from 'lucide-react';
import {
  normalizeWhatsappDigits,
  parseEventDateTimeMs,
  type CityEvent,
  type ManagedStoreItem,
} from '../services/achouLocalStore';
import {
  IMAGE_ACCEPT_ATTR,
  MEDIA_GUIDANCE_NOTICE,
  validateAndCompressImage,
} from '../utils/mediaUpload';

export interface EventCardPreviewData {
  title: string;
  startDateTime: string;
  endDateTime: string;
  location: string;
  description: string;
  imageUrl?: string;
  whatsappNumber?: string;
  storeName?: string;
  highlighted?: boolean;
}

export function formatEventDateRange(startIso: string, endIso: string): {
  dateLabel: string;
  timeLabel: string;
} {
  const startMs = parseEventDateTimeMs(startIso, false);
  const endMs = parseEventDateTimeMs(endIso, true);
  const start = startMs !== null ? new Date(startMs) : null;
  const end = endMs !== null ? new Date(endMs) : null;

  const validStart = Boolean(start && !Number.isNaN(start.getTime()));
  const validEnd = Boolean(end && !Number.isNaN(end.getTime()));

  if (!validStart && !validEnd) {
    return { dateLabel: 'Data a confirmar', timeLabel: 'Sem horário final definido' };
  }

  const dateFmt = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (validStart && !validEnd) {
    return {
      dateLabel: dateFmt.format(start!),
      timeLabel: `A partir de ${timeFmt.format(start!)}`,
    };
  }
  if (!validStart && validEnd) {
    return {
      dateLabel: `Até ${dateFmt.format(end!)}`,
      timeLabel: `Encerra às ${timeFmt.format(end!)}`,
    };
  }

  const startDate = dateFmt.format(start!);
  const endDate = dateFmt.format(end!);
  const startTime = timeFmt.format(start!);
  const endTime = timeFmt.format(end!);

  if (startDate === endDate) {
    return {
      dateLabel: startDate,
      timeLabel: `${startTime} às ${endTime}`,
    };
  }

  return {
    dateLabel: `${startDate} até ${endDate}`,
    timeLabel: `${startTime} às ${endTime}`,
  };
}

interface EventCardViewProps {
  data: EventCardPreviewData;
  cityName: string;
  officialWhatsappNumber: string;
  isDay: boolean;
  isPreview?: boolean;
  onViewOnMap?: () => void;
}

export function EventCardView({
  data,
  cityName,
  officialWhatsappNumber,
  isDay,
  isPreview = false,
  onViewOnMap,
}: EventCardViewProps) {
  const { dateLabel, timeLabel } = formatEventDateRange(
    data.startDateTime,
    data.endDateTime
  );
  const officialDigits =
    normalizeWhatsappDigits(officialWhatsappNumber) || '5532999358006';
  const targetDigits =
    (data.whatsappNumber && normalizeWhatsappDigits(data.whatsappNumber)) ||
    officialDigits;

  const displayTitle = data.title.trim() || 'Título do evento';
  const displayLocation = data.location.trim() || data.storeName || `Endereço em ${cityName}`;
  const displayDescription = data.description.trim();
  const hasImage = Boolean(data.imageUrl?.trim());

  const waHref = `https://wa.me/${targetDigits}?text=${encodeURIComponent(
    `Olá! Vi o evento "${displayTitle}" em ${cityName} no Achou Local e gostaria de mais informações.`
  )}`;

  return (
    <article
      className={[
        'rounded-2xl border overflow-hidden flex flex-col transition-colors',
        data.highlighted
          ? isDay
            ? 'bg-white border-amber-400 shadow-md ring-1 ring-amber-300/60'
            : 'bg-[#0F172A] border-amber-400/70 shadow-[0_0_20px_rgba(251,191,36,0.16)]'
          : isDay
            ? 'bg-white border-slate-200 shadow-sm'
            : 'bg-[#0F172A] border-white/15 shadow-lg',
      ].join(' ')}
    >
      {hasImage ? (
        <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-slate-900 shrink-0">
          <img
            src={data.imageUrl!.trim()}
            alt={displayTitle}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          {data.highlighted && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wide shadow">
              <Sparkles className="w-3 h-3" />
              <span>Destaque no topo</span>
            </span>
          )}
        </div>
      ) : (
        <div
          className={[
            'relative h-20 w-full flex items-center justify-center border-b shrink-0',
            isDay
              ? 'bg-gradient-to-br from-sky-50 to-emerald-50 border-slate-200 text-sky-600'
              : 'bg-gradient-to-br from-[#0B1322] to-[#132138] border-white/10 text-[#00D2FF]',
          ].join(' ')}
        >
          <Calendar className="w-7 h-7 opacity-60" />
          {data.highlighted && (
            <span className="absolute top-2 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wide shadow">
              <Sparkles className="w-3 h-3" />
              <span>Destaque no topo</span>
            </span>
          )}
        </div>
      )}

      <div className="p-3.5 sm:p-4 flex-1 flex flex-col gap-2">
        <div className="space-y-0.5">
          {data.storeName && (
            <p
              className={[
                'text-[10.5px] font-bold uppercase tracking-wide truncate',
                isDay ? 'text-sky-700' : 'text-[#00D2FF]',
              ].join(' ')}
            >
              {data.storeName}
            </p>
          )}
          <h3 className="text-sm font-extrabold leading-snug">{displayTitle}</h3>
        </div>

        <div
          className={[
            'space-y-1 text-[11.5px]',
            isDay ? 'text-slate-700' : 'text-slate-300',
          ].join(' ')}
        >
          <div className="flex items-center gap-1.5">
            <Calendar
              className={[
                'w-3.5 h-3.5 shrink-0',
                isDay ? 'text-sky-600' : 'text-[#00D2FF]',
              ].join(' ')}
            />
            <span className="font-semibold tabular-nums">{dateLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock
              className={[
                'w-3.5 h-3.5 shrink-0',
                isDay ? 'text-emerald-600' : 'text-[#10B981]',
              ].join(' ')}
            />
            <span className="tabular-nums">{timeLabel}</span>
          </div>
          <div className="flex items-start gap-1.5">
            <MapPin
              className={[
                'w-3.5 h-3.5 shrink-0 mt-0.5',
                isDay ? 'text-rose-600' : 'text-rose-400',
              ].join(' ')}
            />
            <span className="leading-snug">{displayLocation}</span>
          </div>
        </div>

        {displayDescription && (
          <p
            className={[
              'text-[11.5px] leading-relaxed line-clamp-3',
              isDay ? 'text-slate-600' : 'text-slate-400',
            ].join(' ')}
          >
            {displayDescription}
          </p>
        )}

        <div className="pt-2 mt-auto grid grid-cols-2 gap-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] px-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            disabled={isPreview && !onViewOnMap}
            onClick={onViewOnMap}
            className={[
              'min-h-[38px] px-2.5 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 border transition-colors whitespace-nowrap',
              isPreview && !onViewOnMap
                ? isDay
                  ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-default'
                  : 'bg-slate-800/60 border-white/10 text-slate-400 cursor-default'
                : isDay
                  ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-800 cursor-pointer'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/45 text-cyan-200 cursor-pointer',
            ].join(' ')}
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span>Ver no mapa</span>
          </button>
        </div>
      </div>
    </article>
  );
}

interface CityEventsDrawerProps {
  cityName: string;
  events: CityEvent[];
  stores: ManagedStoreItem[];
  officialWhatsappNumber: string;
  isDay: boolean;
  onClose: () => void;
  onViewEventOnMap: (event: CityEvent) => void;
  onOpenSubmitModal: () => void;
}

export function CityEventsDrawer({
  cityName,
  events,
  stores,
  officialWhatsappNumber,
  isDay,
  onClose,
  onViewEventOnMap,
  onOpenSubmitModal,
}: CityEventsDrawerProps) {
  const storeById = useMemo(
    () => new Map(stores.map((s) => [s.id, s])),
    [stores]
  );

  return (
    <div
      className="absolute inset-0 z-[600] flex items-end sm:items-stretch sm:justify-end bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Eventos em ${cityName}`}
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className={[
          'w-full sm:max-w-md md:max-w-lg h-full flex flex-col shadow-2xl border-t sm:border-t-0 sm:border-l transition-colors duration-200 overflow-hidden',
          isDay
            ? 'bg-[#F8FAFC] border-slate-200 text-[#0F172A]'
            : 'bg-[#0B1322] border-cyan-400/30 text-slate-100',
        ].join(' ')}
      >
        {/* Cabeçalho da gaveta */}
        <div
          className={[
            'shrink-0 px-4 py-3 border-b flex items-center justify-between gap-2',
            isDay ? 'bg-white border-slate-200' : 'bg-[#0F172A] border-white/10',
          ].join(' ')}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={[
                'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border',
                isDay
                  ? 'bg-sky-50 border-sky-200 text-sky-700'
                  : 'bg-cyan-500/15 border-cyan-400/35 text-[#00D2FF]',
              ].join(' ')}
            >
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">
                Eventos em {cityName}
              </h2>
              <p
                className={[
                  'text-[11px] truncate',
                  isDay ? 'text-slate-500' : 'text-slate-400',
                ].join(' ')}
              >
                {events.length === 0
                  ? 'Nenhum evento ativo no momento'
                  : `${events.length} ${events.length === 1 ? 'evento ativo' : 'eventos ativos'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSubmitModal}
              className="h-8 px-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
            >
              Divulgar
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar gaveta de eventos"
              className={[
                'w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors',
                isDay
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200',
              ].join(' ')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lista com rolagem interna sem travar o layout do app */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {events.length === 0 ? (
            <div
              className={[
                'rounded-2xl border p-6 text-center space-y-4 my-2',
                isDay
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-[#0F172A] border-cyan-400/25 shadow-lg',
              ].join(' ')}
            >
              <div
                className={[
                  'w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border',
                  isDay
                    ? 'bg-sky-50 border-sky-200 text-sky-600'
                    : 'bg-cyan-500/15 border-cyan-400/35 text-[#00D2FF]',
                ].join(' ')}
              >
                <Calendar className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <p className="text-sm sm:text-base font-extrabold leading-snug">
                  Nenhum evento programado para os próximos dias em {cityName}
                </p>
                <p
                  className={[
                    'text-xs leading-relaxed',
                    isDay ? 'text-slate-600' : 'text-slate-400',
                  ].join(' ')}
                >
                  Vai realizar um show, feira, encontro ou ação especial? Veja a prévia ao vivo e envie para aprovação.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenSubmitModal}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>Divulgar um evento</span>
              </button>
            </div>
          ) : (
            events.map((event) => {
              const linkedStore = event.storeId
                ? storeById.get(event.storeId)
                : undefined;
              const isMasterLinked = Boolean(
                linkedStore &&
                  linkedStore.status === 'ativo' &&
                  (linkedStore.plan ?? linkedStore.planTier ?? 'basico') === 'master'
              );
              const highlighted = Boolean(event.isFeatured || isMasterLinked);

              return (
                <EventCardView
                  key={event.id}
                  data={{
                    title: event.title,
                    startDateTime: event.startDateTime,
                    endDateTime: event.endDateTime,
                    location: event.location,
                    description: event.description,
                    imageUrl: event.imageUrl,
                    whatsappNumber: event.whatsappNumber,
                    storeName: linkedStore?.name,
                    highlighted,
                  }}
                  cityName={cityName}
                  officialWhatsappNumber={officialWhatsappNumber}
                  isDay={isDay}
                  onViewOnMap={() => onViewEventOnMap(event)}
                />
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}

interface EventSubmitModalProps {
  citySlug: string;
  cityName: string;
  cityStores: ManagedStoreItem[];
  officialWhatsappNumber: string;
  isDay: boolean;
  onSubmitPendingEvent: (event: CityEvent) => void;
  onClose: () => void;
}

export function EventSubmitModal({
  citySlug,
  cityName,
  cityStores,
  officialWhatsappNumber,
  isDay,
  onSubmitPendingEvent,
  onClose,
}: EventSubmitModalProps) {
  const [title, setTitle] = useState('');
  const [startDateTime, setStartDateTime] = useState('');
  const [endDateTime, setEndDateTime] = useState('');
  const [location, setLocation] = useState('');
  const [storeId, setStoreId] = useState('');
  const [description, setDescription] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedEvent, setSubmittedEvent] = useState<CityEvent | null>(null);

  const selectedStore = useMemo(
    () => cityStores.find((s) => s.id === storeId),
    [cityStores, storeId]
  );

  const officialDigits =
    normalizeWhatsappDigits(officialWhatsappNumber) || '5532999358006';

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 720,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setError(res.error ?? 'Imagem inválida.');
      return;
    }
    setImageUrl(res.dataUrl);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanLocation = location.trim() || selectedStore?.address || '';
    const cleanDescription = description.trim();

    if (!cleanTitle) {
      setError('Informe o título do evento.');
      return;
    }
    if (!startDateTime) {
      setError('Informe a data e hora de início do evento.');
      return;
    }
    if (!endDateTime) {
      setError('Informe a data e hora de término do evento.');
      return;
    }

    const startMs = Date.parse(startDateTime);
    const endMs = Date.parse(endDateTime);
    const nowMs = Date.now();

    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      setError('Selecione datas e horários válidos.');
      return;
    }
    if (startMs < nowMs - 60 * 1000) {
      setError('A data de início não pode estar no passado.');
      return;
    }
    if (endMs <= nowMs) {
      setError('A data e hora de término devem ser futuras.');
      return;
    }
    if (endMs <= startMs) {
      setError('A data e hora de término devem ser posteriores ao início.');
      return;
    }
    if (!cleanLocation) {
      setError('Informe o endereço/local ou selecione um estabelecimento no mapa.');
      return;
    }
    if (!cleanDescription) {
      setError('Informe uma breve descrição do evento.');
      return;
    }

    const normalizedWa = normalizeWhatsappDigits(whatsapp);
    if (!normalizedWa || normalizedWa.length < 10 || normalizedWa.length > 15) {
      setError('Informe um WhatsApp válido com DDD (ex.: 32999990000).');
      return;
    }

    const created: CityEvent = {
      id: `event-${Date.now()}`,
      city_slug: citySlug,
      title: cleanTitle,
      startDateTime: new Date(startMs).toISOString(),
      endDateTime: new Date(endMs).toISOString(),
      location: cleanLocation,
      description: cleanDescription,
      imageUrl: imageUrl.trim() || undefined,
      whatsappNumber: normalizedWa,
      storeId: selectedStore?.id || undefined,
      lat: selectedStore?.lat,
      lng: selectedStore?.lng,
      isFeatured: false,
      createdAt: new Date().toISOString(),
      status: 'pendente',
    };

    onSubmitPendingEvent(created);
    setSubmittedEvent(created);
  }

  const adminWaUrl = submittedEvent
    ? `https://wa.me/${officialDigits}?text=${encodeURIComponent(
        [
          `*Novo evento enviado para aprovação — Achou Local (${cityName})*`,
          `Título: ${submittedEvent.title}`,
          `Início: ${new Date(submittedEvent.startDateTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`,
          `Término: ${new Date(submittedEvent.endDateTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`,
          `Local: ${submittedEvent.location}`,
          selectedStore ? `Estabelecimento: ${selectedStore.name}` : '',
          `Descrição: ${submittedEvent.description}`,
          `WhatsApp do organizador: ${submittedEvent.whatsappNumber ?? ''}`,
        ]
          .filter(Boolean)
          .join('\n')
      )}`
    : '';

  return (
    <div
      className="fixed inset-0 z-[920] bg-slate-950/85 backdrop-blur-sm p-2.5 sm:p-5 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Divulgar um evento"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                Divulgar um evento em {cityName}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Confira a prévia ao vivo antes de enviar para aprovação
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário de evento"
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
          {submittedEvent ? (
            <div className="max-w-lg mx-auto py-4 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/45 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#10B981]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold text-white">
                  Evento enviado para a fila de aprovação!
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Seu evento <strong className="text-white">{submittedEvent.title}</strong> foi
                  registrado como <strong className="text-amber-300">Pendente de Aprovação</strong>.
                  Para agilizar a publicação, encaminhe os dados resumidos para o WhatsApp do
                  administrador.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                <a
                  href={adminWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Enviar resumo no WhatsApp do ADM</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs sm:text-sm font-bold text-slate-200 cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* Coluna do formulário */}
              <div className="lg:col-span-7 space-y-3">
                <p className="rounded-lg bg-slate-900/90 border border-cyan-400/20 px-3 py-2 text-[10.5px] leading-relaxed text-slate-300">
                  {MEDIA_GUIDANCE_NOTICE}
                </p>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-xs font-semibold text-rose-200"
                  >
                    {error}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Título do evento *
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setError(null);
                    }}
                    placeholder="Ex.: Feira Gastronômica da Praça"
                    className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Data e hora de início *
                    </span>
                    <input
                      type="datetime-local"
                      value={startDateTime}
                      onChange={(e) => {
                        setStartDateTime(e.target.value);
                        setError(null);
                      }}
                      className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-cyan-200">
                      Data e hora de término *
                    </span>
                    <input
                      type="datetime-local"
                      value={endDateTime}
                      onChange={(e) => {
                        setEndDateTime(e.target.value);
                        setError(null);
                      }}
                      className="w-full h-9 rounded-lg bg-slate-900 border border-cyan-400/35 px-2.5 text-xs text-white"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Estabelecimento do mapa (opcional)
                  </span>
                  <select
                    value={storeId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setStoreId(nextId);
                      const found = cityStores.find((s) => s.id === nextId);
                      if (found && !location.trim()) {
                        setLocation(found.address);
                      }
                      setError(null);
                    }}
                    className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-xs text-white"
                  >
                    <option value="">Outro endereço da cidade</option>
                    {cityStores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Endereço / local *
                  </span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      setError(null);
                    }}
                    placeholder={`Ex.: Praça Governador Valadares, Centro — ${cityName}`}
                    className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    WhatsApp de contato / ingressos *
                  </span>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => {
                      setWhatsapp(e.target.value);
                      setError(null);
                    }}
                    placeholder="Ex.: 32999990000"
                    className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Descrição *
                  </span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setError(null);
                    }}
                    placeholder="Atrações, horário das apresentações, entrada gratuita ou valores..."
                    className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white resize-none"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Foto / Banner (JPG, PNG ou WebP até 2 MB)</span>
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT_ATTR}
                      onChange={(e) => void handleImageUpload(e)}
                      className="sr-only"
                    />
                  </label>
                  {imageUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                    >
                      Remover foto
                    </button>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="h-10 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer"
                  >
                    Enviar para aprovação
                  </button>
                </div>
              </div>

              {/* Coluna de prévia ao vivo */}
              <div className="lg:col-span-5 space-y-2.5 lg:sticky lg:top-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D2FF]">
                  Prévia de como ficará no app
                </p>
                <EventCardView
                  data={{
                    title,
                    startDateTime,
                    endDateTime,
                    location,
                    description,
                    imageUrl,
                    whatsappNumber: whatsapp,
                    storeName: selectedStore?.name,
                    highlighted: false,
                  }}
                  cityName={cityName}
                  officialWhatsappNumber={officialWhatsappNumber}
                  isDay={isDay}
                  isPreview
                />
                <p className="text-[10.5px] text-slate-400 leading-relaxed">
                  Após o envio, o evento entra como pendente e você poderá encaminhar o resumo
                  diretamente ao WhatsApp do administrador.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
