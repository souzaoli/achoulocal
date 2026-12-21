import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import { slugifyText, type CityRecord } from '../services/achouLocalStore';
import {
  BRAZIL_UFS_FALLBACK,
  fetchIbgeMunicipalitiesByUf,
  fetchIbgeUfs,
  normalizeIbgeSearch,
  resolveMunicipalityCoordinates,
  type IbgeMunicipality,
  type IbgeUf,
  type MunicipalityCoordinates,
} from '../services/ibge';

export interface ValidatedIbgeCityPayload {
  slug: string;
  nome: string;
  uf: string;
  codigoIbge: number;
  latitude: number;
  longitude: number;
}

interface IbgeCityImplantFormProps {
  existingCities: CityRecord[];
  onCancel: () => void;
  onCreateCity: (payload: ValidatedIbgeCityPayload) => void;
}

const MAX_AUTOCOMPLETE_RESULTS = 40;

export function IbgeCityImplantForm({
  existingCities,
  onCancel,
  onCreateCity,
}: IbgeCityImplantFormProps) {
  const [ufs, setUfs] = useState<readonly IbgeUf[]>(BRAZIL_UFS_FALLBACK);
  const [selectedUf, setSelectedUf] = useState('');

  const [municipalities, setMunicipalities] = useState<IbgeMunicipality[]>([]);
  const [loadingMunicipalities, setLoadingMunicipalities] = useState(false);
  const [municipalitiesError, setMunicipalitiesError] = useState<string | null>(null);
  const [municipalityReloadKey, setMunicipalityReloadKey] = useState(0);

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedMunicipality, setSelectedMunicipality] =
    useState<IbgeMunicipality | null>(null);

  const [coords, setCoords] = useState<MunicipalityCoordinates | null>(null);
  const [loadingCoords, setLoadingCoords] = useState(false);
  const [coordsError, setCoordsError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const coordsRequestSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetchIbgeUfs().then((list) => {
      if (active && list.length > 0) {
        setUfs(list);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedUf) {
      setMunicipalities([]);
      setMunicipalitiesError(null);
      setLoadingMunicipalities(false);
      return;
    }

    let active = true;
    setLoadingMunicipalities(true);
    setMunicipalitiesError(null);

    fetchIbgeMunicipalitiesByUf(selectedUf)
      .then((list) => {
        if (!active) return;
        setMunicipalities(list);
      })
      .catch(() => {
        if (!active) return;
        setMunicipalities([]);
        setMunicipalitiesError(
          `Não foi possível carregar as cidades de ${selectedUf}.`
        );
      })
      .finally(() => {
        if (active) setLoadingMunicipalities(false);
      });

    return () => {
      active = false;
    };
  }, [selectedUf, municipalityReloadKey]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpen]);

  const isAlreadyRegistered = (mun: { id: number; nome: string; uf: string }): boolean => {
    const candidateSlug = slugifyText(`${mun.nome}-${mun.uf}`);
    const candidateName = normalizeIbgeSearch(mun.nome);
    const candidateUf = mun.uf.trim().toUpperCase();
    return existingCities.some((city) => {
      if (city.codigoIbge && city.codigoIbge === mun.id) return true;
      if (city.slug === candidateSlug) return true;
      return (
        normalizeIbgeSearch(city.nome) === candidateName &&
        city.uf.trim().toUpperCase() === candidateUf
      );
    });
  };

  const filteredMunicipalities = useMemo(() => {
    if (!selectedUf || municipalities.length === 0) return [];
    const norm = normalizeIbgeSearch(query);
    if (!norm) {
      return municipalities.slice(0, MAX_AUTOCOMPLETE_RESULTS);
    }
    const startsWith: IbgeMunicipality[] = [];
    const includes: IbgeMunicipality[] = [];
    for (const mun of municipalities) {
      const target = normalizeIbgeSearch(mun.nome);
      if (target.startsWith(norm)) {
        startsWith.push(mun);
      } else if (target.includes(norm)) {
        includes.push(mun);
      }
    }
    return [...startsWith, ...includes].slice(0, MAX_AUTOCOMPLETE_RESULTS);
  }, [selectedUf, municipalities, query]);

  const selectedIsDuplicate = useMemo(
    () => (selectedMunicipality ? isAlreadyRegistered(selectedMunicipality) : false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedMunicipality, existingCities]
  );

  const loadCoordinatesFor = (mun: IbgeMunicipality) => {
    const seq = ++coordsRequestSeqRef.current;
    setCoords(null);
    setCoordsError(null);
    setLoadingCoords(true);

    resolveMunicipalityCoordinates(mun.nome, mun.uf)
      .then((result) => {
        if (seq !== coordsRequestSeqRef.current) return;
        if (result) {
          setCoords(result);
        } else {
          setCoordsError(
            'Não foi possível obter latitude/longitude automaticamente. Tente novamente.'
          );
        }
      })
      .catch(() => {
        if (seq !== coordsRequestSeqRef.current) return;
        setCoordsError('Falha ao consultar coordenadas do município.');
      })
      .finally(() => {
        if (seq === coordsRequestSeqRef.current) {
          setLoadingCoords(false);
        }
      });
  };

  const handleUfChange = (nextUf: string) => {
    coordsRequestSeqRef.current++;
    setSelectedUf(nextUf);
    setQuery('');
    setSelectedMunicipality(null);
    setCoords(null);
    setCoordsError(null);
    setLoadingCoords(false);
    setDropdownOpen(false);
  };

  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    setDropdownOpen(true);
    // Seleção obrigatória por clique: qualquer alteração manual limpa a seleção válida
    if (selectedMunicipality) {
      coordsRequestSeqRef.current++;
      setSelectedMunicipality(null);
      setCoords(null);
      setCoordsError(null);
      setLoadingCoords(false);
    }
  };

  const handleSelectMunicipality = (mun: IbgeMunicipality) => {
    setSelectedMunicipality(mun);
    setQuery(mun.nome);
    setDropdownOpen(false);
    loadCoordinatesFor(mun);
  };

  const canSave =
    Boolean(selectedUf) &&
    Boolean(selectedMunicipality) &&
    !selectedIsDuplicate &&
    !loadingCoords &&
    coords !== null &&
    Number.isFinite(coords.latitude) &&
    Number.isFinite(coords.longitude);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || !selectedMunicipality || !coords) return;

    const slug = slugifyText(`${selectedMunicipality.nome}-${selectedMunicipality.uf}`);
    if (!slug) return;

    onCreateCity({
      slug,
      nome: selectedMunicipality.nome,
      uf: selectedMunicipality.uf,
      codigoIbge: selectedMunicipality.id,
      latitude: coords.latitude,
      longitude: coords.longitude,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl bg-slate-900 border border-emerald-400/35 p-3 space-y-2.5"
    >
      <div className="space-y-1">
        <label
          htmlFor="ibge-country-select"
          className="block text-[10.5px] font-semibold text-slate-300"
        >
          País
        </label>
        <select
          id="ibge-country-select"
          value="BR"
          disabled
          className="w-full h-8 rounded-lg bg-slate-950/75 border border-white/15 px-2 text-xs text-white disabled:opacity-90"
        >
          <option value="BR">Brasil</option>
        </select>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="ibge-uf-select"
          className="block text-[10.5px] font-semibold text-slate-300"
        >
          Estado
        </label>
        <select
          id="ibge-uf-select"
          value={selectedUf}
          onChange={(e) => handleUfChange(e.target.value)}
          className="w-full h-8 rounded-lg bg-slate-950 border border-white/15 px-2 text-xs text-white focus:outline-none focus:border-cyan-400"
        >
          <option value="">Selecione o estado...</option>
          {ufs.map((uf) => (
            <option key={uf.id} value={uf.sigla}>
              {uf.sigla} — {uf.nome}
            </option>
          ))}
        </select>
      </div>

      <div ref={containerRef} className="space-y-1 relative">
        <label
          htmlFor="ibge-municipality-input"
          className="block text-[10.5px] font-semibold text-slate-300"
        >
          Cidade
        </label>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            id="ibge-municipality-input"
            type="text"
            autoComplete="off"
            disabled={!selectedUf || loadingMunicipalities}
            value={query}
            onFocus={() => {
              if (selectedUf && municipalities.length > 0) setDropdownOpen(true);
            }}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={
              !selectedUf
                ? 'Escolha um estado primeiro'
                : loadingMunicipalities
                  ? 'Carregando cidades...'
                  : 'Digite e clique na cidade sugerida'
            }
            className="w-full h-8 rounded-lg bg-slate-950 border border-white/15 pl-8 pr-8 text-xs text-white placeholder:text-slate-500 disabled:opacity-55 focus:outline-none focus:border-cyan-400"
          />
          {loadingMunicipalities && (
            <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {municipalitiesError && (
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-lg px-2 py-1.5">
            <span>{municipalitiesError}</span>
            <button
              type="button"
              onClick={() => setMunicipalityReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1 font-bold text-rose-200 hover:text-white shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Tentar</span>
            </button>
          </div>
        )}

        {dropdownOpen && selectedUf && !loadingMunicipalities && !municipalitiesError && (
          <ul
            role="listbox"
            aria-label={`Municípios de ${selectedUf}`}
            className="absolute left-0 right-0 top-full mt-1 z-40 max-h-48 overflow-y-auto rounded-lg bg-slate-950 border border-cyan-400/40 shadow-2xl divide-y divide-white/5"
          >
            {filteredMunicipalities.length === 0 ? (
              <li className="px-2.5 py-2 text-[11px] text-slate-400">
                Nenhum município encontrado para “{query}”.
              </li>
            ) : (
              filteredMunicipalities.map((mun) => {
                const dup = isAlreadyRegistered(mun);
                const isSelected = selectedMunicipality?.id === mun.id;
                return (
                  <li key={mun.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => handleSelectMunicipality(mun)}
                      className={[
                        'w-full px-2.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-cyan-500/20 text-white'
                          : 'text-slate-200 hover:bg-slate-800',
                      ].join(' ')}
                    >
                      <span className="min-w-0 truncate">
                        <strong className="font-semibold">{mun.nome}</strong>
                      </span>
                      {dup && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-amber-300 text-[9.5px] font-bold shrink-0">
                          Já cadastrada
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      {/* Resumo automático somente leitura após clique válido */}
      {selectedMunicipality ? (
        <div
          className={[
            'rounded-lg border p-2.5 space-y-1.5 text-[11px]',
            selectedIsDuplicate
              ? 'bg-amber-500/10 border-amber-400/40'
              : 'bg-slate-950/90 border-cyan-400/30',
          ].join(' ')}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-white truncate">
                {selectedMunicipality.nome} – {selectedMunicipality.uf}
              </p>
              <p className="text-[10px] text-emerald-300">
                Cidade oficial selecionada
              </p>
            </div>
            {selectedIsDuplicate ? (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>

          {selectedIsDuplicate && (
            <p className="text-[10.5px] text-amber-200 leading-snug">
              Esta cidade já está cadastrada no Achou Local. O salvamento está bloqueado.
            </p>
          )}

          {loadingCoords && (
            <p className="flex items-center gap-1.5 text-[10.5px] text-cyan-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Obtendo coordenadas (lat/lng)...</span>
            </p>
          )}

          {coords && (
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <div className="rounded bg-slate-900 border border-white/10 px-2 py-1">
                <span className="block text-[9.5px] text-slate-400">Latitude</span>
                <span className="font-mono text-[10.5px] text-white">
                  {coords.latitude.toFixed(6)}
                </span>
              </div>
              <div className="rounded bg-slate-900 border border-white/10 px-2 py-1">
                <span className="block text-[9.5px] text-slate-400">Longitude</span>
                <span className="font-mono text-[10.5px] text-white">
                  {coords.longitude.toFixed(6)}
                </span>
              </div>
            </div>
          )}

          {coordsError && !loadingCoords && (
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-rose-300">
              <span>{coordsError}</span>
              <button
                type="button"
                onClick={() => loadCoordinatesFor(selectedMunicipality)}
                className="inline-flex items-center gap-1 font-bold text-rose-200 hover:text-white shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Tentar</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        selectedUf && (
          <p className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
            <MapPin className="w-3 h-3 shrink-0" />
            <span>Selecione uma cidade na lista sugerida para preencher as coordenadas.</span>
          </p>
        )
      )}

      <div className="flex justify-end gap-2 pt-0.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-7 px-2.5 text-xs text-slate-400 hover:text-white cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={!canSave}
          className="h-7 px-3 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Criar cidade
        </button>
      </div>
    </form>
  );
}
