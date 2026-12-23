import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import achouLocalLogoImg from '../assets/images/achou_local_logo_256.jpg';
import { haversineDistanceKm } from '../data/cities';
import {
  getGallery3dSceneUrl,
  type CityRecord,
  type SkylinePreset,
} from '../services/achouLocalStore';
import {
  fetchAllBrazilMunicipalities,
  normalizeIbgeSearch,
  type IbgeMunicipality,
} from '../services/ibge';
import { isSafeImageUrl, sanitizeSvgMarkup } from '../utils/sanitizeSvg';

export type ThemeMode = 'auto' | 'day' | 'night';

const MAX_SEARCH_RESULTS = 8;
const MAX_NEAREST_CITIES = 3;

function formatCityDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(100, Math.round((distanceKm * 1000) / 100) * 100)} m`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1).replace('.', ',')} km`;
  }
  return `${Math.round(distanceKm)} km`;
}

interface SearchEntry {
  kind: 'implanted' | 'national';
  key: string;
  nome: string;
  uf: string;
  city?: CityRecord;
  municipality?: IbgeMunicipality;
  distanceKm?: number;
}

export interface PublicHeaderNotice {
  id: string;
  badge: 'PLANTÃO 24H' | 'OFICIAL' | 'MASTER';
  title: string;
  message: string;
  createdAt?: string;
  storeId?: string;
  isDuty?: boolean;
}

interface AchouLocalHeaderProps {
  activeCity: CityRecord;
  cities: CityRecord[];
  resolvedNeighborhood: string | null;
  isCityInImplantation?: boolean;
  userCoords?: [number, number] | null;
  geoStatus?: 'idle' | 'locating' | 'ready' | 'denied';
  resolvingCity?: boolean;
  notices?: PublicHeaderNotice[];
  onSelectNotice?: (notice: PublicHeaderNotice) => void;
  onRequestLocation?: (userInitiated: boolean) => void;
  onSelectCity: (slug: string) => void;
  onSelectNationalCity?: (mun: IbgeMunicipality) => Promise<void> | void;
}

function resolveRelativeAssetUrl(url: string): string {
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

const HEADER_LOGO_FALLBACK = resolveRelativeAssetUrl('/pwa-192x192.png');

function HeaderBrandIcon() {
  const [logoSrc, setLogoSrc] = useState<string>(() =>
    resolveRelativeAssetUrl(achouLocalLogoImg)
  );
  const triedFallbackRef = useRef(false);

  return (
    <img
      src={logoSrc.trim()}
      alt="Achou Local"
      width={48}
      height={48}
      onError={() => {
        if (!triedFallbackRef.current) {
          triedFallbackRef.current = true;
          setLogoSrc(HEADER_LOGO_FALLBACK);
        }
      }}
      className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 border border-cyan-400/45 shadow-[0_0_12px_rgba(0,210,255,0.32)]"
    />
  );
}

/**
 * Marca oficial "Achou Local" em badge translúcido com ícone logo_2.jpeg,
 * tipografia ciano (#00D2FF) / esmeralda (#10B981) e selo pulsante "● AO VIVO".
 */
export function AchouLocalLogo() {
  const [logoSrc, setLogoSrc] = useState<string>(() =>
    resolveRelativeAssetUrl(achouLocalLogoImg)
  );
  const triedFallbackRef = useRef(false);

  return (
    <div className="inline-flex items-center gap-2 sm:gap-2.5 pl-1 pr-2.5 sm:pl-1.5 sm:pr-3 py-1 sm:py-1.5 rounded-xl sm:rounded-2xl bg-slate-950/85 backdrop-blur-md border border-cyan-400/40 shadow-[0_8px_24px_rgba(2,6,23,0.65),0_0_16px_rgba(0,210,255,0.16)] min-w-0 max-w-full shrink-0">
      {logoSrc?.trim() ? (
        <img
          src={logoSrc.trim()}
          alt="Achou Local"
          width={44}
          height={44}
          onError={() => {
            if (!triedFallbackRef.current) {
              triedFallbackRef.current = true;
              setLogoSrc(HEADER_LOGO_FALLBACK);
            }
          }}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl object-cover shrink-0 border border-cyan-400/35 shadow-[0_0_10px_rgba(0,210,255,0.3)]"
        />
      ) : null}

      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <span className="text-[21px] sm:text-[23px] font-extrabold tracking-tight leading-none whitespace-nowrap">
          <span className="text-[#00D2FF] drop-shadow-[0_0_10px_rgba(0,210,255,0.35)]">
            Achou
          </span>{' '}
          <span className="text-[#10B981] drop-shadow-[0_0_10px_rgba(16,185,129,0.3)]">
            Local
          </span>
        </span>

        <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#0B1322]/90 border border-emerald-400/50 text-[9px] sm:text-[10px] font-extrabold tracking-wider text-[#10B981] whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.28)]">
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-80" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#10B981]" />
          </span>
          <span>AO VIVO</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Contorno vetorial (skyline SVG) neon fino adaptado por cidade.
 */
export function CitySkylineSvg({
  preset,
  customSvg,
  citySlug,
  centered = false,
}: {
  preset: SkylinePreset;
  customSvg?: string | null;
  citySlug: string;
  centered?: boolean;
}) {
  const safeCustomSvg = useMemo(() => sanitizeSvgMarkup(customSvg), [customSvg]);
  const gradId = `skyGrad-${citySlug.replace(/[^a-z0-9]/gi, '')}`;

  if (safeCustomSvg) {
    return (
      <div
        aria-hidden="true"
        className={[
          'w-full h-full flex items-end opacity-95',
          centered ? 'justify-center' : 'justify-end opacity-90',
        ].join(' ')}
        // Conteúdo previamente sanitizado via DOMParser (apenas tags/atributos vetoriais permitidos)
        dangerouslySetInnerHTML={{ __html: safeCustomSvg }}
      />
    );
  }

  return (
    <svg
      viewBox={centered ? '100 0 560 120' : '0 0 640 120'}
      preserveAspectRatio={centered ? 'xMidYMax meet' : 'xMaxYMid slice'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="w-full h-full"
    >
      <defs>
        <linearGradient id={gradId} x1="120" y1="0" x2="640" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00D2FF" stopOpacity="0.25" />
          <stop offset="52%" stopColor="#00D2FF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {preset === 'astolfo-dutra' && (
        <g stroke={`url(#${gradId})`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {/* Curva suave do Rio Pomba embaixo */}
          <path d="M120 104 C220 88, 290 112, 390 95 C470 81, 540 106, 640 89" stroke="#00D2FF" strokeOpacity="0.8" strokeWidth="2" />
          <path d="M160 112 C250 98, 320 118, 420 103 C500 91, 560 112, 640 99" stroke="#10B981" strokeOpacity="0.55" strokeWidth="1.2" />
          {/* Skyline urbano + Igreja Matriz de Astolfo Dutra */}
          <path d="M190 92 L220 92 L220 68 L244 68 L244 92 L272 92 L272 58 L302 58 L302 92" />
          {/* Igreja Matriz (torre central com arco e cruz) */}
          <path d="M352 92 L352 54 L378 36 L404 54 L404 92" />
          <path d="M370 40 L370 22 L378 14 L386 22 L386 40" />
          <path d="M378 14 L378 6 M373 10 L383 10" stroke="#10B981" />
          <path d="M371 92 L371 72 A7 7 0 0 1 385 72 L385 92" />
          <circle cx="378" cy="52" r="4" stroke="#00D2FF" />
          {/* Casario e morros da Zona da Mata */}
          <path d="M404 92 L434 92 L434 62 L462 62 L462 92 L488 92 L488 52 L516 52 L516 92 L548 92 L548 64 L578 64 L578 92 L620 92" />
          <path d="M450 62 C495 28, 555 24, 640 50" strokeOpacity="0.45" />
          {/* Pinos conectados */}
          <path d="M287 58 C287 48, 300 44, 300 36 C300 31, 294 27, 287 27 C280 27, 274 31, 274 36 C274 44, 287 48, 287 58" strokeOpacity="0.65" />
          <circle cx="287" cy="36" r="2.6" fill="#00D2FF" stroke="none" />
          <circle cx="502" cy="40" r="3" fill="#10B981" stroke="none" />
          <circle cx="598" cy="52" r="2.5" fill="#00D2FF" stroke="none" />
          <path d="M287 36 Q335 20 378 14 Q445 14 502 40 Q552 38 598 52" strokeDasharray="3 5" strokeOpacity="0.5" strokeWidth="1.2" />
        </g>
      )}

      {preset === 'dona-euzebia' && (
        <g stroke={`url(#${gradId})`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {/* Ondas verdes / horizonte suave */}
          <path d="M130 98 C240 84, 360 102, 470 84 C540 72, 590 86, 640 76" stroke="#10B981" strokeOpacity="0.7" />
          {/* Portal e praça central */}
          <path d="M250 92 L285 92 L285 52 L318 38 L351 52 L351 92" />
          <path d="M300 92 L300 66 A18 18 0 0 1 336 66 L336 92" />
          {/* Vegetação e mudas características */}
          <path d="M405 92 L405 64" />
          <circle cx="405" cy="50" r="15" stroke="#10B981" />
          <path d="M452 92 L452 56" />
          <circle cx="452" cy="42" r="19" stroke="#10B981" />
          <circle cx="496" cy="58" r="12" stroke="#00D2FF" />
          <path d="M496 92 L496 70" />
          {/* Casas baixas e horizonte */}
          <path d="M525 92 L525 66 L552 52 L579 66 L579 92 L620 92 L620 62 L640 62" />
          <circle cx="318" cy="24" r="3" fill="#00D2FF" stroke="none" />
          <circle cx="452" cy="20" r="2.8" fill="#10B981" stroke="none" />
          <path d="M318 24 Q385 10 452 20 Q518 16 588 42" strokeDasharray="3 5" strokeOpacity="0.5" strokeWidth="1.2" />
        </g>
      )}

      {preset === 'cataguases' && (
        <g stroke={`url(#${gradId})`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          {/* Água do Rio Pomba */}
          <path d="M120 100 L640 100" stroke="#00D2FF" strokeOpacity="0.65" />
          {/* Ponte metálica com treliças */}
          <path d="M220 92 L220 56 Q315 18 410 56 L410 92" stroke="#00D2FF" strokeWidth="2" />
          <path d="M220 74 L410 74" />
          <path d="M250 74 L268 42 L286 74 L315 34 L344 74 L362 42 L380 74" strokeOpacity="0.85" />
          {/* Casario histórico e arquitetura modernista */}
          <path d="M435 92 L435 46 L468 46 L468 92 L490 92 L490 36 L526 36 L526 92 L552 92 L552 54 L594 54 L594 92 L636 92" />
          <path d="M490 48 L526 48 M490 60 L526 60 M490 72 L526 72" strokeOpacity="0.5" strokeWidth="1.1" />
          <circle cx="315" cy="22" r="3" fill="#10B981" stroke="none" />
          <circle cx="508" cy="24" r="3" fill="#00D2FF" stroke="none" />
          <path d="M315 22 Q410 6 508 24 Q560 22 606 44" strokeDasharray="3 5" strokeOpacity="0.5" strokeWidth="1.2" />
        </g>
      )}

      {preset === 'default' && (
        <g stroke={`url(#${gradId})`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M160 96 L210 96 L210 68 L242 68 L242 96 L270 96 L270 48 L310 48 L310 96 L342 96 L342 32 L384 32 L384 96 L418 96 L418 58 L452 58 L452 96 L488 96 L488 40 L528 40 L528 96 L562 96 L562 64 L608 64 L608 96 L640 96" />
          <circle cx="290" cy="34" r="3" fill="#00D2FF" stroke="none" />
          <circle cx="363" cy="18" r="3.2" fill="#10B981" stroke="none" />
          <circle cx="508" cy="26" r="3" fill="#00D2FF" stroke="none" />
          <circle cx="585" cy="48" r="2.6" fill="#10B981" stroke="none" />
          <path d="M290 34 Q325 14 363 18 Q435 12 508 26 Q550 28 585 48" strokeDasharray="3 5" strokeOpacity="0.6" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}

export function AchouLocalHeader({
  activeCity,
  cities,
  resolvedNeighborhood,
  isCityInImplantation = false,
  userCoords = null,
  geoStatus = 'idle',
  resolvingCity = false,
  notices = [],
  onSelectNotice,
  onRequestLocation,
  onSelectCity,
  onSelectNationalCity,
}: AchouLocalHeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [nationalCities, setNationalCities] = useState<
    Array<IbgeMunicipality & { normName: string; normFull: string }>
  >([]);
  const [loadingNational, setLoadingNational] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const noticesRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Carrega a base nacional completa em segundo plano com cache em localStorage
  useEffect(() => {
    let active = true;
    const warm = () => {
      setLoadingNational(true);
      fetchAllBrazilMunicipalities()
        .then((list) => {
          if (!active || list.length === 0) return;
          setNationalCities(
            list.map((m) => {
              const normName = normalizeIbgeSearch(m.nome);
              return {
                ...m,
                normName,
                normFull: `${normName} ${m.uf.toLowerCase()}`,
              };
            })
          );
        })
        .finally(() => {
          if (active) setLoadingNational(false);
        });
    };
    warm();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dropdownOpen) {
      setSearchQuery('');
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (!noticesOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (noticesRef.current && !noticesRef.current.contains(e.target as Node)) {
        setNoticesOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNoticesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [noticesOpen]);

  // Considera cidades implantadas/ativas no Achou Local
  const implantedCities = useMemo(
    () => cities.filter((cityItem) => cityItem.status === 'ativa'),
    [cities]
  );

  const originCoords = useMemo<[number, number]>(
    () => userCoords ?? [activeCity.latitude, activeCity.longitude],
    [userCoords, activeCity.latitude, activeCity.longitude]
  );

  const nearestCities = useMemo(() => {
    return implantedCities
      .map((cityItem) => ({
        city: cityItem,
        distanceKm: haversineDistanceKm(
          originCoords[0],
          originCoords[1],
          cityItem.latitude,
          cityItem.longitude
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, MAX_NEAREST_CITIES);
  }, [implantedCities, originCoords]);

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = normalizeIbgeSearch(trimmedQuery);
  const canSearch = normalizedQuery.length >= 2;

  const searchResults = useMemo<SearchEntry[]>(() => {
    if (!canSearch) return [];

    // 1. Cidades já implantadas no Achou Local primeiro (exibindo selo verde "Ativa")
    const implantedPrefix: SearchEntry[] = [];
    const implantedContains: SearchEntry[] = [];
    const seenPairs = new Set<string>();
    const seenIbgeIds = new Set<number>();

    for (const cityItem of implantedCities) {
      const nameNorm = normalizeIbgeSearch(cityItem.nome);
      const ufNorm = cityItem.uf.toLowerCase();
      const fullNorm = `${nameNorm} ${ufNorm}`;
      const distanceKm = haversineDistanceKm(
        originCoords[0],
        originCoords[1],
        cityItem.latitude,
        cityItem.longitude
      );

      if (nameNorm.startsWith(normalizedQuery) || fullNorm.includes(normalizedQuery)) {
        const entry: SearchEntry = {
          kind: 'implanted',
          key: `imp-${cityItem.slug}`,
          nome: cityItem.nome,
          uf: cityItem.uf,
          city: cityItem,
          distanceKm,
        };
        if (nameNorm.startsWith(normalizedQuery)) {
          implantedPrefix.push(entry);
        } else {
          implantedContains.push(entry);
        }
        seenPairs.add(`${nameNorm}|${ufNorm}`);
        if (cityItem.codigoIbge) seenIbgeIds.add(cityItem.codigoIbge);
      }
    }

    implantedPrefix.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    implantedContains.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    const ordered: SearchEntry[] = [...implantedPrefix, ...implantedContains];

    if (ordered.length >= MAX_SEARCH_RESULTS) {
      return ordered.slice(0, MAX_SEARCH_RESULTS);
    }

    // 2. Demais municípios do Brasil (5.570 em cache local)
    const remainingSlots = MAX_SEARCH_RESULTS - ordered.length;
    const nationalPrefix: SearchEntry[] = [];
    const nationalContains: SearchEntry[] = [];

    for (const mun of nationalCities) {
      if (seenIbgeIds.has(mun.id)) continue;
      if (seenPairs.has(`${mun.normName}|${mun.uf.toLowerCase()}`)) continue;

      if (mun.normName.startsWith(normalizedQuery)) {
        nationalPrefix.push({
          kind: 'national',
          key: `br-${mun.id}`,
          nome: mun.nome,
          uf: mun.uf,
          municipality: { id: mun.id, nome: mun.nome, uf: mun.uf },
        });
        if (nationalPrefix.length >= remainingSlots) break;
      } else if (
        nationalPrefix.length + nationalContains.length < remainingSlots * 2 &&
        mun.normFull.includes(normalizedQuery)
      ) {
        nationalContains.push({
          kind: 'national',
          key: `br-${mun.id}`,
          nome: mun.nome,
          uf: mun.uf,
          municipality: { id: mun.id, nome: mun.nome, uf: mun.uf },
        });
      }
    }

    return [...ordered, ...nationalPrefix, ...nationalContains].slice(
      0,
      MAX_SEARCH_RESULTS
    );
  }, [canSearch, implantedCities, nationalCities, normalizedQuery, originCoords]);

  const handleSelectEntry = async (entry: SearchEntry) => {
    setDropdownOpen(false);
    setSearchQuery('');
    if (entry.kind === 'implanted' && entry.city) {
      onSelectCity(entry.city.slug);
      return;
    }
    if (entry.municipality && onSelectNationalCity) {
      await onSelectNationalCity(entry.municipality);
    }
  };

  const neighborhoodLabel = resolvedNeighborhood?.trim() || 'Centro';
  const showPhotoMode =
    activeCity.headerMode === 'foto' && isSafeImageUrl(activeCity.banner_cidade_url);
  const officialBannerUrl = getGallery3dSceneUrl(
    activeCity.headerMode === 'galeria3d'
      ? activeCity.gallery3dPreset
      : 'maquete-achou-local'
  );

  return (
    <header className="relative z-30 w-full min-w-0 max-w-full shrink-0 bg-[#0B1322] border-b border-cyan-400/25">
      {/* Camada de fundo panorâmica em overflow-hidden para não cortar o dropdown de cidades */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          key={`${activeCity.slug}-${activeCity.headerMode}-${activeCity.gallery3dPreset ?? ''}-${activeCity.banner_cidade_url ?? ''}`}
          className="w-full h-full transition-opacity duration-500 ease-out"
        >
          {showPhotoMode && activeCity.banner_cidade_url?.trim() ? (
            <img
              src={resolveRelativeAssetUrl(activeCity.banner_cidade_url)}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          ) : resolveRelativeAssetUrl(officialBannerUrl) ? (
            <img
              src={resolveRelativeAssetUrl(officialBannerUrl)}
              alt=""
              className="w-full h-full object-cover object-center"
            />
          ) : null}
        </div>

        {/* Leve degradê escuro superior + suavização à esquerda para leitura perfeita sobre a arte */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,14,26,0.78) 0%, rgba(11,19,34,0.38) 58%, rgba(11,19,34,0.18) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(7,14,26,0.68) 0%, rgba(7,14,26,0.28) 46%, rgba(7,14,26,0) 82%)',
          }}
        />
      </div>

      {/* Overlay Hero integrado: 64px no celular (padrão PWA mobile) com ícone e título ampliados */}
      <div className="relative z-10 w-full min-w-0 max-w-7xl mx-auto px-2.5 sm:px-6 h-16 sm:h-auto sm:min-h-[88px] py-1 sm:py-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 sm:gap-3 min-w-0 flex-1 max-w-full">
          <div className="inline-flex items-center gap-2 sm:gap-3 pl-1 pr-2.5 sm:pl-1.5 sm:pr-3 py-1 rounded-xl sm:rounded-2xl bg-slate-950/78 backdrop-blur-md border border-cyan-400/35 shadow-[0_6px_18px_rgba(2,6,23,0.58),0_0_14px_rgba(0,210,255,0.14)] min-w-0 max-w-full">
            <HeaderBrandIcon />

            <div className="flex flex-col justify-center min-w-0 gap-0.5 sm:gap-1">
              {/* Linha 1: Achou Local • AO VIVO */}
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-[21px] sm:text-[24px] font-extrabold tracking-tight leading-none whitespace-nowrap">
                  <span className="text-[#00D2FF] drop-shadow-[0_0_10px_rgba(0,210,255,0.35)]">
                    Achou
                  </span>{' '}
                  <span className="text-[#10B981] drop-shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                    Local
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-[1px] sm:py-0.5 rounded-full bg-[#0B1322]/90 border border-emerald-400/50 text-[8.5px] sm:text-[10px] font-extrabold tracking-wider text-[#10B981] whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.28)]">
                  <span className="relative flex h-1.5 w-1.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-80" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#10B981]" />
                  </span>
                  <span>AO VIVO</span>
                </span>
              </div>

              {/* Linha 2: Seletor de cidade ("Centro • Astolfo Dutra – MG") */}
              <div className="relative min-w-0" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNoticesOpen(false);
                    setDropdownOpen((prev) => !prev);
                  }}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="listbox"
                  aria-label={
                    isCityInImplantation
                      ? `${activeCity.nome} – ${activeCity.uf} • Em implantação. Clique para trocar de cidade.`
                      : `Localização atual: ${neighborhoodLabel}, ${activeCity.nome} – ${activeCity.uf}. Clique para trocar de cidade.`
                  }
                  className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-100 hover:text-cyan-200 leading-tight transition-colors cursor-pointer max-w-full min-w-0"
                >
                  <MapPin
                    className={[
                      'w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0',
                      isCityInImplantation ? 'text-amber-400' : 'text-[#10B981]',
                    ].join(' ')}
                  />
                  <span className="truncate">
                    {isCityInImplantation ? (
                      <>
                        <span className="text-white">
                          {activeCity.nome} – {activeCity.uf}
                        </span>
                        <span className="mx-1 text-slate-300/80">•</span>
                        <span className="text-amber-300 font-bold">Em implantação</span>
                      </>
                    ) : (
                      <>
                        <span className="text-cyan-200">{neighborhoodLabel}</span>
                        <span className="mx-1 text-slate-300/80">•</span>
                        <span className="text-white">
                          {activeCity.nome} – {activeCity.uf}
                        </span>
                      </>
                    )}
                  </span>
                  <ChevronDown
                    className={[
                      'w-3 h-3 text-cyan-300 shrink-0 transition-transform duration-150',
                      dropdownOpen ? 'rotate-180' : '',
                    ].join(' ')}
                  />
                </button>

            {dropdownOpen && (
              <div
                role="dialog"
                aria-label="Trocar cidade"
                className="absolute left-0 top-full mt-1.5 w-[292px] sm:w-[324px] max-w-[calc(100vw-24px)] rounded-xl bg-[#0F172A] border border-cyan-400/35 shadow-2xl shadow-slate-950/90 p-2.5 z-[600] space-y-2.5"
              >
                {/* (a) Botão de GPS */}
                {onRequestLocation && (
                  <button
                    type="button"
                    disabled={geoStatus === 'locating'}
                    onClick={() => {
                      onRequestLocation(true);
                      setDropdownOpen(false);
                    }}
                    className="w-full min-h-[36px] px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-bold text-cyan-200 hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {geoStatus === 'locating' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <LocateFixed className="w-3.5 h-3.5 text-[#00D2FF] shrink-0" />
                    )}
                    <span>Usar minha localização atual (GPS)</span>
                  </button>
                )}

                {/* (b) Busca nacional em tempo real (a partir de 2 letras, até 8 resultados) */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (canSearch && searchResults.length > 0) {
                      void handleSelectEntry(searchResults[0]);
                    }
                  }}
                  className="relative"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar cidade..."
                    aria-label="Buscar cidade"
                    className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 pl-8 pr-8 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                  {(loadingNational && canSearch) || resolvingCity ? (
                    <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
                  ) : searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Limpar busca"
                      className="p-1 text-slate-400 hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </form>

                {canSearch ? (
                  searchResults.length > 0 ? (
                    <div className="space-y-0.5" role="listbox" aria-label="Cidades encontradas">
                      <p className="px-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Resultados ({searchResults.length})
                      </p>
                      {searchResults.map((entry) => {
                        const isImplanted = entry.kind === 'implanted';
                        const isActive = isImplanted && entry.city?.slug === activeCity.slug;
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            disabled={resolvingCity}
                            onClick={() => {
                              void handleSelectEntry(entry);
                            }}
                            className={[
                              'w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer disabled:opacity-50',
                              isActive
                                ? 'bg-cyan-500/15 text-[#00D2FF] font-bold'
                                : 'text-slate-200 hover:bg-slate-800/80',
                            ].join(' ')}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <span
                                className={[
                                  'w-2 h-2 rounded-full shrink-0',
                                  isImplanted
                                    ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]'
                                    : 'bg-amber-400/80',
                                ].join(' ')}
                              />
                              <span className="truncate">
                                {entry.nome} – {entry.uf}
                              </span>
                            </span>
                            {isImplanted ? (
                              <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                                Ativa
                              </span>
                            ) : (
                              <span className="text-[9.5px] font-semibold text-amber-300/90 shrink-0">
                                Em breve
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="px-2 py-2.5 text-center text-xs text-slate-400">
                      {loadingNational
                        ? 'Carregando cidades do Brasil...'
                        : 'Nenhuma cidade encontrada para essa busca.'}
                    </p>
                  )
                ) : (
                  /* (c) Até 3 cidades implantadas mais próximas por distância */
                  <div className="space-y-0.5" role="listbox" aria-label="Cidades próximas">
                    <p className="px-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Cidades próximas
                    </p>
                    {nearestCities.map(({ city: cityItem, distanceKm }) => {
                      const isActive = cityItem.slug === activeCity.slug;
                      return (
                        <button
                          key={cityItem.slug}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => {
                            onSelectCity(cityItem.slug);
                            setDropdownOpen(false);
                          }}
                          className={[
                            'w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer',
                            isActive
                              ? 'bg-cyan-500/15 text-[#00D2FF] font-bold'
                              : 'text-slate-200 hover:bg-slate-800/80',
                          ].join(' ')}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className={[
                                'w-2 h-2 rounded-full shrink-0',
                                isActive
                                  ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]'
                                  : 'bg-slate-500',
                              ].join(' ')}
                            />
                            <span className="truncate">
                              {cityItem.nome} – {cityItem.uf}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                            {isActive ? 'Atual' : formatCityDistance(distanceKm)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
              </div>
            </div>
          </div>
        </div>

        {/* Sininho único de avisos à direita */}
        <div className="relative shrink-0" ref={noticesRef}>
          <button
            type="button"
            onClick={() => {
              setDropdownOpen(false);
              setNoticesOpen((prev) => !prev);
            }}
            aria-expanded={noticesOpen}
            aria-haspopup="dialog"
            aria-label={`Avisos de ${activeCity.nome} (${notices.length} ${notices.length === 1 ? 'ativo' : 'ativos'})`}
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-950/78 hover:bg-slate-900/95 backdrop-blur-md border border-white/20 hover:border-cyan-400/60 text-slate-100 flex items-center justify-center shadow-md transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            {notices.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] sm:min-w-[18px] sm:h-[18px] px-1 rounded-full bg-rose-500 border border-slate-950 text-[9.5px] sm:text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums shadow">
                {notices.length > 9 ? '9+' : notices.length}
              </span>
            )}
          </button>

          {noticesOpen && (
            <div
              role="dialog"
              aria-label={`Avisos ativos em ${activeCity.nome} – ${activeCity.uf}`}
              className="absolute right-0 top-[calc(100%+8px)] w-[min(92vw,340px)] max-h-[380px] rounded-2xl bg-[#0B1322]/98 backdrop-blur-md border border-cyan-400/35 shadow-2xl overflow-hidden flex flex-col z-50 text-slate-100"
            >
              <div className="px-3.5 py-2.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">
                    Avisos · {activeCity.nome}
                  </p>
                  <p className="text-[10.5px] text-slate-400 truncate">
                    Alertas oficiais e lojas do Plano Master
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNoticesOpen(false)}
                  aria-label="Fechar avisos"
                  className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
                {notices.length === 0 ? (
                  <p className="py-6 px-3 text-center text-xs text-slate-400">
                    Nenhum aviso ativo para {activeCity.nome} no momento.
                  </p>
                ) : (
                  notices.map((notice) => {
                    const badgeClass =
                      notice.badge === 'PLANTÃO 24H'
                        ? 'bg-rose-500 text-white'
                        : notice.badge === 'MASTER'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-cyan-400 text-slate-950';
                    const clickable = Boolean(notice.storeId && onSelectNotice);
                    return (
                      <button
                        key={notice.id}
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          if (!clickable) return;
                          setNoticesOpen(false);
                          onSelectNotice?.(notice);
                        }}
                        className={[
                          'w-full text-left rounded-xl border p-2.5 space-y-1 transition-colors',
                          notice.badge === 'PLANTÃO 24H'
                            ? 'bg-rose-500/10 border-rose-400/35'
                            : notice.badge === 'MASTER'
                              ? 'bg-amber-500/10 border-amber-400/30'
                              : 'bg-slate-900/90 border-white/10',
                          clickable
                            ? 'hover:border-cyan-400/60 cursor-pointer'
                            : 'cursor-default',
                        ].join(' ')}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={[
                              'px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase tracking-wide whitespace-nowrap',
                              badgeClass,
                            ].join(' ')}
                          >
                            {notice.badge}
                          </span>
                          {notice.createdAt && (
                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                              {new Date(notice.createdAt).toLocaleDateString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-white leading-snug">
                          {notice.title}
                        </p>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {notice.message}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
