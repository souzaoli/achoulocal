import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Newspaper,
  Phone,
  Play,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
  Volume2,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { shareStoreLink } from '../utils/shareStore';
import {
  CITIES_BY_SLUG,
  formatCityDisplay,
} from '../data/cities';
import {
  buildPhoneHref,
  buildWhatsAppLink,
  getStoreInstagramUrl,
  hasDirectWhatsApp,
  isStoreOpenNow,
  type GalleryPhoto,
  type StoreItem,
} from '../data/stores';
import { Panorama360Viewer } from './Panorama360Viewer';

interface StoreDetailViewProps {
  store: StoreItem;
  instagramUrl?: string | null;
  initialFocus?: 'encarte' | 'video' | null;
  isDutyToday?: boolean;
  onBack: () => void;
}

export function StoreDetailView({
  store,
  instagramUrl,
  initialFocus = null,
  isDutyToday = false,
  onBack,
}: StoreDetailViewProps) {
  const isOpen = isStoreOpenNow(store);
  const hasWhatsApp = hasDirectWhatsApp(store);
  const whatsappGeneralUrl = buildWhatsAppLink(store);
  const phoneDisplay = store.landlineDisplay ?? store.telefone ?? '';
  const phoneHref = buildPhoneHref(store.telefone ?? store.landlineDisplay);
  const resolvedInstagramUrl =
    instagramUrl !== undefined ? instagramUrl : getStoreInstagramUrl(store);

  const effectivePlan = store.plan ?? store.planTier ?? 'basico';
  const isMaster = effectivePlan === 'master';
  const isSliderPlan = effectivePlan === 'destaque' || effectivePlan === 'master';
  const heroSlides = isSliderPlan
    ? Array.from(
        new Set(
          [store.interiorPhoto, ...(store.bannerSlides ?? [])]
            .map((u) => (typeof u === 'string' ? u.trim() : ''))
            .filter(Boolean)
        )
      ).slice(0, 5)
    : [typeof store.interiorPhoto === 'string' ? store.interiorPhoto.trim() : ''].filter(Boolean);

  const flyer =
    isMaster &&
    store.flyer &&
    store.flyer.pages.length > 0 &&
    store.flyer.pages.some((p) => Boolean(p.imageUrl?.trim()))
      ? { ...store.flyer, pages: store.flyer.pages.filter((p) => Boolean(p.imageUrl?.trim())) }
      : null;
  const quickVideo =
    isMaster && store.quickVideo && store.quickVideo.videoUrl?.trim() ? store.quickVideo : null;
  const socialFeed =
    isMaster && store.socialFeed && store.socialFeed.length > 0
      ? store.socialFeed.filter((post) => Boolean(post.imageUrl?.trim()))
      : null;

  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [flyerModalOpen, setFlyerModalOpen] = useState<boolean>(
    () => initialFocus === 'encarte' && Boolean(flyer)
  );
  const [flyerPageIdx, setFlyerPageIdx] = useState<number>(0);
  const [flyerZoom, setFlyerZoom] = useState<number>(1);
  const [flyerCopied, setFlyerCopied] = useState<boolean>(false);
  const [videoStarted, setVideoStarted] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoSectionRef = useRef<HTMLElement | null>(null);

  async function handleShareStore() {
    const res = await shareStoreLink(store);
    if (res === 'copied' || res === 'shared') {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    }
  }

  async function handleShareFlyer() {
    const res = await shareStoreLink(store);
    if (res === 'copied' || res === 'shared') {
      setFlyerCopied(true);
      window.setTimeout(() => setFlyerCopied(false), 2200);
    }
  }

  function handleFlyerZoomStep(delta: number) {
    setFlyerZoom((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.min(2.5, Math.max(1, next));
    });
  }

  const cityObj = CITIES_BY_SLUG[store.city_slug];
  const cityLabel = cityObj ? formatCityDisplay(cityObj) : 'Minas Gerais';
  const audioSupported =
    typeof window !== 'undefined' &&
    (Boolean(store.audioWelcome?.audioUrl) || 'speechSynthesis' in window);

  const audioTitle = store.audioWelcome?.title ?? `Ouvir apresentação de ${store.name}`;
  const audioScript =
    store.audioWelcome?.scriptText ??
    `Você está na vitrine de ${store.name}, em ${cityLabel}. Destaque de hoje: ${store.deal.title}, ${store.deal.price}. Para reservar ou tirar dúvidas, clique em Fale com o Vendedor.`;

  function stopStoreAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
  }

  function handleToggleStoreAudio() {
    if (isPlayingAudio) {
      stopStoreAudio();
      return;
    }

    if (store.audioWelcome?.audioUrl) {
      const audio = new Audio(store.audioWelcome.audioUrl);
      audioRef.current = audio;
      setIsPlayingAudio(true);
      audio.onended = () => {
        audioRef.current = null;
        setIsPlayingAudio(false);
      };
      audio.onerror = () => {
        audioRef.current = null;
        setIsPlayingAudio(false);
      };
      void audio.play().catch(() => {
        audioRef.current = null;
        setIsPlayingAudio(false);
      });
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(audioScript);
      utterance.lang = 'pt-BR';
      utterance.rate = 1;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      setIsPlayingAudio(true);
      window.speechSynthesis.speak(utterance);
    }
  }

  const storeBg = store.cor_fundo?.trim() || '#F8FAFC';
  const storeAccent = store.cor_destaque?.trim() || '#1D4ED8';
  const storeText = store.cor_texto?.trim() || '#0F172A';

  useEffect(() => {
    setHeroSlideIdx(0);
    setFlyerPageIdx(0);
    setFlyerZoom(1);
    setVideoStarted(false);
    setFlyerModalOpen(initialFocus === 'encarte' && Boolean(flyer));

    if (initialFocus === 'video' && quickVideo && videoSectionRef.current) {
      window.setTimeout(() => {
        videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--rv-store-bg', storeBg);
    rootStyle.setProperty('--rv-store-accent', storeAccent);
    rootStyle.setProperty('--rv-store-text', storeText);

    return () => {
      // Ao voltar para o mapa, restaura imediatamente a paleta padrão do Achou Local
      rootStyle.setProperty('--rv-store-bg', '#F8FAFC');
      rootStyle.setProperty('--rv-store-accent', '#1D4ED8');
      rootStyle.setProperty('--rv-store-text', '#0F172A');
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.id, initialFocus, storeBg, storeAccent, storeText]);

  useEffect(() => {
    if (!flyerModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFlyerModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flyerModalOpen]);

  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroPaused]);

  const safeHeroIdx = heroSlides.length > 0 ? heroSlideIdx % heroSlides.length : 0;

  return (
    <div className="min-h-screen bg-[var(--rv-store-bg,#F8FAFC)] text-[var(--rv-store-text,#0F172A)] pb-28 transition-colors duration-200">
      {/* Sticky Top Navigation inside the store */}
      <header className="sticky top-0 z-30 bg-[var(--rv-frame-bg,#0B1120)]/95 backdrop-blur-md border-b border-white/15 text-white px-4 sm:px-8 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white text-[#0F172A] hover:bg-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Voltar para a rua</span>
          </button>

          <nav
            aria-label="Seções da loja"
            className="hidden md:flex items-center gap-4 text-xs font-semibold text-slate-300"
          >
            {flyer && (
              <a href="#encarte" className="text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap">
                Encarte
              </a>
            )}
            {quickVideo && (
              <a href="#video-rapido" className="text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap">
                Vídeo
              </a>
            )}
            <a href="#promocoes" className="hover:text-white transition-colors whitespace-nowrap">
              Promoções
            </a>
            <a href="#vitrine" className="hover:text-white transition-colors whitespace-nowrap">
              Vitrine
            </a>
            {socialFeed && (
              <a href="#feed-social" className="hover:text-white transition-colors whitespace-nowrap">
                Feed
              </a>
            )}
            <a href="#visao-360" className="hover:text-white transition-colors whitespace-nowrap">
              360° e Fotos
            </a>
            <a href="#informacoes" className="hover:text-white transition-colors whitespace-nowrap">
              Informações
            </a>
          </nav>

          <div className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0">
            {isDutyToday && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold tracking-wide uppercase shadow-[0_0_12px_rgba(244,63,94,0.45)]">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                <span>PLANTÃO HOJE</span>
              </span>
            )}
            <span className="text-slate-400 hidden lg:inline">{store.category}</span>
            <span aria-hidden="true" className="text-slate-600 hidden lg:inline">·</span>
            <span className={isOpen ? 'text-emerald-400 hidden sm:inline' : 'text-slate-400 hidden sm:inline'}>
              {isOpen ? 'Aberto agora' : 'Fechado'}
            </span>
            <button
              type="button"
              onClick={() => void handleShareStore()}
              aria-label={`Compartilhar vitrine de ${store.name}`}
              className={[
                'min-h-[36px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                linkCopied
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-slate-800/90 hover:bg-slate-700 border-white/15 text-slate-100',
              ].join(' ')}
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>{linkCopied ? 'Link copiado' : 'Compartilhar'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* PARTE 1: Banner fixo (Básico) ou Slider até 5 imagens (Destaque/Master) com selo de oferta e preço */}
      <section
        aria-label="Banner da loja e oferta em destaque"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative w-full h-[54vh] min-h-[360px] max-h-[540px] bg-slate-900 overflow-hidden"
      >
        {heroSlides.length > 0 ? (
          heroSlides.map((slideUrl, idx) => (
            <img
              key={`${store.id}-hero-${idx}`}
              src={slideUrl}
              alt={`${store.name} — banner ${idx + 1}`}
              referrerPolicy="no-referrer"
              aria-hidden={idx !== safeHeroIdx}
              className={[
                'absolute inset-0 w-full h-full object-cover transition-opacity duration-700',
                idx === safeHeroIdx ? 'opacity-100' : 'opacity-0 pointer-events-none',
              ].join(' ')}
            />
          ))
        ) : store.interiorPhoto?.trim() ? (
          <img
            src={store.interiorPhoto.trim()}
            alt={`Interior de ${store.name}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-cyan-950"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/20 pointer-events-none" />

        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setHeroSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
              }
              aria-label="Banner anterior"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-950/65 hover:bg-slate-950/90 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length)}
              aria-label="Próximo banner"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-950/65 hover:bg-slate-950/90 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute top-3.5 right-4 z-20 flex items-center gap-1.5 rounded-full bg-slate-950/55 border border-white/15 px-2.5 py-1.5 backdrop-blur-sm">
              {heroSlides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setHeroSlideIdx(idx)}
                  aria-label={`Ir para banner ${idx + 1}`}
                  className={[
                    'h-2 rounded-full transition-all cursor-pointer',
                    idx === safeHeroIdx ? 'w-5 bg-[#00D2FF]' : 'w-2 bg-white/50 hover:bg-white/80',
                  ].join(' ')}
                />
              ))}
            </div>
          </>
        )}

        <div className="absolute inset-x-0 bottom-0 z-10 max-w-5xl mx-auto px-4 sm:px-8 pb-7 sm:pb-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                {isDutyToday && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-rose-500 text-white text-xs font-extrabold tracking-wide uppercase shadow-lg shadow-rose-950/60">
                    <span aria-hidden="true" className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
                    <span>PLANTÃO HOJE</span>
                  </span>
                )}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-400 text-stone-950 text-xs font-bold tracking-wide uppercase shadow-sm">
                  <Tag className="w-3.5 h-3.5" />
                  <span>{store.deal.badge}</span>
                </div>
              </div>

              <div className="flex items-center gap-3.5 mt-2.5">
                {store.logoUrl?.trim() && (
                  <img
                    src={store.logoUrl.trim()}
                    alt={`Logo de ${store.name}`}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-slate-900 border border-white/40 shadow-lg shrink-0"
                  />
                )}
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                  {store.name}
                </h1>
              </div>

              <p className="mt-2 text-sm sm:text-base text-slate-200 font-medium">
                {store.deal.title}
              </p>
            </div>

            <div className="bg-white/95 backdrop-blur-sm rounded-2xl px-4 py-3 shadow-xl border border-white/60 shrink-0">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Oferta do dia
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl sm:text-3xl font-bold text-emerald-800 font-mono tabular-nums">
                  {store.deal.price}
                </span>
                {store.deal.originalPrice && (
                  <span className="text-xs font-mono text-stone-400 line-through tabular-nums">
                    {store.deal.originalPrice}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main organized store sections */}
      <main className="max-w-5xl mx-auto px-4 sm:px-8 mt-8 space-y-12">
        {isDutyToday && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-400/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-extrabold uppercase tracking-wide shrink-0">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                <span>PLANTÃO HOJE</span>
              </span>
              <p className="text-xs sm:text-sm font-semibold text-rose-950">
                Esta farmácia está na escala de plantão de hoje em {cityLabel}.
              </p>
            </div>
          </div>
        )}
        {audioSupported && (
          <div className="rounded-2xl bg-white border border-slate-200 px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[var(--rv-store-accent,#1D4ED8)] flex items-center justify-center shrink-0">
                <Volume2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-[var(--rv-store-text,#0F172A)] truncate">
                  {audioTitle}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  Áudio opcional da loja · inicia somente ao clicar
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleStoreAudio}
              className={[
                'min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                isPlayingAudio
                  ? 'bg-[#0F172A] text-white hover:bg-slate-800'
                  : 'bg-[var(--rv-store-accent,#1D4ED8)] text-white hover:opacity-90',
              ].join(' ')}
            >
              {isPlayingAudio ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Parar áudio</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Ouvir áudio da loja</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* CAMADAS EXCLUSIVAS MASTER (exibidas somente quando o plano for master E houver mídia cadastrada) */}
        {flyer && (
          <section id="encarte" aria-label="Encarte e tabloide digital com zoom" className="scroll-mt-20">
            <div className="rounded-2xl bg-[#0B1120] border border-cyan-400/35 p-4 sm:p-6 text-white shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={() => {
                  setFlyerPageIdx(0);
                  setFlyerZoom(1);
                  setFlyerModalOpen(true);
                }}
                aria-label={`Abrir ${flyer.title} com zoom`}
                className="group relative w-full sm:w-44 aspect-[4/3] sm:aspect-[3/4] rounded-xl overflow-hidden border border-white/20 bg-slate-900 shrink-0 cursor-pointer"
              >
                <img
                  src={flyer.pages[0].imageUrl}
                  alt={flyer.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-slate-950/85 border border-white/20 text-[11px] font-bold text-cyan-300 inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Zoom</span>
                </span>
              </button>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10.5px] font-extrabold uppercase tracking-wider">
                    <Newspaper className="w-3 h-3" />
                    <span>Encarte Ativo · {flyer.pages.length} {flyer.pages.length === 1 ? 'página' : 'páginas'}</span>
                  </span>
                  <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                    {flyer.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-300">
                    Validade: <strong className="text-white">{flyer.validUntil}</strong> · Toque para ampliar e consultar ofertas com zoom.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFlyerPageIdx(0);
                      setFlyerZoom(1);
                      setFlyerModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4 shrink-0" />
                    <span>Abrir Encarte com Zoom</span>
                  </button>

                  {hasWhatsApp && (
                    <a
                      href={buildWhatsAppLink(store, `uma oferta do encarte "${flyer.title}"`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Pedir oferta no WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {quickVideo && (
          <section
            id="video-rapido"
            ref={videoSectionRef}
            aria-label="Vídeo rápido do dia"
            className="scroll-mt-20 space-y-4"
          >
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                Destaque Master · Sob demanda
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
                Vídeo rápido do dia
              </h2>
            </div>

            <div className="rounded-2xl bg-[#0B1120] border border-amber-400/35 p-4 sm:p-6 text-white shadow-lg flex flex-col sm:flex-row items-center gap-5">
              <div className="relative w-full max-w-[280px] aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-white/15 shrink-0">
                {videoStarted ? (
                  <video
                    src={quickVideo.videoUrl.trim()}
                    poster={quickVideo.posterUrl?.trim() || undefined}
                    preload="none"
                    controls
                    playsInline
                    autoPlay
                    className="w-full h-full object-cover bg-black"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setVideoStarted(true)}
                    aria-label={`Reproduzir vídeo ${quickVideo.title}`}
                    className="group relative w-full h-full cursor-pointer text-left"
                  >
                    {quickVideo.posterUrl?.trim() ? (
                      <img
                        src={quickVideo.posterUrl.trim()}
                        alt={quickVideo.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-900" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/30" />
                    <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-black/70 border border-white/20 text-[10.5px] font-bold text-amber-300 font-mono">
                      {quickVideo.durationLabel}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-16 h-16 rounded-full bg-amber-400 group-hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-xl transition-transform group-hover:scale-105">
                        <Play className="w-7 h-7 fill-current ml-0.5" />
                      </span>
                    </span>
                    <span className="absolute inset-x-3 bottom-3 text-xs font-semibold text-white">
                      Toque para carregar e assistir
                    </span>
                  </button>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                <h3 className="font-display text-xl font-bold text-white leading-snug">
                  {quickVideo.title}
                </h3>
                {quickVideo.caption && (
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {quickVideo.caption}
                  </p>
                )}
                <p className="text-xs text-slate-400">
                  Economia de dados: o vídeo só começa a baixar quando você toca em reproduzir.
                </p>
                {hasWhatsApp && whatsappGeneralUrl && (
                  <div className="pt-2">
                    <a
                      href={buildWhatsAppLink(store, `o vídeo "${quickVideo.title}"`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Falar no WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* SEÇÃO 1: Promoções da Loja (Oferta do Dia e Ofertas Ativas) */}
        <section id="promocoes" aria-label="Promoções da loja" className="scroll-mt-20 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--rv-store-accent,#1D4ED8)]">
                Ofertas ativas hoje
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
                Promoções da loja
              </h2>
            </div>
            <span className="text-xs text-stone-500">
              {hasWhatsApp
                ? 'Retirada no balcão ou consulta direta no WhatsApp'
                : 'Atendimento presencial no estabelecimento'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {store.promotions.map((promo, index) => (
              <article
                key={promo.id}
                className={[
                  'rounded-2xl p-5 flex flex-col justify-between border transition-shadow',
                  index === 0
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-md'
                    : 'bg-white text-[var(--rv-store-text,#0F172A)] border-slate-200 shadow-sm',
                ].join(' ')}
              >
                <div>
                  <span
                    className={[
                      'text-[11px] font-bold uppercase tracking-wider',
                      index === 0 ? 'text-amber-400' : 'text-emerald-700',
                    ].join(' ')}
                  >
                    {promo.tag}
                  </span>

                  <h3 className="mt-1.5 text-base font-bold leading-snug">
                    {promo.title}
                  </h3>

                  <p
                    className={[
                      'mt-2 text-xs sm:text-sm leading-relaxed',
                      index === 0 ? 'text-stone-300' : 'text-stone-600',
                    ].join(' ')}
                  >
                    {promo.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-current/10 flex items-end justify-between gap-3">
                  <div>
                    <span
                      className={[
                        'text-xl font-bold font-mono tabular-nums',
                        index === 0 ? 'text-emerald-400' : 'text-emerald-800',
                      ].join(' ')}
                    >
                      {promo.price}
                    </span>
                    {promo.originalPrice && (
                      <span className="block text-[11px] font-mono opacity-60 line-through tabular-nums">
                        De {promo.originalPrice}
                      </span>
                    )}
                    <span className="block text-[11px] opacity-70 mt-1">
                      {promo.validity}
                    </span>
                  </div>

                  {whatsappGeneralUrl && (
                    <a
                      href={buildWhatsAppLink(store, `a promoção "${promo.title}" (${promo.price})`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={[
                        'min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
                        index === 0
                          ? 'bg-[var(--rv-whatsapp-bg,#22C55E)] hover:bg-[#16A34A] text-[#FFFFFF] font-bold'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-900',
                      ].join(' ')}
                    >
                      <span>Consultar</span>
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SEÇÃO 2: Artigos / Produtos em Vitrine Informativa (sem carrinho de compra) */}
        <section id="vitrine" aria-label="Artigos e produtos em vitrine" className="scroll-mt-20 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--rv-store-accent,#1D4ED8)]">
                Catálogo presencial
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
                Artigos em vitrine
              </h2>
            </div>
            <span className="text-xs text-stone-500 inline-flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5" />
              Vitrine informativa · Reserve direto com o vendedor
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {store.showcaseItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-stone-500">
                      {item.categoryLabel}
                    </span>
                    <span className="text-emerald-700 font-medium">
                      {item.availability}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-base font-bold text-stone-900">
                    {item.name}
                  </h3>

                  <p className="mt-1.5 text-xs sm:text-sm text-stone-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-stone-100 flex items-center justify-between gap-3">
                  <span className="text-lg font-bold text-stone-900 font-mono tabular-nums">
                    {item.price}
                  </span>

                  {whatsappGeneralUrl && (
                    <a
                      href={buildWhatsAppLink(store, `o item da vitrine "${item.name}" (${item.price})`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-200 hover:border-emerald-700 hover:text-emerald-800 text-xs font-semibold text-stone-700 transition-colors whitespace-nowrap"
                    >
                      Perguntar ao vendedor
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SEÇÃO 3: Eventos da Loja */}
        <section id="eventos" aria-label="Eventos da loja" className="scroll-mt-20 space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--rv-store-accent,#1D4ED8)]">
              Agenda local
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
              Eventos da loja
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {store.events.map((ev) => (
              <article
                key={ev.id}
                className="rounded-2xl bg-white border border-stone-200 p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-800">
                    <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{ev.dateLabel}</span>
                    <span aria-hidden="true" className="text-stone-300">·</span>
                    <span className="font-mono tabular-nums">{ev.timeLabel}</span>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-stone-900 leading-snug">
                    {ev.title}
                  </h3>

                  <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                    {ev.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-stone-500 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{ev.locationInStore}</span>
                  </span>

                  {whatsappGeneralUrl && (
                    <a
                      href={buildWhatsAppLink(store, `o evento "${ev.title}" (${ev.dateLabel})`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                    >
                      Confirmar presença →
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Feed Visual estilo Instagram (exclusivo Master quando há itens cadastrados) */}
        {socialFeed && (
          <section id="feed-social" aria-label="Feed visual de novidades da loja" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-pink-600">
                  Novidades da vitrine
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
                  Feed da Loja
                </h2>
              </div>

              {resolvedInstagramUrl ? (
                <a
                  href={resolvedInstagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap"
                >
                  <Instagram className="w-4 h-4 shrink-0" />
                  <span>Seguir no Instagram</span>
                </a>
              ) : (
                <span
                  aria-disabled="true"
                  className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-default select-none whitespace-nowrap"
                >
                  <Instagram className="w-4 h-4 shrink-0" />
                  <span>Instagram em breve</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {socialFeed.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between min-w-0"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        id: post.id,
                        url: post.imageUrl,
                        label: post.priceLabel ?? 'Novidade',
                        caption: post.caption,
                      })
                    }
                    className="group relative block aspect-square w-full overflow-hidden bg-slate-100 cursor-pointer"
                  >
                    <img
                      src={post.imageUrl}
                      alt={post.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {post.priceLabel && (
                      <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-12px)] truncate px-1.5 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-bold">
                        {post.priceLabel}
                      </span>
                    )}
                  </button>

                  <div className="p-2 flex flex-col gap-1.5 flex-1 justify-between">
                    <p className="text-[11px] sm:text-xs text-slate-700 leading-snug line-clamp-2">
                      {post.caption}
                    </p>
                    {hasWhatsApp && (
                      <a
                        href={buildWhatsAppLink(
                          store,
                          `a publicação "${post.caption}"${post.priceLabel ? ` (${post.priceLabel})` : ''}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[30px] px-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-[10.5px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* SEÇÃO 4: Visualização 360° e Galeria de Fotos */}
        <section id="visao-360" aria-label="Visualização 360 graus e galeria de fotos" className="scroll-mt-20 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--rv-store-accent,#1D4ED8)]">
              Conheça o espaço por dentro
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
              Visualização 360° e Galeria de fotos
            </h2>
          </div>

          <Panorama360Viewer
            imageUrl={store.panorama.imageUrl}
            caption={store.panorama.caption}
            initialHeading={store.panorama.initialHeading}
            hotspots={store.panorama.hotspots}
            storeName={store.name}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-stone-800 inline-flex items-center gap-2">
                <Camera className="w-4 h-4 text-stone-500" />
                <span>Galeria de fotos da loja</span>
              </h3>
              <span className="text-xs text-stone-500">
                Toque para ampliar
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {store.gallery.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="group rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-sm text-left transition-transform hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                    {photo.url?.trim() ? (
                      <img
                        src={photo.url.trim()}
                        alt={photo.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : null}
                  </div>
                  <div className="p-3.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      {photo.label}
                    </span>
                    <p className="mt-0.5 text-xs text-stone-600 line-clamp-2 leading-relaxed">
                      {photo.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SEÇÃO 5: Informações da Loja e Fachada Vista da Rua */}
        <section id="informacoes" aria-label="Informações da loja e fachada vista da rua" className="scroll-mt-20 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--rv-store-accent,#1D4ED8)]">
              Como chegar e falar
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[var(--rv-store-text,#0F172A)]">
              Informações da loja e Fachada vista da rua
            </h2>
          </div>

          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm divide-y divide-stone-100 overflow-hidden">
            <div className="p-5 sm:px-7 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  {store.deliveryMode === 'delivery_only' ? 'Modalidade de atendimento' : 'Endereço'}
                </h3>
                {store.deliveryMode === 'delivery_only' ? (
                  <>
                    <p className="mt-1 text-sm sm:text-base font-semibold text-stone-900">
                      🛵 Só Delivery — atendimento sob encomenda
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm text-stone-500">
                      Peça direto pelo WhatsApp com entrega em {cityLabel}.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-sm sm:text-base font-semibold text-stone-900">
                      {store.address}
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm text-stone-500">
                      Referência: {store.reference}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 sm:px-7 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Horário
                  </h3>
                  <span
                    className={[
                      'text-xs font-bold',
                      isOpen ? 'text-emerald-700' : 'text-stone-500',
                    ].join(' ')}
                  >
                    {isOpen ? 'Aberto agora' : 'Fechado no momento'}
                  </span>
                </div>
                <p className="mt-1 text-sm sm:text-base font-semibold text-stone-900 font-mono tabular-nums">
                  {store.hoursText}
                </p>
              </div>
            </div>

            <div className="p-5 sm:px-7 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Atendimento humano direto
                </h3>
                <p className="mt-1 text-sm sm:text-base font-semibold text-stone-900">
                  {store.sellerName}
                  {hasWhatsApp && store.whatsappDisplay
                    ? ` · WhatsApp ${store.whatsappDisplay}`
                    : store.externalContactUrl && store.whatsappDisplay
                      ? ` · Contato ${store.whatsappDisplay}`
                      : ''}
                  {phoneDisplay ? ` · Tel ${phoneDisplay}` : ''}
                </p>
                {store.email && (
                  <p className="mt-0.5 text-xs sm:text-sm font-medium text-stone-700 inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                    <span>{store.email}</span>
                  </p>
                )}
                <p className="mt-0.5 text-xs sm:text-sm text-stone-600 leading-relaxed">
                  {store.serviceInfo}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {phoneHref && (
                    <a
                      href={phoneHref}
                      className="min-h-[36px] px-3 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span>Ligar {phoneDisplay}</span>
                    </a>
                  )}
                  {resolvedInstagramUrl ? (
                    <a
                      href={resolvedInstagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 rounded-lg bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <Instagram className="w-3.5 h-3.5 shrink-0" />
                      <span>Instagram</span>
                    </a>
                  ) : (
                    <span
                      aria-disabled="true"
                      title="Instagram não informado"
                      className="min-h-[36px] px-3 rounded-lg bg-stone-100 border border-stone-200 text-stone-400 opacity-70 text-xs font-semibold inline-flex items-center gap-1.5 cursor-default select-none"
                    >
                      <Instagram className="w-3.5 h-3.5 shrink-0" />
                      <span>Instagram</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <figure className="rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-sm">
            <div className="aspect-[16/10] sm:aspect-[16/9] w-full bg-stone-100 overflow-hidden">
              {store.facadePhoto?.trim() ? (
                <img
                  src={store.facadePhoto.trim()}
                  alt={`Fachada vista da rua de ${store.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-200 flex items-center justify-center text-xs text-slate-500 font-semibold">
                  Sem foto de fachada cadastrada
                </div>
              )}
            </div>
            <figcaption className="px-5 py-4 text-sm text-stone-600 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100">
              <span>{store.facadeCaption}</span>
              <span className="text-xs font-medium text-stone-500">
                Centro · {cityLabel}
              </span>
            </figcaption>
          </figure>
        </section>
      </main>

      {/* Lightbox Modal for Gallery Photos */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.caption}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full rounded-2xl overflow-hidden bg-slate-950 border border-white/15 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Fechar foto"
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-slate-950/85 text-white border border-white/20 flex items-center justify-center hover:bg-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {lightboxPhoto.url?.trim() ? (
              <img
                src={lightboxPhoto.url.trim()}
                alt={lightboxPhoto.caption}
                referrerPolicy="no-referrer"
                className="w-full max-h-[75vh] object-contain bg-black"
              />
            ) : null}
            <div className="px-5 py-3.5 text-sm text-slate-200 border-t border-white/10">
              <span className="font-bold text-amber-400 mr-2">{lightboxPhoto.label}</span>
              <span>{lightboxPhoto.caption}</span>
            </div>
          </div>
        </div>
      )}

      {/* Modal Fullscreen do Encarte / Tabloide com Zoom */}
      {flyer && flyerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={flyer.title}
          className="fixed inset-0 z-[70] bg-slate-950/98 text-white flex flex-col"
        >
          {/* Barra superior com título, validade, controles de zoom e botão fechar */}
          <div className="shrink-0 px-3 sm:px-5 py-2.5 bg-[#0B1120] border-b border-white/15 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                {flyer.title}
              </h2>
              <p className="text-[11px] text-cyan-300 truncate">
                Válido até {flyer.validUntil} · Página {flyerPageIdx + 1} de {flyer.pages.length}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center rounded-xl bg-slate-900 border border-white/15 overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleFlyerZoomStep(-0.35)}
                  disabled={flyerZoom <= 1}
                  aria-label="Diminuir zoom do encarte"
                  className="w-9 h-9 flex items-center justify-center text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-1.5 text-[11px] font-mono font-bold tabular-nums min-w-[44px] text-center">
                  {Math.round(flyerZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => handleFlyerZoomStep(0.35)}
                  disabled={flyerZoom >= 2.5}
                  aria-label="Aumentar zoom do encarte"
                  className="w-9 h-9 flex items-center justify-center text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {flyerZoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setFlyerZoom(1)}
                    aria-label="Resetar zoom"
                    className="w-9 h-9 flex items-center justify-center text-cyan-300 hover:bg-slate-800 border-l border-white/15 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFlyerModalOpen(false)}
                aria-label="Fechar encarte"
                className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Área da página com zoom e rolagem suave (pan) */}
          <div className="relative flex-1 min-h-0 overflow-auto p-3 sm:p-6 flex flex-col items-center">
            <div
              className="mx-auto transition-all duration-150 flex justify-center"
              style={{ width: flyerZoom > 1 ? `${flyerZoom * 100}%` : '100%', maxWidth: flyerZoom > 1 ? 'none' : '900px' }}
              onDoubleClick={() => setFlyerZoom((prev) => (prev > 1 ? 1 : 2))}
            >
              <img
                src={flyer.pages[flyerPageIdx].imageUrl}
                alt={flyer.pages[flyerPageIdx].caption ?? flyer.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-none rounded-xl shadow-2xl border border-white/10 select-none bg-black"
              />
            </div>

            {flyer.pages[flyerPageIdx].caption && (
              <p className="mt-3 text-xs sm:text-sm text-slate-300 text-center max-w-xl">
                {flyer.pages[flyerPageIdx].caption}
              </p>
            )}

            {flyer.pages.length > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFlyerZoom(1);
                    setFlyerPageIdx((prev) => (prev - 1 + flyer.pages.length) % flyer.pages.length);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Anterior</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {flyer.pages.map((page, idx) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => {
                        setFlyerZoom(1);
                        setFlyerPageIdx(idx);
                      }}
                      aria-label={`Ir para página ${idx + 1}`}
                      className={[
                        'w-10 h-10 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer',
                        idx === flyerPageIdx ? 'border-cyan-400' : 'border-white/15 opacity-60 hover:opacity-100',
                      ].join(' ')}
                    >
                      <img
                        src={page.imageUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setFlyerZoom(1);
                    setFlyerPageIdx((prev) => (prev + 1) % flyer.pages.length);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Rodapé fixo do encarte */}
          <div className="shrink-0 px-3 sm:px-5 py-3 bg-[#0B1120] border-t border-white/15">
            <div className="max-w-3xl mx-auto flex flex-wrap sm:flex-nowrap items-center gap-2">
              {hasWhatsApp && (
                <a
                  href={buildWhatsAppLink(
                    store,
                    `uma oferta do encarte "${flyer.title}" (página ${flyerPageIdx + 1})`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Pedir oferta no WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => void handleShareFlyer()}
                className={[
                  'min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer',
                  hasWhatsApp ? 'shrink-0' : 'flex-1',
                  flyerCopied
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-slate-800 hover:bg-slate-700 border-white/15 text-white',
                ].join(' ')}
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>{flyerCopied ? 'Link copiado' : 'Compartilhar encarte'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rodapé Fixo: WhatsApp (quando confirmado) + ícone oficial do Instagram em todas as lojas — sem carrinho */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)]">
        <div className="max-w-5xl mx-auto flex items-center gap-2">
          {hasWhatsApp && whatsappGeneralUrl ? (
            <a
              href={whatsappGeneralUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[var(--rv-whatsapp-bg,#22C55E)] hover:bg-[#16A34A] text-[#FFFFFF] text-sm sm:text-base font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-900/20 transition-transform active:scale-[0.99]"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span className="truncate">
                {store.externalContactLabel ?? 'Fale com o Vendedor no WhatsApp'}
              </span>
            </a>
          ) : phoneHref ? (
            <a
              href={phoneHref}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-transform active:scale-[0.99]"
            >
              <Phone className="w-5 h-5 shrink-0 text-sky-400" />
              <span className="truncate">Ligar para {phoneDisplay}</span>
            </a>
          ) : store.email ? (
            <a
              href={`mailto:${store.email}`}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 shadow-md transition-transform active:scale-[0.99]"
            >
              <Mail className="w-5 h-5 shrink-0 text-cyan-400" />
              <span className="truncate">Enviar e-mail · {store.email}</span>
            </a>
          ) : (
            <span className="flex-1 min-h-[48px] px-4 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs sm:text-sm font-semibold flex items-center justify-center">
              Atendimento presencial na loja
            </span>
          )}

          {hasWhatsApp && phoneHref && (
            <a
              href={phoneHref}
              aria-label={`Ligar para ${phoneDisplay}`}
              title={`Ligar para ${phoneDisplay}`}
              className="min-h-[48px] w-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Phone className="w-5 h-5 text-sky-400 shrink-0" />
            </a>
          )}

          {resolvedInstagramUrl ? (
            <a
              href={resolvedInstagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir Instagram de ${store.name}`}
              title={`Instagram de ${store.name}`}
              className="min-h-[48px] w-12 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white flex items-center justify-center shrink-0 shadow-md transition-all active:scale-[0.98]"
            >
              <Instagram className="w-5 h-5 shrink-0" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              title="Instagram não informado"
              aria-label="Instagram não informado"
              className="min-h-[48px] w-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 opacity-60 flex items-center justify-center shrink-0 cursor-default select-none"
            >
              <Instagram className="w-5 h-5 shrink-0" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
