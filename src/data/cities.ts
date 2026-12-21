export interface CityConfig {
  slug: string;
  nome: string;
  uf: string;
  codigoIbge?: number;
  latitude: number;
  longitude: number;
  zoom: number;
}

export const DEFAULT_CITY_SLUG = 'astolfo-dutra-mg';

/**
 * Dicionário centralizado de cidades suportadas pelo Achou Local.
 * Preparado para ser alimentado dinamicamente por API / Supabase no futuro.
 */
export const CITIES: CityConfig[] = [
  {
    slug: 'astolfo-dutra-mg',
    nome: 'Astolfo Dutra',
    uf: 'MG',
    latitude: -21.3106,
    longitude: -42.8639,
    zoom: 15,
  },
  {
    slug: 'dona-euzebia-mg',
    nome: 'Dona Euzébia',
    uf: 'MG',
    latitude: -21.3189,
    longitude: -42.8117,
    zoom: 15,
  },
  {
    slug: 'cataguases-mg',
    nome: 'Cataguases',
    uf: 'MG',
    latitude: -21.38929,
    longitude: -42.69364,
    zoom: 16,
  },
];

export function buildCitiesBySlug(cities: CityConfig[]): Record<string, CityConfig> {
  return cities.reduce<Record<string, CityConfig>>((acc, city) => {
    acc[city.slug] = city;
    return acc;
  }, {});
}

export const CITIES_BY_SLUG: Record<string, CityConfig> = buildCitiesBySlug(CITIES);

/**
 * Ponto de extensão preparado para leitura futura de cidades via Supabase ou backend REST.
 */
export async function fetchCitiesCatalog(): Promise<CityConfig[]> {
  return CITIES;
}

export function formatCityDisplay(city: CityConfig): string {
  return `${city.nome} — ${city.uf}`;
}

export function formatCityHeader(city: CityConfig): string {
  return `Centro de ${city.nome} — ${city.uf}`;
}

export function getCityBySlug(
  slug: string | null | undefined,
  citiesMap: Record<string, CityConfig> = CITIES_BY_SLUG
): CityConfig | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return citiesMap[normalized] ?? null;
}

/**
 * Fórmula de Haversine para calcular distância em quilômetros entre dois pontos geográficos.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const EARTH_RADIUS_KM = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Retorna a cidade cadastrada mais próxima dentro do raio máximo (padrão 15 km).
 */
export function findNearestCityWithinRadius(
  latitude: number,
  longitude: number,
  cities: CityConfig[] = CITIES,
  maxRadiusKm = 15
): { city: CityConfig; distanceKm: number } | null {
  let bestMatch: { city: CityConfig; distanceKm: number } | null = null;

  for (const city of cities) {
    const dist = haversineDistanceKm(latitude, longitude, city.latitude, city.longitude);
    if (dist <= maxRadiusKm && (!bestMatch || dist < bestMatch.distanceKm)) {
      bestMatch = { city, distanceKm: dist };
    }
  }

  return bestMatch;
}

/**
 * Lê ?cidade=<slug> ou rota /<slug> da URL atual.
 */
export function readCitySlugFromUrl(
  citiesMap: Record<string, CityConfig> = CITIES_BY_SLUG
): string | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get('cidade');
  if (getCityBySlug(querySlug, citiesMap)) {
    return querySlug!.trim().toLowerCase();
  }

  const pathSlug = window.location.pathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')[0];

  if (getCityBySlug(pathSlug, citiesMap)) {
    return pathSlug.toLowerCase();
  }

  return null;
}

/**
 * Atualiza a URL sem recarregar a página via window.history.replaceState.
 */
export function syncCitySlugInUrl(slug: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('cidade', slug);
  if (url.pathname !== '/') {
    url.pathname = '/';
  }
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}
