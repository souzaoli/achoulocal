import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import achouLocalLogoImg from '../assets/images/achou_local_logo_256.jpg';
import {
  getGallery3dSceneUrl,
  type CityRecord,
  type SkylinePreset,
} from '../services/achouLocalStore';
import { isSafeImageUrl, sanitizeSvgMarkup } from '../utils/sanitizeSvg';

export type ThemeMode = 'auto' | 'day' | 'night';

interface AchouLocalHeaderProps {
  activeCity: CityRecord;
  cities: CityRecord[];
  resolvedNeighborhood: string | null;
  onSelectCity: (slug: string) => void;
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
    <div className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-cyan-400/40 shadow-[0_8px_24px_rgba(2,6,23,0.65),0_0_16px_rgba(0,210,255,0.16)] min-w-0 max-w-full shrink-0">
      <img
        src={logoSrc}
        alt="Achou Local"
        width={40}
        height={40}
        onError={() => {
          if (!triedFallbackRef.current) {
            triedFallbackRef.current = true;
            setLogoSrc(HEADER_LOGO_FALLBACK);
          }
        }}
        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover shrink-0 border border-cyan-400/35 shadow-[0_0_10px_rgba(0,210,255,0.3)]"
      />

      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[19px] sm:text-[22px] font-extrabold tracking-tight leading-none whitespace-nowrap">
          <span className="text-[#00D2FF] drop-shadow-[0_0_10px_rgba(0,210,255,0.35)]">
            Achou
          </span>{' '}
          <span className="text-[#10B981] drop-shadow-[0_0_10px_rgba(16,185,129,0.3)]">
            Local
          </span>
        </span>

        <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#0B1322]/90 border border-emerald-400/50 text-[9.5px] sm:text-[10px] font-extrabold tracking-wider text-[#10B981] whitespace-nowrap shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.28)]">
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
  onSelectCity,
}: AchouLocalHeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [dropdownOpen]);

  const neighborhoodLabel = resolvedNeighborhood?.trim() || 'Centro';
  const showPhotoMode =
    activeCity.headerMode === 'foto' && isSafeImageUrl(activeCity.banner_cidade_url);
  const showGallery3dMode = activeCity.headerMode === 'galeria3d';
  const gallery3dUrl = showGallery3dMode
    ? getGallery3dSceneUrl(activeCity.gallery3dPreset)
    : null;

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
          {showPhotoMode && activeCity.banner_cidade_url ? (
            <img
              src={resolveRelativeAssetUrl(activeCity.banner_cidade_url)}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          ) : showGallery3dMode && gallery3dUrl ? (
            <img
              src={resolveRelativeAssetUrl(gallery3dUrl)}
              alt=""
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full flex items-end justify-end bg-gradient-to-br from-[#070E1A] via-[#0B1322] to-[#0E1E36] pl-[18%] sm:pl-[28%]">
              <CitySkylineSvg
                preset={activeCity.skylinePreset}
                customSvg={activeCity.customSkylineSvg}
                citySlug={activeCity.slug}
              />
            </div>
          )}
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

      {/* Overlay Hero integrado: apenas logo "Achou Local • AO VIVO" + seletor de cidade */}
      <div className="relative z-10 w-full min-w-0 max-w-7xl mx-auto px-3 sm:px-6 min-h-[104px] sm:min-h-[118px] lg:min-h-[106px] py-3 sm:py-3.5 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-start min-w-0">
          <AchouLocalLogo />
        </div>

        <div className="flex items-center justify-start min-w-0">
          <div className="relative min-w-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
              aria-label={`Localização atual: ${neighborhoodLabel}, ${activeCity.nome} – ${activeCity.uf}. Clique para trocar de cidade.`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1322]/78 hover:bg-[#11203A]/90 backdrop-blur-md border border-cyan-400/40 hover:border-[#00D2FF]/75 text-[11px] sm:text-xs font-semibold text-slate-100 shadow-md transition-colors cursor-pointer max-w-full"
            >
              <MapPin className="w-3 h-3 text-[#10B981] shrink-0" />
              <span className="truncate">
                <span className="text-cyan-200">{neighborhoodLabel}</span>
                <span className="mx-1 text-slate-300/80">•</span>
                <span className="text-white">
                  {activeCity.nome} – {activeCity.uf}
                </span>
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
                role="listbox"
                aria-label="Trocar cidade"
                className="absolute left-0 top-full mt-1.5 w-64 max-w-[calc(100vw-24px)] rounded-xl bg-[#0F172A] border border-cyan-400/35 shadow-2xl shadow-slate-950/90 py-1.5 z-[600]"
              >
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Cidades no Achou Local
                </p>
                {cities.map((cityItem) => {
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
                        'w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer',
                        isActive
                          ? 'bg-cyan-500/15 text-[#00D2FF] font-bold'
                          : 'text-slate-200 hover:bg-slate-800/80',
                      ].join(' ')}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <span
                          className={[
                            'w-2 h-2 rounded-full shrink-0',
                            isActive
                              ? 'bg-[#10B981] shadow-[0_0_6px_#10B981]'
                              : cityItem.status === 'em_implantacao'
                                ? 'bg-amber-400'
                                : 'bg-slate-500',
                          ].join(' ')}
                        />
                        <span className="truncate">
                          {cityItem.nome} – {cityItem.uf}
                        </span>
                      </span>
                      {cityItem.status === 'em_implantacao' ? (
                        <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30 whitespace-nowrap shrink-0">
                          Em breve
                        </span>
                      ) : isActive ? (
                        <span className="text-[10px] font-bold text-[#10B981] shrink-0">
                          Ativa
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
