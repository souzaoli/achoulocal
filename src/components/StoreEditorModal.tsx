import { useMemo, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Crown,
  ImagePlus,
  Instagram,
  MapPin,
  MessageCircle,
  Newspaper,
  Phone,
  Trash2,
  Volume2,
  Video,
  X,
} from 'lucide-react';
import {
  hasDirectWhatsApp,
  isStoreOpenNow,
  normalizeInstagramUrl,
  type DeliveryMode,
  type PlanTier,
  type StoreCategory,
  type StoreDaySchedule,
} from '../data/stores';
import {
  slugifyText,
  type CityRecord,
  type ManagedStoreItem,
  type StoreApprovalStatus,
} from '../services/achouLocalStore';
import {
  IMAGE_ACCEPT_ATTR,
  MEDIA_GUIDANCE_NOTICE,
  validateAndCompressImage,
} from '../utils/mediaUpload';

interface StoreEditorModalProps {
  initialStore: ManagedStoreItem | null;
  cities: CityRecord[];
  defaultCitySlug: string;
  onSave: (store: ManagedStoreItem) => void;
  onClose: () => void;
}

const ALL_CATEGORIES: StoreCategory[] = [
  'Farmácia',
  'Padaria',
  'Mercado',
  'Moda',
  'Bares e Restaurantes',
  'Saúde',
  'Pet Shop',
  'Jardinagem',
];

const WEEKDAYS: { idx: number; label: string; short: string }[] = [
  { idx: 1, label: 'Segunda', short: 'Seg' },
  { idx: 2, label: 'Terça', short: 'Ter' },
  { idx: 3, label: 'Quarta', short: 'Qua' },
  { idx: 4, label: 'Quinta', short: 'Qui' },
  { idx: 5, label: 'Sexta', short: 'Sex' },
  { idx: 6, label: 'Sábado', short: 'Sáb' },
  { idx: 0, label: 'Domingo', short: 'Dom' },
];

const BRAND_PRESETS = [
  '#00D2FF',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
  '#3B82F6',
  '#F97316',
];

function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 + 59, mins));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function timeToMinutes(val: string, fallback: number): number {
  const [hStr, mStr] = val.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return fallback;
  return h * 60 + m;
}

interface DayRowState {
  enabled: boolean;
  open: string;
  close: string;
}

function buildInitialDays(store: ManagedStoreItem | null): Record<number, DayRowState> {
  const out: Record<number, DayRowState> = {};
  for (const d of WEEKDAYS) {
    if (store?.schedule.byDay) {
      const range = store.schedule.byDay[d.idx];
      out[d.idx] = range
        ? {
            enabled: true,
            open: minutesToTime(range.openMinutes),
            close: minutesToTime(range.closeMinutes),
          }
        : { enabled: false, open: '08:00', close: '18:00' };
    } else if (store) {
      const enabled = store.schedule.daysOpen
        ? store.schedule.daysOpen.includes(d.idx)
        : true;
      out[d.idx] = {
        enabled,
        open: minutesToTime(store.schedule.openMinutes),
        close: minutesToTime(store.schedule.closeMinutes),
      };
    } else {
      out[d.idx] = {
        enabled: d.idx !== 0,
        open: '08:00',
        close: d.idx === 6 ? '13:00' : '18:00',
      };
    }
  }
  return out;
}

function summarizeHoursText(days: Record<number, DayRowState>): string {
  const openDays = WEEKDAYS.filter((d) => days[d.idx]?.enabled);
  if (openDays.length === 0) return 'Fechado';
  const first = days[openDays[0].idx];
  const allSame = openDays.every(
    (d) => days[d.idx].open === first.open && days[d.idx].close === first.close
  );
  if (allSame) {
    if (openDays.length === 7) return `Todos os dias · ${first.open} às ${first.close}`;
    return `${openDays[0].short} a ${openDays[openDays.length - 1].short} · ${first.open} às ${first.close}`;
  }
  return openDays
    .map((d) => `${d.short} ${days[d.idx].open}-${days[d.idx].close}`)
    .slice(0, 3)
    .join(' · ');
}

export function StoreEditorModal({
  initialStore,
  cities,
  defaultCitySlug,
  onSave,
  onClose,
}: StoreEditorModalProps) {
  const isEditing = Boolean(initialStore);
  const defaultCity =
    cities.find((c) => c.slug === (initialStore?.city_slug ?? defaultCitySlug)) ??
    cities[0];

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Passo 1 — Identificação
  const [name, setName] = useState(initialStore?.name ?? '');
  const [slug, setSlug] = useState(initialStore?.slug ?? initialStore?.id ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initialStore));
  const [citySlug, setCitySlug] = useState(initialStore?.city_slug ?? defaultCity?.slug ?? 'astolfo-dutra-mg');
  const [category, setCategory] = useState<StoreCategory>(initialStore?.category ?? 'Mercado');
  const [plan, setPlan] = useState<PlanTier>(initialStore?.plan ?? initialStore?.planTier ?? 'destaque');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(initialStore?.deliveryMode ?? 'local');
  const [status, setStatus] = useState<StoreApprovalStatus>(initialStore?.status ?? 'ativo');
  const [searchAliases, setSearchAliases] = useState(initialStore?.searchAliases ?? '');
  const [legacyEdirectoryUrl, setLegacyEdirectoryUrl] = useState(
    initialStore?.legacyEdirectoryUrl ?? ''
  );

  // Passo 2 — Localização & Horário
  const [address, setAddress] = useState(initialStore?.address ?? '');
  const [reference, setReference] = useState(initialStore?.reference ?? 'Centro');
  const [lat, setLat] = useState<string>(
    String(initialStore?.lat ?? defaultCity?.latitude ?? -21.3135)
  );
  const [lng, setLng] = useState<string>(
    String(initialStore?.lng ?? defaultCity?.longitude ?? -42.8625)
  );
  const [days, setDays] = useState<Record<number, DayRowState>>(() =>
    buildInitialDays(initialStore)
  );

  // Passo 3 — Contatos & Redes
  const [telefone, setTelefone] = useState(
    initialStore?.landlineDisplay ?? initialStore?.telefone ?? ''
  );
  const [whatsappInput, setWhatsappInput] = useState(
    initialStore?.whatsappDisplay ??
      (initialStore?.whatsapp ? initialStore.whatsapp : initialStore?.whatsappNumber ?? '')
  );
  const [instagramInput, setInstagramInput] = useState(
    initialStore?.instagram ?? initialStore?.instagramUrl ?? ''
  );

  // Passo 4 — Vitrine & Mídia por Plano
  const [logoUrl, setLogoUrl] = useState<string>(initialStore?.logoUrl ?? '');
  const [bannerUrl, setBannerUrl] = useState<string>(initialStore?.interiorPhoto ?? '');
  const [bannerSlides, setBannerSlides] = useState<string[]>(() =>
    (initialStore?.bannerSlides ?? [])
      .filter((u) => Boolean(u) && u !== initialStore?.interiorPhoto)
      .slice(0, 4)
  );
  const [brandColor, setBrandColor] = useState<string>(
    initialStore?.brandColor ?? initialStore?.pin_cor_borda ?? '#00D2FF'
  );
  const [promoText, setPromoText] = useState<string>(
    initialStore?.deal.title ?? ''
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    () => initialStore?.gallery.map((g) => g.url) ?? []
  );
  const [flyerPages, setFlyerPages] = useState<string[]>(
    () => initialStore?.flyer?.pages.map((p) => p.imageUrl) ?? []
  );
  const [flyerValidUntil, setFlyerValidUntil] = useState<string>(
    initialStore?.flyer?.validUntil ?? 'Fim do mês'
  );
  const [quickVideoUrl, setQuickVideoUrl] = useState<string>(
    initialStore?.quickVideo?.videoUrl ?? ''
  );
  const [audioUrl, setAudioUrl] = useState<string>(
    initialStore?.audioWelcome?.audioUrl ?? ''
  );

  const selectedCity = cities.find((c) => c.slug === citySlug) ?? defaultCity;
  const maxGalleryPhotos = plan === 'master' ? 10 : plan === 'destaque' ? 6 : 0;
  const maxExtraBannerSlides = 4; // Banner principal + até 4 slides extras = 5 no total

  // Calcula em tempo real se a loja está "Aberto agora" / "Fechado" pelos horários do formulário
  const liveByDay = useMemo(() => {
    const byDay: Partial<Record<number, StoreDaySchedule>> = {};
    for (const d of WEEKDAYS) {
      const row = days[d.idx];
      if (row?.enabled) {
        const openM = timeToMinutes(row.open, 480);
        let closeM = timeToMinutes(row.close, 1080);
        if (closeM <= openM) closeM += 24 * 60;
        byDay[d.idx] = { openMinutes: openM, closeMinutes: closeM };
      }
    }
    return byDay;
  }, [days]);

  const liveIsOpen = useMemo(() => {
    const fakeStore = {
      schedule: { openMinutes: 480, closeMinutes: 1080, byDay: liveByDay },
    } as ManagedStoreItem;
    return isStoreOpenNow(fakeStore);
  }, [liveByDay]);

  const waDigits = whatsappInput.replace(/\D/g, '');
  const fullWaDigits = waDigits
    ? waDigits.startsWith('55')
      ? waDigits
      : `55${waDigits}`
    : '';
  const normalizedIg = normalizeInstagramUrl(instagramInput);

  async function processSingleImage(
    file: File,
    onDone: (dataUrl: string) => void,
    maxWidth = 1280,
    maxHeight = 1280
  ) {
    setUploadError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth,
      maxHeight,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setUploadError(res.error ?? 'Imagem inválida.');
      return;
    }
    onDone(res.dataUrl);
  }

  async function processMultipleImages(
    files: File[],
    limit: number,
    onBatchDone: (urls: string[]) => void,
    maxWidth = 1280,
    maxHeight = 1280
  ) {
    setUploadError(null);
    const added: string[] = [];
    const errors: string[] = [];
    for (const file of files.slice(0, limit)) {
      const res = await validateAndCompressImage(file, {
        maxWidth,
        maxHeight,
        quality: 0.8,
      });
      if (!res.ok || !res.dataUrl) {
        errors.push(res.error ?? `Falha ao validar "${file.name}".`);
      } else {
        added.push(res.dataUrl);
      }
    }
    if (added.length > 0) onBatchDone(added);
    if (errors.length > 0) setUploadError(errors[0]);
  }

  function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processSingleImage(file, setLogoUrl, 512, 512);
  }

  function handleBannerUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processSingleImage(file, setBannerUrl, 1280, 720);
  }

  function handleBannerSlideUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const remaining = Math.max(0, maxExtraBannerSlides - bannerSlides.length);
    if (remaining === 0 || files.length === 0) return;
    void processMultipleImages(
      files,
      remaining,
      (urls) => setBannerSlides((prev) => [...prev, ...urls].slice(0, maxExtraBannerSlides)),
      1280,
      720
    );
  }

  function handleGalleryUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const remaining = Math.max(0, maxGalleryPhotos - galleryUrls.length);
    if (remaining === 0 || files.length === 0) return;
    void processMultipleImages(files, remaining, (urls) =>
      setGalleryUrls((prev) => [...prev, ...urls].slice(0, maxGalleryPhotos))
    );
  }

  function handleFlyerUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    void processMultipleImages(files, 6, (urls) =>
      setFlyerPages((prev) => [...prev, ...urls])
    );
  }

  function readFileAsDataUrl(file: File, onDone: (dataUrl: string) => void) {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onDone(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function handleVideoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readFileAsDataUrl(file, setQuickVideoUrl);
    e.target.value = '';
  }

  function handleAudioUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readFileAsDataUrl(file, setAudioUrl);
    e.target.value = '';
  }

  // Ajuste visual de coordenadas relativo ao centro da cidade (±0.008°)
  const centerLat = selectedCity?.latitude ?? -21.3135;
  const centerLng = selectedCity?.longitude ?? -42.8625;
  const numLat = Number(lat);
  const numLng = Number(lng);
  const pinX = Number.isFinite(numLng)
    ? Math.min(94, Math.max(6, 50 + ((numLng - centerLng) / 0.016) * 80))
    : 50;
  const pinY = Number.isFinite(numLat)
    ? Math.min(92, Math.max(8, 50 - ((numLat - centerLat) / 0.016) * 80))
    : 50;

  function handleSave() {
    if (!name.trim()) {
      setStep(1);
      setErrorMsg('Informe o nome da loja.');
      return;
    }
    const finalSlug = slugifyText(slug || name);
    if (!finalSlug) {
      setStep(1);
      setErrorMsg('Informe um slug válido para o estabelecimento.');
      return;
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const finalLat = Number.isFinite(parsedLat) ? parsedLat : centerLat;
    const finalLng = Number.isFinite(parsedLng) ? parsedLng : centerLng;
    const fallbackImg =
      bannerUrl.trim() ||
      galleryUrls[0] ||
      logoUrl ||
      '/src/assets/images/banner_noite_centro_1797470993628.jpg';
    const resolvedInteriorPhoto =
      bannerUrl.trim() || initialStore?.interiorPhoto || fallbackImg;
    const normalizedExtraSlides =
      plan === 'destaque' || plan === 'master'
        ? bannerSlides
            .map((u) => u.trim())
            .filter((u) => Boolean(u) && u !== resolvedInteriorPhoto)
            .slice(0, maxExtraBannerSlides)
        : [];

    const hoursSummary = summarizeHoursText(days);
    const enabledDayIdxs = WEEKDAYS.filter((d) => days[d.idx]?.enabled).map((d) => d.idx);
    const firstOpen = enabledDayIdxs.length > 0 ? liveByDay[enabledDayIdxs[0]] : undefined;

    const updatedStore: ManagedStoreItem = {
      ...(initialStore ?? {
        id: finalSlug,
        city_slug: citySlug,
        name: name.trim(),
        category,
        lat: finalLat,
        lng: finalLng,
        facadePhoto: fallbackImg,
        facadeCaption: `${name.trim()} — ${selectedCity?.nome ?? ''}`,
        interiorPhoto: resolvedInteriorPhoto,
        deal: {
          badge: 'Destaque',
          title: promoText.trim() || `Novidades e atendimento em ${name.trim()}`,
          description: `Visite ${name.trim()} ou fale direto pelo canal de contato.`,
          price: 'Consulte',
          unit: selectedCity ? `${selectedCity.nome} – ${selectedCity.uf}` : '',
        },
        promotions: [
          {
            id: `${finalSlug}-p1`,
            tag: 'Destaque',
            title: promoText.trim() || `Atendimento especial na ${name.trim()}`,
            description: 'Consulte disponibilidade e condições direto com a equipe.',
            price: 'Consulte',
            validity: 'Válido hoje',
          },
        ],
        showcaseItems: [],
        events: [],
        gallery: [],
        panorama: {
          imageUrl: fallbackImg,
          caption: `Ambiente de ${name.trim()}`,
          initialHeading: 160,
          hotspots: [],
        },
        address: address.trim() || `Centro, ${selectedCity?.nome ?? ''} – ${selectedCity?.uf ?? 'MG'}`,
        reference: reference.trim() || 'Centro',
        hoursText: hoursSummary,
        schedule: {
          openMinutes: firstOpen?.openMinutes ?? 480,
          closeMinutes: firstOpen?.closeMinutes ?? 1080,
          byDay: liveByDay,
        },
        serviceInfo: `Atendimento local em ${selectedCity?.nome ?? ''}.`,
        whatsappNumber: fullWaDigits,
        whatsappDisplay: whatsappInput.trim(),
        sellerName: `Equipe ${name.trim()}`,
      }),
      id: initialStore?.id ?? finalSlug,
      slug: finalSlug,
      city_slug: citySlug,
      name: name.trim(),
      category,
      plan,
      planTier: plan,
      deliveryMode,
      status,
      vitrineAutorizada: status === 'ativo',
      brandColor,
      pin_cor_borda: brandColor,
      logoUrl: logoUrl.trim() || undefined,
      interiorPhoto: resolvedInteriorPhoto,
      bannerSlides: normalizedExtraSlides.length > 0 ? normalizedExtraSlides : undefined,
      searchAliases: searchAliases.trim(),
      legacyEdirectoryUrl: legacyEdirectoryUrl.trim(),
      lat: finalLat,
      lng: finalLng,
      address:
        address.trim() ||
        initialStore?.address ||
        `Centro, ${selectedCity?.nome ?? ''} – ${selectedCity?.uf ?? 'MG'}`,
      reference: reference.trim() || initialStore?.reference || 'Centro',
      hoursText: hoursSummary,
      schedule: {
        openMinutes: firstOpen?.openMinutes ?? 480,
        closeMinutes: firstOpen?.closeMinutes ?? 1080,
        daysOpen: enabledDayIdxs,
        byDay: liveByDay,
      },
      telefone: telefone.trim() || null,
      landlineDisplay: telefone.trim() || undefined,
      whatsapp: fullWaDigits || null,
      whatsappNumber: fullWaDigits,
      whatsappDisplay: whatsappInput.trim(),
      instagram: normalizedIg,
      instagramUrl: normalizedIg ?? undefined,
      deal: {
        ...(initialStore?.deal ?? {
          badge: 'Destaque',
          title: promoText.trim() || name.trim(),
          description: '',
          price: 'Consulte',
          unit: '',
        }),
        title: promoText.trim() || initialStore?.deal.title || name.trim(),
      },
      gallery:
        plan === 'basico'
          ? initialStore?.gallery ?? []
          : galleryUrls.map((url, idx) => ({
              id: `${finalSlug}-g-${idx}`,
              url,
              label: `Foto ${idx + 1}`,
              caption: `${name.trim()} — foto ${idx + 1}`,
            })),
      flyer:
        plan === 'master' && flyerPages.length > 0
          ? {
              title: `Encarte ${name.trim()}`,
              validUntil: flyerValidUntil.trim() || 'Por tempo limitado',
              pages: flyerPages.map((url, idx) => ({
                id: `${finalSlug}-fl-${idx}`,
                imageUrl: url,
                caption: `Página ${idx + 1}`,
              })),
            }
          : initialStore?.flyer,
      quickVideo:
        plan === 'master' && quickVideoUrl.trim()
          ? {
              title: `Vídeo rápido — ${name.trim()}`,
              durationLabel: '0:15',
              posterUrl: galleryUrls[0] || logoUrl || fallbackImg,
              videoUrl: quickVideoUrl.trim(),
            }
          : initialStore?.quickVideo,
      audioWelcome:
        plan === 'master' && audioUrl.trim()
          ? {
              title: `Áudio comercial — ${name.trim()}`,
              scriptText: promoText.trim() || name.trim(),
              audioUrl: audioUrl.trim(),
              audioAutoplay: false,
            }
          : initialStore?.audioWelcome,
    };

    if (!hasDirectWhatsApp(updatedStore)) {
      updatedStore.whatsapp = null;
    }

    onSave(updatedStore);
  }

  return (
    <div
      className="fixed inset-0 z-[960] bg-slate-950/85 backdrop-blur-sm p-2 sm:p-4 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? `Editar ${initialStore?.name}` : 'Novo estabelecimento'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[94dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white truncate">
              {isEditing ? `Editar: ${initialStore?.name}` : 'Cadastrar Novo Estabelecimento'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Passo {step} de 4 —{' '}
              {step === 1
                ? 'Identificação'
                : step === 2
                  ? 'Localização & Horário'
                  : step === 3
                    ? 'Contatos & Redes'
                    : 'Vitrine & Mídia por Plano'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra dos 4 passos numerados */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 bg-[#0D1628] border-b border-white/10 grid grid-cols-4 gap-1.5">
          {[
            { n: 1, label: 'Identificação' },
            { n: 2, label: 'Local & Hora' },
            { n: 3, label: 'Contatos' },
            { n: 4, label: 'Vitrine' },
          ].map((s) => {
            const active = step === s.n;
            const done = step > s.n;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n as 1 | 2 | 3 | 4)}
                className={[
                  'py-1.5 px-2 rounded-lg text-[10.5px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer truncate',
                  active
                    ? 'bg-[#00D2FF]/20 border border-[#00D2FF]/60 text-[#00D2FF]'
                    : done
                      ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-300'
                      : 'bg-slate-900 border border-white/10 text-slate-400 hover:text-white',
                ].join(' ')}
              >
                <span className="w-4 h-4 rounded-full bg-black/30 flex items-center justify-center text-[10px] shrink-0">
                  {done ? <Check className="w-3 h-3" /> : s.n}
                </span>
                <span className="hidden sm:inline truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Nome da loja *</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (!slugTouched) setSlug(slugifyText(val));
                      setErrorMsg(null);
                    }}
                    placeholder="Ex.: Padaria Central"
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Slug amigável (URL)</span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugifyText(e.target.value));
                    }}
                    placeholder="padaria-central"
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-cyan-200 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Cidade</span>
                  <select
                    value={citySlug}
                    onChange={(e) => {
                      const nextSlug = e.target.value;
                      setCitySlug(nextSlug);
                      const nextCity = cities.find((c) => c.slug === nextSlug);
                      if (nextCity && !isEditing) {
                        setLat(String(nextCity.latitude));
                        setLng(String(nextCity.longitude));
                      }
                    }}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  >
                    {cities.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.nome} – {c.uf}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Categoria</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StoreCategory)}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  >
                    {ALL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StoreApprovalStatus)}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  >
                    <option value="ativo">Ativo</option>
                    <option value="pendente">Pendente de Aprovação</option>
                    <option value="pausado">Pausado / Bloqueado</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300 block">Plano</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['basico', 'destaque', 'master'] as PlanTier[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPlan(p)}
                        className={[
                          'h-10 rounded-xl text-xs font-bold border capitalize cursor-pointer transition-colors',
                          plan === p
                            ? p === 'master'
                              ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                              : p === 'destaque'
                                ? 'bg-cyan-500/20 border-[#00D2FF] text-[#00D2FF]'
                                : 'bg-emerald-500/20 border-[#10B981] text-[#10B981]'
                            : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        {p === 'basico' ? 'Básico' : p === 'destaque' ? 'Destaque' : 'Master'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300 block">Modalidade</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('local')}
                      className={[
                        'h-10 rounded-xl text-[11px] sm:text-xs font-bold border cursor-pointer',
                        deliveryMode === 'local'
                          ? 'bg-emerald-500/20 border-[#10B981] text-emerald-300'
                          : 'bg-slate-900 border-white/10 text-slate-400',
                      ].join(' ')}
                    >
                      Ponto fixo no mapa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('delivery_only')}
                      className={[
                        'h-10 rounded-xl text-[11px] sm:text-xs font-bold border cursor-pointer',
                        deliveryMode === 'delivery_only'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-900 border-white/10 text-slate-400',
                      ].join(' ')}
                    >
                      Delivery / Atendimento
                    </button>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  Apelidos / Busca interna (opcional)
                </span>
                <input
                  type="text"
                  value={searchAliases}
                  onChange={(e) => setSearchAliases(e.target.value)}
                  placeholder="Ex.: farmacia popular, remedios, 24h, entrega rapida"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  URL antiga do eDirectory (opcional)
                </span>
                <input
                  type="text"
                  value={legacyEdirectoryUrl}
                  onChange={(e) => setLegacyEdirectoryUrl(e.target.value)}
                  placeholder="/empresa/drogaria-portuense.html"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-amber-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-slate-300">Endereço completo</span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Rua, número, bairro, cidade - MG, CEP"
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-slate-300">Referência</span>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Próximo à Praça Principal"
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Latitude</span>
                  <input
                    type="text"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Longitude</span>
                  <input
                    type="text"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                  />
                </label>
              </div>

              {/* Ajuste rápido do pino no quadrante central da cidade */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-semibold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#00D2FF]" />
                    Toque para posicionar o pino próximo ao centro de {selectedCity?.nome}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLat(String(centerLat));
                      setLng(String(centerLng));
                    }}
                    className="text-[#00D2FF] hover:underline cursor-pointer"
                  >
                    Resetar ao centro
                  </button>
                </div>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = (e.clientX - rect.left) / rect.width;
                    const relY = (e.clientY - rect.top) / rect.height;
                    const nextLng = centerLng + ((relX - 0.5) / 0.8) * 0.016;
                    const nextLat = centerLat - ((relY - 0.5) / 0.8) * 0.016;
                    setLat(nextLat.toFixed(6));
                    setLng(nextLng.toFixed(6));
                  }}
                  className="relative h-28 w-full rounded-xl border border-cyan-400/35 bg-[#08101E] overflow-hidden cursor-crosshair"
                >
                  <div
                    className="absolute inset-0 opacity-25"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, #00D2FF 1px, transparent 1px), linear-gradient(to bottom, #00D2FF 1px, transparent 1px)',
                      backgroundSize: '28px 28px',
                    }}
                  />
                  <div
                    className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-[#10B981] border-2 border-white shadow-[0_0_12px_#10B981]"
                    style={{ left: `${pinX}%`, top: `${pinY}%` }}
                  />
                </div>
              </div>

              {/* Horários por dia da semana com etiqueta automática */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Horários por dia da semana
                  </span>
                  <span
                    className={[
                      'px-2 py-0.5 rounded-full text-[10.5px] font-bold border',
                      liveIsOpen
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-400/40 text-rose-300',
                    ].join(' ')}
                  >
                    Agora: {liveIsOpen ? 'Aberto agora' : 'Fechado'}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-900/90 border border-white/10 divide-y divide-white/5">
                  {WEEKDAYS.map((d) => {
                    const row = days[d.idx];
                    return (
                      <div key={d.idx} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <label className="inline-flex items-center gap-2 cursor-pointer min-w-[96px]">
                          <input
                            type="checkbox"
                            checked={row.enabled}
                            onChange={(e) =>
                              setDays((prev) => ({
                                ...prev,
                                [d.idx]: { ...prev[d.idx], enabled: e.target.checked },
                              }))
                            }
                            className="accent-[#10B981]"
                          />
                          <span className={row.enabled ? 'text-white font-medium' : 'text-slate-500'}>
                            {d.label}
                          </span>
                        </label>

                        {row.enabled ? (
                          <div className="flex items-center gap-1.5 font-mono text-[11px]">
                            <input
                              type="time"
                              value={row.open}
                              onChange={(e) =>
                                setDays((prev) => ({
                                  ...prev,
                                  [d.idx]: { ...prev[d.idx], open: e.target.value },
                                }))
                              }
                              className="h-7 rounded-lg bg-slate-950 border border-white/15 px-1.5 text-white"
                            />
                            <span className="text-slate-500">às</span>
                            <input
                              type="time"
                              value={row.close}
                              onChange={(e) =>
                                setDays((prev) => ({
                                  ...prev,
                                  [d.idx]: { ...prev[d.idx], close: e.target.value },
                                }))
                              }
                              className="h-7 rounded-lg bg-slate-950 border border-white/15 px-1.5 text-white"
                            />
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">Fechado</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-sky-400" />
                  Telefone fixo ou celular
                </span>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(32) 3451-0000"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-[#10B981]" />
                  WhatsApp (gera link direto wa.me)
                </span>
                <input
                  type="text"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="(32) 99999-0000"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
                {fullWaDigits && (
                  <p className="text-[11px] font-mono text-emerald-300 truncate">
                    Link gerado: https://wa.me/{fullWaDigits}
                  </p>
                )}
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-pink-400" />
                  Instagram (@usuario ou link completo)
                </span>
                <input
                  type="text"
                  value={instagramInput}
                  onChange={(e) => setInstagramInput(e.target.value)}
                  placeholder="@sualoja ou https://www.instagram.com/sualoja/"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
                {normalizedIg && (
                  <p className="text-[11px] font-mono text-pink-300 truncate">
                    Botão rápido no card: {normalizedIg}
                  </p>
                )}
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                <strong className="text-amber-300">Orientação de envio:</strong>{' '}
                {MEDIA_GUIDANCE_NOTICE}
              </div>

              {uploadError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3.5 py-2.5 text-xs font-semibold text-rose-200 flex items-start justify-between gap-2"
                >
                  <span>{uploadError}</span>
                  <button
                    type="button"
                    onClick={() => setUploadError(null)}
                    aria-label="Fechar alerta"
                    className="text-rose-200 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 1. LOGO DA EMPRESA (todos os planos) */}
              <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5 space-y-3">
                <div>
                  <p className="text-xs font-bold text-white">
                    1. Logo da Empresa (todos os planos)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Usado no card da rua e no letreiro do mapa.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-950 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                    {logoUrl.trim() ? (
                      <img src={logoUrl.trim()} alt="Prévia do logo" className="w-full h-full object-cover" />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[36px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[#00D2FF]" />
                      <span>{logoUrl ? 'Trocar Logo' : 'Enviar Logo'}</span>
                      <input type="file" accept={IMAGE_ACCEPT_ATTR} onChange={handleLogoUpload} className="sr-only" />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="min-h-[36px] px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
                  <span className="text-[11px] text-slate-400">Cor do letreiro:</span>
                  {BRAND_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBrandColor(c)}
                      aria-label={`Selecionar cor ${c}`}
                      className={[
                        'w-6 h-6 rounded-full border-2 cursor-pointer transition-transform',
                        brandColor.toLowerCase() === c.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-transparent opacity-80',
                      ].join(' ')}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    aria-label="Cor personalizada"
                    className="w-7 h-7 rounded bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              {/* 2. BANNER DA VITRINE INTERNA (todos os planos) */}
              <div className="rounded-xl bg-slate-900/90 border border-emerald-400/25 p-3.5 space-y-3">
                <div>
                  <p className="text-xs font-bold text-white">
                    2. Banner da Vitrine Interna (todos os planos)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Faixa exibida no topo assim que o usuário entra na loja.{' '}
                    {plan === 'basico'
                      ? 'No Plano Básico, aparece fixo no topo da vitrine.'
                      : 'Nos planos Destaque e Master, este é o Banner principal e você pode adicionar até mais 4 slides no Slider do topo (5 imagens no total).'}
                  </p>
                </div>

                <div className="relative w-full aspect-[16/5] rounded-xl bg-slate-950 border border-white/15 overflow-hidden flex items-center justify-center">
                  {bannerUrl.trim() ? (
                    <img
                      src={bannerUrl.trim()}
                      alt="Prévia do banner da loja"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-slate-500 text-xs">
                      <ImagePlus className="w-6 h-6" />
                      <span>Nenhum banner selecionado</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[36px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{bannerUrl ? 'Trocar Banner da Loja' : 'Enviar Banner da Loja'}</span>
                    <input type="file" accept={IMAGE_ACCEPT_ATTR} onChange={handleBannerUpload} className="sr-only" />
                  </label>
                  {bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerUrl('')}
                      className="min-h-[36px] px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remover</span>
                    </button>
                  )}
                </div>

                {(plan === 'destaque' || plan === 'master') && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#00D2FF]">
                        Slider Interno da Vitrine ({bannerSlides.length + (bannerUrl ? 1 : 0)}/5 banners/fotos)
                      </span>
                      <span className="text-slate-400">Use as setas para reordenar</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {bannerSlides.map((url, idx) =>
                        url?.trim() ? (
                        <div
                          key={`${idx}-${url.slice(0, 18)}`}
                          className="relative aspect-[16/9] rounded-lg overflow-hidden border border-cyan-400/35 bg-black"
                        >
                          <img src={url.trim()} alt={`Slide ${idx + 2}`} className="w-full h-full object-cover" />
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9.5px] font-bold text-cyan-200 font-mono">
                            #{idx + 2}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBannerSlides((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`Remover slide ${idx + 2}`}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/80 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          {bannerSlides.length > 1 && (
                            <div className="absolute bottom-1 inset-x-1 flex items-center justify-between gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  setBannerSlides((prev) => {
                                    if (idx <= 0) return prev;
                                    const next = [...prev];
                                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                    return next;
                                  })
                                }
                                aria-label={`Mover slide ${idx + 2} para esquerda`}
                                className="w-5 h-5 rounded bg-slate-950/80 hover:bg-cyan-500 hover:text-slate-950 text-white flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === bannerSlides.length - 1}
                                onClick={() =>
                                  setBannerSlides((prev) => {
                                    if (idx >= prev.length - 1) return prev;
                                    const next = [...prev];
                                    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                    return next;
                                  })
                                }
                                aria-label={`Mover slide ${idx + 2} para direita`}
                                className="w-5 h-5 rounded bg-slate-950/80 hover:bg-cyan-500 hover:text-slate-950 text-white flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                        ) : null
                      )}
                      {bannerSlides.length < maxExtraBannerSlides && (
                        <label className="aspect-[16/9] rounded-lg border border-dashed border-cyan-400/45 bg-slate-950/70 hover:bg-slate-800/70 flex flex-col items-center justify-center gap-1 text-[10px] text-cyan-300 cursor-pointer">
                          <ImagePlus className="w-4 h-4" />
                          <span>+ Slide</span>
                          <input
                            type="file"
                            accept={IMAGE_ACCEPT_ATTR}
                            multiple
                            onChange={handleBannerSlideUpload}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Destaque e Master: texto promocional e galeria */}
              {plan === 'destaque' || plan === 'master' ? (
                <div className="rounded-xl bg-slate-900/90 border border-cyan-400/25 p-3.5 space-y-3">
                  <p className="text-xs font-bold text-[#00D2FF]">
                    Galeria & Chamada Promocional ({plan === 'master' ? 'até 10 fotos' : 'até 6 fotos'})
                  </p>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Texto promocional curto</span>
                    <input
                      type="text"
                      value={promoText}
                      onChange={(e) => setPromoText(e.target.value)}
                      placeholder="Ex.: Promoção da semana com entrega rápida"
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs text-white"
                    />
                  </label>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {galleryUrls.filter((u) => Boolean(u?.trim())).map((url, idx) => (
                      <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-white/15 bg-black">
                        <img src={url.trim()} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {galleryUrls.length < maxGalleryPhotos && (
                      <label className="aspect-square rounded-lg border border-dashed border-cyan-400/40 bg-slate-950/70 hover:bg-slate-800/70 flex flex-col items-center justify-center gap-1 text-[10px] text-cyan-300 cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        <span>Adicionar</span>
                        <input
                          type="file"
                          accept={IMAGE_ACCEPT_ATTR}
                          multiple
                          onChange={handleGalleryUpload}
                          className="sr-only"
                        />
                      </label>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-900/60 border border-white/10 p-3 text-xs text-slate-300">
                  No Plano <strong className="text-white">Básico</strong>, <strong className="text-emerald-300">Logo</strong> e <strong className="text-emerald-300">Banner fixo</strong> estão liberados. Nos planos <strong className="text-[#00D2FF]">Destaque</strong> e <strong className="text-amber-300">Master</strong> você também libera Slider (até 5 imagens), galeria de fotos e recursos extras.
                </div>
              )}

              {/* Exclusivo Master */}
              {plan === 'master' && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3.5 space-y-3">
                  <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Crown className="w-4 h-4" />
                    Recursos Exclusivos Master
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[34px] px-3 rounded-lg bg-slate-900 border border-amber-400/35 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer">
                      <Newspaper className="w-3.5 h-3.5" />
                      <span>Upload Encarte ({flyerPages.length})</span>
                      <input type="file" accept={IMAGE_ACCEPT_ATTR} multiple onChange={handleFlyerUpload} className="sr-only" />
                    </label>

                    <label className="min-h-[34px] px-3 rounded-lg bg-slate-900 border border-amber-400/35 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer">
                      <Video className="w-3.5 h-3.5" />
                      <span>{quickVideoUrl ? 'Trocar Vídeo' : 'Upload Vídeo Curto'}</span>
                      <input type="file" accept="video/*" onChange={handleVideoUpload} className="sr-only" />
                    </label>

                    <label className="min-h-[34px] px-3 rounded-lg bg-slate-900 border border-amber-400/35 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{audioUrl ? 'Trocar Áudio' : 'Áudio Opcional'}</span>
                      <input type="file" accept="audio/*" onChange={handleAudioUpload} className="sr-only" />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-amber-200/90">Validade do encarte</span>
                    <input
                      type="text"
                      value={flyerValidUntil}
                      onChange={(e) => setFlyerValidUntil(e.target.value)}
                      className="w-full h-8 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#0F172A] border-t border-white/10 flex items-center justify-between gap-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="min-h-[38px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
              className="min-h-[38px] px-4 rounded-xl bg-[#00D2FF] hover:bg-cyan-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Próximo passo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[38px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Salvar Estabelecimento</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
