export interface IbgeUf {
  id: number;
  sigla: string;
  nome: string;
}

export interface IbgeMunicipality {
  id: number;
  nome: string;
  uf: string;
}

export interface MunicipalityCoordinates {
  latitude: number;
  longitude: number;
  source: 'google-maps' | 'nominatim';
}

/**
 * Lista oficial das 27 UFs do Brasil (IBGE) em ordem alfabética de sigla.
 * Usada como catálogo imediato e fallback caso a API do IBGE esteja indisponível.
 */
export const BRAZIL_UFS_FALLBACK: readonly IbgeUf[] = [
  { id: 12, sigla: 'AC', nome: 'Acre' },
  { id: 27, sigla: 'AL', nome: 'Alagoas' },
  { id: 13, sigla: 'AM', nome: 'Amazonas' },
  { id: 16, sigla: 'AP', nome: 'Amapá' },
  { id: 29, sigla: 'BA', nome: 'Bahia' },
  { id: 23, sigla: 'CE', nome: 'Ceará' },
  { id: 53, sigla: 'DF', nome: 'Distrito Federal' },
  { id: 32, sigla: 'ES', nome: 'Espírito Santo' },
  { id: 52, sigla: 'GO', nome: 'Goiás' },
  { id: 21, sigla: 'MA', nome: 'Maranhão' },
  { id: 31, sigla: 'MG', nome: 'Minas Gerais' },
  { id: 50, sigla: 'MS', nome: 'Mato Grosso do Sul' },
  { id: 51, sigla: 'MT', nome: 'Mato Grosso' },
  { id: 15, sigla: 'PA', nome: 'Pará' },
  { id: 25, sigla: 'PB', nome: 'Paraíba' },
  { id: 26, sigla: 'PE', nome: 'Pernambuco' },
  { id: 22, sigla: 'PI', nome: 'Piauí' },
  { id: 41, sigla: 'PR', nome: 'Paraná' },
  { id: 33, sigla: 'RJ', nome: 'Rio de Janeiro' },
  { id: 24, sigla: 'RN', nome: 'Rio Grande do Norte' },
  { id: 11, sigla: 'RO', nome: 'Rondônia' },
  { id: 14, sigla: 'RR', nome: 'Roraima' },
  { id: 43, sigla: 'RS', nome: 'Rio Grande do Sul' },
  { id: 42, sigla: 'SC', nome: 'Santa Catarina' },
  { id: 28, sigla: 'SE', nome: 'Sergipe' },
  { id: 35, sigla: 'SP', nome: 'São Paulo' },
  { id: 17, sigla: 'TO', nome: 'Tocantins' },
];

const IBGE_BASE_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades';
const ALL_MUNICIPALITIES_STORAGE_KEY = 'achou_local_br_municipalities_v1';
const ALL_MUNICIPALITIES_TTL_MS = 30 * 24 * 60 * 60 * 1000;

let cachedUfs: IbgeUf[] | null = null;
const municipalitiesCache = new Map<string, IbgeMunicipality[]>();
let allMunicipalitiesMemCache: IbgeMunicipality[] | null = null;
let allMunicipalitiesInFlight: Promise<IbgeMunicipality[]> | null = null;

type CompactMunicipalityTuple = [id: number, nome: string, uf: string];

export function normalizeIbgeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export async function fetchIbgeUfs(): Promise<IbgeUf[]> {
  if (cachedUfs) return cachedUfs;
  try {
    const response = await fetch(`${IBGE_BASE_URL}/estados?orderBy=sigla`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as Array<{ id: number; sigla: string; nome: string }>;
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Lista de UFs vazia');
    }
    const sorted = data
      .map((item) => ({
        id: Number(item.id),
        sigla: String(item.sigla).toUpperCase(),
        nome: String(item.nome),
      }))
      .sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR'));
    cachedUfs = sorted;
    return sorted;
  } catch {
    return [...BRAZIL_UFS_FALLBACK];
  }
}

export async function fetchIbgeMunicipalitiesByUf(ufSigla: string): Promise<IbgeMunicipality[]> {
  const uf = ufSigla.trim().toUpperCase();
  if (!uf) return [];
  const cached = municipalitiesCache.get(uf);
  if (cached) return cached;

  const response = await fetch(`${IBGE_BASE_URL}/estados/${encodeURIComponent(uf)}/municipios?orderBy=nome`);
  if (!response.ok) {
    throw new Error(`Falha ao carregar municípios de ${uf} (HTTP ${response.status})`);
  }
  const data = (await response.json()) as Array<{ id: number; nome: string }>;
  const list = data
    .map((item) => ({
      id: Number(item.id),
      nome: String(item.nome).trim(),
      uf,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  municipalitiesCache.set(uf, list);
  return list;
}

function readAllMunicipalitiesFromStorage(): IbgeMunicipality[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ALL_MUNICIPALITIES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      savedAt?: number;
      items?: CompactMunicipalityTuple[];
    };
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > ALL_MUNICIPALITIES_TTL_MS ||
      !Array.isArray(parsed.items) ||
      parsed.items.length < 5000
    ) {
      return null;
    }
    return parsed.items.map(([id, nome, uf]) => ({ id, nome, uf }));
  } catch {
    return null;
  }
}

function saveAllMunicipalitiesToStorage(list: IbgeMunicipality[]): void {
  if (typeof window === 'undefined') return;
  try {
    const items: CompactMunicipalityTuple[] = list.map((m) => [m.id, m.nome, m.uf]);
    window.localStorage.setItem(
      ALL_MUNICIPALITIES_STORAGE_KEY,
      JSON.stringify({ savedAt: Date.now(), items })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Carrega em segundo plano todos os 5.570 municípios brasileiros da base oficial
 * e mantém cache compacto em localStorage para busca instantânea.
 */
export async function fetchAllBrazilMunicipalities(): Promise<IbgeMunicipality[]> {
  if (allMunicipalitiesMemCache) return allMunicipalitiesMemCache;

  const fromStorage = readAllMunicipalitiesFromStorage();
  if (fromStorage) {
    allMunicipalitiesMemCache = fromStorage;
    return fromStorage;
  }

  if (allMunicipalitiesInFlight) return allMunicipalitiesInFlight;

  allMunicipalitiesInFlight = (async () => {
    try {
      const response = await fetch(`${IBGE_BASE_URL}/municipios`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as Array<{
        id: number;
        nome: string;
        microrregiao?: {
          mesorregiao?: {
            UF?: {
              sigla?: string;
            };
          };
        };
        'regiao-imediata'?: {
          'regiao-intermediaria'?: {
            UF?: {
              sigla?: string;
            };
          };
        };
      }>;

      const list: IbgeMunicipality[] = [];
      for (const item of data) {
        const uf =
          item.microrregiao?.mesorregiao?.UF?.sigla ??
          item['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla ??
          '';
        if (!uf || !item.nome) continue;
        list.push({
          id: Number(item.id),
          nome: String(item.nome).trim(),
          uf: String(uf).toUpperCase(),
        });
      }

      if (list.length > 0) {
        allMunicipalitiesMemCache = list;
        saveAllMunicipalitiesToStorage(list);
      }
      return list;
    } catch {
      return [];
    } finally {
      allMunicipalitiesInFlight = null;
    }
  })();

  return allMunicipalitiesInFlight;
}

interface GoogleGeocoderLike {
  geocode: (
    request: { address: string; componentRestrictions?: { country: string; administrativeArea?: string } },
    callback: (
      results: Array<{
        geometry?: {
          location?: {
            lat: () => number;
            lng: () => number;
          };
        };
      }> | null,
      status: string
    ) => void
  ) => void;
}

function getGoogleGeocoder(): GoogleGeocoderLike | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as {
    google?: { maps?: { Geocoder?: new () => GoogleGeocoderLike } };
  }).google;
  if (!g?.maps?.Geocoder) return null;
  try {
    return new g.maps.Geocoder();
  } catch {
    return null;
  }
}

async function geocodeViaGoogleMaps(
  nome: string,
  uf: string
): Promise<MunicipalityCoordinates | null> {
  const geocoder = getGoogleGeocoder();
  if (!geocoder) return null;

  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 5000);

    geocoder.geocode(
      {
        address: `${nome}, ${uf}, Brasil`,
        componentRestrictions: {
          country: 'BR',
          administrativeArea: uf,
        },
      },
      (results, status) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (status === 'OK' && results?.[0]?.geometry?.location) {
          const loc = results[0].geometry.location;
          const lat = Number(loc.lat().toFixed(6));
          const lng = Number(loc.lng().toFixed(6));
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            resolve({ latitude: lat, longitude: lng, source: 'google-maps' });
            return;
          }
        }
        resolve(null);
      }
    );
  });
}

async function geocodeViaNominatim(
  nome: string,
  uf: string
): Promise<MunicipalityCoordinates | null> {
  const queries = [
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&city=${encodeURIComponent(nome)}&state=${encodeURIComponent(uf)}`,
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&q=${encodeURIComponent(`${nome}, ${uf}, Brasil`)}`,
  ];

  for (const url of queries) {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 4500) : null;
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'pt-BR',
        },
        signal: controller?.signal,
      });
      if (timer !== null) window.clearTimeout(timer);
      if (!response.ok) continue;
      const results = (await response.json()) as Array<{ lat?: string; lon?: string }>;
      const first = results?.[0];
      if (!first?.lat || !first?.lon) continue;
      const lat = Number(Number(first.lat).toFixed(6));
      const lng = Number(Number(first.lon).toFixed(6));
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { latitude: lat, longitude: lng, source: 'nominatim' };
      }
    } catch {
      // tenta a próxima URL
    }
  }
  return null;
}

const FWD_GEO_CACHE_KEY = 'achou_local_fwdgeo_cache_v1';
const REV_GEO_CACHE_KEY = 'achou_local_revgeo_cache_v1';
const GEO_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const GEO_CACHE_MAX_ENTRIES = 120;

export interface ReverseGeocodedCity {
  nome: string;
  uf: string;
  neighborhood: string | null;
}

type FwdGeoCacheEntry = {
  latitude: number;
  longitude: number;
  source: 'google-maps' | 'nominatim';
  savedAt: number;
};

type RevGeoCacheEntry = ReverseGeocodedCity & {
  savedAt: number;
};

function readGeoCacheMap<T extends { savedAt: number }>(key: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, T>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeGeoCacheEntry<T extends { savedAt: number }>(
  key: string,
  entryKey: string,
  value: T
): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readGeoCacheMap<T>(key);
    map[entryKey] = value;
    const keys = Object.keys(map);
    if (keys.length > GEO_CACHE_MAX_ENTRIES) {
      keys
        .sort((a, b) => (map[a]?.savedAt ?? 0) - (map[b]?.savedAt ?? 0))
        .slice(0, keys.length - GEO_CACHE_MAX_ENTRIES)
        .forEach((oldKey) => {
          delete map[oldKey];
        });
    }
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function resolveUfSigla(rawState?: string, isoCode?: string): string {
  if (isoCode && /^BR-[A-Z]{2}$/i.test(isoCode.trim())) {
    return isoCode.trim().slice(3).toUpperCase();
  }
  if (!rawState) return '';
  const trimmed = rawState.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const norm = normalizeIbgeSearch(trimmed);
  const found = BRAZIL_UFS_FALLBACK.find(
    (u) => normalizeIbgeSearch(u.nome) === norm || u.sigla.toLowerCase() === norm
  );
  return found?.sigla ?? '';
}

/**
 * Resolve latitude/longitude reais do centro do município brasileiro com cache local.
 * Usa Nominatim/OpenStreetMap com fallback seguro para Google Maps Geocoder.
 */
export async function resolveMunicipalityCoordinates(
  nome: string,
  uf: string
): Promise<MunicipalityCoordinates | null> {
  const cacheKey = `${normalizeIbgeSearch(nome)}|${uf.trim().toUpperCase()}`;
  const fwdCache = readGeoCacheMap<FwdGeoCacheEntry>(FWD_GEO_CACHE_KEY);
  const cached = fwdCache[cacheKey];
  if (
    cached &&
    Date.now() - cached.savedAt <= GEO_CACHE_TTL_MS &&
    Number.isFinite(cached.latitude) &&
    Number.isFinite(cached.longitude)
  ) {
    return {
      latitude: cached.latitude,
      longitude: cached.longitude,
      source: cached.source,
    };
  }

  const fromNominatim = await geocodeViaNominatim(nome, uf);
  const resolved = fromNominatim ?? (await geocodeViaGoogleMaps(nome, uf));
  if (resolved) {
    writeGeoCacheEntry<FwdGeoCacheEntry>(FWD_GEO_CACHE_KEY, cacheKey, {
      ...resolved,
      savedAt: Date.now(),
    });
  }
  return resolved;
}

/**
 * Geocodificação reversa gratuita via Nominatim/OpenStreetMap com cache local
 * (grade de ~1,1 km) para identificar município e UF em qualquer cidade do Brasil.
 */
export async function reverseGeocodeCityNominatim(
  lat: number,
  lng: number
): Promise<ReverseGeocodedCity | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const revCache = readGeoCacheMap<RevGeoCacheEntry>(REV_GEO_CACHE_KEY);
  const cached = revCache[cacheKey];
  if (cached && Date.now() - cached.savedAt <= GEO_CACHE_TTL_MS && cached.nome && cached.uf) {
    return {
      nome: cached.nome,
      uf: cached.uf,
      neighborhood: cached.neighborhood ?? null,
    };
  }

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 5000) : null;
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=pt-BR&zoom=14&addressdetails=1&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}`;
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'pt-BR',
      },
      signal: controller?.signal,
    });
    if (timer !== null) window.clearTimeout(timer);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      address?: {
        city?: string;
        town?: string;
        municipality?: string;
        village?: string;
        suburb?: string;
        neighbourhood?: string;
        quarter?: string;
        state?: string;
        'ISO3166-2-lvl4'?: string;
        country_code?: string;
      };
    };
    const addr = data?.address;
    if (!addr) return null;
    if (addr.country_code && addr.country_code.toLowerCase() !== 'br') return null;

    const nome = (
      addr.city ??
      addr.town ??
      addr.municipality ??
      addr.village ??
      ''
    ).trim();
    const uf = resolveUfSigla(addr.state, addr['ISO3166-2-lvl4']);
    if (!nome || !uf) return null;

    const neighborhood =
      (addr.neighbourhood ?? addr.suburb ?? addr.quarter ?? '').trim() || null;

    const result: ReverseGeocodedCity = { nome, uf, neighborhood };
    writeGeoCacheEntry<RevGeoCacheEntry>(REV_GEO_CACHE_KEY, cacheKey, {
      ...result,
      savedAt: Date.now(),
    });
    return result;
  } catch {
    return null;
  }
}
