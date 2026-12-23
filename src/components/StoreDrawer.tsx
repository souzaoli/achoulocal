import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from 'lucide-react';
import { haversineDistanceKm } from '../data/cities';
import { isUnregisteredDutyPharmacy } from '../data/pharmacyDuty2027';
import {
  buildPhoneHref,
  buildWhatsAppLink,
  hasDirectWhatsApp,
  isStoreOpenNow,
  isStoreSubscriber,
  type PlanTier,
  type StoreItem,
} from '../data/stores';
import {
  isStoreVitrineAuthorized,
  type StoreAuthorizationMap,
} from '../services/storeAccess';
import { shareStoreLink } from '../utils/shareStore';

const NEARBY_GPS_RADIUS_KM = 2;

function formatDistanceLabel(distanceKm: number): string {
  const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10);
  if (meters < 1000) {
    return `a ${meters} m`;
  }
  return `a ${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

interface StoreDrawerProps {
  stores: StoreItem[];
  storeAuthMap: StoreAuthorizationMap;
  selectedStoreId: string | null;
  expanded: boolean;
  gpsActive?: boolean;
  userCoords?: [number, number] | null;
  locationLabel: string;
  dutyStoreId?: string | null;
  onToggleExpanded: () => void;
  onOpenPlans: () => void;
  onFocusStore: (store: StoreItem) => void;
  onEnterStore: (store: StoreItem) => void;
}

const TIER_PRIORITY: Record<PlanTier, number> = {
  master: 0,
  destaque: 1,
  basico: 2,
  free: 3,
};

const CAMPAIGN_PILL_STYLE: Record<string, string> = {
  'ANÚNCIO MASTER': 'bg-amber-400/20 text-amber-300 border border-amber-400/40',
  'ENCARTE ATIVO': 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40',
  'PROMOÇÃO': 'bg-orange-500/20 text-orange-300 border border-orange-400/40',
  'QUEIMA DE ESTOQUE': 'bg-rose-500/20 text-rose-300 border border-rose-400/40',
  'COLEÇÃO NOVA': 'bg-violet-500/20 text-violet-300 border border-violet-400/40',
  'HOJE NA BRASA': 'bg-amber-500/20 text-amber-300 border border-amber-400/40',
};

interface DecoratedStore {
  store: StoreItem;
  isOpen: boolean;
  distanceKm: number | null;
}

export function StoreDrawer({
  stores,
  storeAuthMap,
  selectedStoreId,
  expanded,
  gpsActive = false,
  userCoords = null,
  locationLabel,
  dutyStoreId = null,
  onToggleExpanded,
  onOpenPlans,
  onFocusStore,
  onEnterStore,
}: StoreDrawerProps) {
  const [sharedFeedbackId, setSharedFeedbackId] = useState<string | null>(null);
  const usingNearbyGps = Boolean(gpsActive && userCoords);

  const { openItems, closedItems, openCount } = useMemo(() => {
    const decorated: DecoratedStore[] = stores.map((store) => {
      const isDutyToday = Boolean(dutyStoreId && store.id === dutyStoreId);
      return {
        store,
        // Farmácia escalada no plantão permanece aberta 24h (inclusive de madrugada)
        isOpen: isDutyToday ? true : isStoreOpenNow(store),
        distanceKm: userCoords
          ? haversineDistanceKm(userCoords[0], userCoords[1], store.lat, store.lng)
          : null,
      };
    });

    if (usingNearbyGps) {
      const nearbyOpen = decorated
        .filter(
          (item) =>
            item.isOpen &&
            item.distanceKm !== null &&
            item.distanceKm <= NEARBY_GPS_RADIUS_KM
        )
        .sort((a, b) => {
          const dutyA = dutyStoreId && a.store.id === dutyStoreId ? 0 : 1;
          const dutyB = dutyStoreId && b.store.id === dutyStoreId ? 0 : 1;
          if (dutyA !== dutyB) return dutyA - dutyB;
          return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
        });

      return {
        openItems: nearbyOpen,
        closedItems: [] as DecoratedStore[],
        openCount: nearbyOpen.length,
      };
    }

    const sortByPriority = (a: DecoratedStore, b: DecoratedStore) => {
      const dutyA = dutyStoreId && a.store.id === dutyStoreId ? 0 : 1;
      const dutyB = dutyStoreId && b.store.id === dutyStoreId ? 0 : 1;
      if (dutyA !== dutyB) return dutyA - dutyB;
      if (userCoords && a.distanceKm !== null && b.distanceKm !== null) {
        if (Math.abs(a.distanceKm - b.distanceKm) > 0.05) {
          return a.distanceKm - b.distanceKm;
        }
      }
      const tierA = TIER_PRIORITY[a.store.plan ?? a.store.planTier ?? 'basico'];
      const tierB = TIER_PRIORITY[b.store.plan ?? b.store.planTier ?? 'basico'];
      if (tierA !== tierB) return tierA - tierB;
      return a.store.name.localeCompare(b.store.name, 'pt-BR');
    };

    const openList = decorated.filter((item) => item.isOpen).sort(sortByPriority);
    const closedList = decorated.filter((item) => !item.isOpen).sort(sortByPriority);

    return {
      openItems: openList,
      closedItems: closedList,
      openCount: openList.length,
    };
  }, [stores, usingNearbyGps, userCoords, dutyStoreId]);

  const totalShown = openItems.length + closedItems.length;
  const drawerTitle = usingNearbyGps
    ? `${openCount} ${openCount === 1 ? 'loja aberta perto de você' : 'lojas abertas perto de você'}`
    : `${openCount} ${openCount === 1 ? 'loja aberta' : 'lojas abertas'} em ${locationLabel}`;

  async function handleShare(store: StoreItem) {
    const result = await shareStoreLink(store);
    if (result === 'copied' || result === 'shared') {
      setSharedFeedbackId(store.id);
      window.setTimeout(() => {
        setSharedFeedbackId((curr) => (curr === store.id ? null : curr));
      }, 2200);
    }
  }

  function renderCard({ store, isOpen, distanceKm }: DecoratedStore) {
    const isUnregisteredDuty = isUnregisteredDutyPharmacy(store);
    const isSubscriber = !isUnregisteredDuty && isStoreSubscriber(store);
    const isSelected = store.id === selectedStoreId;
    const isAuthorized = isSubscriber && isStoreVitrineAuthorized(store, storeAuthMap);
    const hasWhatsApp = isSubscriber && hasDirectWhatsApp(store);
    const whatsappUrl = isSubscriber ? buildWhatsAppLink(store) : '';
    const phoneHref = isSubscriber
      ? buildPhoneHref(store.telefone ?? store.landlineDisplay)
      : '';
    const plan = store.plan ?? store.planTier ?? 'basico';
    const isDeliveryOnly = store.deliveryMode === 'delivery_only';
    const isDutyToday = Boolean(dutyStoreId && store.id === dutyStoreId);
    const campaignTag = !isSubscriber
      ? null
      : store.campaignTag !== undefined
        ? store.campaignTag
        : store.campaignLabel ?? null;
    const campaignBadgeStyle =
      (campaignTag && CAMPAIGN_PILL_STYLE[campaignTag.toUpperCase()]) ||
      (store.campaignType && CAMPAIGN_PILL_STYLE[store.campaignType]) ||
      'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35';

    return (
      <article
        key={store.id}
        onClick={() =>
          isUnregisteredDuty
            ? onFocusStore(store)
            : isDeliveryOnly
              ? onEnterStore(store)
              : onFocusStore(store)
        }
        className={[
          'rounded-2xl bg-[#111827] border p-3 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer min-w-0',
          isDutyToday
            ? 'border-rose-400/80 ring-1 ring-rose-400/40 shadow-[0_0_16px_rgba(244,63,94,0.18)]'
            : isSelected
              ? 'border-emerald-400 ring-1 ring-emerald-400/30'
              : !isUnregisteredDuty && plan === 'master'
                ? 'border-amber-400/45 hover:border-amber-300/70'
                : 'border-white/10 hover:border-white/25',
        ].join(' ')}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          {isUnregisteredDuty ? (
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center shrink-0 text-rose-200 font-extrabold text-xs">
              +
            </div>
          ) : (() => {
            const thumbSrc = store.logoUrl?.trim() || store.facadePhoto?.trim() || '';
            return thumbSrc ? (
              <img
                src={thumbSrc}
                alt={store.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 text-slate-300 font-extrabold text-xs">
                {store.name.slice(0, 2).toUpperCase()}
              </div>
            );
          })()}

          <div className="min-w-0 flex-1">
            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10.5px]">
              <span className="text-slate-400 font-medium truncate">
                {store.category}
              </span>
              <span
                className={
                  isOpen
                    ? 'text-emerald-400 font-semibold whitespace-nowrap'
                    : 'text-rose-400 font-semibold whitespace-nowrap'
                }
              >
                {isDutyToday ? 'Plantão 24h' : isOpen ? 'Aberto agora' : 'Fechado'}
              </span>
              {isDutyToday && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9.5px] font-extrabold tracking-wide uppercase whitespace-nowrap shadow-sm">
                  <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  <span>PLANTÃO HOJE</span>
                </span>
              )}
              {distanceKm !== null && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/35 text-[9.5px] font-bold whitespace-nowrap tabular-nums">
                  {formatDistanceLabel(distanceKm)}
                </span>
              )}
              {campaignTag && (
                <span
                  className={[
                    'px-1.5 py-0.5 rounded text-[9.5px] font-bold whitespace-nowrap',
                    campaignBadgeStyle,
                  ].join(' ')}
                >
                  {campaignTag}
                </span>
              )}
            </div>

            <h3 className="mt-0.5 text-sm font-bold text-white leading-snug truncate">
              {store.name}
            </h3>

            <p className="mt-0.5 text-[11px] text-slate-400 flex items-center gap-1 min-w-0">
              {isDeliveryOnly ? (
                <span className="font-semibold text-amber-300 whitespace-nowrap">
                  🛵 Só Delivery
                </span>
              ) : (
                <>
                  <MapPin className="w-3 h-3 shrink-0 text-slate-500" />
                  <span className="truncate">
                    {hasWhatsApp ? `Local e Delivery · ${store.address}` : store.address}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {isSubscriber ? (
          <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnterStore(store);
            }}
            className={[
              'flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer',
              isAuthorized
                ? 'bg-[#1D4ED8] hover:bg-blue-600 text-white'
                : 'bg-slate-800 hover:bg-slate-700 border border-amber-400/35 text-amber-300',
            ].join(' ')}
          >
            {isAuthorized ? (
              <>
                <span>Entrar</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Ativar</span>
              </>
            )}
          </button>

          {hasWhatsApp && whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{isDeliveryOnly ? 'Pedir no WhatsApp' : 'WhatsApp'}</span>
            </a>
          ) : phoneHref ? (
            <a
              href={phoneHref}
              onClick={(e) => e.stopPropagation()}
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <Phone className="w-3.5 h-3.5 shrink-0 text-sky-400" />
              <span>Ligar</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleShare(store);
            }}
            aria-label={`Compartilhar link de ${store.name}`}
            title={sharedFeedbackId === store.id ? 'Link copiado!' : 'Compartilhar loja'}
            className={[
              'min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              sharedFeedbackId === store.id
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-slate-800 hover:bg-slate-700 border-white/15 text-slate-200',
            ].join(' ')}
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" />
            <span>{sharedFeedbackId === store.id ? 'Copiado' : 'Compartilhar'}</span>
          </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPlans();
            }}
            className="text-left text-[11px] font-semibold text-amber-300/90 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
          >
            Sou o proprietário • Ativar vitrine
          </button>
        )}
      </article>
    );
  }

  return (
    <section
      aria-label="Lista recolhível de comércios"
      className={[
        'w-full min-w-0 max-w-full shrink-0 bg-[#0F172A] border-t border-white/15 rounded-t-2xl shadow-[0_-12px_32px_rgba(2,6,23,0.65)] z-20 transition-all duration-200 flex flex-col',
        expanded ? 'max-h-[56dvh] sm:max-h-[52dvh]' : 'max-h-[68px]',
      ].join(' ')}
    >
      {/* Topo da gaveta com puxador central, contador dinâmico e botão roxo Anunciar ↗ */}
      <div className="shrink-0 px-3 sm:px-6 pt-1.5 pb-2.5 flex flex-col gap-1">
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-label={expanded ? 'Recolher lista de lojas' : 'Expandir lista de lojas'}
          className="mx-auto w-12 h-2 flex items-center justify-center cursor-pointer group"
        >
          <span className="block w-10 h-1 rounded-full bg-slate-500 group-hover:bg-slate-300 transition-colors" />
        </button>

        <div className="flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleExpanded}
            className="min-w-0 flex items-center gap-1.5 text-left cursor-pointer group py-0.5"
          >
            <span className="text-xs sm:text-sm font-bold text-white tabular-nums truncate">
              {drawerTitle}
            </span>
            {usingNearbyGps ? (
              <span className="text-[11px] text-sky-300 hidden sm:inline whitespace-nowrap">
                · até 2 km
              </span>
            ) : (
              <span className="text-[11px] text-slate-400 hidden sm:inline whitespace-nowrap">
                · {totalShown} {totalShown === 1 ? 'exibida' : 'exibidas'}
              </span>
            )}
            {expanded ? (
              <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-white shrink-0" />
            ) : (
              <ChevronUp className="w-4 h-4 text-slate-400 group-hover:text-white shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPlans}
            className="min-h-[34px] px-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1 shadow-md shadow-violet-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Anunciar</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Lista expandida em grade responsiva (zero corte lateral) */}
      {expanded && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 pb-4 pt-1 border-t border-white/10">
          {totalShown === 0 ? (
            <div className="py-6 text-center text-xs sm:text-sm text-slate-400">
              {usingNearbyGps
                ? 'Nenhuma loja aberta em um raio de até 2 km da sua localização agora.'
                : 'Nenhuma loja corresponde ao filtro selecionado agora.'}
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              {openItems.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {openItems.map(renderCard)}
                </div>
              )}

              {!usingNearbyGps && closedItems.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 pt-1">
                    <span>Fechadas agora ({closedItems.length})</span>
                    <span className="flex-1 h-px bg-white/10" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {closedItems.map(renderCard)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
