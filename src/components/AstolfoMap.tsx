import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Polyline,
  RenderingType,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
  type MapCameraChangedEvent,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Compass,
  Croissant,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  PawPrint,
  Pill,
  Plus,
  RotateCcw,
  RotateCw,
  Shirt,
  ShoppingBasket,
  Sprout,
  Stethoscope,
  Sun,
  Utensils,
  X,
} from 'lucide-react';
import {
  formatCityDisplay,
  formatCityHeader,
  type CityConfig,
} from '../data/cities';
import { LIT_STREETS_ASTOLFO_DUTRA } from '../data/litStreets';
import { isUnregisteredDutyPharmacy } from '../data/pharmacyDuty2027';
import {
  buildWhatsAppLink,
  hasDirectWhatsApp,
  isStoreOpenNow,
  type PinFontFamily,
  type PinStyleVariant,
  type StoreCategory,
  type StoreItem,
} from '../data/stores';
import {
  isStoreVitrineAuthorized,
  type StoreAuthorizationMap,
} from '../services/storeAccess';
import {
  buildClockFallbackWeather,
  fetchCityWeather,
  type CityWeatherSnapshot,
} from '../services/weather';
import type { ThemeMode } from './AchouLocalHeader';

export interface MapEventFocusTarget {
  lat?: number;
  lng?: number;
  address?: string;
  label: string;
  seq: number;
}

interface AstolfoMapProps {
  city: CityConfig;
  cities: CityConfig[];
  stores: StoreItem[];
  activeFilterIds: Set<string> | null;
  storeAuthMap: StoreAuthorizationMap;
  selectedStoreId: string | null;
  userCoords: [number, number] | null;
  locateSeq: number;
  geoStatus: 'idle' | 'locating' | 'ready' | 'denied';
  geoNotice: string | null;
  onDismissGeoNotice: () => void;
  onRequestLocation: (userInitiated: boolean) => void;
  onSelectCity: (slug: string) => void;
  onSelectStore: (storeId: string) => void;
  onEnterStore: (store: StoreItem) => void;
  onPopoverOpenChange?: (isOpen: boolean) => void;
  onResolvedLocation?: (info: { neighborhood: string | null; cityName?: string | null }) => void;
  dutyStoreId?: string | null;
  isDayOverride?: boolean | null;
  themeMode?: ThemeMode;
  onCycleTheme?: () => void;
  onWeatherChange?: (snapshot: CityWeatherSnapshot) => void;
  implantationOverlay?: ReactNode;
  eventFocus?: MapEventFocusTarget | null;
  eventsOverlay?: ReactNode;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const GOOGLE_MAP_ID = '1a15618ebd7d3fc78e6801ff';
const MAP_INSTANCE_ID = 'achou-local-3d-map';

const DEFAULT_FALLBACK_LAT = -21.3168;
const DEFAULT_FALLBACK_LNG = -42.8685;
const DEFAULT_VECTOR_ZOOM = 17;
const DEFAULT_VECTOR_TILT = 50;
const DEFAULT_VECTOR_HEADING = 25;
const REGIONAL_ZOOM_THRESHOLD = 14.5;

const CYBER_NIGHT_MAP_STYLES: google.maps.MapTypeStyle[] = [
  {
    elementType: 'geometry',
    stylers: [{ color: '#0a0e17' }],
  },
  {
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#0a0e17' }, { weight: 2 }],
  },
  {
    elementType: 'labels.text.fill',
    stylers: [{ color: '#e0e6ed' }],
  },
  // Rio Pomba (Água em azul escuro cibernético)
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#061324' }],
  },
  // Ruas principais e locais em laranja / âmbar neon vibrante
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#e65100' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#ff8f00' }, { weight: 1.5 }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#ff5500' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#ffaa00' }, { weight: 2 }],
  },
  // Prédios 3D escuros com iluminação noturna
  {
    featureType: 'building',
    elementType: 'geometry',
    stylers: [{ color: '#161c26' }],
  },
  {
    featureType: 'building',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#ff5500' }, { weight: 0.5 }],
  },
  // Esconder pontos genéricos que poluem o mapa
  {
    featureType: 'poi',
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'off' }],
  },
];

const mapOptions = {
  center: { lat: DEFAULT_FALLBACK_LAT, lng: DEFAULT_FALLBACK_LNG }, // Astolfo Dutra
  zoom: DEFAULT_VECTOR_ZOOM,
  tilt: DEFAULT_VECTOR_TILT,
  heading: DEFAULT_VECTOR_HEADING,
  mapId: GOOGLE_MAP_ID,
  disableDefaultUI: true,
  styles: CYBER_NIGHT_MAP_STYLES,
};

const CATEGORY_ACCENT: Record<StoreCategory, string> = {
  Farmácia: 'bg-sky-500',
  Padaria: 'bg-amber-500',
  Mercado: 'bg-emerald-500',
  Moda: 'bg-rose-500',
  'Bares e Restaurantes': 'bg-amber-600',
  Saúde: 'bg-cyan-500',
  Jardinagem: 'bg-lime-500',
  'Pet Shop': 'bg-[#F59E0B]',
};

function CategoryGlyph({ category, className }: { category: StoreCategory; className?: string }) {
  const cls = className ?? 'w-3.5 h-3.5 shrink-0';
  switch (category) {
    case 'Farmácia':
      return <Pill className={cls} />;
    case 'Padaria':
      return <Croissant className={cls} />;
    case 'Mercado':
      return <ShoppingBasket className={cls} />;
    case 'Moda':
      return <Shirt className={cls} />;
    case 'Bares e Restaurantes':
      return <Utensils className={cls} />;
    case 'Saúde':
      return <Stethoscope className={cls} />;
    case 'Jardinagem':
      return <Sprout className={cls} />;
    case 'Pet Shop':
      return <PawPrint className={cls} />;
  }
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) {
    return `rgba(59, 130, 246, ${alpha})`;
  }
  let clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getStoreInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-Z0-9]+$/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || name.slice(0, 2).toUpperCase();
}

function summarizeAddress(rawAddress: string): string {
  if (!rawAddress) return '';
  return rawAddress
    .replace(/\bCEP\s*:?\s*\d{5}-?\d{3}\b/gi, '')
    .replace(/\b\d{5}-\d{3}\b/g, '')
    .replace(/,?\s*Brasil\s*$/i, '')
    .replace(/[-–,]\s*(MG|SP|RJ|ES|BA|PR|SC|RS|GO|MT|MS|DF)\s*$/i, '')
    .replace(/,\s*[^,]*(Astolfo Dutra|Dona Euz[ée]bia|Cataguases|Leopoldina|Ub[áa])\s*$/i, '')
    .replace(/\s*[,–-]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const PIN_STYLE_CLASS: Record<PinStyleVariant, string> = {
  simples: 'rv-pin-simples',
  moderno: 'rv-pin-moderno',
  neon: 'rv-pin-neon',
  futurista: 'rv-pin-futurista',
  editorial: 'rv-pin-editorial',
  retro: 'rv-pin-retro',
  'wood-emblem': 'rv-pin-wood-emblem',
};

const PIN_FONT_CLASS: Record<PinFontFamily, string> = {
  sans: 'font-sans',
  display: 'font-display',
  mono: 'font-mono',
  serif: 'font-serif',
};

interface CameraStateSnapshot {
  center: { lat: number; lng: number };
  zoom: number;
  tilt: number;
  heading: number;
}

function resolveCityCenter(city: CityConfig): { lat: number; lng: number; zoom: number } {
  if (city.slug === 'astolfo-dutra-mg') {
    return {
      lat: mapOptions.center.lat,
      lng: mapOptions.center.lng,
      zoom: mapOptions.zoom,
    };
  }
  const lat = Number.isFinite(city.latitude) ? city.latitude : mapOptions.center.lat;
  const lng = Number.isFinite(city.longitude) ? city.longitude : mapOptions.center.lng;
  const rawZoom = Number.isFinite(city.zoom) ? Math.max(city.zoom + 1, DEFAULT_VECTOR_ZOOM) : DEFAULT_VECTOR_ZOOM;
  const zoom = Math.min(19, Math.max(15.5, rawZoom));
  return { lat, lng, zoom };
}

function WeatherConditionIcon({
  weather,
}: {
  weather: CityWeatherSnapshot;
}) {
  if (weather.isRaining && weather.conditionKind === 'storm') {
    return <CloudLightning className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />;
  }
  if (weather.isRaining && weather.conditionKind === 'rain') {
    return <CloudRain className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-sky-400 shrink-0" />;
  }
  if (weather.conditionKind === 'cloudy' || weather.conditionKind === 'partly-cloudy') {
    return (
      <Cloud
        className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0 ${
          weather.isDay ? 'text-sky-200' : 'text-indigo-200'
        }`}
      />
    );
  }
  return weather.isDay ? (
    <Sun className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
  ) : (
    <Moon className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-indigo-300 shrink-0" />
  );
}

interface StoreLetreiroMarkerProps {
  store: StoreItem;
  isSelected: boolean;
  isPopoverOpen: boolean;
  isAuthorized: boolean;
  isDimmed: boolean;
  isDutyToday: boolean;
  onSelect: () => void;
  onClose: () => void;
  onEnterStore: (store: StoreItem) => void;
}

const CAMPAIGN_MAP_TAG_CLASS: Record<string, string> = {
  'ANÚNCIO MASTER': 'bg-amber-400 text-slate-950 border-amber-200/80',
  'ENCARTE ATIVO': 'bg-cyan-400 text-slate-950 border-cyan-200/80',
  'PROMOÇÃO': 'bg-orange-500 text-white border-orange-300/70',
  'QUEIMA DE ESTOQUE': 'bg-rose-600 text-white border-rose-300/70',
  'COLEÇÃO NOVA': 'bg-violet-600 text-white border-violet-300/70',
  'HOJE NA BRASA': 'bg-amber-500 text-slate-950 border-amber-200/80',
};

/**
 * Letreiro personalizado pela marca (Fachada Digital):
 * - Básico: letreiro escuro padrão com ícone da categoria + nome.
 * - Destaque / Master: mini-logo à esquerda + fundo escuro translúcido + borda/brilho neon na brandColor.
 * - campaignTag ativo exibe etiqueta pequena e legível acima do letreiro.
 */
function StoreLetreiroMarker({
  store,
  isSelected,
  isPopoverOpen,
  isAuthorized,
  isDimmed,
  isDutyToday,
  onSelect,
  onClose,
  onEnterStore,
}: StoreLetreiroMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isUnregisteredDuty = isUnregisteredDutyPharmacy(store);
  // Farmácia escalada no plantão de hoje permanece aberta 24h (inclusive de madrugada)
  const isOpen = isDutyToday ? true : isStoreOpenNow(store);
  const hasWhatsApp = !isUnregisteredDuty && hasDirectWhatsApp(store);
  const whatsappUrl = buildWhatsAppLink(store);
  const shortAddress = summarizeAddress(store.address);
  const pinFont: PinFontFamily = store.pin_fonte ?? 'sans';
  const isHighlighted = isSelected || isPopoverOpen;
  const plan = store.plan ?? store.planTier ?? 'basico';
  const isBrandTier = !isUnregisteredDuty && (plan === 'destaque' || plan === 'master');
  const isMaster = !isUnregisteredDuty && plan === 'master';
  const brandColor = isDutyToday
    ? '#F43F5E'
    : (store.brandColor ?? store.pin_cor_borda ?? '#3B82F6');
  const campaignTag =
    store.campaignTag !== undefined
      ? store.campaignTag
      : store.campaignLabel
        ? store.campaignLabel.toUpperCase()
        : null;
  const campaignTagStyle =
    (campaignTag && CAMPAIGN_MAP_TAG_CLASS[campaignTag]) ||
    (store.campaignType && CAMPAIGN_MAP_TAG_CLASS[store.campaignType]) ||
    'bg-amber-400 text-slate-950 border-amber-200/80';

  const cardStyle: CSSProperties = isDutyToday
    ? {
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: '#FB7185',
        borderWidth: '2px',
        borderStyle: 'solid',
        boxShadow: '0 0 18px rgba(244, 63, 94, 0.58), 0 6px 14px rgba(2, 6, 23, 0.65)',
        color: '#FFFFFF',
      }
    : isBrandTier
      ? {
          backgroundColor: 'rgba(11, 17, 32, 0.9)',
          borderColor: brandColor,
          borderWidth: isMaster ? '2px' : '1.5px',
          borderStyle: 'solid',
          boxShadow: isMaster
            ? `0 0 18px ${hexToRgba(brandColor, 0.62)}, 0 6px 14px rgba(2, 6, 23, 0.65)`
            : `0 0 11px ${hexToRgba(brandColor, 0.42)}, 0 4px 12px rgba(2, 6, 23, 0.55)`,
          color: '#FFFFFF',
        }
      : {
          backgroundColor: 'rgba(15, 23, 42, 0.92)',
          borderColor: 'rgba(255, 255, 255, 0.2)',
          borderWidth: '1px',
          borderStyle: 'solid',
          boxShadow: '0 4px 12px rgba(2, 6, 23, 0.5)',
          color: '#F8FAFC',
        };

  const pointerStyle: CSSProperties = {
    backgroundColor: isBrandTier || isDutyToday ? 'rgba(11, 17, 32, 0.94)' : 'rgba(15, 23, 42, 0.94)',
    borderRight: `${isMaster || isDutyToday ? '2px' : '1.5px'} solid ${
      isDutyToday ? '#FB7185' : isBrandTier ? brandColor : 'rgba(255, 255, 255, 0.22)'
    }`,
    borderBottom: `${isMaster || isDutyToday ? '2px' : '1.5px'} solid ${
      isDutyToday ? '#FB7185' : isBrandTier ? brandColor : 'rgba(255, 255, 255, 0.22)'
    }`,
  };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: store.lat, lng: store.lng }}
        zIndex={
          isPopoverOpen
            ? 600
            : isSelected
              ? 500
              : isDutyToday
                ? 420
                : isDimmed
                  ? 60
                  : isMaster && isOpen
                    ? 340
                    : isBrandTier && isOpen
                      ? 270
                      : isOpen
                        ? 200
                        : 110
        }
        title={`${store.name} · ${isDutyToday ? 'PLANTÃO HOJE · 24h' : isOpen ? 'Aberto agora' : 'Fechado'}`}
        onClick={onSelect}
      >
        <div
          className={[
            'rv-letreiro-wrapper relative flex flex-col items-center cursor-pointer select-none transition-opacity duration-200',
            isOpen ? 'is-open' : 'is-closed',
            isHighlighted ? 'is-selected' : '',
            (isBrandTier || isDutyToday) && !isDimmed ? 'is-subscriber' : '',
            isDimmed && !isDutyToday ? 'opacity-30 grayscale-[55%] scale-95' : 'opacity-100',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {isDutyToday ? (
            <span className="mb-0.5 inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-rose-500 text-white border border-rose-200/80 text-[8px] font-extrabold uppercase tracking-wider shadow-md leading-tight whitespace-nowrap">
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
              <span>PLANTÃO HOJE</span>
            </span>
          ) : (
            campaignTag &&
            !isDimmed && (
              <span
                className={[
                  'mb-0.5 px-1.5 py-[1px] rounded text-[8px] font-extrabold uppercase tracking-wider border shadow-sm leading-tight whitespace-nowrap',
                  campaignTagStyle,
                ].join(' ')}
              >
                {campaignTag}
              </span>
            )
          )}

          <div
            style={cardStyle}
            className="relative flex items-center gap-1.5 px-2 py-1 rounded-[10px] backdrop-blur-sm overflow-hidden transition-transform duration-150"
          >
            {isBrandTier ? (
              store.logoUrl?.trim() ? (
                <img
                  src={store.logoUrl.trim()}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-md object-cover shrink-0 border border-white/25 bg-slate-900"
                />
              ) : (
                <span
                  style={{
                    backgroundColor: hexToRgba(brandColor, 0.28),
                    borderColor: hexToRgba(brandColor, 0.75),
                    color: '#FFFFFF',
                  }}
                  className="w-5 h-5 rounded-md border flex items-center justify-center text-[8.5px] font-extrabold tracking-tight shrink-0"
                >
                  {getStoreInitials(store.name)}
                </span>
              )
            ) : (
              <span className="w-4 h-4 rounded flex items-center justify-center text-slate-200 bg-white/10 shrink-0">
                <CategoryGlyph category={store.category} className="w-2.5 h-2.5" />
              </span>
            )}

            <span
              className={[
                'text-[10.5px] sm:text-[11px] font-bold tracking-tight truncate max-w-[132px] sm:max-w-[148px] leading-tight text-white',
                PIN_FONT_CLASS[pinFont],
              ].join(' ')}
            >
              {store.name}
            </span>

            {isOpen ? (
              <span
                className="relative flex h-2 w-2 shrink-0"
                title="Aberto agora"
                aria-label="Aberto agora"
              >
                {isHighlighted && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                )}
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]" />
              </span>
            ) : (
              <span
                className="inline-flex rounded-full h-2 w-2 shrink-0 bg-red-500"
                title="Fechado"
                aria-label="Fechado"
              />
            )}
          </div>

          <div style={pointerStyle} className="w-2 h-2 rotate-45 -mt-1" />
        </div>
      </AdvancedMarker>

      {isPopoverOpen && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onClose}
          headerDisabled={true}
          maxWidth={280}
        >
          <div className="relative w-[248px] sm:w-[268px] flex flex-col bg-[#0F172A] text-slate-100">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label={`Fechar detalhes de ${store.name}`}
              className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 shrink-0" />
            </button>

            {/* Conteúdo essencial compacto (sem e-mail, CEP ou excesso de detalhes) */}
            <div className="px-3 pt-3 pb-2.5 flex-1 min-h-0">
              <div className="flex items-center gap-2 pr-9 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-semibold truncate">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_ACCENT[store.category] ?? 'bg-cyan-400'}`}
                  />
                  <span className="truncate">{store.category}</span>
                </span>
                <span
                  className={
                    isOpen
                      ? 'inline-flex items-center gap-1 font-semibold text-emerald-400 whitespace-nowrap shrink-0'
                      : 'inline-flex items-center gap-1 font-semibold text-red-400 whitespace-nowrap shrink-0'
                  }
                >
                  <span
                    className={
                      isOpen
                        ? 'w-1.5 h-1.5 rounded-full bg-emerald-400'
                        : 'w-1.5 h-1.5 rounded-full bg-red-500'
                    }
                  />
                  {isDutyToday ? 'Plantão 24h' : isOpen ? 'Aberto' : 'Fechado'}
                </span>
              </div>

              {isDutyToday && (
                <div className="mt-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500 text-white text-[10px] font-extrabold tracking-wide uppercase shadow-sm">
                    <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                    <span>PLANTÃO HOJE</span>
                  </span>
                </div>
              )}

              <h3 className="mt-1 text-sm font-bold text-white leading-tight pr-8 line-clamp-2">
                {store.name}
              </h3>

              {shortAddress && (
                <p className="mt-1.5 text-[11px] text-slate-300 flex items-center gap-1.5 leading-snug">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">{shortAddress}</span>
                </p>
              )}

              <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1.5 leading-snug">
                <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">
                  {isDutyToday ? 'Aberto 24h · Escala oficial de plantão' : store.hoursText}
                </span>
              </p>
            </div>

            {/* Botões de ação apenas para drogarias/lojas cadastradas (não exibe telefone/WhatsApp/vitrine para não cadastradas) */}
            {!isUnregisteredDuty && (
              <div className="shrink-0 px-3 py-2.5 bg-[#0B1220] border-t border-white/10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEnterStore(store)}
                  className={[
                    'flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl text-xs font-bold tracking-wide inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer',
                    isAuthorized
                      ? 'bg-[#1D4ED8] hover:bg-blue-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-300',
                  ].join(' ')}
                >
                  {isAuthorized ? (
                    <>
                      <span>ENTRAR</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Ativar Vitrine</span>
                    </>
                  )}
                </button>

                {isAuthorized && hasWhatsApp && whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface MapCanvasControllerProps {
  city: CityConfig;
  stores: StoreItem[];
  selectedStoreId: string | null;
  userCoords: [number, number] | null;
  locateSeq: number;
  eventFocus?: MapEventFocusTarget | null;
  onResolveEventPin?: (pin: { lat: number; lng: number; label: string } | null) => void;
  is3DEnabled: boolean;
  onSyncZoom: (zoom: number) => void;
  onSyncCameraSnapshot: (snapshot: CameraStateSnapshot) => void;
  onSyncRenderingType: (type: google.maps.RenderingType | string) => void;
}

function MapCanvasController({
  city,
  stores,
  selectedStoreId,
  userCoords,
  locateSeq,
  eventFocus,
  onResolveEventPin,
  is3DEnabled,
  onSyncZoom,
  onSyncCameraSnapshot,
  onSyncRenderingType,
}: MapCanvasControllerProps) {
  const map = useMap(MAP_INSTANCE_ID);
  const geocodingLib = useMapsLibrary('geocoding');
  const prevCitySlugRef = useRef<string>(city.slug);
  const prevLocateSeqRef = useRef<number>(locateSeq);
  const prevSelectedIdRef = useRef<string | null>(selectedStoreId);
  const prevEventFocusSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!map) return;
    const z = map.getZoom();
    if (typeof z === 'number') {
      onSyncZoom(z);
    }

    const inspectRenderingType = () => {
      const rt = map.getRenderingType?.();
      if (rt) {
        onSyncRenderingType(rt);
      }
    };

    inspectRenderingType();
    const listener = map.addListener('renderingtype_changed', inspectRenderingType);
    const tilesListener = map.addListener('tilesloaded', inspectRenderingType);
    const timer = window.setTimeout(inspectRenderingType, 2500);

    return () => {
      listener.remove();
      tilesListener.remove();
      window.clearTimeout(timer);
    };
  }, [map, onSyncZoom, onSyncRenderingType]);

  useEffect(() => {
    if (!map) return;
    if (prevCitySlugRef.current === city.slug) return;
    prevCitySlugRef.current = city.slug;

    const { lat, lng, zoom } = resolveCityCenter(city);
    const nextTilt = is3DEnabled ? DEFAULT_VECTOR_TILT : 0;

    map.moveCamera({
      center: { lat, lng },
      zoom,
      tilt: nextTilt,
      heading: DEFAULT_VECTOR_HEADING,
    });
    onSyncZoom(zoom);
    onSyncCameraSnapshot({
      center: { lat, lng },
      zoom,
      tilt: nextTilt,
      heading: DEFAULT_VECTOR_HEADING,
    });
  }, [city, map, is3DEnabled, onSyncZoom, onSyncCameraSnapshot]);

  useEffect(() => {
    if (!map || !selectedStoreId) {
      prevSelectedIdRef.current = selectedStoreId;
      return;
    }
    if (prevSelectedIdRef.current === selectedStoreId) return;
    prevSelectedIdRef.current = selectedStoreId;

    const target = stores.find((s) => s.id === selectedStoreId);
    if (!target) return;

    const currentZoom = map.getZoom() ?? DEFAULT_VECTOR_ZOOM;
    const nextZoom = Math.max(currentZoom, 17);
    const nextTilt = is3DEnabled ? DEFAULT_VECTOR_TILT : 0;

    map.moveCamera({
      center: { lat: target.lat, lng: target.lng },
      zoom: nextZoom,
      tilt: nextTilt,
    });
  }, [map, selectedStoreId, stores, is3DEnabled]);

  useEffect(() => {
    if (!map || !userCoords || locateSeq === 0) return;
    if (prevLocateSeqRef.current === locateSeq) return;
    prevLocateSeqRef.current = locateSeq;

    const nextTilt = is3DEnabled ? DEFAULT_VECTOR_TILT : 0;
    map.moveCamera({
      center: { lat: userCoords[0], lng: userCoords[1] },
      zoom: 17,
      tilt: nextTilt,
    });
  }, [map, locateSeq, userCoords, is3DEnabled]);

  useEffect(() => {
    if (!map || !eventFocus || eventFocus.seq === 0) return;
    if (prevEventFocusSeqRef.current === eventFocus.seq) return;

    const panToEvent = (lat: number, lng: number) => {
      const nextTilt = is3DEnabled ? DEFAULT_VECTOR_TILT : 0;
      map.moveCamera({
        center: { lat, lng },
        zoom: 17.5,
        tilt: nextTilt,
      });
      onResolveEventPin?.({ lat, lng, label: eventFocus.label });
    };

    if (
      typeof eventFocus.lat === 'number' &&
      Number.isFinite(eventFocus.lat) &&
      typeof eventFocus.lng === 'number' &&
      Number.isFinite(eventFocus.lng)
    ) {
      prevEventFocusSeqRef.current = eventFocus.seq;
      panToEvent(eventFocus.lat, eventFocus.lng);
      return;
    }

    const queryAddress = eventFocus.address?.trim();
    if (!queryAddress) {
      prevEventFocusSeqRef.current = eventFocus.seq;
      const fallback = resolveCityCenter(city);
      panToEvent(fallback.lat, fallback.lng);
      return;
    }

    if (!geocodingLib) return;
    prevEventFocusSeqRef.current = eventFocus.seq;

    let cancelled = false;
    try {
      const geocoder = new geocodingLib.Geocoder();
      geocoder.geocode(
        { address: `${queryAddress}, ${city.nome} - ${city.uf}, Brasil` },
        (results, status) => {
          if (cancelled) return;
          const loc = results?.[0]?.geometry?.location;
          if (status === 'OK' && loc) {
            panToEvent(loc.lat(), loc.lng());
          } else {
            const fallback = resolveCityCenter(city);
            panToEvent(fallback.lat, fallback.lng);
          }
        }
      );
    } catch {
      const fallback = resolveCityCenter(city);
      panToEvent(fallback.lat, fallback.lng);
    }

    return () => {
      cancelled = true;
    };
  }, [map, eventFocus, geocodingLib, city, is3DEnabled, onResolveEventPin]);

  return null;
}

function ReverseGeocoderSync({
  userCoords,
  onResolvedLocation,
}: {
  userCoords: [number, number] | null;
  onResolvedLocation?: (info: { neighborhood: string | null; cityName?: string | null }) => void;
}) {
  const geocodingLib = useMapsLibrary('geocoding');
  const lastCoordsRef = useRef<string>('');

  useEffect(() => {
    if (!geocodingLib || !userCoords || !onResolvedLocation) return;
    const key = `${userCoords[0].toFixed(4)},${userCoords[1].toFixed(4)}`;
    if (lastCoordsRef.current === key) return;
    lastCoordsRef.current = key;

    let cancelled = false;
    try {
      const geocoder = new geocodingLib.Geocoder();
      geocoder.geocode(
        { location: { lat: userCoords[0], lng: userCoords[1] } },
        (results, status) => {
          if (cancelled) return;
          if (status !== 'OK' || !results || results.length === 0) {
            onResolvedLocation({ neighborhood: null, cityName: null });
            return;
          }

          let neighborhood: string | null = null;
          let cityName: string | null = null;

          for (const result of results) {
            if (!neighborhood) {
              const neighComp = result.address_components?.find(
                (c) =>
                  c.types.includes('sublocality_level_1') ||
                  c.types.includes('sublocality') ||
                  c.types.includes('neighborhood') ||
                  c.types.includes('sublocality_level_2')
              );
              if (neighComp?.long_name) {
                const cleaned = neighComp.long_name.replace(/^bairro\s+/i, '').trim();
                if (cleaned) neighborhood = cleaned;
              }
            }

            if (!cityName) {
              const cityComp = result.address_components?.find(
                (c) =>
                  c.types.includes('administrative_area_level_2') ||
                  c.types.includes('locality')
              );
              if (cityComp?.long_name) {
                cityName = cityComp.long_name;
              }
            }

            if (neighborhood && cityName) break;
          }

          onResolvedLocation({ neighborhood, cityName });
        }
      );
    } catch {
      // Fallback silencioso para "Centro" na pílula caso a Geocoding API falhe
      if (!cancelled) {
        onResolvedLocation({ neighborhood: null, cityName: null });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [geocodingLib, userCoords, onResolvedLocation]);

  return null;
}

interface MapHudControlsProps {
  city: CityConfig;
  weather: CityWeatherSnapshot;
  effectiveIsDay: boolean;
  themeMode: ThemeMode;
  onCycleTheme?: () => void;
  geoStatus: 'idle' | 'locating' | 'ready' | 'denied';
  is3DEnabled: boolean;
  onToggle3D: (next3D: boolean) => void;
  onRequestLocation: (userInitiated: boolean) => void;
  onSelectCityFromMarker: (cityItem: CityConfig) => void;
  cities: CityConfig[];
  currentZoom: number;
  runtimeMapError: string | null;
  renderingType: string | null;
  onDismissDiagnostic: () => void;
  diagnosticDismissed: boolean;
}

function MapHudControls({
  city,
  weather,
  effectiveIsDay,
  themeMode,
  onCycleTheme,
  geoStatus,
  is3DEnabled,
  onToggle3D,
  onRequestLocation,
  runtimeMapError,
  renderingType,
  onDismissDiagnostic,
  diagnosticDismissed,
}: MapHudControlsProps) {
  const map = useMap(MAP_INSTANCE_ID);
  const apiStatus = useApiLoadingStatus();
  const isDark = !effectiveIsDay;
  const themeTooltip =
    themeMode === 'auto'
      ? `Tema automático pelo pôr do sol (${effectiveIsDay ? 'Dia' : 'Noite'}${
          weather.sunriseLabel && weather.sunsetLabel
            ? ` · Nascer ${weather.sunriseLabel} / Pôr ${weather.sunsetLabel}`
            : ''
        }). Clique para alternar.`
      : themeMode === 'day'
        ? 'Modo Dia manual ativo. Clique para mudar para Noite.'
        : 'Modo Noite manual ativo. Clique para voltar ao Automático.';

  function handleCenterCity() {
    if (!map) return;
    const { lat, lng, zoom } = resolveCityCenter(city);
    map.moveCamera({
      center: { lat, lng },
      zoom,
      tilt: is3DEnabled ? DEFAULT_VECTOR_TILT : 0,
      heading: DEFAULT_VECTOR_HEADING,
    });
  }

  function handleToggleTilt() {
    const next3D = !is3DEnabled;
    onToggle3D(next3D);
    if (!map) return;
    const currentZoom = map.getZoom() ?? DEFAULT_VECTOR_ZOOM;
    map.moveCamera({
      tilt: next3D ? DEFAULT_VECTOR_TILT : 0,
      zoom: next3D ? Math.max(currentZoom, 15.5) : currentZoom,
    });
  }

  function handleRotate(deltaDeg: number) {
    if (!map) return;
    const currentHeading = map.getHeading() ?? DEFAULT_VECTOR_HEADING;
    const nextHeading = ((currentHeading + deltaDeg) % 360 + 360) % 360;
    map.moveCamera({ heading: nextHeading });
  }

  function handleZoomStep(delta: number) {
    if (!map) return;
    const current = map.getZoom() ?? DEFAULT_VECTOR_ZOOM;
    const next = Math.min(20, Math.max(10, current + delta));
    map.setZoom(next);
  }

  const hasApiError =
    apiStatus === APILoadingStatus.AUTH_FAILURE ||
    apiStatus === APILoadingStatus.FAILED ||
    Boolean(runtimeMapError);

  const isFallbackDefaultStyle =
    !hasApiError &&
    renderingType !== null &&
    renderingType !== RenderingType.VECTOR;

  return (
    <>
      {/* Faixa única compacta no topo que cabe inteira no celular sem cortar perto de + e - */}
      <div className="absolute top-2 left-2 right-12 sm:top-2.5 sm:left-2.5 sm:right-14 z-[500] flex items-center flex-wrap gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={() => onRequestLocation(true)}
          className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tighter sm:tracking-tight text-slate-100 hover:bg-slate-900 inline-flex items-center gap-0.5 sm:gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LocateFixed className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
          <span className="sm:hidden">
            {geoStatus === 'locating' ? 'Buscando...' : 'Localização'}
          </span>
          <span className="hidden sm:inline">
            {geoStatus === 'locating' ? 'Localizando...' : 'Minha localização'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCenterCity}
          aria-label={`Centralizar mapa em ${formatCityHeader(city)}`}
          className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tighter sm:tracking-tight text-slate-100 hover:bg-slate-900 inline-flex items-center gap-0.5 sm:gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Compass className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
          <span>Centralizar</span>
        </button>

        <button
          type="button"
          onClick={handleToggleTilt}
          aria-pressed={is3DEnabled}
          aria-label={is3DEnabled ? 'Alternar para visão 2D reta' : 'Alternar para visão 3D inclinada'}
          className={[
            'h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg backdrop-blur-md border shadow-md text-[9.5px] sm:text-[11px] font-bold tracking-tighter sm:tracking-tight inline-flex items-center gap-0.5 sm:gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
            is3DEnabled
              ? 'bg-[#1D4ED8]/95 border-blue-400/50 text-white hover:bg-blue-600'
              : 'bg-slate-950/90 border-white/15 text-slate-200 hover:bg-slate-900',
          ].join(' ')}
        >
          <span>{is3DEnabled ? '3D Inclinado' : '2D Plano'}</span>
        </button>

        {onCycleTheme && (
          <button
            type="button"
            onClick={onCycleTheme}
            title={themeTooltip}
            aria-label={themeTooltip}
            className="relative h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 backdrop-blur-md border border-cyan-400/35 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tight text-slate-100 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {effectiveIsDay ? (
              <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
            ) : (
              <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {themeMode === 'auto' ? 'Auto' : effectiveIsDay ? 'Dia' : 'Noite'}
            </span>
            {themeMode === 'auto' && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0"
              />
            )}
          </button>
        )}

        <div
          className="h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/88 backdrop-blur-md border border-[#ff8f00]/35 shadow-[0_0_10px_rgba(255,143,0,0.2)] text-[9.5px] sm:text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap shrink-0"
          title={`${weather.conditionLabel} às ${weather.localTimeLabel} · ${isDark ? 'Modo Noturno' : 'Modo Diurno'}`}
        >
          <WeatherConditionIcon weather={weather} />
          <span className="font-mono font-semibold tabular-nums">
            {weather.temperatureC !== null ? `${weather.temperatureC}°C` : weather.localTimeLabel}
          </span>
          <span className="hidden md:inline text-slate-300">
            · {weather.conditionLabel}
          </span>
        </div>
      </div>

      {/* Diagnóstico discreto abaixo da faixa superior quando o Map ID cai no estilo padrão/raster */}
      {isFallbackDefaultStyle && !diagnosticDismissed && (
        <div className="absolute top-11 sm:top-12 left-2 right-11 sm:left-2.5 sm:right-auto sm:max-w-lg z-[515] rounded-lg bg-slate-950/92 border border-amber-400/45 px-2.5 py-1.5 text-[11px] text-amber-200 shadow-lg backdrop-blur-md flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="leading-snug">
            Diagnóstico: Map ID <code className="font-mono text-amber-300">{GOOGLE_MAP_ID}</code> em estilo padrão ({renderingType}). Veja o console.
          </span>
          <button
            type="button"
            onClick={onDismissDiagnostic}
            aria-label="Fechar diagnóstico do Map ID"
            className="text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0 ml-auto"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Controles verticais direitos compactos: Zoom e Rotação 3D */}
      <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-[500] flex flex-col gap-1">
        <div className="flex flex-col rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={() => handleZoomStep(0.75)}
            aria-label="Aproximar mapa"
            title="Aproximar"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer border-b border-white/10"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomStep(-0.75)}
            aria-label="Afastar mapa"
            title="Afastar"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-col rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={() => handleRotate(-30)}
            aria-label="Girar mapa para a esquerda"
            title="Girar à esquerda"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer border-b border-white/10"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleRotate(30)}
            aria-label="Girar mapa para a direita"
            title="Girar à direita"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Erro de carregamento/autenticação da Maps JavaScript API */}
      {hasApiError && (
        <div className="absolute inset-x-3 top-20 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-lg z-[520] rounded-2xl bg-slate-950/95 border border-amber-400/40 p-4 text-slate-100 shadow-2xl backdrop-blur-md flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-white">
              Não foi possível carregar o mapa vetorial 3D do Google Maps.
            </p>
            <p className="mt-1 text-slate-300">
              {runtimeMapError ??
                'Ative a Maps JavaScript API (e mantenha a Geocoding API ativa) no projeto da chave VITE_GOOGLE_MAPS_API_KEY, verifique o faturamento, as restrições da chave e o Map ID 1a15618ebd7d3fc78e6801ff no Google Cloud Console.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}

export function AstolfoMap({
  city,
  cities,
  stores,
  activeFilterIds,
  storeAuthMap,
  selectedStoreId,
  userCoords,
  locateSeq,
  geoStatus,
  geoNotice,
  onDismissGeoNotice,
  onRequestLocation,
  onSelectCity,
  onSelectStore,
  onEnterStore,
  onPopoverOpenChange,
  onResolvedLocation,
  dutyStoreId = null,
  isDayOverride = null,
  themeMode = 'auto',
  onCycleTheme,
  onWeatherChange,
  implantationOverlay,
  eventFocus = null,
  eventsOverlay,
}: AstolfoMapProps) {
  const initialCenter = resolveCityCenter(city);
  const cameraRef = useRef<CameraStateSnapshot>({
    center: { lat: initialCenter.lat, lng: initialCenter.lng },
    zoom: initialCenter.zoom,
    tilt: DEFAULT_VECTOR_TILT,
    heading: DEFAULT_VECTOR_HEADING,
  });

  const [currentZoom, setCurrentZoom] = useState<number>(initialCenter.zoom);
  const [is3DEnabled, setIs3DEnabled] = useState<boolean>(true);
  const [selectedStore, setSelectedStore] = useState<StoreItem | null>(null);
  const [resolvedEventPin, setResolvedEventPin] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [runtimeMapError, setRuntimeMapError] = useState<string | null>(null);
  const [renderingType, setRenderingType] = useState<string | null>(null);
  const [diagnosticDismissed, setDiagnosticDismissed] = useState<boolean>(false);
  const [weather, setWeather] = useState<CityWeatherSnapshot>(() =>
    buildClockFallbackWeather(city.slug)
  );

  // Captura falhas de ativação/autenticação da Maps JavaScript API (ex.: ApiNotActivatedMapError, RefererNotAllowedMapError)
  useEffect(() => {
    const win = window as Window & { gm_authFailure?: () => void };
    const prevHandler = win.gm_authFailure;
    win.gm_authFailure = () => {
      const originPattern = `${window.location.origin}/*`;
      setRuntimeMapError(
        `Acesso bloqueado pelo Google Maps para este endereço. No Google Cloud Console, adicione ${originPattern} nas restrições de Sites (HTTP referrers) da chave VITE_GOOGLE_MAPS_API_KEY e mantenha a Maps JavaScript API e a Geocoding API ativadas.`
      );
      if (typeof prevHandler === 'function') {
        prevHandler();
      }
    };
    return () => {
      win.gm_authFailure = prevHandler;
    };
  }, []);

  // Limpa imediatamente o clima anterior ao trocar de cidade e sincroniza com Open-Meteo (a cada 15 min)
  useEffect(() => {
    const initial = buildClockFallbackWeather(city.slug);
    setWeather(initial);
    onWeatherChange?.(initial);
    const controller = new AbortController();
    let mounted = true;

    const refreshWeather = () => {
      fetchCityWeather(city, controller.signal).then((snapshot) => {
        if (mounted && snapshot.citySlug === city.slug) {
          setWeather(snapshot);
          onWeatherChange?.(snapshot);
        }
      });
    };

    refreshWeather();
    const intervalId = window.setInterval(refreshWeather, 15 * 60 * 1000);

    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [city, onWeatherChange]);

  // Limpa selectedStore e pino temporário de evento ao trocar de cidade
  useEffect(() => {
    setResolvedEventPin(null);
  }, [city.slug]);

  useEffect(() => {
    if (selectedStore && !stores.some((s) => s.id === selectedStore.id)) {
      setSelectedStore(null);
    }
  }, [stores, selectedStore]);

  useEffect(() => {
    onPopoverOpenChange?.(Boolean(selectedStore));
  }, [selectedStore, onPopoverOpenChange]);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    const { center, zoom, tilt, heading } = ev.detail;
    cameraRef.current = { center, zoom, tilt, heading };
    setCurrentZoom(zoom);
  }, []);

  const handleSyncCameraSnapshot = useCallback((snapshot: CameraStateSnapshot) => {
    cameraRef.current = snapshot;
  }, []);

  const handleSelectCityFromMarker = useCallback(
    (cityItem: CityConfig) => {
      const next = resolveCityCenter(cityItem);
      cameraRef.current = {
        center: { lat: next.lat, lng: next.lng },
        zoom: next.zoom,
        tilt: is3DEnabled ? DEFAULT_VECTOR_TILT : 0,
        heading: DEFAULT_VECTOR_HEADING,
      };
      setSelectedStore(null);
      onSelectCity(cityItem.slug);
    },
    [is3DEnabled, onSelectCity]
  );

  // Alterna automaticamente LIGHT / DARK pelo nascer/pôr do sol (Open-Meteo) ou controle manual Sol/Lua
  const effectiveIsDay = isDayOverride !== null ? isDayOverride : weather.isDay;
  const mapColorScheme = effectiveIsDay ? ColorScheme.LIGHT : ColorScheme.DARK;
  const isRegionalView = currentZoom < REGIONAL_ZOOM_THRESHOLD;
  // Lojas com deliveryMode === 'delivery_only' não exibem pino de endereço residencial no mapa
  const visibleStores = useMemo(
    () => stores.filter((s) => s.deliveryMode !== 'delivery_only'),
    [stores]
  );

  useEffect(() => {
    if (isRegionalView && selectedStore) {
      setSelectedStore(null);
    }
  }, [isRegionalView, selectedStore]);

  return (
    <div className="w-full min-w-0 max-w-full flex-1 min-h-0 md:flex-none md:shrink-0 flex flex-col bg-[var(--rv-frame-bg,#0B1120)]">
      {/* Área do mapa: preenche o espaço exato restante no celular e mantém altura confortável com rolagem no desktop */}
      <div
        className="rv-cyber-map relative w-full min-w-0 max-w-full flex-1 min-h-0 md:flex-none md:h-[65vh] md:min-h-[420px] overflow-hidden bg-[#0a0e17]"
        style={{ width: '100%' }}
      >
        {GOOGLE_MAPS_API_KEY ? (
          <APIProvider
            apiKey={GOOGLE_MAPS_API_KEY}
            language="pt-BR"
            region="BR"
            version="weekly"
            onError={(error) => {
              setRuntimeMapError(
                error instanceof Error
                  ? error.message
                  : 'Erro ao inicializar a Google Maps JavaScript API.'
              );
            }}
          >
            <div className="absolute inset-0 w-full h-full">
              <GoogleMap
                key={mapColorScheme}
                id={MAP_INSTANCE_ID}
                style={{ width: '100%', height: '100%' }}
                mapId={mapOptions.mapId}
                styles={effectiveIsDay ? undefined : mapOptions.styles}
                renderingType={RenderingType.VECTOR}
                colorScheme={mapColorScheme}
                defaultCenter={cameraRef.current.center}
                defaultZoom={cameraRef.current.zoom}
                defaultTilt={cameraRef.current.tilt}
                defaultHeading={cameraRef.current.heading}
                minZoom={10}
                maxZoom={20}
                gestureHandling="greedy"
                tiltInteractionEnabled={true}
                headingInteractionEnabled={true}
                disableDefaultUI={mapOptions.disableDefaultUI}
                clickableIcons={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onCameraChanged={handleCameraChanged}
                onClick={() => setSelectedStore(null)}
                aria-label={`Mapa 3D vetorial das ruas de ${formatCityHeader(city)}`}
              >
                <MapCanvasController
                  city={city}
                  stores={visibleStores}
                  selectedStoreId={selectedStoreId}
                  userCoords={userCoords}
                  locateSeq={locateSeq}
                  eventFocus={eventFocus}
                  onResolveEventPin={setResolvedEventPin}
                  is3DEnabled={is3DEnabled}
                  onSyncZoom={setCurrentZoom}
                  onSyncCameraSnapshot={handleSyncCameraSnapshot}
                  onSyncRenderingType={setRenderingType}
                />

                <ReverseGeocoderSync
                  userCoords={userCoords}
                  onResolvedLocation={onResolvedLocation}
                />

                {/* Ruas acesas em âmbar/laranja (halo amplo + núcleo #ff7a00) em Astolfo Dutra */}
                {city.slug === 'astolfo-dutra-mg' &&
                  LIT_STREETS_ASTOLFO_DUTRA.flatMap((segment) => [
                    <Polyline
                      key={`${segment.id}-halo`}
                      path={segment.path}
                      strokeColor="#ff9100"
                      strokeOpacity={0.32}
                      strokeWeight={18}
                      geodesic={true}
                      clickable={false}
                      zIndex={2}
                    />,
                    <Polyline
                      key={`${segment.id}-core`}
                      path={segment.path}
                      strokeColor="#ff7a00"
                      strokeOpacity={0.96}
                      strokeWeight={4.5}
                      geodesic={true}
                      clickable={false}
                      zIndex={3}
                    />,
                  ])}

                {/* Visão regional (< 14.5): exibe marcadores de cidade */}
                {isRegionalView
                  ? cities.map((cityItem) => {
                      const isActiveCity = cityItem.slug === city.slug;
                      return (
                        <AdvancedMarker
                          key={cityItem.slug}
                          position={{ lat: cityItem.latitude, lng: cityItem.longitude }}
                          zIndex={isActiveCity ? 400 : 200}
                          title={`${cityItem.nome} - ${cityItem.uf}`}
                          onClick={() => handleSelectCityFromMarker(cityItem)}
                        >
                          <button
                            type="button"
                            className={[
                              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shadow-lg cursor-pointer transition-transform duration-150 hover:scale-105',
                              isActiveCity
                                ? 'bg-[#111827] text-white border-2 border-[#F59E0B] shadow-[0_0_14px_rgba(245,158,11,0.5)]'
                                : 'bg-[#111827]/95 text-slate-100 border-2 border-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.4)]',
                            ].join(' ')}
                          >
                            <span
                              className={
                                isActiveCity
                                  ? 'w-2 h-2 rounded-full bg-[#F59E0B] shrink-0'
                                  : 'w-2 h-2 rounded-full bg-[#06B6D4] shrink-0'
                              }
                            />
                            <span>{`${cityItem.nome} - ${cityItem.uf}`}</span>
                          </button>
                        </AdvancedMarker>
                      );
                    })
                  : visibleStores.map((store) => (
                      <StoreLetreiroMarker
                        key={store.id}
                        store={store}
                        isSelected={store.id === selectedStoreId}
                        isPopoverOpen={selectedStore?.id === store.id}
                        isAuthorized={isStoreVitrineAuthorized(store, storeAuthMap)}
                        isDimmed={
                          activeFilterIds !== null && !activeFilterIds.has(store.id)
                        }
                        isDutyToday={Boolean(dutyStoreId && store.id === dutyStoreId)}
                        onSelect={() => {
                          onSelectStore(store.id);
                          setSelectedStore(store);
                        }}
                        onClose={() => setSelectedStore(null)}
                        onEnterStore={onEnterStore}
                      />
                    ))}

                {/* Pino do evento selecionado via "Ver no mapa" */}
                {resolvedEventPin && (
                  <AdvancedMarker
                    position={{ lat: resolvedEventPin.lat, lng: resolvedEventPin.lng }}
                    zIndex={850}
                    title={resolvedEventPin.label}
                    onClick={() => setResolvedEventPin(null)}
                  >
                    <div className="flex flex-col items-center cursor-pointer select-none">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/95 border-2 border-amber-400 text-white text-[11px] font-extrabold shadow-[0_0_18px_rgba(251,191,36,0.55)] whitespace-nowrap max-w-[200px]">
                        <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">{resolvedEventPin.label}</span>
                      </div>
                      <span className="w-2.5 h-2.5 -mt-1.5 rotate-45 bg-slate-950 border-r-2 border-b-2 border-amber-400" />
                    </div>
                  </AdvancedMarker>
                )}

                {/* Posição atual do usuário */}
                {userCoords && (
                  <AdvancedMarker
                    position={{ lat: userCoords[0], lng: userCoords[1] }}
                    zIndex={900}
                    title="Sua localização atual"
                  >
                    <div className="relative flex items-center justify-center">
                      <span className="absolute w-8 h-8 rounded-full bg-sky-400/30 animate-ping" />
                      <span className="relative w-4 h-4 rounded-full bg-sky-500 border-2 border-white shadow-lg" />
                    </div>
                  </AdvancedMarker>
                )}
              </GoogleMap>
            </div>

            {/* Efeito visual de chuva ativado somente quando weather_code indicar chuva e rain > 0 */}
            {weather.isRaining && (
              <div
                aria-hidden="true"
                className="rv-rain-overlay pointer-events-none absolute inset-0 z-[145]"
              />
            )}

            {/* Vinheta nas bordas sem bloquear toque, arrasto ou clique */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[150]"
              style={{
                background: effectiveIsDay
                  ? 'radial-gradient(circle at 50% 48%, rgba(10, 14, 23, 0) 56%, rgba(10, 14, 23, 0.22) 88%, rgba(10, 14, 23, 0.42) 100%)'
                  : 'radial-gradient(circle at 50% 48%, rgba(10, 14, 23, 0) 46%, rgba(6, 10, 18, 0.56) 80%, rgba(4, 7, 13, 0.86) 100%)',
              }}
            />

            <MapHudControls
              city={city}
              weather={weather}
              effectiveIsDay={effectiveIsDay}
              themeMode={themeMode}
              onCycleTheme={onCycleTheme}
              geoStatus={geoStatus}
              is3DEnabled={is3DEnabled}
              onToggle3D={setIs3DEnabled}
              onRequestLocation={onRequestLocation}
              onSelectCityFromMarker={handleSelectCityFromMarker}
              cities={cities}
              currentZoom={currentZoom}
              runtimeMapError={runtimeMapError}
              renderingType={renderingType}
              onDismissDiagnostic={() => setDiagnosticDismissed(true)}
              diagnosticDismissed={diagnosticDismissed}
            />
          </APIProvider>
        ) : (
          <div className="w-full h-full flex items-center justify-center p-6 bg-gradient-to-br from-[#0F172A] via-[#111827] to-[#0B1120]">
            <div className="max-w-md rounded-2xl bg-slate-950/90 border border-amber-400/35 p-5 text-center shadow-2xl">
              <AlertTriangle className="w-7 h-7 text-amber-400 mx-auto mb-2.5" />
              <h2 className="text-sm font-bold text-white">
                Chave do Google Maps não configurada
              </h2>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                Defina a variável de ambiente{' '}
                <code className="font-mono text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
                para ativar o mapa vetorial 3D de {formatCityDisplay(city)}. Enquanto isso, acesse qualquer estabelecimento nos cartões abaixo.
              </p>
            </div>
          </div>
        )}

        {implantationOverlay}
        {eventsOverlay}

        {/* Aviso discreto de geolocalização */}
        {geoNotice && (
          <div className="absolute top-12 left-2 right-11 sm:left-2.5 sm:max-w-md z-[510] rounded-xl bg-slate-950/95 border border-amber-400/30 text-slate-100 px-3 py-2 text-xs shadow-xl backdrop-blur-md flex items-start gap-2">
            <span className="leading-relaxed flex-1">{geoNotice}</span>
            <button
              type="button"
              onClick={onDismissGeoNotice}
              aria-label="Fechar aviso"
              className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
