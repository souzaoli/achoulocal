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
import {
  buildPhoneHref,
  buildWhatsAppLink,
  hasDirectWhatsApp,
  isStoreOpenNow,
  type CampaignType,
  type PlanTier,
  type StoreItem,
} from '../data/stores';
import {
  isStoreVitrineAuthorized,
  type StoreAuthorizationMap,
} from '../services/storeAccess';
import { shareStoreLink } from '../utils/shareStore';

interface StoreDrawerProps {
  stores: StoreItem[];
  openCount: number;
  storeAuthMap: StoreAuthorizationMap;
  selectedStoreId: string | null;
  expanded: boolean;
  onToggleExpanded: () => void;
  onOpenPlans: () => void;
  onFocusStore: (store: StoreItem) => void;
  onEnterStore: (store: StoreItem) => void;
}

const TIER_PRIORITY: Record<PlanTier, number> = {
  master: 0,
  destaque: 1,
  basico: 2,
};

const CAMPAIGN_PILL_STYLE: Record<string, string> = {
  'ANÚNCIO MASTER': 'bg-amber-400/20 text-amber-300 border border-amber-400/40',
  'ENCARTE ATIVO': 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40',
  'PROMOÇÃO': 'bg-orange-500/20 text-orange-300 border border-orange-400/40',
  'QUEIMA DE ESTOQUE': 'bg-rose-500/20 text-rose-300 border border-rose-400/40',
  'COLEÇÃO NOVA': 'bg-violet-500/20 text-violet-300 border border-violet-400/40',
  'HOJE NA BRASA': 'bg-amber-500/20 text-amber-300 border border-amber-400/40',
};

export function StoreDrawer({
  stores,
  openCount,
  storeAuthMap,
  selectedStoreId,
  expanded,
  onToggleExpanded,
  onOpenPlans,
  onFocusStore,
  onEnterStore,
}: StoreDrawerProps) {
  const [sharedFeedbackId, setSharedFeedbackId] = useState<string | null>(null);

  const sortedStores = useMemo(() => {
    return [...stores].sort((a, b) => {
      const openA = isStoreOpenNow(a) ? 0 : 1;
      const openB = isStoreOpenNow(b) ? 0 : 1;
      if (openA !== openB) return openA - openB;
      const tierA = TIER_PRIORITY[a.plan ?? a.planTier ?? 'basico'];
      const tierB = TIER_PRIORITY[b.plan ?? b.planTier ?? 'basico'];
      if (tierA !== tierB) return tierA - tierB;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [stores]);

  async function handleShare(store: StoreItem) {
    const result = await shareStoreLink(store);
    if (result === 'copied' || result === 'shared') {
      setSharedFeedbackId(store.id);
      window.setTimeout(() => {
        setSharedFeedbackId((curr) => (curr === store.id ? null : curr));
      }, 2200);
    }
  }

  return (
    <section
      aria-label="Lista recolhível de comércios"
      className={[
        'w-full min-w-0 max-w-full shrink-0 bg-[#0F172A] border-t border-white/15 rounded-t-2xl shadow-[0_-12px_32px_rgba(2,6,23,0.65)] z-20 transition-all duration-200 flex flex-col',
        expanded ? 'max-h-[56dvh] sm:max-h-[52dvh]' : 'max-h-[68px]',
      ].join(' ')}
    >
      {/* Topo da gaveta com puxador central, contador e botão roxo Anunciar ↗ */}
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
              {openCount}{' '}
              {openCount === 1 ? 'loja aberta perto' : 'lojas abertas perto'}
            </span>
            <span className="text-[11px] text-slate-400 hidden sm:inline whitespace-nowrap">
              · {sortedStores.length} {sortedStores.length === 1 ? 'exibida' : 'exibidas'}
            </span>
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
          {sortedStores.length === 0 ? (
            <div className="py-6 text-center text-xs sm:text-sm text-slate-400">
              Nenhuma loja corresponde ao filtro selecionado agora.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-2">
              {sortedStores.map((store) => {
                const isOpen = isStoreOpenNow(store);
                const isSelected = store.id === selectedStoreId;
                const isAuthorized = isStoreVitrineAuthorized(store, storeAuthMap);
                const hasWhatsApp = hasDirectWhatsApp(store);
                const whatsappUrl = buildWhatsAppLink(store);
                const phoneHref = buildPhoneHref(store.telefone ?? store.landlineDisplay);
                const plan = store.plan ?? store.planTier ?? 'basico';
                const isDeliveryOnly = store.deliveryMode === 'delivery_only';
                const campaignTag =
                  store.campaignTag !== undefined
                    ? store.campaignTag
                    : store.campaignLabel ?? null;
                const campaignBadgeStyle =
                  (campaignTag && CAMPAIGN_PILL_STYLE[campaignTag.toUpperCase()]) ||
                  (store.campaignType && CAMPAIGN_PILL_STYLE[store.campaignType]) ||
                  'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35';

                return (
                  <article
                    key={store.id}
                    onClick={() => (isDeliveryOnly ? onEnterStore(store) : onFocusStore(store))}
                    className={[
                      'rounded-2xl bg-[#111827] border p-3 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer min-w-0',
                      isSelected
                        ? 'border-emerald-400 ring-1 ring-emerald-400/30'
                        : plan === 'master'
                          ? 'border-amber-400/45 hover:border-amber-300/70'
                          : 'border-white/10 hover:border-white/25',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <img
                        src={store.logoUrl ?? store.facadePhoto}
                        alt={store.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-white/10 shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10.5px]">
                          <span className="text-slate-400 font-medium truncate">
                            {store.category}
                          </span>
                          <span className={isOpen ? 'text-emerald-400 font-semibold whitespace-nowrap' : 'text-rose-400 font-semibold whitespace-nowrap'}>
                            {isOpen ? 'Aberto agora' : 'Fechado'}
                          </span>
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
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
