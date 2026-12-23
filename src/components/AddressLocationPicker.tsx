import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, MapPin, Search } from 'lucide-react';
import type { CityRecord } from '../services/achouLocalStore';

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  footway?: string;
  street?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  city?: string;
  town?: string;
  municipality?: string;
  village?: string;
  state?: string;
  'ISO3166-2-lvl4'?: string;
  house_number?: string;
}

interface NominatimGeoJson {
  type?: string;
  coordinates?: unknown;
}

interface NominatimSuggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  addresstype?: string;
  address?: NominatimAddress;
  geojson?: NominatimGeoJson;
}

interface AddressLocationPickerProps {
  cities: CityRecord[];
  selectedCity: CityRecord | undefined;
  address: string;
  onAddressChange: (fullAddress: string) => void;
  onCitySlugMatch?: (slug: string) => void;
  onAutoCoordinatesResolved: (lat: number, lng: number) => void;
}

// Bounding box cobrindo Astolfo Dutra - MG, Dona Euzébia - MG e Cataguases - MG
const REGION_VIEWBOX = '-43.05,-21.15,-42.55,-21.55';

const UF_BY_STATE_NAME: Record<string, string> = {
  'minas gerais': 'MG',
  'rio de janeiro': 'RJ',
  'são paulo': 'SP',
  'sao paulo': 'SP',
  'espírito santo': 'ES',
  'espirito santo': 'ES',
  bahia: 'BA',
  goiás: 'GO',
  goias: 'GO',
  paraná: 'PR',
  parana: 'PR',
};

function extractUf(addr?: NominatimAddress, fallback = 'MG'): string {
  const iso = addr?.['ISO3166-2-lvl4'];
  if (iso && /^BR-[A-Z]{2}$/i.test(iso.trim())) {
    return iso.trim().slice(3).toUpperCase();
  }
  const raw = addr?.state?.trim();
  if (!raw) return fallback;
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  return UF_BY_STATE_NAME[raw.toLowerCase()] ?? fallback;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseInitialAddress(
  rawAddress: string,
  fallbackCity?: CityRecord
): { street: string; number: string; neighborhood: string; cityName: string; uf: string } {
  const cityName = fallbackCity?.nome ?? 'Astolfo Dutra';
  const uf = fallbackCity?.uf ?? 'MG';
  if (!rawAddress.trim()) {
    return { street: '', number: '', neighborhood: '', cityName, uf };
  }
  const cleaned = rawAddress.replace(/\bCEP\s*:?\s*\d{5}-?\d{3}\b/gi, '').trim();
  const parts = cleaned.split(/\s*,\s*/);
  let street = parts[0]?.trim() ?? '';
  let number = '';
  if (parts[1] && /^\d+[A-Za-z]?(\s*[-–]|\s*$)/.test(parts[1].trim())) {
    number = parts[1].trim().split(/\s+/)[0];
  } else {
    const trailingNum = street.match(/^(.*?)\s+(?:n[º°.]?\s*)?(\d+[A-Za-z]?)$/i);
    if (trailingNum) {
      street = trailingNum[1].trim();
      number = trailingNum[2].trim();
    }
  }

  let neighborhood = '';
  const neighCandidate = parts.find((p, idx) => {
    if (idx === 0) return false;
    const t = p.trim();
    if (!t || /^\d+[A-Za-z]?$/.test(t)) return false;
    if (/\s[-–]\s*[A-Z]{2}$/.test(t)) return false;
    if (normalizeText(t) === normalizeText(cityName)) return false;
    return true;
  });
  if (neighCandidate) {
    neighborhood = neighCandidate.replace(/\s*[-–].*$/, '').trim();
  }

  return { street, number, neighborhood, cityName, uf };
}

function buildFullAddress(parts: {
  street: string;
  number: string;
  neighborhood: string;
  cityName: string;
  uf: string;
}): string {
  const streetPart = parts.street.trim();
  const numPart = parts.number.trim();
  const first = streetPart && numPart ? `${streetPart}, ${numPart}` : streetPart;
  const segments = [
    first,
    parts.neighborhood.trim(),
    parts.cityName.trim()
      ? `${parts.cityName.trim()} - ${parts.uf.trim() || 'MG'}`
      : '',
  ].filter(Boolean);
  return segments.join(', ');
}

/**
 * Estima a posição exata ao longo do trecho da rua (LineString GeoJSON do OpenStreetMap)
 * quando o número exato do imóvel não consta na base do Nominatim.
 */
function interpolateAlongStreet(
  item: NominatimSuggestion,
  numberStr: string
): { lat: number; lng: number; estimated: boolean } | null {
  const baseLat = Number(item.lat);
  const baseLng = Number(item.lon);
  const numericHouse = Number.parseInt(numberStr.replace(/\D/g, ''), 10);

  if (
    item.geojson?.type === 'LineString' &&
    Array.isArray(item.geojson.coordinates) &&
    item.geojson.coordinates.length >= 2 &&
    Number.isFinite(numericHouse) &&
    numericHouse > 0
  ) {
    const coords = item.geojson.coordinates.filter(
      (pt): pt is [number, number] =>
        Array.isArray(pt) &&
        pt.length >= 2 &&
        typeof pt[0] === 'number' &&
        typeof pt[1] === 'number'
    );
    if (coords.length >= 2) {
      // Mapeia números típicos de rua urbana (ex.: 1–1000) proporcionalmente ao comprimento da via
      const ratio = Math.min(0.95, Math.max(0.05, numericHouse / 900));
      const scaledIdx = ratio * (coords.length - 1);
      const lowIdx = Math.floor(scaledIdx);
      const highIdx = Math.min(coords.length - 1, lowIdx + 1);
      const frac = scaledIdx - lowIdx;
      const p1 = coords[lowIdx];
      const p2 = coords[highIdx];
      const lng = p1[0] + (p2[0] - p1[0]) * frac;
      const lat = p1[1] + (p2[1] - p1[1]) * frac;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng, estimated: true };
      }
    }
  }

  if (Number.isFinite(baseLat) && Number.isFinite(baseLng)) {
    return { lat: baseLat, lng: baseLng, estimated: false };
  }
  return null;
}

export function AddressLocationPicker({
  cities,
  selectedCity,
  address,
  onAddressChange,
  onCitySlugMatch,
  onAutoCoordinatesResolved,
}: AddressLocationPickerProps) {
  const initialParsed = useRef(parseInitialAddress(address, selectedCity)).current;
  const [street, setStreet] = useState<string>(initialParsed.street);
  const [number, setNumber] = useState<string>(initialParsed.number);
  const [neighborhood, setNeighborhood] = useState<string>(initialParsed.neighborhood);
  const [cityName, setCityName] = useState<string>(initialParsed.cityName);
  const [uf, setUf] = useState<string>(initialParsed.uf);

  const [suggestions, setSuggestions] = useState<NominatimSuggestion[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [searching, setSearching] = useState<boolean>(false);
  const [resolvingLocation, setResolvingLocation] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(
    address.trim() ? 'Localização automática vinculada ao endereço atual.' : null
  );

  const dropdownWrapperRef = useRef<HTMLDivElement | null>(null);
  const skipNextAutocompleteRef = useRef<boolean>(initialParsed.street.trim().length >= 3);
  const lastStreetGeoKeyRef = useRef<string>(
    initialParsed.street.trim()
      ? `${normalizeText(initialParsed.street)}|${initialParsed.number.trim()}|${normalizeText(initialParsed.cityName)}`
      : ''
  );

  // Sincroniza cidade quando alterada no Passo 1
  useEffect(() => {
    if (selectedCity && normalizeText(selectedCity.nome) !== normalizeText(cityName)) {
      setCityName(selectedCity.nome);
      setUf(selectedCity.uf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity?.slug]);

  const pushAddress = (next: {
    street: string;
    number: string;
    neighborhood: string;
    cityName: string;
    uf: string;
  }) => {
    const composed = buildFullAddress(next);
    if (composed) onAddressChange(composed);
  };

  // Fecha dropdown de sugestões ao clicar fora
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownWrapperRef.current &&
        !dropdownWrapperRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Autocompletar ruas reais via Nominatim/OpenStreetMap priorizando Astolfo Dutra, Dona Euzébia e Cataguases
  useEffect(() => {
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return;
    }

    const q = street.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const searchTerm = `${q}${cityName.trim() ? `, ${cityName.trim()}` : ''}, ${uf || 'MG'}, Brasil`;
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&polygon_geojson=1&countrycodes=br&limit=6&viewbox=${encodeURIComponent(
          REGION_VIEWBOX
        )}&bounded=0&q=${encodeURIComponent(searchTerm)}`;
        const response = await fetch(url, {
          headers: {
            Accept: 'application/json',
            'Accept-Language': 'pt-BR',
          },
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as NominatimSuggestion[];
        setSuggestions(Array.isArray(data) ? data : []);
        setDropdownOpen(true);
      } catch {
        // Ignora abort/falha transitória
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [street]);

  // Busca e grava automaticamente latitude e longitude quando a rua ou número são informados
  useEffect(() => {
    const cleanStreet = street.trim();
    const cleanNumber = number.trim();
    if (cleanStreet.length < 3) return;

    const key = `${normalizeText(cleanStreet)}|${cleanNumber}|${normalizeText(cityName)}`;
    if (lastStreetGeoKeyRef.current === key) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      lastStreetGeoKeyRef.current = key;
      setResolvingLocation(true);
      try {
        const cityPart = cityName.trim() || selectedCity?.nome || 'Astolfo Dutra';
        const ufPart = uf.trim() || selectedCity?.uf || 'MG';

        const tryQuery = async (qStr: string): Promise<NominatimSuggestion | null> => {
          const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&polygon_geojson=1&countrycodes=br&limit=1&viewbox=${encodeURIComponent(
            REGION_VIEWBOX
          )}&bounded=0&q=${encodeURIComponent(qStr)}`;
          const res = await fetch(url, {
            headers: {
              Accept: 'application/json',
              'Accept-Language': 'pt-BR',
            },
            signal: controller.signal,
          });
          if (!res.ok) return null;
          const list = (await res.json()) as NominatimSuggestion[];
          return list?.[0] ?? null;
        };

        let found: NominatimSuggestion | null = null;
        if (cleanNumber) {
          found = await tryQuery(`${cleanStreet}, ${cleanNumber}, ${cityPart} - ${ufPart}, Brasil`);
        }
        if (!found) {
          found = await tryQuery(`${cleanStreet}, ${cityPart} - ${ufPart}, Brasil`);
        }

        if (found) {
          const coords = interpolateAlongStreet(found, cleanNumber);
          if (coords) {
            onAutoCoordinatesResolved(
              Number(coords.lat.toFixed(6)),
              Number(coords.lng.toFixed(6))
            );
            setStatusNote(
              coords.estimated && cleanNumber
                ? `Localização estimada automaticamente no trecho da rua (${cleanStreet}, nº ${cleanNumber}).`
                : `Localização exata gravada automaticamente para ${cleanStreet}${cleanNumber ? `, ${cleanNumber}` : ''}.`
            );
          }
        }
      } catch {
        // Silencioso em abort
      } finally {
        setResolvingLocation(false);
      }
    }, 550);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number, street, cityName]);

  function handleSelectSuggestion(item: NominatimSuggestion) {
    const addr = item.address;
    const nextStreet = (
      addr?.road ??
      addr?.pedestrian ??
      addr?.footway ??
      addr?.street ??
      item.display_name.split(',')[0] ??
      ''
    ).trim();
    const nextNumber = addr?.house_number?.trim() || number;
    const nextNeighborhood = (
      addr?.neighbourhood ??
      addr?.suburb ??
      addr?.quarter ??
      addr?.city_district ??
      ''
    ).trim();
    const nextCity = (
      addr?.city ??
      addr?.town ??
      addr?.municipality ??
      addr?.village ??
      selectedCity?.nome ??
      'Astolfo Dutra'
    ).trim();
    const nextUf = extractUf(addr, selectedCity?.uf ?? 'MG');

    skipNextAutocompleteRef.current = true;
    setStreet(nextStreet);
    setNumber(nextNumber);
    setNeighborhood(nextNeighborhood);
    setCityName(nextCity);
    setUf(nextUf);
    setSuggestions([]);
    setDropdownOpen(false);

    if (onCitySlugMatch) {
      const matched = cities.find(
        (c) => normalizeText(c.nome) === normalizeText(nextCity)
      );
      if (matched) onCitySlugMatch(matched.slug);
    }

    pushAddress({
      street: nextStreet,
      number: nextNumber,
      neighborhood: nextNeighborhood,
      cityName: nextCity,
      uf: nextUf,
    });

    const resolved = interpolateAlongStreet(item, nextNumber);
    if (resolved) {
      lastStreetGeoKeyRef.current = `${normalizeText(nextStreet)}|${nextNumber.trim()}|${normalizeText(nextCity)}`;
      onAutoCoordinatesResolved(
        Number(resolved.lat.toFixed(6)),
        Number(resolved.lng.toFixed(6))
      );
      setStatusNote(
        resolved.estimated && nextNumber
          ? `Endereço preenchido e posição estimada automaticamente em ${nextStreet}, ${nextNumber}.`
          : `Endereço preenchido e localização gravada automaticamente.`
      );
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-9" ref={dropdownWrapperRef}>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
              <Search className="w-3 h-3 text-[#00D2FF]" />
              Rua / Logradouro (autocompletar automático)
            </span>
            <div className="relative">
              <input
                type="text"
                value={street}
                onFocus={() => {
                  if (suggestions.length > 0) setDropdownOpen(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setStreet(val);
                  pushAddress({ street: val, number, neighborhood, cityName, uf });
                }}
                placeholder="Digite o nome da rua em Astolfo Dutra, Dona Euzébia ou Cataguases..."
                className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 pl-3 pr-8 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
              />
              {searching && (
                <Loader2 className="w-3.5 h-3.5 text-[#00D2FF] animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
              )}
            </div>
          </label>

          {dropdownOpen && suggestions.length > 0 && (
            <ul
              role="listbox"
              aria-label="Sugestões de endereço"
              className="absolute left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto rounded-xl bg-[#0B1322] border border-cyan-400/45 shadow-2xl z-[800] divide-y divide-white/10"
            >
              {suggestions.map((item) => {
                const a = item.address;
                const road =
                  a?.road ?? a?.pedestrian ?? a?.footway ?? a?.street ?? item.display_name.split(',')[0];
                const neigh = a?.neighbourhood ?? a?.suburb ?? a?.quarter ?? '';
                const cityLbl = a?.city ?? a?.town ?? a?.municipality ?? a?.village ?? '';
                const ufLbl = extractUf(a, uf || 'MG');
                return (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className="w-full px-3 py-2 text-left hover:bg-cyan-500/15 transition-colors flex items-start gap-2 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{road}</p>
                        <p className="text-[10.5px] text-slate-400 truncate">
                          {[neigh, cityLbl ? `${cityLbl} - ${ufLbl}` : '']
                            .filter(Boolean)
                            .join(' · ') || item.display_name}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <label className="block space-y-1 sm:col-span-3">
          <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
            Número
            {resolvingLocation && <Loader2 className="w-3 h-3 text-[#00D2FF] animate-spin" />}
          </span>
          <input
            type="text"
            value={number}
            onChange={(e) => {
              const val = e.target.value;
              setNumber(val);
              pushAddress({ street, number: val, neighborhood, cityName, uf });
            }}
            placeholder="Ex.: 21"
            className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
          />
        </label>

        <label className="block space-y-1 sm:col-span-5">
          <span className="text-[11px] font-semibold text-slate-300">Bairro</span>
          <input
            type="text"
            value={neighborhood}
            onChange={(e) => {
              const val = e.target.value;
              setNeighborhood(val);
              pushAddress({ street, number, neighborhood: val, cityName, uf });
            }}
            placeholder="Centro"
            className="w-full h-9 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
          />
        </label>

        <label className="block space-y-1 sm:col-span-5">
          <span className="text-[11px] font-semibold text-slate-300">Cidade</span>
          <input
            type="text"
            value={cityName}
            onChange={(e) => {
              const val = e.target.value;
              setCityName(val);
              pushAddress({ street, number, neighborhood, cityName: val, uf });
            }}
            placeholder="Astolfo Dutra"
            className="w-full h-9 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
          />
        </label>

        <label className="block space-y-1 sm:col-span-2">
          <span className="text-[11px] font-semibold text-slate-300">UF</span>
          <input
            type="text"
            maxLength={2}
            value={uf}
            onChange={(e) => {
              const val = e.target.value.toUpperCase();
              setUf(val);
              pushAddress({ street, number, neighborhood, cityName, uf: val });
            }}
            placeholder="MG"
            className="w-full h-9 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs font-bold uppercase text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
          />
        </label>
      </div>

      {/* Feedback discreto da geocodificação 100% automática (sem mini-mapa nem campos manuais de coordenadas) */}
      <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-200">
        {resolvingLocation ? (
          <>
            <Loader2 className="w-3.5 h-3.5 text-[#00D2FF] animate-spin shrink-0" />
            <span>Calculando automaticamente a posição exata no mapa...</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {statusNote ??
                'Ao selecionar a rua ou informar o número, o sistema posiciona o comércio automaticamente no mapa.'}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
