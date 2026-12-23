import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  ArrowRight,
  Box,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Compass,
  Instagram,
  Layers,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Phone,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { formatCityHeader, type CityConfig } from '../data/cities';
import { LIT_STREETS_ASTOLFO_DUTRA } from '../data/litStreets';
import { isUnregisteredDutyPharmacy } from '../data/pharmacyDuty2027';
import {
  buildPhoneHref,
  buildWhatsAppLink,
  getStoreInstagramUrl,
  hasDirectWhatsApp,
  isStoreOpenNow,
  isStoreSubscriber,
  normalizePlanTier,
  type PinFontFamily,
  type StoreCategory,
  type StoreItem,
} from '../data/stores';
import { reverseGeocodeCityNominatim } from '../services/ibge';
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

if (typeof window !== 'undefined' && typeof maplibregl.setWorkerUrl === 'function') {
  maplibregl.setWorkerUrl(maplibreWorkerUrl);
}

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
  officialWhatsappNumber?: string;
  implantationOverlay?: ReactNode;
  eventFocus?: MapEventFocusTarget | null;
  eventsOverlay?: ReactNode;
}

const ASTOLFO_DUTRA_LAT = -21.3142;
const ASTOLFO_DUTRA_LNG = -42.8622;
const DEFAULT_ZOOM = 16;
const MIN_ZOOM = 13;
const MAX_ZOOM = 19;

const OPENFREEMAP_DAY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const CARTO_NIGHT_STYLE =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const TILT_3D_PITCH = 50;
const TILT_3D_BEARING = -15;

function buildOsmFallbackStyle(isDark: boolean): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '&copy; OpenStreetMap',
      },
    },
    layers: [
      {
        id: 'osm-tiles',
        type: 'raster',
        source: 'osm',
        paint: isDark
          ? {
              'raster-brightness-max': 0.55,
              'raster-saturation': -0.45,
              'raster-contrast': 0.15,
            }
          : {},
      },
    ],
  };
}

function getAstolfoLocalHour(): number {
  try {
    const parts = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const parsed = Number.parseInt(hourStr, 10);
    return Number.isFinite(parsed) ? parsed % 24 : new Date().getHours();
  } catch {
    return new Date().getHours();
  }
}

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

const CATEGORY_HEX: Record<StoreCategory, string> = {
  Farmácia: '#0EA5E9',
  Padaria: '#F59E0B',
  Mercado: '#10B981',
  Moda: '#F43F5E',
  'Bares e Restaurantes': '#D97706',
  Saúde: '#06B6D4',
  Jardinagem: '#84CC16',
  'Pet Shop': '#F59E0B',
};

const CATEGORY_SHORT_ICON: Record<StoreCategory, string> = {
  Farmácia: '✚',
  Padaria: '🥖',
  Mercado: '🛒',
  Moda: '✦',
  'Bares e Restaurantes': '🍽',
  Saúde: '♥',
  Jardinagem: '🌿',
  'Pet Shop': '🐾',
};

const PIN_FONT_CLASS: Record<PinFontFamily, string> = {
  sans: 'font-sans',
  display: 'font-display',
  mono: 'font-mono',
  serif: 'font-serif',
};

const PLAN_BADGE_LABEL: Record<string, string> = {
  master: 'MASTER',
  destaque: 'DESTAQUE',
  basico: 'BÁSICO',
};

const CAMPAIGN_MAP_TAG_CLASS: Record<string, string> = {
  'ANÚNCIO MASTER': 'bg-amber-400 text-slate-950 border-amber-200/80',
  'ENCARTE ATIVO': 'bg-cyan-400 text-slate-950 border-cyan-200/80',
  PROMOÇÃO: 'bg-orange-500 text-white border-orange-300/70',
  'QUEIMA DE ESTOQUE': 'bg-rose-600 text-white border-rose-300/70',
  'COLEÇÃO NOVA': 'bg-violet-600 text-white border-violet-300/70',
  'HOJE NA BRASA': 'bg-amber-500 text-slate-950 border-amber-200/80',
};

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
  return (
    name
      .split(/\s+/)
      .filter((w) => w.length > 2 || /^[A-Z0-9]+$/.test(w))
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || name.slice(0, 2).toUpperCase()
  );
}

function sanitizeImageUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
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

function resolveCityCenter(city: CityConfig): { lat: number; lng: number; zoom: number } {
  if (city.slug === 'astolfo-dutra-mg') {
    return {
      lat: ASTOLFO_DUTRA_LAT,
      lng: ASTOLFO_DUTRA_LNG,
      zoom: DEFAULT_ZOOM,
    };
  }
  const lat = Number.isFinite(city.latitude) ? city.latitude : ASTOLFO_DUTRA_LAT;
  const lng = Number.isFinite(city.longitude) ? city.longitude : ASTOLFO_DUTRA_LNG;
  const rawZoom = Number.isFinite(city.zoom) ? Math.max(city.zoom, DEFAULT_ZOOM) : DEFAULT_ZOOM;
  const zoom = Math.min(MAX_ZOOM, Math.max(15, rawZoom));
  return { lat, lng, zoom };
}

function WeatherConditionIcon({ weather }: { weather: CityWeatherSnapshot }) {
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

/**
 * Constrói o elemento DOM do letreiro da loja sem innerHTML (seguro contra XSS).
 * Usa anchor: 'bottom' do MapLibre GL JS (sem transform conflitante no elemento raiz).
 */
function buildStoreLetreiroElement(
  store: StoreItem,
  options: {
    isHighlighted: boolean;
    isDimmed: boolean;
    isDutyToday: boolean;
    isDark: boolean;
    onClick: () => void;
  }
): HTMLElement {
  const { isHighlighted, isDimmed, isDutyToday, isDark, onClick } = options;
  const plan = normalizePlanTier(store.plan ?? store.planTier);
  const isUnregisteredDuty = isUnregisteredDutyPharmacy(store);
  const isSubscriber = !isUnregisteredDuty && isStoreSubscriber(store);
  const isOpen = isDutyToday ? true : isStoreOpenNow(store);
  const isBrandTier = isSubscriber && (plan === 'destaque' || plan === 'master');
  const isMaster = isSubscriber && plan === 'master';

  const root = document.createElement('div');
  root.className = 'achou-ml-marker-root';

  // Prioridade visual (z-index) sem bloquear vizinhos
  const zIndex = isHighlighted
    ? 70
    : isDutyToday
      ? 52
      : isDimmed
        ? 2
        : !isSubscriber
          ? 6
          : isMaster && isOpen
            ? 42
            : isBrandTier && isOpen
              ? 32
              : isOpen
                ? 24
                : 14;
  root.style.zIndex = String(zIndex);

  // ESTABELECIMENTO NÃO ASSINANTE: letreiro discreto e esmaecido, exibindo apenas o nome
  if (!isSubscriber) {
    const wrapper = document.createElement('button');
    wrapper.type = 'button';
    wrapper.className = [
      'achou-ml-marker-hit rv-letreiro-free flex flex-col items-center cursor-pointer select-none border-0 bg-transparent p-0',
      isHighlighted ? 'is-selected' : '',
      isDimmed && !isDutyToday ? 'opacity-25' : '',
    ]
      .filter(Boolean)
      .join(' ');
    wrapper.title = `${store.name} · Não assinante`;
    wrapper.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });

    if (isDutyToday) {
      const dutyTag = document.createElement('span');
      dutyTag.className =
        'mb-0.5 inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-rose-500 text-white border border-rose-200/80 text-[8px] font-extrabold uppercase tracking-wider shadow-md leading-tight whitespace-nowrap';
      const dot = document.createElement('span');
      dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse';
      const label = document.createElement('span');
      label.textContent = 'PLANTÃO HOJE';
      dutyTag.append(dot, label);
      wrapper.appendChild(dutyTag);
    }

    const card = document.createElement('div');
    card.className =
      'px-2 py-0.5 rounded-md backdrop-blur-[2px] flex items-center justify-center';
    card.style.backgroundColor = isDutyToday
      ? 'rgba(15, 23, 42, 0.92)'
      : isDark
        ? 'rgba(30, 41, 59, 0.68)'
        : 'rgba(226, 232, 240, 0.82)';
    card.style.border = isDutyToday
      ? '1.5px solid #FB7185'
      : isDark
        ? '1px solid rgba(148, 163, 184, 0.32)'
        : '1px solid rgba(100, 116, 139, 0.35)';
    card.style.boxShadow = 'none';

    const nameSpan = document.createElement('span');
    nameSpan.className =
      'text-[9.5px] sm:text-[10px] font-medium tracking-tight truncate max-w-[116px] sm:max-w-[130px] leading-tight';
    nameSpan.style.color = isDutyToday
      ? '#FFFFFF'
      : isDark
        ? 'rgba(226, 232, 240, 0.78)'
        : 'rgba(51, 65, 85, 0.85)';
    nameSpan.textContent = store.name;
    card.appendChild(nameSpan);

    const pointer = document.createElement('div');
    pointer.className = 'w-1.5 h-1.5 rotate-45 -mt-[3px]';
    pointer.style.backgroundColor = card.style.backgroundColor;
    pointer.style.borderRight = card.style.border;
    pointer.style.borderBottom = card.style.border;

    wrapper.append(card, pointer);
    root.appendChild(wrapper);
    return root;
  }

  // ESTABELECIMENTO ASSINANTE (Básico, Destaque ou Master)
  const brandColor = isDutyToday
    ? '#F43F5E'
    : (store.brandColor ?? store.pin_cor_borda ?? CATEGORY_HEX[store.category] ?? '#0EA5E9');
  const pinFont: PinFontFamily = store.pin_fonte ?? 'sans';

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

  const wrapper = document.createElement('button');
  wrapper.type = 'button';
  wrapper.className = [
    'achou-ml-marker-hit rv-letreiro-wrapper flex flex-col items-center cursor-pointer select-none border-0 bg-transparent p-0 transition-opacity duration-200',
    isOpen ? 'is-open' : 'is-closed',
    isHighlighted ? 'is-selected' : '',
    isDimmed && !isDutyToday ? 'opacity-28 grayscale-[50%] scale-95' : 'opacity-100',
  ]
    .filter(Boolean)
    .join(' ');
  wrapper.title = `${store.name} · ${isDutyToday ? 'PLANTÃO HOJE · 24h' : isOpen ? 'Aberto agora' : 'Fechado'}`;
  wrapper.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });

  // Selo superior (Plantão, Campanha ou Plano Destaque/Master)
  if (isDutyToday) {
    const tag = document.createElement('span');
    tag.className =
      'mb-0.5 inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-rose-500 text-white border border-rose-200/80 text-[8px] font-extrabold uppercase tracking-wider shadow-md leading-tight whitespace-nowrap';
    const dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse';
    const label = document.createElement('span');
    label.textContent = 'PLANTÃO HOJE';
    tag.append(dot, label);
    wrapper.appendChild(tag);
  } else if (campaignTag && !isDimmed) {
    const tag = document.createElement('span');
    tag.className = [
      'mb-0.5 px-1.5 py-[1px] rounded text-[7.5px] font-extrabold uppercase tracking-wider border shadow-sm leading-tight whitespace-nowrap',
      campaignTagStyle,
    ].join(' ');
    tag.textContent = campaignTag;
    wrapper.appendChild(tag);
  } else if (isBrandTier && !isDimmed) {
    const planTag = document.createElement('span');
    planTag.className = isMaster
      ? 'mb-0.5 px-1.5 py-[1px] rounded bg-amber-400 text-slate-950 border border-amber-200/80 text-[7.5px] font-extrabold uppercase tracking-wider shadow-sm leading-tight whitespace-nowrap'
      : 'mb-0.5 px-1.5 py-[1px] rounded bg-cyan-400 text-slate-950 border border-cyan-200/80 text-[7.5px] font-extrabold uppercase tracking-wider shadow-sm leading-tight whitespace-nowrap';
    planTag.textContent = PLAN_BADGE_LABEL[plan] ?? 'ASSINANTE';
    wrapper.appendChild(planTag);
  }

  const card = document.createElement('div');
  card.className = [
    'relative flex items-center gap-1.5 rounded-[10px] backdrop-blur-sm overflow-hidden transition-transform duration-150',
    isMaster ? 'px-2.5 py-1.5' : isBrandTier ? 'px-2 py-1' : 'px-2 py-1',
  ].join(' ');

  if (isDutyToday) {
    card.style.backgroundColor = 'rgba(15, 23, 42, 0.96)';
    card.style.border = '2px solid #FB7185';
    card.style.boxShadow = '0 0 18px rgba(244, 63, 94, 0.58), 0 6px 14px rgba(2, 6, 23, 0.65)';
    card.style.color = '#FFFFFF';
  } else if (isBrandTier) {
    card.style.backgroundColor = 'rgba(11, 17, 32, 0.94)';
    card.style.border = `${isMaster ? '2px' : '1.5px'} solid ${brandColor}`;
    card.style.boxShadow = isMaster
      ? `0 0 18px ${hexToRgba(brandColor, 0.65)}, 0 6px 14px rgba(2, 6, 23, 0.65)`
      : `0 0 12px ${hexToRgba(brandColor, 0.45)}, 0 4px 12px rgba(2, 6, 23, 0.55)`;
    card.style.color = '#FFFFFF';
  } else {
    // Plano Básico ativo: colorido com ícone da categoria e borda da marca
    card.style.backgroundColor = 'rgba(15, 23, 42, 0.92)';
    card.style.border = `1.5px solid ${hexToRgba(brandColor, 0.85)}`;
    card.style.boxShadow = `0 0 8px ${hexToRgba(brandColor, 0.25)}, 0 4px 10px rgba(2, 6, 23, 0.48)`;
    card.style.color = '#F8FAFC';
  }

  if (isHighlighted) {
    card.style.transform = 'translateY(-2px) scale(1.06)';
  }

  const safeLogoUrl = isBrandTier ? sanitizeImageUrl(store.logoUrl) : null;
  if (safeLogoUrl) {
    const img = document.createElement('img');
    img.src = safeLogoUrl;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.className = 'w-5 h-5 rounded-md object-cover shrink-0 border border-white/25 bg-slate-900';
    card.appendChild(img);
  } else if (isBrandTier) {
    const badge = document.createElement('span');
    badge.className =
      'w-5 h-5 rounded-md border flex items-center justify-center text-[8.5px] font-extrabold tracking-tight shrink-0';
    badge.style.backgroundColor = hexToRgba(brandColor, 0.28);
    badge.style.borderColor = hexToRgba(brandColor, 0.75);
    badge.style.color = '#FFFFFF';
    badge.textContent = getStoreInitials(store.name);
    card.appendChild(badge);
  } else {
    const glyph = document.createElement('span');
    glyph.className = 'w-4 h-4 rounded flex items-center justify-center text-[9px] shrink-0';
    glyph.style.backgroundColor = hexToRgba(CATEGORY_HEX[store.category] ?? '#06B6D4', 0.28);
    glyph.style.color = '#FFFFFF';
    glyph.textContent = CATEGORY_SHORT_ICON[store.category] ?? '•';
    card.appendChild(glyph);
  }

  const nameSpan = document.createElement('span');
  nameSpan.className = [
    isMaster ? 'text-[11px] sm:text-[11.5px]' : 'text-[10.5px] sm:text-[11px]',
    'font-bold tracking-tight truncate max-w-[132px] sm:max-w-[152px] leading-tight text-white',
    PIN_FONT_CLASS[pinFont],
  ].join(' ');
  nameSpan.textContent = store.name;
  card.appendChild(nameSpan);

  const statusOuter = document.createElement('span');
  statusOuter.className = 'relative flex h-2 w-2 shrink-0';
  statusOuter.title = isOpen ? 'Aberto agora' : 'Fechado';
  if (isOpen && (isHighlighted || isMaster)) {
    const ping = document.createElement('span');
    ping.className =
      'animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75';
    statusOuter.appendChild(ping);
  }
  const statusDot = document.createElement('span');
  statusDot.className = isOpen
    ? 'relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]'
    : 'relative inline-flex rounded-full h-2 w-2 bg-red-500';
  statusOuter.appendChild(statusDot);
  card.appendChild(statusOuter);

  const pointer = document.createElement('div');
  pointer.className = 'w-2 h-2 rotate-45 -mt-1';
  pointer.style.backgroundColor =
    isBrandTier || isDutyToday ? 'rgba(11, 17, 32, 0.96)' : 'rgba(15, 23, 42, 0.94)';
  const pBorder = `${isMaster || isDutyToday ? '2px' : '1.5px'} solid ${
    isDutyToday ? '#FB7185' : brandColor
  }`;
  pointer.style.borderRight = pBorder;
  pointer.style.borderBottom = pBorder;

  wrapper.append(card, pointer);
  root.appendChild(wrapper);
  return root;
}

function buildUserLocationElement(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'achou-ml-user-root';
  root.style.zIndex = '46';
  const pulse = document.createElement('span');
  pulse.className = 'absolute w-8 h-8 rounded-full bg-sky-400/35 animate-ping';
  const dot = document.createElement('span');
  dot.className = 'relative w-4 h-4 rounded-full bg-sky-500 border-2 border-white shadow-lg';
  root.append(pulse, dot);
  return root;
}

function buildEventPinElement(label: string, onClick: () => void): HTMLElement {
  const root = document.createElement('button');
  root.type = 'button';
  root.className = 'achou-ml-event-root border-0 bg-transparent p-0';
  root.style.zIndex = '58';
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });

  const pill = document.createElement('div');
  pill.className =
    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/95 border-2 border-amber-400 text-white text-[11px] font-extrabold shadow-[0_0_18px_rgba(251,191,36,0.55)] whitespace-nowrap max-w-[200px]';

  const badge = document.createElement('span');
  badge.className = 'w-2 h-2 rounded-full bg-amber-400 shrink-0';

  const text = document.createElement('span');
  text.className = 'truncate';
  text.textContent = label;

  const arrow = document.createElement('span');
  arrow.className = 'w-2.5 h-2.5 -mt-1.5 rotate-45 bg-slate-950 border-r-2 border-b-2 border-amber-400';

  pill.append(badge, text);
  root.append(pill, arrow);
  return root;
}

function buildLitStreetsGeoJson(): {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: { id: string };
    geometry: {
      type: 'LineString';
      coordinates: Array<[number, number]>;
    };
  }>;
} {
  return {
    type: 'FeatureCollection',
    features: LIT_STREETS_ASTOLFO_DUTRA.map((segment) => ({
      type: 'Feature',
      properties: { id: segment.id },
      geometry: {
        type: 'LineString',
        coordinates: segment.path.map((p) => [p.lng, p.lat]),
      },
    })),
  };
}

function findFirstSymbolLayerId(map: maplibregl.Map): string | undefined {
  const layers = map.getStyle()?.layers;
  if (!layers) return undefined;
  return layers.find((layer) => layer.type === 'symbol')?.id;
}

function applyCustomMapLayers(map: maplibregl.Map, citySlug: string, isDark: boolean, is3D: boolean) {
  try {
    const firstSymbolId = findFirstSymbolLayerId(map);

    // 1. Extrusão 3D (fill-extrusion) para casas, galpões e edifícios do OpenStreetMap
    //    Compatível tanto com OpenFreeMap Liberty (openmaptiles/building + building-3d)
    //    quanto com Carto Dark Matter GL (protomaps/buildings).
    if (map.getLayer('building-3d')) {
      map.setLayoutProperty('building-3d', 'visibility', is3D ? 'visible' : 'none');
      map.setPaintProperty('building-3d', 'fill-extrusion-color', isDark ? '#1e293b' : '#d6dce5');
      map.setPaintProperty('building-3d', 'fill-extrusion-height', [
        'coalesce',
        ['to-number', ['get', 'render_height']],
        ['to-number', ['get', 'height']],
        8,
      ]);
      map.setPaintProperty('building-3d', 'fill-extrusion-base', [
        'coalesce',
        ['to-number', ['get', 'render_min_height']],
        ['to-number', ['get', 'min_height']],
        0,
      ]);
      map.setPaintProperty('building-3d', 'fill-extrusion-opacity', is3D ? 0.72 : 0);
    } else if (map.getSource('openmaptiles') && !map.getLayer('achou-3d-buildings')) {
      map.addLayer(
        {
          id: 'achou-3d-buildings',
          source: 'openmaptiles',
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 14,
          filter: ['!', ['has', 'hide_3d']],
          paint: {
            'fill-extrusion-color': isDark ? '#1e293b' : '#d6dce5',
            'fill-extrusion-height': [
              'coalesce',
              ['to-number', ['get', 'render_height']],
              ['to-number', ['get', 'height']],
              8,
            ],
            'fill-extrusion-base': [
              'coalesce',
              ['to-number', ['get', 'render_min_height']],
              ['to-number', ['get', 'min_height']],
              0,
            ],
            'fill-extrusion-opacity': is3D ? (isDark ? 0.72 : 0.62) : 0,
          },
        },
        firstSymbolId
      );
    } else if (map.getSource('protomaps') && !map.getLayer('achou-3d-buildings')) {
      map.addLayer(
        {
          id: 'achou-3d-buildings',
          source: 'protomaps',
          'source-layer': 'buildings',
          type: 'fill-extrusion',
          minzoom: 14,
          filter: ['>=', ['coalesce', ['get', 'layer'], 0], 0],
          paint: {
            'fill-extrusion-color': isDark ? '#263246' : '#d6dce5',
            'fill-extrusion-height': ['coalesce', ['to-number', ['get', 'height']], 8],
            'fill-extrusion-base': ['coalesce', ['to-number', ['get', 'min_height']], 0],
            'fill-extrusion-opacity': is3D ? (isDark ? 0.78 : 0.62) : 0,
          },
        },
        firstSymbolId
      );
    }

    if (map.getLayer('achou-3d-buildings')) {
      map.setLayoutProperty('achou-3d-buildings', 'visibility', is3D ? 'visible' : 'none');
      map.setPaintProperty(
        'achou-3d-buildings',
        'fill-extrusion-color',
        isDark ? '#263246' : '#d6dce5'
      );
      map.setPaintProperty(
        'achou-3d-buildings',
        'fill-extrusion-opacity',
        is3D ? (isDark ? 0.78 : 0.62) : 0
      );
    }

    // No Carto Dark Matter, oculta o deslocamento 2D de telhado quando a extrusão 3D está ativa
    if (map.getLayer('building-top')) {
      map.setLayoutProperty('building-top', 'visibility', is3D ? 'none' : 'visible');
    }

    // 2. Ruas comerciais iluminadas em âmbar/laranja em Astolfo Dutra
    const sourceId = 'achou-lit-streets';
    const haloLayerId = 'achou-lit-streets-halo';
    const coreLayerId = 'achou-lit-streets-core';

    if (citySlug === 'astolfo-dutra-mg') {
      const geojson = buildLitStreetsGeoJson();
      const existingSource = map.getSource(sourceId) as maplibregl.GeoJSONSource | undefined;
      if (existingSource) {
        existingSource.setData(geojson);
      } else {
        map.addSource(sourceId, { type: 'geojson', data: geojson });
      }

      if (!map.getLayer(haloLayerId)) {
        map.addLayer({
          id: haloLayerId,
          type: 'line',
          source: sourceId,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#ff9100',
            'line-width': isDark ? 12 : 9,
            'line-opacity': isDark ? 0.34 : 0.16,
          },
        });
      } else {
        map.setPaintProperty(haloLayerId, 'line-opacity', isDark ? 0.34 : 0.16);
      }

      if (!map.getLayer(coreLayerId)) {
        map.addLayer({
          id: coreLayerId,
          type: 'line',
          source: sourceId,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#ff7a00',
            'line-width': 3,
            'line-opacity': isDark ? 0.92 : 0.52,
          },
        });
      } else {
        map.setPaintProperty(coreLayerId, 'line-opacity', isDark ? 0.92 : 0.52);
      }
    } else {
      if (map.getLayer(haloLayerId)) map.removeLayer(haloLayerId);
      if (map.getLayer(coreLayerId)) map.removeLayer(coreLayerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    }
  } catch {
    // Camadas opcionais (ex.: estilo fallback raster) são ignoradas com segurança
  }
}

async function geocodeAddressNominatim(
  address: string,
  city: CityConfig
): Promise<{ lat: number; lng: number } | null> {
  try {
    const query = encodeURIComponent(`${address}, ${city.nome} - ${city.uf}, Brasil`);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&q=${query}`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'pt-BR',
      },
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!response.ok) return null;
    const results = (await response.json()) as Array<{ lat?: string; lon?: string }>;
    const first = results?.[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}

export function AstolfoMap({
  city,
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
  onSelectStore,
  onEnterStore,
  onPopoverOpenChange,
  onResolvedLocation,
  dutyStoreId = null,
  isDayOverride = null,
  themeMode = 'auto',
  onCycleTheme,
  onWeatherChange,
  officialWhatsappNumber = '5532999358006',
  implantationOverlay,
  eventFocus = null,
  eventsOverlay,
}: AstolfoMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const storeMarkersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const eventMarkerRef = useRef<maplibregl.Marker | null>(null);
  const styleIsDarkRef = useRef<boolean | null>(null);
  const fallbackUsedRef = useRef<boolean>(false);

  const prevCitySlugRef = useRef<string>(city.slug);
  const prevLocateSeqRef = useRef<number>(locateSeq);
  const prevSelectedIdRef = useRef<string | null>(selectedStoreId);
  const prevEventFocusSeqRef = useRef<number>(0);
  const lastRevGeoKeyRef = useRef<string>('');

  const [astolfoHour, setAstolfoHour] = useState<number>(() => getAstolfoLocalHour());
  const [is3D, setIs3D] = useState<boolean>(false);
  const [selectedStore, setSelectedStore] = useState<StoreItem | null>(null);
  const [resolvedEventPin, setResolvedEventPin] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [weather, setWeather] = useState<CityWeatherSnapshot>(() =>
    buildClockFallbackWeather(city.slug)
  );

  // Atualiza a hora local de Astolfo Dutra (America/Sao_Paulo) a cada minuto para o modo Automático
  useEffect(() => {
    const syncHour = () => setAstolfoHour(getAstolfoLocalHour());
    syncHour();
    const timer = window.setInterval(syncHour, 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Modo Automático: Dia (06h00–17h59) e Noite (18h00–05h59) no horário local de Astolfo Dutra - MG
  const autoIsDay = astolfoHour >= 6 && astolfoHour < 18;
  const effectiveIsDay =
    themeMode === 'day'
      ? true
      : themeMode === 'night'
        ? false
        : isDayOverride !== null
          ? isDayOverride
          : autoIsDay;
  const isDark = !effectiveIsDay;

  const isDarkRef = useRef(isDark);
  const is3DRef = useRef(is3D);
  const citySlugRef = useRef(city.slug);
  isDarkRef.current = isDark;
  is3DRef.current = is3D;
  citySlugRef.current = city.slug;

  // Lojas com deliveryMode === 'delivery_only' não exibem pino de endereço residencial no mapa
  const visibleStores = useMemo(
    () => stores.filter((s) => s.deliveryMode !== 'delivery_only'),
    [stores]
  );

  // Sincroniza clima via Open-Meteo (sem chave de API)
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

  // Inicializa MapLibre GL JS (tiles gratuitos sem chave — OpenFreeMap/OSM)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const center = resolveCityCenter(city);
    styleIsDarkRef.current = isDarkRef.current;

    const map = new maplibregl.Map({
      container,
      style: isDarkRef.current ? CARTO_NIGHT_STYLE : OPENFREEMAP_DAY_STYLE,
      center: [center.lng, center.lat],
      zoom: center.zoom,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
      pitchWithRotate: true,
      dragRotate: true,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    map.on('style.load', () => {
      applyCustomMapLayers(map, citySlugRef.current, isDarkRef.current, is3DRef.current);
    });

    map.on('error', () => {
      if (!fallbackUsedRef.current && !map.isStyleLoaded()) {
        fallbackUsedRef.current = true;
        map.setStyle(buildOsmFallbackStyle(isDarkRef.current));
      }
    });

    map.on('click', () => {
      setSelectedStore(null);
    });

    mapInstanceRef.current = map;

    const resize = () => {
      if (mapInstanceRef.current === map) {
        map.resize();
      }
    };
    const rafId = window.requestAnimationFrame(resize);
    const t1 = window.setTimeout(resize, 150);
    const t2 = window.setTimeout(resize, 500);
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      for (const m of storeMarkersRef.current) m.remove();
      storeMarkersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      eventMarkerRef.current?.remove();
      eventMarkerRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
    };
    // Inicialização única do mapa MapLibre GL JS
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Alterna estilo Dia <-> Noite dinamicamente (sem recriar o mapa)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (styleIsDarkRef.current === isDark) return;
    styleIsDarkRef.current = isDark;

    if (fallbackUsedRef.current) {
      map.setStyle(buildOsmFallbackStyle(isDark));
    } else {
      map.setStyle(isDark ? CARTO_NIGHT_STYLE : OPENFREEMAP_DAY_STYLE);
    }
  }, [isDark]);

  // Atualiza extrusão 3D e ruas iluminadas quando cidade ou modo 3D mudam
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !map.isStyleLoaded()) return;
    applyCustomMapLayers(map, city.slug, isDark, is3D);
  }, [city.slug, isDark, is3D]);

  // Transição suave 2D (pitch 0°) <-> 3D Inclinado (pitch 50°, bearing -15°)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? TILT_3D_PITCH : 0,
      bearing: is3D ? TILT_3D_BEARING : 0,
      duration: 720,
      essential: true,
    });
  }, [is3D]);

  // Atualiza centro ao trocar de cidade
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (prevCitySlugRef.current === city.slug) return;
    prevCitySlugRef.current = city.slug;

    const next = resolveCityCenter(city);
    map.flyTo({
      center: [next.lng, next.lat],
      zoom: next.zoom,
      pitch: is3DRef.current ? TILT_3D_PITCH : 0,
      bearing: is3DRef.current ? TILT_3D_BEARING : 0,
      duration: 750,
    });
  }, [city]);

  // Centraliza na loja selecionada pela lista/gaveta
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedStoreId) {
      prevSelectedIdRef.current = selectedStoreId;
      return;
    }
    if (prevSelectedIdRef.current === selectedStoreId) return;
    prevSelectedIdRef.current = selectedStoreId;

    const target = visibleStores.find((s) => s.id === selectedStoreId);
    if (!target) return;

    map.flyTo({
      center: [target.lng, target.lat],
      zoom: Math.max(map.getZoom(), 16.5),
      duration: 500,
    });
  }, [selectedStoreId, visibleStores]);

  // Centraliza na localização GPS do visitante quando solicitado
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !userCoords || locateSeq === 0) return;
    if (prevLocateSeqRef.current === locateSeq) return;
    prevLocateSeqRef.current = locateSeq;

    map.flyTo({
      center: [userCoords[1], userCoords[0]],
      zoom: Math.max(map.getZoom(), 16),
      duration: 650,
    });
  }, [locateSeq, userCoords]);

  // Geocodificação reversa via Nominatim/OpenStreetMap
  useEffect(() => {
    if (!userCoords || !onResolvedLocation) return;
    const key = `${userCoords[0].toFixed(3)},${userCoords[1].toFixed(3)}`;
    if (lastRevGeoKeyRef.current === key) return;
    lastRevGeoKeyRef.current = key;

    let cancelled = false;
    reverseGeocodeCityNominatim(userCoords[0], userCoords[1]).then((result) => {
      if (cancelled) return;
      onResolvedLocation({
        neighborhood: result?.neighborhood ?? null,
        cityName: result?.nome ?? null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [userCoords, onResolvedLocation]);

  // Foco em eventos
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !eventFocus || eventFocus.seq === 0) return;
    if (prevEventFocusSeqRef.current === eventFocus.seq) return;
    prevEventFocusSeqRef.current = eventFocus.seq;

    const panToEvent = (lat: number, lng: number) => {
      map.flyTo({ center: [lng, lat], zoom: 17, duration: 600 });
      setResolvedEventPin({ lat, lng, label: eventFocus.label });
    };

    if (
      typeof eventFocus.lat === 'number' &&
      Number.isFinite(eventFocus.lat) &&
      typeof eventFocus.lng === 'number' &&
      Number.isFinite(eventFocus.lng)
    ) {
      panToEvent(eventFocus.lat, eventFocus.lng);
      return;
    }

    const queryAddress = eventFocus.address?.trim();
    if (!queryAddress) {
      const fallback = resolveCityCenter(city);
      panToEvent(fallback.lat, fallback.lng);
      return;
    }

    let cancelled = false;
    geocodeAddressNominatim(queryAddress, city).then((coords) => {
      if (cancelled) return;
      if (coords) {
        panToEvent(coords.lat, coords.lng);
      } else {
        const fallback = resolveCityCenter(city);
        panToEvent(fallback.lat, fallback.lng);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [eventFocus, city]);

  // Marcador da posição GPS do usuário
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!userCoords) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    if (userMarkerRef.current) {
      userMarkerRef.current.setLngLat([userCoords[1], userCoords[0]]);
    } else {
      userMarkerRef.current = new maplibregl.Marker({
        element: buildUserLocationElement(),
        anchor: 'center',
      })
        .setLngLat([userCoords[1], userCoords[0]])
        .addTo(map);
    }
  }, [userCoords]);

  // Marcador de evento selecionado
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    eventMarkerRef.current?.remove();
    eventMarkerRef.current = null;

    if (!resolvedEventPin) return;

    const el = buildEventPinElement(resolvedEventPin.label, () => {
      setResolvedEventPin(null);
    });

    eventMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat([resolvedEventPin.lng, resolvedEventPin.lat])
      .addTo(map);
  }, [resolvedEventPin]);

  // Renderiza TODOS os letreiros cravados exatamente na coordenada da rua (anchor: 'bottom')
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    for (const marker of storeMarkersRef.current) {
      marker.remove();
    }
    storeMarkersRef.current = [];

    for (const store of visibleStores) {
      if (!Number.isFinite(store.lat) || !Number.isFinite(store.lng)) continue;

      const isSelected = store.id === selectedStoreId;
      const isPopoverOpen = selectedStore?.id === store.id;
      const isHighlighted = isSelected || isPopoverOpen;
      const isDutyToday = Boolean(dutyStoreId && store.id === dutyStoreId);
      const isDimmed = activeFilterIds !== null && !activeFilterIds.has(store.id);

      const element = buildStoreLetreiroElement(store, {
        isHighlighted,
        isDimmed,
        isDutyToday,
        isDark,
        onClick: () => {
          onSelectStore(store.id);
          setSelectedStore(store);
          map.easeTo({
            center: [store.lng, store.lat],
            duration: 350,
          });
        },
      });

      const marker = new maplibregl.Marker({
        element,
        anchor: 'bottom',
      })
        .setLngLat([store.lng, store.lat])
        .addTo(map);

      storeMarkersRef.current.push(marker);
    }
  }, [
    visibleStores,
    selectedStoreId,
    selectedStore,
    dutyStoreId,
    activeFilterIds,
    isDark,
    onSelectStore,
  ]);

  function handleCenterCity() {
    const map = mapInstanceRef.current;
    if (!map) return;
    const next = resolveCityCenter(city);
    map.flyTo({
      center: [next.lng, next.lat],
      zoom: next.zoom,
      pitch: is3D ? TILT_3D_PITCH : 0,
      bearing: is3D ? TILT_3D_BEARING : 0,
      duration: 600,
    });
  }

  function handleZoomStep(delta: number) {
    const map = mapInstanceRef.current;
    if (!map) return;
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, map.getZoom() + delta));
    map.easeTo({ zoom: next, duration: 220 });
  }

  const themeTooltip =
    themeMode === 'auto'
      ? `Tema automático (06h–17h59 Dia / 18h–05h59 Noite · agora ${effectiveIsDay ? 'Dia' : 'Noite'}). Clique para alternar.`
      : themeMode === 'day'
        ? 'Modo Dia manual ativo. Clique para mudar para Noite.'
        : 'Modo Noite manual ativo. Clique para voltar ao Automático.';

  // Dados do card flutuante da loja selecionada
  const popoverIsUnregisteredDuty = selectedStore
    ? isUnregisteredDutyPharmacy(selectedStore)
    : false;
  const popoverIsSubscriber = selectedStore
    ? !popoverIsUnregisteredDuty && isStoreSubscriber(selectedStore)
    : false;
  const popoverPlan = selectedStore
    ? normalizePlanTier(selectedStore.plan ?? selectedStore.planTier)
    : 'free';
  const popoverIsDutyToday = Boolean(
    selectedStore && dutyStoreId && selectedStore.id === dutyStoreId
  );
  const popoverIsOpen = selectedStore
    ? popoverIsDutyToday
      ? true
      : isStoreOpenNow(selectedStore)
    : false;
  const popoverIsAuthorized =
    Boolean(selectedStore) &&
    popoverIsSubscriber &&
    isStoreVitrineAuthorized(selectedStore!, storeAuthMap);
  const popoverHasWhatsApp =
    popoverIsSubscriber && Boolean(selectedStore) && hasDirectWhatsApp(selectedStore!);
  const popoverWhatsappUrl =
    popoverIsSubscriber && selectedStore ? buildWhatsAppLink(selectedStore) : '';
  const popoverPhoneHref =
    popoverIsSubscriber && selectedStore
      ? buildPhoneHref(selectedStore.telefone ?? selectedStore.landlineDisplay)
      : '';
  const popoverInstagramUrl =
    popoverIsSubscriber && selectedStore ? getStoreInstagramUrl(selectedStore) : null;
  const popoverShortAddress = selectedStore ? summarizeAddress(selectedStore.address) : '';
  const activateOwnerWhatsapp = selectedStore
    ? `https://wa.me/${officialWhatsappNumber || '5532999358006'}?text=${encodeURIComponent(
        `Olá! Sou o proprietário de ${selectedStore.name} (${city.nome} - ${city.uf}) e quero ativar minha vitrine no Achou Local.`
      )}`
    : '';

  return (
    <div className="w-full min-w-0 max-w-full flex-1 min-h-0 md:flex-none md:shrink-0 flex flex-col bg-[var(--rv-frame-bg,#0B1120)]">
      {/* Área do mapa real 2D / 3D inclinado (MapLibre GL JS + OpenFreeMap/OSM) */}
      <div
        className={[
          'rv-cyber-map relative w-full min-w-0 max-w-full flex-1 min-h-[340px] md:flex-none md:h-[65vh] md:min-h-[420px] overflow-hidden',
          isDark ? 'bg-[#0f172a]' : 'bg-[#f1f5f9]',
        ].join(' ')}
        style={{ width: '100%' }}
      >
        <div
          ref={mapContainerRef}
          className={[
            'achou-maplibre-map',
            isDark ? 'is-dark' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label={`Mapa interativo 2D/3D das ruas de ${formatCityHeader(city)}`}
        />

        {/* Faixa superior compacta de controles HUD */}
        <div className="absolute top-2 left-2 right-12 sm:top-2.5 sm:left-2.5 sm:right-14 z-[500] flex items-center flex-wrap gap-1 sm:gap-1.5 pointer-events-none">
          <button
            type="button"
            onClick={() => onRequestLocation(true)}
            className="pointer-events-auto h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tighter sm:tracking-tight text-slate-100 hover:bg-slate-900 inline-flex items-center gap-0.5 sm:gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LocateFixed className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
            <span className="sm:hidden">
              {geoStatus === 'locating' ? 'Buscando...' : 'GPS'}
            </span>
            <span className="hidden sm:inline">
              {geoStatus === 'locating' ? 'Localizando...' : 'Minha localização'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCenterCity}
            aria-label={`Centralizar mapa em ${formatCityHeader(city)}`}
            className="pointer-events-auto h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tighter sm:tracking-tight text-slate-100 hover:bg-slate-900 inline-flex items-center gap-0.5 sm:gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
            <span>Centralizar</span>
          </button>

          {/* Botão 2D / 3D Inclinado */}
          <button
            type="button"
            onClick={() => setIs3D((prev) => !prev)}
            aria-pressed={is3D}
            title={is3D ? 'Voltar para visão 2D plana (0°)' : 'Inclinar câmera para visão 3D (50°)'}
            className={[
              'pointer-events-auto h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg backdrop-blur-md border shadow-md text-[9.5px] sm:text-[11px] font-bold tracking-tight inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              is3D
                ? 'bg-cyan-500/90 border-cyan-200/80 text-slate-950 hover:bg-cyan-400'
                : 'bg-slate-950/90 border-cyan-400/35 text-slate-100 hover:bg-slate-900',
            ].join(' ')}
          >
            {is3D ? (
              <Box className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            ) : (
              <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
            )}
            <span>{is3D ? '3D Inclinado' : '2D'}</span>
          </button>

          {onCycleTheme && (
            <button
              type="button"
              onClick={onCycleTheme}
              title={themeTooltip}
              aria-label={themeTooltip}
              className="pointer-events-auto relative h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 backdrop-blur-md border border-cyan-400/35 shadow-md text-[9.5px] sm:text-[11px] font-semibold tracking-tight text-slate-100 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {effectiveIsDay ? (
                <Sun className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
              ) : (
                <Moon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
              )}
              <span>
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
            className="pointer-events-auto h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-lg bg-slate-950/88 backdrop-blur-md border border-[#ff8f00]/35 shadow-[0_0_10px_rgba(255,143,0,0.2)] text-[9.5px] sm:text-[11px] font-medium text-slate-100 inline-flex items-center gap-0.5 sm:gap-1 whitespace-nowrap shrink-0"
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

        {/* Controles verticais direitos compactos: Zoom */}
        <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-[500] flex flex-col gap-1">
          <div className="flex flex-col rounded-lg bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-lg overflow-hidden">
            <button
              type="button"
              onClick={() => handleZoomStep(1)}
              aria-label="Aproximar mapa"
              title="Aproximar"
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer border-b border-white/10"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(-1)}
              aria-label="Afastar mapa"
              title="Afastar"
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Card flutuante da loja selecionada (Assinante completo vs Não Assinante discreto) */}
        {selectedStore && (
          <div className="absolute bottom-3 left-2.5 right-2.5 sm:left-auto sm:right-3 sm:bottom-6 sm:w-[300px] z-[520] rounded-2xl bg-[#0F172A]/98 border border-white/15 shadow-2xl backdrop-blur-md overflow-hidden text-slate-100">
            <button
              type="button"
              onClick={() => setSelectedStore(null)}
              aria-label={`Fechar detalhes de ${selectedStore.name}`}
              className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4 shrink-0" />
            </button>

            {!popoverIsSubscriber ? (
              /* NÃO ASSINANTE: oculta telefone, WhatsApp, Instagram e botão Ver vitrine */
              <div className="p-3.5 pr-10 space-y-2">
                <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span className="font-semibold uppercase tracking-wide">
                    {popoverIsDutyToday ? 'Plantão 24h · Sem vitrine' : 'Vitrine inativa'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-100 leading-tight">
                  {selectedStore.name}
                </h3>
                {popoverShortAddress && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5 leading-snug">
                    <MapPin className="w-3 h-3 shrink-0 text-slate-500" />
                    <span className="truncate">{popoverShortAddress}</span>
                  </p>
                )}
                <p className="text-[11px] text-slate-300/90 leading-relaxed pt-1 border-t border-white/10">
                  Este local ainda não possui vitrine ativa no Achou Local.
                </p>
                <a
                  href={activateOwnerWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 pt-0.5"
                >
                  <span>Sou o proprietário • Ativar vitrine</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                </a>
              </div>
            ) : (
              /* ASSINANTE ATIVO: vitrine completa, telefone, WhatsApp e Instagram */
              <>
                <div className="px-3 pt-3 pb-2.5">
                  <div className="flex items-center gap-2 pr-9 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-300 font-semibold truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_ACCENT[selectedStore.category] ?? 'bg-cyan-400'}`}
                      />
                      <span className="truncate">{selectedStore.category}</span>
                    </span>
                    <span
                      className={
                        popoverIsOpen
                          ? 'inline-flex items-center gap-1 font-semibold text-emerald-400 whitespace-nowrap shrink-0'
                          : 'inline-flex items-center gap-1 font-semibold text-red-400 whitespace-nowrap shrink-0'
                      }
                    >
                      <span
                        className={
                          popoverIsOpen
                            ? 'w-1.5 h-1.5 rounded-full bg-emerald-400'
                            : 'w-1.5 h-1.5 rounded-full bg-red-500'
                        }
                      />
                      {popoverIsDutyToday ? 'Plantão 24h' : popoverIsOpen ? 'Aberto' : 'Fechado'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center flex-wrap gap-1">
                    {popoverIsDutyToday && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500 text-white text-[9.5px] font-extrabold tracking-wide uppercase shadow-sm">
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse"
                        />
                        <span>PLANTÃO HOJE</span>
                      </span>
                    )}
                    <span
                      className={[
                        'px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border',
                        popoverPlan === 'master'
                          ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                          : popoverPlan === 'destaque'
                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                            : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
                      ].join(' ')}
                    >
                      {PLAN_BADGE_LABEL[popoverPlan] ?? 'ASSINANTE'}
                    </span>
                  </div>

                  <h3 className="mt-1 text-sm font-bold text-white leading-tight pr-8 line-clamp-2">
                    {selectedStore.name}
                  </h3>

                  {popoverShortAddress && (
                    <p className="mt-1.5 text-[11px] text-slate-300 flex items-center gap-1.5 leading-snug">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      <span className="truncate">{popoverShortAddress}</span>
                    </p>
                  )}

                  <p className="mt-1 text-[11px] text-slate-400 flex items-center gap-1.5 leading-snug">
                    <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">
                      {popoverIsDutyToday
                        ? 'Aberto 24h · Escala oficial de plantão'
                        : selectedStore.hoursText}
                    </span>
                  </p>

                  {popoverPhoneHref && (selectedStore.landlineDisplay ?? selectedStore.telefone) && (
                    <a
                      href={popoverPhoneHref}
                      className="mt-1 text-[11px] text-sky-300 hover:text-sky-200 flex items-center gap-1.5 font-mono"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>{selectedStore.landlineDisplay ?? selectedStore.telefone}</span>
                    </a>
                  )}
                </div>

                <div className="px-3 py-2.5 bg-[#0B1220] border-t border-white/10 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEnterStore(selectedStore)}
                      className={[
                        'flex-1 min-w-0 min-h-[38px] px-2.5 rounded-xl text-xs font-bold tracking-wide inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer',
                        popoverIsAuthorized
                          ? 'bg-[#1D4ED8] hover:bg-blue-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-300',
                      ].join(' ')}
                    >
                      <span>Ver vitrine</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>

                    {popoverInstagramUrl && (
                      <a
                        href={popoverInstagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir Instagram de ${selectedStore.name}`}
                        className="w-[38px] h-[38px] rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white inline-flex items-center justify-center shrink-0"
                      >
                        <Instagram className="w-4 h-4 shrink-0" />
                      </a>
                    )}
                  </div>

                  {popoverHasWhatsApp && popoverWhatsappUrl && (
                    <a
                      href={popoverWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Fale com o vendedor</span>
                    </a>
                  )}
                </div>
              </>
            )}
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
