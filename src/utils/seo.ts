import type { CityRecord, ManagedStoreItem } from '../services/achouLocalStore';

const JSONLD_SCRIPT_ID = 'achou-local-jsonld';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export interface GeneratedSeoPreview {
  title: string;
  description: string;
  jsonLd: Record<string, unknown>;
}

export function generateCitySeo(city: CityRecord): GeneratedSeoPreview {
  const title = `Achou Local — ${city.nome} (${city.uf}) • Comércio no Mapa ao Vivo`;
  const description = `Encontre farmácias, padarias, mercados, moda, bares e serviços abertos agora em ${city.nome} – ${city.uf} no mapa interativo do Achou Local.`;
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `Achou Local — ${city.nome} (${city.uf})`,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'All',
    description,
    areaServed: {
      '@type': 'City',
      name: city.nome,
      address: {
        '@type': 'PostalAddress',
        addressLocality: city.nome,
        addressRegion: city.uf,
        addressCountry: 'BR',
      },
    },
  };
  return { title, description, jsonLd };
}

export function generateStoreSeo(
  store: ManagedStoreItem,
  city?: CityRecord
): GeneratedSeoPreview {
  const cityLabel = city ? `${city.nome} – ${city.uf}` : store.city_slug;
  const title = `${store.name} (${store.category}) em ${cityLabel} | Achou Local`;
  const description = `${store.name} — ${store.category} em ${store.address}. Horário: ${store.hoursText}. Confira contato, ofertas e localização ao vivo no Achou Local.`;
  const telephone = store.telefone ?? store.landlineDisplay ?? store.whatsappDisplay ?? undefined;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: store.name,
    description,
    image: store.logoUrl ?? store.facadePhoto,
    telephone: telephone || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: store.address,
      addressLocality: city?.nome ?? '',
      addressRegion: city?.uf ?? 'MG',
      addressCountry: 'BR',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: store.lat,
      longitude: store.lng,
    },
    openingHours: store.hoursText,
    priceRange: '$$',
  };
  if (store.instagramUrl ?? store.instagram) {
    jsonLd.sameAs = [store.instagramUrl ?? store.instagram];
  }
  return { title, description, jsonLd };
}

export function applySeoToDocument(seo: GeneratedSeoPreview): void {
  if (typeof document === 'undefined') return;
  document.title = seo.title;
  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('property', 'og:title', seo.title);
  upsertMetaTag('property', 'og:description', seo.description);
  upsertMetaTag('name', 'twitter:title', seo.title);
  upsertMetaTag('name', 'twitter:description', seo.description);

  let script = document.getElementById(JSONLD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = JSONLD_SCRIPT_ID;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(seo.jsonLd);
}

export function normalizeLegacyPath(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';
  try {
    if (/^https?:\/\//i.test(cleaned)) {
      return new URL(cleaned).pathname.replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }
  return (`/${cleaned.replace(/^\/+/, '')}`).replace(/\/+$/, '');
}

/**
 * Verifica se a URL atual corresponde a uma URL antiga do eDirectory ou contém ?cidade=&loja=.
 * Caso encontre uma URL antiga, faz redirecionamento limpo via history.replaceState.
 */
export function resolveInitialStoreRedirect(
  stores: ManagedStoreItem[]
): { citySlug: string; storeId: string } | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const lojaParam = params.get('loja');
  if (lojaParam) {
    const match = stores.find(
      (s) => s.id === lojaParam || s.slug === lojaParam
    );
    if (match) {
      return { citySlug: match.city_slug, storeId: match.id };
    }
  }

  const currentPath = normalizeLegacyPath(window.location.pathname);
  if (!currentPath || currentPath === '/' || currentPath === '/admin') {
    return null;
  }

  const legacyMatch = stores.find((s) => {
    if (!s.legacyEdirectoryUrl) return false;
    return normalizeLegacyPath(s.legacyEdirectoryUrl) === currentPath;
  });

  if (legacyMatch) {
    const targetUrl = `/?cidade=${encodeURIComponent(legacyMatch.city_slug)}&loja=${encodeURIComponent(legacyMatch.slug || legacyMatch.id)}`;
    window.history.replaceState(null, '', targetUrl);
    return { citySlug: legacyMatch.city_slug, storeId: legacyMatch.id };
  }

  return null;
}

export function buildStoreMapRedirectUrl(store: ManagedStoreItem): string {
  return `/?cidade=${encodeURIComponent(store.city_slug)}&loja=${encodeURIComponent(store.slug || store.id)}`;
}
