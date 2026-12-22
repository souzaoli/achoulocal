import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Instagram, MessageCircle, Newspaper, Play } from 'lucide-react';
import {
  getStoreInstagramUrl,
  hasDirectWhatsApp,
  isStoreOpenNow,
  type FilterCategory,
  type StoreItem,
} from '../data/stores';
import type { HighlightBadge, ManagedBanner } from '../services/achouLocalStore';

interface AdBannersStripProps {
  banners: ManagedBanner[];
  stores: StoreItem[];
  selectedCategory: FilterCategory;
  onlyOpenNow: boolean;
  isDay?: boolean;
  onOpenStoreById: (storeId: string, focus?: 'encarte' | 'video' | null) => void;
}

const CAMPAIGN_BADGE_CLASS: Record<string, string> = {
  'ANÚNCIO MASTER': 'bg-amber-400 text-slate-950',
  'OFERTA DO DIA': 'bg-emerald-400 text-slate-950',
  'PLANTÃO': 'bg-rose-500 text-white',
  'ENCARTE ATIVO': 'bg-cyan-400 text-slate-950',
  'PROMOÇÃO': 'bg-orange-500 text-white',
  'QUEIMA DE ESTOQUE': 'bg-rose-600 text-white',
  'COLEÇÃO NOVA': 'bg-violet-600 text-white',
};

function resolveBannerAssetUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^(https?:|data:|blob:|\.\/|\.\.\/)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) {
    const base = import.meta.env.BASE_URL || './';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}${trimmed.slice(1)}`;
  }
  return trimmed;
}

export function AdBannersStrip({
  banners,
  stores,
  selectedCategory,
  onlyOpenNow,
  isDay = false,
  onOpenStoreById,
}: AdBannersStripProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef(0);
  const programmaticScrollUntilRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const orderedBanners = useMemo(() => {
    const storeById = new Map(stores.map((s) => [s.id, s]));
    const filtered = banners.filter((banner) => {
      const store = storeById.get(banner.storeSlug ?? banner.storeId);
      if (onlyOpenNow && store && !isStoreOpenNow(store)) {
        return false;
      }
      if (selectedCategory !== 'Todas') {
        const bannerCategory = banner.category ?? store?.category;
        return bannerCategory === selectedCategory;
      }
      return true;
    });

    // Se a categoria selecionada não tiver banners próprios, mantém os banners da cidade para não esconder o espaço comercial
    return filtered.length > 0 ? filtered : banners;
  }, [banners, stores, selectedCategory, onlyOpenNow]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    activeIndexRef.current = 0;
    setActiveIndex(0);
    if (scrollRef.current) {
      programmaticScrollUntilRef.current = Date.now() + 250;
      scrollRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [selectedCategory, onlyOpenNow, banners.length]);

  const pauseImmediately = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setIsPaused(true);
  }, []);

  const resumeAfterDelay = useCallback((delayMs = 0) => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    if (delayMs <= 0) {
      setIsPaused(false);
      return;
    }
    resumeTimerRef.current = window.setTimeout(() => {
      resumeTimerRef.current = null;
      setIsPaused(false);
    }, delayMs);
  }, []);

  const scrollToSlide = useCallback(
    (index: number) => {
      const el = scrollRef.current;
      if (!el || orderedBanners.length === 0) return;
      const clamped = ((index % orderedBanners.length) + orderedBanners.length) % orderedBanners.length;
      const card = el.querySelector<HTMLElement>(`[data-banner-idx="${clamped}"]`);
      if (card) {
        const track = el.firstElementChild as HTMLElement | null;
        const padLeft = track ? parseFloat(getComputedStyle(track).paddingLeft) || 0 : 0;
        const maxScrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
        const targetLeft = Math.min(maxScrollLeft, Math.max(0, card.offsetLeft - padLeft));
        programmaticScrollUntilRef.current = Date.now() + 700;
        el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
    },
    [orderedBanners.length]
  );

  useEffect(() => {
    if (orderedBanners.length <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      const next = (activeIndexRef.current + 1) % orderedBanners.length;
      scrollToSlide(next);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [orderedBanners.length, isPaused, scrollToSlide]);

  function handleScroll() {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-banner-idx]'));
    if (cards.length === 0) return;
    const center = el.scrollLeft + el.clientWidth * 0.25;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    if (bestIdx !== activeIndexRef.current) {
      activeIndexRef.current = bestIdx;
      setActiveIndex(bestIdx);
    }
  }

  if (orderedBanners.length === 0) return null;

  const storeMap = new Map(stores.map((s) => [s.id, s]));

  return (
    <section
      aria-label="Carrossel Anúncio Master de promoções e novidades"
      onMouseEnter={pauseImmediately}
      onMouseLeave={() => resumeAfterDelay(0)}
      onTouchStart={pauseImmediately}
      onTouchEnd={() => resumeAfterDelay(2500)}
      onTouchCancel={() => resumeAfterDelay(2500)}
      onFocusCapture={pauseImmediately}
      onBlurCapture={() => resumeAfterDelay(0)}
      className={[
        'w-full min-w-0 max-w-full shrink-0 border-b pt-1.5 pb-1 md:pt-2 md:pb-1.5 transition-colors duration-300',
        isDay
          ? 'bg-[#F8FAFC] border-slate-200'
          : 'bg-[#0B1322] border-white/10',
      ].join(' ')}
    >
      <div className="relative w-full min-w-0 max-w-7xl mx-auto">
        {orderedBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label="Anúncio anterior"
              className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-white/20 text-white items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Próximo anúncio"
              className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-white/20 text-white items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="w-full min-w-0 max-w-full overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-3 sm:scroll-px-6"
        >
          <div className="flex w-max min-w-full items-stretch gap-3 px-3 sm:px-6">
            {orderedBanners.map((banner, idx) => {
              const targetStoreId = banner.storeSlug ?? banner.storeId;
              const linkedStore = storeMap.get(targetStoreId);
              const isOpen = linkedStore ? isStoreOpenNow(linkedStore) : true;
              const isMaster = (linkedStore?.plan ?? linkedStore?.planTier) === 'master';
              const hasFlyer = Boolean(isMaster && (linkedStore?.flyer?.pages.length ?? 0) > 0);
              const hasVideo = Boolean(isMaster && linkedStore?.quickVideo?.videoUrl);
              const primaryFocus: 'encarte' | 'video' | null = hasFlyer
                ? 'encarte'
                : hasVideo
                  ? 'video'
                  : null;
              const campaignType: HighlightBadge = banner.campaignType ?? 'ANÚNCIO MASTER';
              const badgeClass =
                CAMPAIGN_BADGE_CLASS[campaignType] ?? 'bg-amber-400 text-slate-950';
              const whatsappUrl =
                linkedStore && !hasDirectWhatsApp(linkedStore)
                  ? undefined
                  : banner.whatsappUrl;
              const instagramUrl = linkedStore ? getStoreInstagramUrl(linkedStore) : null;

              return (
                <article
                  key={banner.id}
                  data-banner-idx={idx}
                  onClick={() => onOpenStoreById(targetStoreId, primaryFocus)}
                  className={[
                    'group relative snap-start shrink-0 h-[120px] sm:h-[144px] md:h-[156px] max-w-full rounded-2xl overflow-hidden border border-white/15 shadow-lg cursor-pointer bg-slate-900 transition-transform duration-150',
                    orderedBanners.length === 1
                      ? 'w-[calc(100vw-24px)] sm:w-[min(92vw,760px)]'
                      : 'w-[min(90vw,540px)] sm:w-[540px] lg:w-[590px]',
                  ].join(' ')}
                >
                  {resolveBannerAssetUrl(banner.imageUrl) ? (
                    <img
                      src={resolveBannerAssetUrl(banner.imageUrl)}
                      alt={banner.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-cyan-950"
                    />
                  )}

                  {/* Scrim escuro forte à esquerda para leitura AAA/AA sobre qualquer foto */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/35 pointer-events-none"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/30 pointer-events-none"
                  />

                  <div className="relative z-10 h-full p-2.5 sm:p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span
                        className={[
                          'px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider shadow-sm whitespace-nowrap shrink-0',
                          badgeClass,
                        ].join(' ')}
                      >
                        {campaignType}
                      </span>

                      <span
                        className={[
                          'text-[11px] font-semibold whitespace-nowrap shrink-0',
                          isOpen ? 'text-emerald-300' : 'text-slate-300',
                        ].join(' ')}
                      >
                        {isOpen ? 'Aberto agora' : 'Fechado'}
                      </span>
                    </div>

                    <div className="min-w-0 max-w-[92%] sm:max-w-[88%]">
                      <h2 className="font-display text-[15px] sm:text-xl font-bold text-white leading-tight truncate">
                        {banner.title}
                      </h2>
                      <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200 line-clamp-1">
                        {banner.subtitle}
                      </p>

                      <div className="mt-1.5 sm:mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenStoreById(targetStoreId, primaryFocus);
                          }}
                          className={[
                            'min-h-[30px] sm:min-h-[34px] px-3 sm:px-3.5 rounded-xl text-[11.5px] sm:text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm',
                            hasFlyer
                              ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                              : hasVideo
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                : 'bg-white hover:bg-slate-100 text-slate-950',
                          ].join(' ')}
                        >
                          {hasFlyer ? (
                            <>
                              <Newspaper className="w-3.5 h-3.5 shrink-0" />
                              <span>Ver Encarte</span>
                            </>
                          ) : hasVideo ? (
                            <>
                              <Play className="w-3.5 h-3.5 shrink-0 fill-current" />
                              <span>Ver Vídeo</span>
                            </>
                          ) : (
                            <>
                              <span>Ver vitrine</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </>
                          )}
                        </button>

                        {whatsappUrl && (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={[
                              'min-h-[34px] px-3 sm:px-3.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-sm',
                              isDay
                                ? 'bg-[#059669] hover:bg-[#047857]'
                                : 'bg-[#22C55E] hover:bg-[#16A34A]',
                            ].join(' ')}
                          >
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>WhatsApp</span>
                          </a>
                        )}

                        {instagramUrl && (
                          <a
                            href={instagramUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir Instagram de ${banner.title}`}
                            title={`Instagram de ${banner.title}`}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[34px] w-[34px] rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white inline-flex items-center justify-center transition-all shrink-0 shadow-sm"
                          >
                            <Instagram className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Bolinhas indicadoras */}
        {orderedBanners.length > 1 && (
          <div className="mt-1.5 flex items-center justify-center gap-1.5" role="tablist" aria-label="Anúncios em destaque">
            {orderedBanners.map((banner, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={`${banner.id}-dot`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Ir para anúncio ${idx + 1}: ${banner.title}`}
                  onClick={() => scrollToSlide(idx)}
                  className={[
                    'h-1.5 rounded-full transition-all cursor-pointer',
                    isActive
                      ? isDay
                        ? 'w-5 bg-[#0284C7]'
                        : 'w-5 bg-amber-400'
                      : isDay
                        ? 'w-1.5 bg-slate-300 hover:bg-slate-400'
                        : 'w-1.5 bg-slate-600 hover:bg-slate-400',
                  ].join(' ')}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
