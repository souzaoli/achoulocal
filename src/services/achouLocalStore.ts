import { CITIES, type CityConfig } from '../data/cities';
import {
  ALL_ASTOLFO_DUTY_PHARMACY_IDS,
  UNREGISTERED_DUTY_PHARMACY_IDS,
} from '../data/pharmacyDuty2027';
import {
  SPONSORED_BANNERS,
  STORES,
  type AdBanner,
  type CampaignType,
  type StoreItem,
} from '../data/stores';

import headerCityPinNeon from '../assets/images/header_city_pin_neon_3d_1797650453522.jpg';
import headerPracaMineiraRio from '../assets/images/header_praca_mineira_rio_3d_1797650454214.jpg';
import headerCentroComercialNeon from '../assets/images/header_centro_comercial_neon_3d_1797650453448.jpg';
import headerMetropoleLaranja from '../assets/images/header_metropole_laranja_3d_1797650455288.jpg';
import headerQuarteiroesAmbar from '../assets/images/header_quarteiroes_ambar_3d_1797650454952.jpg';
import headerMaqueteAchouLocal from '../assets/images/header_maquete_achou_local_3d_1797650456277.jpg';

export type CityStatus = 'ativa' | 'em_implantacao';
export type HeaderVisualMode = 'neon' | 'galeria3d' | 'foto';
export type Gallery3dPreset =
  | 'cidade-pino-neon'
  | 'praca-mineira-rio'
  | 'centro-comercial-neon'
  | 'metropole-laranja'
  | 'quarteiroes-ambar'
  | 'maquete-achou-local';

export interface Gallery3dSceneOption {
  id: Gallery3dPreset;
  label: string;
  imageUrl: string;
}

export const GALLERY_3D_SCENES: Gallery3dSceneOption[] = [
  {
    id: 'cidade-pino-neon',
    label: 'Cidade & Pino Neon 3D',
    imageUrl: headerCityPinNeon,
  },
  {
    id: 'praca-mineira-rio',
    label: 'Praça Mineira & Rio 3D',
    imageUrl: headerPracaMineiraRio,
  },
  {
    id: 'centro-comercial-neon',
    label: 'Centro Comercial Neon 3D',
    imageUrl: headerCentroComercialNeon,
  },
  {
    id: 'metropole-laranja',
    label: 'Metrópole Noturna Neon Laranja',
    imageUrl: headerMetropoleLaranja,
  },
  {
    id: 'quarteiroes-ambar',
    label: 'Quarteirões Isométricos Âmbar',
    imageUrl: headerQuarteiroesAmbar,
  },
  {
    id: 'maquete-achou-local',
    label: 'Maquete 3D com Pino Oficial Achou Local',
    imageUrl: headerMaqueteAchouLocal,
  },
];

export function getGallery3dSceneUrl(preset?: Gallery3dPreset | null): string {
  const found = GALLERY_3D_SCENES.find((s) => s.id === preset);
  return found?.imageUrl ?? GALLERY_3D_SCENES[0].imageUrl;
}

export type SkylinePreset =
  | 'astolfo-dutra'
  | 'dona-euzebia'
  | 'cataguases'
  | 'default';

export interface CityRecord extends CityConfig {
  gpsRadiusKm: number;
  status: CityStatus;
  headerMode: HeaderVisualMode;
  gallery3dPreset: Gallery3dPreset;
  banner_cidade_url: string | null;
  skylinePreset: SkylinePreset;
  customSkylineSvg: string | null;
}

export type StoreApprovalStatus = 'pendente' | 'ativo' | 'pausado';

export interface OfficialContactConfig {
  email: string;
  whatsappNumber: string; // digits only with DDI, e.g. 5532999358006
  whatsappDisplay: string; // human display, e.g. (32) 99935-8006
}

export const DEFAULT_OFFICIAL_CONTACT: OfficialContactConfig = {
  email: 'achoulocal2026@gmail.com.br',
  whatsappNumber: '5532999358006',
  whatsappDisplay: '(32) 99935-8006',
};

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  updatedAt?: string;
}

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Preparando novidades incríveis para você! Voltamos em breve.';

export const DEFAULT_MAINTENANCE_CONFIG: MaintenanceConfig = {
  enabled: false,
  message: DEFAULT_MAINTENANCE_MESSAGE,
};

export function normalizeWhatsappDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function formatWhatsappDisplay(raw: string): string {
  const digits = normalizeWhatsappDigits(raw);
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw.trim();
}

export interface ManagedStoreItem extends StoreItem {
  slug: string;
  status: StoreApprovalStatus;
  searchAliases?: string;
  legacyEdirectoryUrl?: string;
  submittedAt?: string;
}

export function isStorePubliclyActive(store: ManagedStoreItem): boolean {
  return store.status === 'ativo';
}

export type HighlightBadge =
  | 'ANÚNCIO MASTER'
  | 'COLEÇÃO NOVA'
  | 'OFERTA DO DIA'
  | 'PLANTÃO'
  | CampaignType;

export type BannerApprovalStatus = 'pendente' | 'ativo' | 'pausado';

export interface ManagedBanner extends Omit<AdBanner, 'campaignType'> {
  campaignType?: HighlightBadge;
  order: number;
  status: BannerApprovalStatus;
}

export interface UtilityBarConfig {
  title: string;
  storeIds: string[];
}

export type NoticeApprovalStatus = 'pendente' | 'ativo' | 'pausado';
export type NoticeOriginType = 'institucional' | 'loja_master';

export interface CityNotice {
  id: string;
  city_slug: string;
  type: NoticeOriginType;
  storeId?: string;
  title: string;
  message: string;
  createdAt: string;
  status: NoticeApprovalStatus;
}

export type EventApprovalStatus = 'pendente' | 'ativo' | 'pausado';

export interface CityEvent {
  id: string;
  city_slug: string;
  title: string;
  startDateTime: string;
  endDateTime: string;
  location: string;
  description: string;
  imageUrl?: string;
  whatsappNumber?: string;
  storeId?: string;
  lat?: number;
  lng?: number;
  isFeatured?: boolean;
  createdAt: string;
  status: EventApprovalStatus;
}

export function normalizeEventStatus(raw: unknown): EventApprovalStatus {
  if (typeof raw !== 'string') return 'pendente';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'ativo' || normalized === 'aprovado') return 'ativo';
  if (normalized === 'pausado' || normalized === 'bloqueado') return 'pausado';
  return 'pendente';
}

/**
 * Converte data/hora de evento para timestamp (ms) em horário LOCAL,
 * aceitando ISO, `YYYY-MM-DDTHH:mm`, `YYYY-MM-DD`, `DD/MM/AAAA` e `DD/MM/AAAA HH:mm`.
 * Retorna `null` se estiver vazia ou incompleta.
 */
export function parseEventDateTimeMs(
  raw?: string | null,
  isEnd = false
): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Formato brasileiro: DD/MM/AAAA [HH:mm] ou DD/MM/AAAA às HH:mm
  const brMatch = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,]+(?:[àa]s\s+)?(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/i
  );
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = Number(brMatch[3]);
    const hasTime = brMatch[4] !== undefined;
    const hour = hasTime ? Number(brMatch[4]) : isEnd ? 23 : 0;
    const minute = hasTime ? Number(brMatch[5]) : isEnd ? 59 : 0;
    const second = brMatch[6] !== undefined ? Number(brMatch[6]) : isEnd ? 59 : 0;
    const ms = isEnd && !hasTime ? 999 : 0;
    const dt = new Date(year, month - 1, day, hour, minute, second, ms);
    if (
      dt.getFullYear() === year &&
      dt.getMonth() === month - 1 &&
      dt.getDate() === day
    ) {
      return dt.getTime();
    }
    return null;
  }

  // Apenas data ISO: YYYY-MM-DD (em horário local, evitando recuo de fuso UTC)
  const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    const year = Number(isoDateOnly[1]);
    const month = Number(isoDateOnly[2]);
    const day = Number(isoDateOnly[3]);
    const dt = isEnd
      ? new Date(year, month - 1, day, 23, 59, 59, 999)
      : new Date(year, month - 1, day, 0, 0, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  // Input datetime-local sem fuso: YYYY-MM-DDTHH:mm[:ss] (força horário local)
  const localDtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?$/
  );
  if (localDtMatch) {
    const year = Number(localDtMatch[1]);
    const month = Number(localDtMatch[2]);
    const day = Number(localDtMatch[3]);
    const hour = Number(localDtMatch[4]);
    const minute = Number(localDtMatch[5]);
    const second = localDtMatch[6] !== undefined ? Number(localDtMatch[6]) : 0;
    const dt = new Date(year, month - 1, day, hour, minute, second, 0);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  // ISO completo com timezone (Z ou +/-HH:mm)
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isEventActiveAndNotExpired(
  event: CityEvent,
  nowMs: number = Date.now()
): boolean {
  if (normalizeEventStatus(event.status) !== 'ativo') return false;
  const endMs = parseEventDateTimeMs(event.endDateTime, true);
  // Se a data final estiver vazia ou incompleta, exibe normalmente até ser removido
  if (endMs === null) return true;
  return endMs > nowMs;
}

export function isEventHighlighted(
  event: CityEvent,
  stores: ManagedStoreItem[]
): boolean {
  if (event.isFeatured) return true;
  if (!event.storeId) return false;
  const linked = stores.find((s) => s.id === event.storeId);
  if (!linked || linked.status !== 'ativo') return false;
  return (linked.plan ?? linked.planTier ?? 'basico') === 'master';
}

export function sortEventsForPublic(
  events: CityEvent[],
  stores: ManagedStoreItem[]
): CityEvent[] {
  return [...events].sort((a, b) => {
    const aHighlight = isEventHighlighted(a, stores) ? 1 : 0;
    const bHighlight = isEventHighlighted(b, stores) ? 1 : 0;
    if (aHighlight !== bHighlight) return bHighlight - aHighlight;
    const aStart = parseEventDateTimeMs(a.startDateTime, false);
    const bStart = parseEventDateTimeMs(b.startDateTime, false);
    const safeA = aStart !== null ? aStart : Number.MAX_SAFE_INTEGER;
    const safeB = bStart !== null ? bStart : Number.MAX_SAFE_INTEGER;
    return safeA - safeB;
  });
}

export interface AchouLocalState {
  cities: CityRecord[];
  stores: ManagedStoreItem[];
  banners: ManagedBanner[];
  utilityBars: Record<string, UtilityBarConfig>;
  officialContact: OfficialContactConfig;
  notices: CityNotice[];
  events: CityEvent[];
  maintenance: MaintenanceConfig;
}

export const STATE_STORAGE_KEY = 'achou_local_data_v1';
export const ADMIN_SESSION_KEY = 'achou_local_admin_session_v1';
const STORE_SEED_SYNC_KEY = 'achou_local_seed_sync_astolfo_v3';
const UTILITY_SYNC_KEY = 'achou_local_utility_sync_v3';
const HEADER_BANNER_SYNC_KEY = 'achou_local_header_banner_sync_v3';

const SYNCED_ASTOLFO_IDS = new Set([
  'quitanda-do-tico',
  'oliveira-gardens',
  'portoclin',
  'pet-shop-e-o-bicho',
  'drogaria-ideal',
  'bar-e-espetaria-do-juninho',
  'farma-center',
  'drogaria-portuense',
  'mercado-aparecida',
  'drogaria-central',
  'padaria-ouro-preto',
]);

// Credenciais configuradas pelo proprietário para acesso local ao painel
const ADMIN_USER = 'gilbertosouza';
const ADMIN_PASS = 'g25oli66';

const DEFAULT_LEGACY_URLS: Record<string, string> = {
  'drogaria-portuense': '/empresa/drogaria-portuense.html',
  'drogaria-ideal': '/empresa/drogaria-ideal.html',
  'farma-center': '/empresa/farma-center.html',
  'drogaria-central': '/empresa/drogaria-minas-gerais.html',
  'quitanda-do-tico': '/empresa/quitanda-do-tico.html',
  'bar-e-espetaria-do-juninho': '/empresa/bar-e-espetaria-do-juninho.html',
  'pet-shop-e-o-bicho': '/empresa/pet-shop-e-o-bicho.html',
  'casarao-do-estilo': '/empresa/casarao-do-estilo.html',
};

const DEFAULT_SEARCH_ALIASES: Record<string, string> = {
  'drogaria-portuense': 'farmacia portuense remedio centro pedro dutra',
  'drogaria-ideal': 'farmacia ideal alencar ribeiro remedio',
  'farma-center': 'farmacia popular perfumaria drogaria centro',
  'quitanda-do-tico': 'hortifruti verdura fruta feijao tropeiro domingo frango',
  'bar-e-espetaria-do-juninho': 'espetinho churrasco cerveja bar juninho brasa',
  'pet-shop-e-o-bicho': 'racao banho tosa cachorro gato petshop',
  'casarao-do-estilo': 'roupas moda linho camisa vestido boutique',
};

export function slugifyText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getDefaultSkylinePreset(slug: string): SkylinePreset {
  if (slug === 'astolfo-dutra-mg') return 'astolfo-dutra';
  if (slug === 'dona-euzebia-mg') return 'dona-euzebia';
  if (slug === 'cataguases-mg') return 'cataguases';
  return 'default';
}

function getDefaultGallery3dPreset(slug: string): Gallery3dPreset {
  if (slug === 'astolfo-dutra-mg') return 'maquete-achou-local';
  if (slug === 'dona-euzebia-mg') return 'centro-comercial-neon';
  if (slug === 'cataguases-mg') return 'metropole-laranja';
  return 'maquete-achou-local';
}

export function buildDefaultState(): AchouLocalState {
  const cities: CityRecord[] = CITIES.map((city) => ({
    ...city,
    gpsRadiusKm: 15,
    status: 'ativa',
    headerMode: 'galeria3d',
    gallery3dPreset: getDefaultGallery3dPreset(city.slug),
    banner_cidade_url: null,
    skylinePreset: getDefaultSkylinePreset(city.slug),
    customSkylineSvg: null,
  }));

  const stores: ManagedStoreItem[] = STORES.map((store) => ({
    ...store,
    slug: store.id,
    status: UNREGISTERED_DUTY_PHARMACY_IDS.has(store.id)
      ? 'ativo'
      : store.vitrineAutorizada === false
        ? 'pendente'
        : 'ativo',
    searchAliases: DEFAULT_SEARCH_ALIASES[store.id] ?? '',
    legacyEdirectoryUrl: DEFAULT_LEGACY_URLS[store.id] ?? '',
  }));

  const banners: ManagedBanner[] = SPONSORED_BANNERS.map((banner, index) => ({
    ...banner,
    order: index,
    status: 'ativo',
  }));

  const utilityBars: Record<string, UtilityBarConfig> = {};
  for (const city of cities) {
    const cityPharmacies =
      city.slug === 'astolfo-dutra-mg'
        ? ALL_ASTOLFO_DUTY_PHARMACY_IDS.filter((id) =>
            stores.some((s) => s.id === id && s.city_slug === city.slug)
          )
        : stores
            .filter((s) => s.city_slug === city.slug && s.category === 'Farmácia')
            .map((s) => s.id);
    utilityBars[city.slug] = {
      title: 'FARMÁCIAS',
      storeIds: cityPharmacies,
    };
  }

  return {
    cities,
    stores,
    banners,
    utilityBars,
    officialContact: { ...DEFAULT_OFFICIAL_CONTACT },
    notices: [],
    events: [],
    maintenance: { ...DEFAULT_MAINTENANCE_CONFIG },
  };
}

export function loadAchouLocalState(): AchouLocalState {
  const defaults = buildDefaultState();
  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AchouLocalState>;

    const needsHeaderBannerSync =
      window.localStorage.getItem(HEADER_BANNER_SYNC_KEY) !== '1';

    const cities =
      Array.isArray(parsed.cities) && parsed.cities.length > 0
        ? parsed.cities.map((c): CityRecord => {
            const rawHeaderMode: HeaderVisualMode =
              c.headerMode === 'foto'
                ? 'foto'
                : c.headerMode === 'galeria3d'
                  ? 'galeria3d'
                  : 'neon';
            const upgradedHeaderMode: HeaderVisualMode =
              needsHeaderBannerSync && rawHeaderMode !== 'foto'
                ? 'galeria3d'
                : rawHeaderMode;
            const upgradedPreset: Gallery3dPreset =
              needsHeaderBannerSync && rawHeaderMode !== 'foto'
                ? getDefaultGallery3dPreset(c.slug)
                : GALLERY_3D_SCENES.some((s) => s.id === c.gallery3dPreset)
                  ? c.gallery3dPreset
                  : getDefaultGallery3dPreset(c.slug);

            return {
              ...c,
              gpsRadiusKm: Number.isFinite(c.gpsRadiusKm) ? c.gpsRadiusKm : 15,
              status: (c.status === 'em_implantacao' ? 'em_implantacao' : 'ativa') as CityStatus,
              headerMode: upgradedHeaderMode,
              gallery3dPreset: upgradedPreset,
              banner_cidade_url: c.banner_cidade_url ?? null,
              skylinePreset: c.skylinePreset ?? getDefaultSkylinePreset(c.slug),
              customSkylineSvg: c.customSkylineSvg ?? null,
            };
          })
        : defaults.cities;

    if (needsHeaderBannerSync) {
      try {
        window.localStorage.setItem(
          STATE_STORAGE_KEY,
          JSON.stringify({ ...parsed, cities })
        );
        window.localStorage.setItem(HEADER_BANNER_SYNC_KEY, '1');
      } catch {
        // Ignore storage quota errors
      }
    }

    // Garante que lojas novas do catálogo estático apareçam mesmo se houver estado salvo antigo
    // e aplica uma única vez a atualização cadastral dos 8 estabelecimentos reais de Astolfo Dutra
    let stores: ManagedStoreItem[] = defaults.stores;
    if (Array.isArray(parsed.stores) && parsed.stores.length > 0) {
      const defaultsById = new Map(defaults.stores.map((d) => [d.id, d]));
      const needsAstolfoSync = window.localStorage.getItem(STORE_SEED_SYNC_KEY) !== '1';
      const savedIds = new Set(parsed.stores.map((s) => s.id));
      const missingDefaults = defaults.stores.filter((s) => !savedIds.has(s.id));

      stores = [...parsed.stores, ...missingDefaults].map((s) => {
        const fresh = defaultsById.get(s.id);
        const merged: ManagedStoreItem =
          needsAstolfoSync && fresh && SYNCED_ASTOLFO_IDS.has(s.id)
            ? {
                ...s,
                name: fresh.name,
                lat: fresh.lat,
                lng: fresh.lng,
                address: fresh.address,
                facadeCaption: fresh.facadeCaption,
                hoursText: fresh.hoursText,
                schedule: fresh.schedule,
                serviceInfo: fresh.serviceInfo,
                deal: {
                  ...s.deal,
                  description: fresh.deal.description,
                  unit: fresh.deal.unit,
                },
                telefone: fresh.telefone,
                landlineDisplay: fresh.landlineDisplay,
                whatsapp: fresh.whatsapp,
                whatsappNumber: fresh.whatsappNumber,
                whatsappDisplay: fresh.whatsappDisplay,
                instagram: fresh.instagram,
                instagramUrl: fresh.instagramUrl,
                externalContactUrl: fresh.externalContactUrl,
                sellerName: fresh.sellerName,
              }
            : s;

        return {
          ...merged,
          slug: merged.slug || merged.id,
          status:
            merged.status === 'pendente' ||
            merged.status === 'ativo' ||
            merged.status === 'pausado'
              ? merged.status
              : 'ativo',
        };
      });

      if (needsAstolfoSync) {
        const defaultBannersById = new Map(defaults.banners.map((b) => [b.id, b]));
        const syncedBanners = Array.isArray(parsed.banners)
          ? parsed.banners.map((b) => {
              const freshBanner = defaultBannersById.get(b.id);
              if (freshBanner && SYNCED_ASTOLFO_IDS.has(b.storeId)) {
                return {
                  ...b,
                  subtitle: freshBanner.subtitle,
                  accentLabel: freshBanner.accentLabel,
                  whatsappUrl: freshBanner.whatsappUrl ?? b.whatsappUrl,
                };
              }
              return b;
            })
          : defaults.banners;
        try {
          window.localStorage.setItem(
            STATE_STORAGE_KEY,
            JSON.stringify({ ...parsed, stores, banners: syncedBanners })
          );
          window.localStorage.setItem(STORE_SEED_SYNC_KEY, '1');
        } catch {
          // Ignore storage quota errors
        }
        parsed.banners = syncedBanners;
      }
    }

    const banners: ManagedBanner[] =
      Array.isArray(parsed.banners) && parsed.banners.length > 0
        ? [...parsed.banners]
            .map((b, idx): ManagedBanner => ({
              ...b,
              order: Number.isFinite(b.order) ? b.order : idx,
              status:
                b.status === 'pendente' || b.status === 'pausado' || b.status === 'ativo'
                  ? b.status
                  : 'ativo',
            }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        : defaults.banners;

    const utilityBars: Record<string, UtilityBarConfig> = {
      ...defaults.utilityBars,
      ...(parsed.utilityBars && typeof parsed.utilityBars === 'object'
        ? parsed.utilityBars
        : {}),
    };

    const allowedAstolfoSet = new Set(ALL_ASTOLFO_DUTY_PHARMACY_IDS);
    const needsUtilitySync = window.localStorage.getItem(UTILITY_SYNC_KEY) !== '1';
    if (needsUtilitySync && utilityBars['astolfo-dutra-mg']) {
      const cleanedIds = ALL_ASTOLFO_DUTY_PHARMACY_IDS.filter((id) =>
        stores.some((s) => s.id === id && s.city_slug === 'astolfo-dutra-mg')
      );
      utilityBars['astolfo-dutra-mg'] = {
        ...utilityBars['astolfo-dutra-mg'],
        title: utilityBars['astolfo-dutra-mg'].title || 'FARMÁCIAS',
        storeIds: cleanedIds,
      };
      try {
        window.localStorage.setItem(
          STATE_STORAGE_KEY,
          JSON.stringify({ ...parsed, cities, stores, banners, utilityBars })
        );
        window.localStorage.setItem(UTILITY_SYNC_KEY, '1');
      } catch {
        // Ignore storage quota errors
      }
    } else if (utilityBars['astolfo-dutra-mg']) {
      utilityBars['astolfo-dutra-mg'] = {
        ...utilityBars['astolfo-dutra-mg'],
        storeIds: utilityBars['astolfo-dutra-mg'].storeIds.filter((id) =>
          allowedAstolfoSet.has(id)
        ),
      };
    }

    const rawContact = parsed.officialContact;
    const rawEmail =
      rawContact && typeof rawContact.email === 'string'
        ? rawContact.email.trim()
        : '';
    const officialContact: OfficialContactConfig =
      rawContact && typeof rawContact === 'object'
        ? {
            email:
              rawEmail && rawEmail.toLowerCase() !== 'contato@achoulocal.com.br'
                ? rawEmail
                : DEFAULT_OFFICIAL_CONTACT.email,
            whatsappNumber:
              typeof rawContact.whatsappNumber === 'string' &&
              rawContact.whatsappNumber.replace(/\D/g, '')
                ? normalizeWhatsappDigits(rawContact.whatsappNumber)
                : DEFAULT_OFFICIAL_CONTACT.whatsappNumber,
            whatsappDisplay:
              typeof rawContact.whatsappDisplay === 'string' &&
              rawContact.whatsappDisplay.trim()
                ? rawContact.whatsappDisplay.trim()
                : formatWhatsappDisplay(
                    typeof rawContact.whatsappNumber === 'string'
                      ? rawContact.whatsappNumber
                      : DEFAULT_OFFICIAL_CONTACT.whatsappNumber
                  ),
          }
        : { ...DEFAULT_OFFICIAL_CONTACT };

    const notices: CityNotice[] = Array.isArray(parsed.notices)
      ? parsed.notices
          .filter(
            (n): n is CityNotice =>
              Boolean(n) &&
              typeof n === 'object' &&
              typeof n.id === 'string' &&
              typeof n.city_slug === 'string' &&
              typeof n.title === 'string' &&
              typeof n.message === 'string'
          )
          .map((n): CityNotice => ({
            ...n,
            type: n.type === 'loja_master' ? 'loja_master' : 'institucional',
            status:
              n.status === 'pendente' || n.status === 'pausado' || n.status === 'ativo'
                ? n.status
                : 'pendente',
            createdAt:
              typeof n.createdAt === 'string' && n.createdAt
                ? n.createdAt
                : new Date().toISOString(),
          }))
      : [];

    const events: CityEvent[] = Array.isArray(parsed.events)
      ? parsed.events
          .filter(
            (ev): ev is CityEvent =>
              Boolean(ev) &&
              typeof ev === 'object' &&
              typeof ev.id === 'string' &&
              typeof ev.city_slug === 'string' &&
              typeof ev.title === 'string'
          )
          .map((ev): CityEvent => ({
            ...ev,
            city_slug: ev.city_slug.trim().toLowerCase(),
            startDateTime:
              typeof ev.startDateTime === 'string' ? ev.startDateTime.trim() : '',
            endDateTime:
              typeof ev.endDateTime === 'string' ? ev.endDateTime.trim() : '',
            location: typeof ev.location === 'string' ? ev.location : '',
            description: typeof ev.description === 'string' ? ev.description : '',
            imageUrl:
              typeof ev.imageUrl === 'string' && ev.imageUrl.trim()
                ? ev.imageUrl.trim()
                : undefined,
            whatsappNumber:
              typeof ev.whatsappNumber === 'string' && ev.whatsappNumber.replace(/\D/g, '')
                ? normalizeWhatsappDigits(ev.whatsappNumber)
                : undefined,
            storeId:
              typeof ev.storeId === 'string' && ev.storeId.trim()
                ? ev.storeId.trim()
                : undefined,
            lat: typeof ev.lat === 'number' && Number.isFinite(ev.lat) ? ev.lat : undefined,
            lng: typeof ev.lng === 'number' && Number.isFinite(ev.lng) ? ev.lng : undefined,
            isFeatured: Boolean(ev.isFeatured),
            status: normalizeEventStatus(ev.status),
            createdAt:
              typeof ev.createdAt === 'string' && ev.createdAt
                ? ev.createdAt
                : new Date().toISOString(),
          }))
      : [];

    const rawMaintenance = parsed.maintenance;
    const maintenance: MaintenanceConfig = {
      enabled: Boolean(rawMaintenance?.enabled),
      message:
        typeof rawMaintenance?.message === 'string' && rawMaintenance.message.trim()
          ? rawMaintenance.message
          : DEFAULT_MAINTENANCE_MESSAGE,
      updatedAt:
        typeof rawMaintenance?.updatedAt === 'string' && rawMaintenance.updatedAt
          ? rawMaintenance.updatedAt
          : undefined,
    };

    return { cities, stores, banners, utilityBars, officialContact, notices, events, maintenance };
  } catch {
    return defaults;
  }
}

export function saveAchouLocalState(state: AchouLocalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded — ignore gracefully
  }
}

export function resetAchouLocalState(): AchouLocalState {
  const defaults = buildDefaultState();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STATE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return defaults;
}

export function isAdminAuthenticated(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { authenticated?: boolean; user?: string };
    return parsed.authenticated === true && parsed.user === ADMIN_USER;
  } catch {
    return false;
  }
}

export function authenticateAdmin(username: string, password: string): boolean {
  const ok = username.trim().toLowerCase() === ADMIN_USER && password === ADMIN_PASS;
  if (ok && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        ADMIN_SESSION_KEY,
        JSON.stringify({
          authenticated: true,
          user: ADMIN_USER,
          signedInAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  }
  return ok;
}

export function signOutAdmin(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getAdminDisplayUser(): string {
  return ADMIN_USER;
}
