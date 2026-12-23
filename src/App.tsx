import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Lock, MessageCircle, Wrench, X } from 'lucide-react';
import {
  DEFAULT_CITY_SLUG,
  buildCitiesBySlug,
  findNearestCityWithinRadius,
  formatCityDisplay,
  readCitySlugFromUrl,
  syncCitySlugInUrl,
} from './data/cities';
import {
  ALL_ASTOLFO_DUTY_PHARMACY_IDS,
  NON_REGISTERED_DUTY_PHARMACIES,
  getPharmacyDutyForDate,
  getTodayPharmacyDuty,
  isUnregisteredDutyPharmacy,
  type PharmacyDutyEntry,
} from './data/pharmacyDuty2027';
import {
  CATEGORIES,
  getStoreInstagramUrl,
  isStoreOpenNow,
  isStoreSubscriber,
  type FilterCategory,
  type StoreItem,
} from './data/stores';
import {
  AchouLocalHeader,
  type PublicHeaderNotice,
  type ThemeMode,
} from './components/AchouLocalHeader';
import { AdBannersStrip } from './components/AdBannersStrip';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AstolfoMap, type MapEventFocusTarget } from './components/AstolfoMap';
import { CidadeEmImplantacaoCard } from './components/CidadeEmImplantacaoCard';
import { CityEventsDrawer, EventSubmitModal } from './components/CityEventsPanel';
import {
  LegalFooterBar,
  LegalModal,
  type LegalModalType,
} from './components/LegalModals';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { PharmacyTickerBar } from './components/PharmacyTickerBar';
import { StoreDetailView } from './components/StoreDetailView';
import { StoreDrawer } from './components/StoreDrawer';
import { SubscriberAreaModal } from './components/SubscriberAreaModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  buildClockFallbackWeather,
  type CityWeatherSnapshot,
} from './services/weather';
import {
  ADMIN_SESSION_KEY,
  DEFAULT_MAINTENANCE_MESSAGE,
  STATE_STORAGE_KEY,
  isAdminAuthenticated,
  isEventActiveAndNotExpired,
  loadAchouLocalState,
  resetAchouLocalState,
  saveAchouLocalState,
  slugifyText,
  sortEventsForPublic,
  type AchouLocalState,
  type CityEvent,
  type CityRecord,
  type ManagedStoreItem,
} from './services/achouLocalStore';
import {
  normalizeIbgeSearch,
  resolveMunicipalityCoordinates,
  reverseGeocodeCityNominatim,
  type IbgeMunicipality,
} from './services/ibge';
import {
  isStoreVitrineAuthorized,
  loadStoreAuthorizationMap,
  loadStoreInstagramMap,
  type StoreAuthorizationMap,
  type StoreInstagramMap,
} from './services/storeAccess';
import { clearStoreSlugFromHash, readStoreSlugFromHash } from './utils/shareStore';
import {
  applySeoToDocument,
  generateCitySeo,
  generateStoreSeo,
  resolveInitialStoreRedirect,
} from './utils/seo';

export default function App() {
  const [appState, setAppState] = useState<AchouLocalState>(() => loadAchouLocalState());

  const cities = appState.cities;
  const citiesBySlug = useMemo(() => buildCitiesBySlug(cities), [cities]);

  const initialUrlSlug = useMemo(() => readCitySlugFromUrl(citiesBySlug), [citiesBySlug]);
  const initialRedirect = useMemo(
    () => resolveInitialStoreRedirect(appState.stores),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const urlLockedRef = useRef<boolean>(initialUrlSlug !== null || initialRedirect !== null);
  const manualCityOverrideRef = useRef<boolean>(false);

  const [activeCitySlug, setActiveCitySlug] = useState<string>(
    initialRedirect?.citySlug ?? initialUrlSlug ?? DEFAULT_CITY_SLUG
  );
  const [previewCity, setPreviewCity] = useState<CityRecord | null>(null);
  const [resolvingCity, setResolvingCity] = useState<boolean>(false);
  const [resolvedNeighborhood, setResolvedNeighborhood] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('Todas');
  const [onlyOpenNow, setOnlyOpenNow] = useState<boolean>(false);
  const [drawerExpanded, setDrawerExpanded] = useState<boolean>(false);
  const [plansModalOpen, setPlansModalOpen] = useState<boolean>(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(
    initialRedirect?.storeId ?? null
  );
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [storeInitialFocus, setStoreInitialFocus] = useState<'encarte' | 'video' | null>(null);

  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [locateSeq, setLocateSeq] = useState(0);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'ready' | 'denied'>('idle');
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const [storeAuthMap] = useState<StoreAuthorizationMap>(() => loadStoreAuthorizationMap());
  const [storeInstagramMap] = useState<StoreInstagramMap>(() => loadStoreInstagramMap());

  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(() => isAdminAuthenticated());
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isSecretParam =
      new URLSearchParams(window.location.search).get('acesso') === 'VIPERDV2850br';
    const isAdminPath = window.location.pathname.replace(/\/+$/, '') === '/admin';
    return isSecretParam || isAdminPath;
  });
  const [lockedPreviewStore, setLockedPreviewStore] = useState<StoreItem | null>(null);
  const [legalModalType, setLegalModalType] = useState<LegalModalType | null>(null);
  const [eventSubmitModalOpen, setEventSubmitModalOpen] = useState<boolean>(false);
  const [eventFocus, setEventFocus] = useState<MapEventFocusTarget | null>(null);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = window.localStorage.getItem('achou_local_theme_mode_v1');
    return saved === 'day' || saved === 'night' || saved === 'auto' ? saved : 'auto';
  });
  const [weatherSnapshot, setWeatherSnapshot] = useState<CityWeatherSnapshot>(() =>
    buildClockFallbackWeather(initialRedirect?.citySlug ?? initialUrlSlug ?? DEFAULT_CITY_SLUG)
  );

  const handleCycleTheme = useCallback(() => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === 'auto' ? 'day' : prev === 'day' ? 'night' : 'auto';
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('achou_local_theme_mode_v1', next);
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  const handleWeatherChange = useCallback((snapshot: CityWeatherSnapshot) => {
    setWeatherSnapshot(snapshot);
  }, []);

  const isDayOverride = themeMode === 'day' ? true : themeMode === 'night' ? false : null;
  const effectiveIsDay =
    isDayOverride !== null
      ? isDayOverride
      : weatherSnapshot.localHour >= 6 && weatherSnapshot.localHour < 18;

  // Persiste alterações do Painel do Administrador em localStorage
  const handleUpdateAppState = useCallback(
    (updater: (prev: AchouLocalState) => AchouLocalState) => {
      setAppState((prev) => {
        const next = updater(prev);
        saveAchouLocalState(next);
        return next;
      });
    },
    []
  );

  // Sincroniza imediatamente caso o Painel ADM ou login seja alterado em outra aba do mesmo navegador
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STATE_STORAGE_KEY) {
        setAppState(loadAchouLocalState());
        setNowMs(Date.now());
      }
      if (e.key === ADMIN_SESSION_KEY) {
        setIsAdminAuthed(isAdminAuthenticated());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleResetAppState = useCallback(() => {
    const fresh = resetAchouLocalState();
    setAppState(fresh);
  }, []);

  const activeCity =
    cities.find((c) => c.slug === activeCitySlug) ??
    (previewCity && previewCity.slug === activeCitySlug ? previewCity : null) ??
    cities.find((c) => c.slug === DEFAULT_CITY_SLUG) ??
    cities[0];

  // Regra de segurança: mapa público, busca e banners exibem EXCLUSIVAMENTE comércios com status 'ativo'
  const publicStores = useMemo(
    () => appState.stores.filter((store) => store.status === 'ativo'),
    [appState.stores]
  );

  const activeStoreIdsSet = useMemo(
    () => new Set(publicStores.map((s) => s.id)),
    [publicStores]
  );

  const cityStores = useMemo(() => {
    const baseStores = publicStores.filter((store) => store.city_slug === activeCity.slug);
    if (activeCity.slug !== 'astolfo-dutra-mg') {
      return baseStores;
    }
    // Verifica em appState.stores (todas) para não ressuscitar farmácias pausadas/pendentes/excluídas do ADM
    const allKnownIds = new Set(appState.stores.map((s) => s.id));
    const dutyExtras = NON_REGISTERED_DUTY_PHARMACIES.filter(
      (p) => !allKnownIds.has(p.id)
    ).map(
      (p): ManagedStoreItem => ({
        ...p,
        slug: p.id,
        status: 'ativo',
      })
    );
    return [...baseStores, ...dutyExtras];
  }, [publicStores, appState.stores, activeCity.slug]);

  const [todayDuty, setTodayDuty] = useState<PharmacyDutyEntry | null>(() =>
    getTodayPharmacyDuty()
  );
  // Seletor temporário de teste (desligado por padrão, não persistido)
  const [simulatedDutyDate, setSimulatedDutyDate] = useState<string | null>(null);
  // Relógio local para autoexpiração de eventos encerrados sem recarregar a página
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const refreshDuty = () => setTodayDuty(getTodayPharmacyDuty());
    refreshDuty();
    const intervalId = window.setInterval(refreshDuty, 15 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    setNowMs(Date.now());
  }, [appState.events]);

  const effectiveDuty = useMemo(
    () =>
      simulatedDutyDate
        ? getPharmacyDutyForDate(simulatedDutyDate)
        : todayDuty,
    [simulatedDutyDate, todayDuty]
  );

  const activeCityDuty = useMemo(() => {
    if (activeCity.slug !== 'astolfo-dutra-mg' || !effectiveDuty) return null;
    if (effectiveDuty.storeId) {
      const managed = appState.stores.find((s) => s.id === effectiveDuty.storeId);
      if (managed && managed.status !== 'ativo') return null;
    }
    return effectiveDuty;
  }, [activeCity.slug, effectiveDuty, appState.stores]);

  // Transição automática de "Cidade em implantação":
  // exibe card de lançamento somente quando NÃO está marcada como ativa no ADM E possui 0 comércios ativos.
  // Assim que for marcada como ativa OU tiver >= 1 comércio ativo, o card some automaticamente.
  const isCityInImplantation =
    activeCity.status !== 'ativa' && cityStores.length === 0;

  // Avisos exibidos no sininho do cabeçalho: apenas alertas institucionais (incl. plantão)
  // e avisos APROVADOS emitidos exclusivamente por comércios com status 'ativo' e plano 'master'.
  const publicCityNotices = useMemo<PublicHeaderNotice[]>(() => {
    const items: PublicHeaderNotice[] = [];

    if (!isCityInImplantation && activeCityDuty) {
      items.push({
        id: `duty-${activeCity.slug}-${activeCityDuty.date}`,
        badge: 'PLANTÃO 24H',
        title: `Farmácia de plantão hoje: ${activeCityDuty.displayName}`,
        message: 'Atendimento 24h na escala oficial de plantão de hoje.',
        storeId: activeCityDuty.storeId || undefined,
        isDuty: true,
      });
    }

    const activeMasterById = new Map(
      appState.stores
        .filter(
          (s) =>
            s.city_slug === activeCity.slug &&
            s.status === 'ativo' &&
            (s.plan ?? s.planTier ?? 'basico') === 'master'
        )
        .map((s) => [s.id, s])
    );

    const approved = appState.notices
      .filter((n) => n.city_slug === activeCity.slug && n.status === 'ativo')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    for (const notice of approved) {
      if (notice.type === 'institucional') {
        items.push({
          id: notice.id,
          badge: 'OFICIAL',
          title: notice.title,
          message: notice.message,
          createdAt: notice.createdAt,
        });
      } else if (notice.type === 'loja_master' && notice.storeId) {
        const masterStore = activeMasterById.get(notice.storeId);
        if (!masterStore) continue;
        items.push({
          id: notice.id,
          badge: 'MASTER',
          title: notice.title,
          message: `${masterStore.name} — ${notice.message}`,
          createdAt: notice.createdAt,
          storeId: masterStore.id,
        });
      }
    }

    return items;
  }, [activeCity.slug, activeCityDuty, appState.notices, appState.stores, isCityInImplantation]);

  const activeCityEvents = useMemo(() => {
    const normalizedCitySlug = activeCity.slug.trim().toLowerCase();
    const valid = (appState.events ?? []).filter(
      (ev) =>
        ev.city_slug.trim().toLowerCase() === normalizedCitySlug &&
        isEventActiveAndNotExpired(ev, nowMs)
    );
    return sortEventsForPublic(valid, appState.stores);
  }, [appState.events, appState.stores, activeCity.slug, nowMs]);

  const filteredStores = useMemo(() => {
    return cityStores.filter((store) => {
      const isDutyToday = Boolean(activeCityDuty?.storeId && store.id === activeCityDuty.storeId);
      if (
        selectedCategory !== 'Todas' &&
        selectedCategory !== 'Eventos' &&
        store.category !== selectedCategory
      ) {
        return false;
      }
      if (onlyOpenNow && !isDutyToday && !isStoreOpenNow(store)) {
        return false;
      }
      return true;
    });
  }, [cityStores, selectedCategory, onlyOpenNow, activeCityDuty]);

  const activeFilterIds = useMemo(() => {
    if ((selectedCategory === 'Todas' || selectedCategory === 'Eventos') && !onlyOpenNow) {
      return null;
    }
    return new Set(filteredStores.map((s) => s.id));
  }, [filteredStores, selectedCategory, onlyOpenNow]);

  const cityBanners = useMemo(() => {
    const storeById = new Map(publicStores.map((s) => [s.id, s]));
    return appState.banners
      .filter((banner) => {
        if (banner.city_slug !== activeCity.slug) return false;
        if ((banner.status ?? 'ativo') !== 'ativo') return false;
        const targetId = banner.storeSlug ?? banner.storeId;
        if (!targetId) return false;
        const linked = storeById.get(targetId) ?? storeById.get(banner.storeId);
        if (!linked) return false;
        // Não Assinantes nunca aparecem nos banners/carrosséis do topo
        return isStoreSubscriber(linked);
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [appState.banners, activeCity.slug, publicStores]);

  // Barra de utilidade pública inferior: em Astolfo Dutra exibe TODAS as 8 drogarias do rodízio
  // (3 cadastradas com telefone/WhatsApp + 5 não cadastradas apenas com nome e PLANTÃO HOJE quando escaladas)
  const utilityBarData = useMemo(() => {
    const cfg = appState.utilityBars[activeCity.slug];
    const title = cfg?.title?.trim() || 'FARMÁCIAS';
    const storeMap = new Map(cityStores.map((s) => [s.id, s]));

    if (activeCity.slug === 'astolfo-dutra-mg') {
      const allDutyPharmacies = ALL_ASTOLFO_DUTY_PHARMACY_IDS.map((id) =>
        storeMap.get(id)
      ).filter((s): s is ManagedStoreItem => Boolean(s));
      return { title, stores: allDutyPharmacies };
    }

    if (cfg && cfg.storeIds.length > 0) {
      const ordered = cfg.storeIds
        .map((id) => storeMap.get(id))
        .filter((s): s is ManagedStoreItem => Boolean(s));
      if (ordered.length > 0) return { title, stores: ordered };
    }
    return {
      title,
      stores: cityStores.filter((s) => s.category === 'Farmácia'),
    };
  }, [appState.utilityBars, activeCity.slug, cityStores]);

  const activeStore = useMemo(
    () => publicStores.find((store) => store.id === activeStoreId) ?? null,
    [publicStores, activeStoreId]
  );

  const focusedStore = useMemo(
    () => cityStores.find((store) => store.id === selectedStoreId) ?? null,
    [cityStores, selectedStoreId]
  );

  // Limpa seleções caso uma loja seja pausada, colocada em pendente ou excluída no ADM
  useEffect(() => {
    if (activeStoreId && !activeStoreIdsSet.has(activeStoreId)) {
      setActiveStoreId(null);
      clearStoreSlugFromHash();
    }
    if (lockedPreviewStore && !activeStoreIdsSet.has(lockedPreviewStore.id)) {
      setLockedPreviewStore(null);
    }
    if (selectedStoreId && !cityStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(null);
    }
  }, [activeStoreId, lockedPreviewStore, selectedStoreId, activeStoreIdsSet, cityStores]);

  // Qualquer solicitação enviada por formulário público entra sempre como Pendente de Aprovação
  const handleSubmitPendingStore = useCallback(
    (store: ManagedStoreItem) => {
      handleUpdateAppState((prev) => ({
        ...prev,
        stores: [
          {
            ...store,
            status: 'pendente',
            vitrineAutorizada: false,
          },
          ...prev.stores,
        ],
      }));
    },
    [handleUpdateAppState]
  );

  // Qualquer evento enviado pelo formulário público entra sempre como Pendente de Aprovação
  const handleSubmitPendingEvent = useCallback(
    (event: CityEvent) => {
      handleUpdateAppState((prev) => ({
        ...prev,
        events: [{ ...event, status: 'pendente' }, ...(prev.events ?? [])],
      }));
    },
    [handleUpdateAppState]
  );

  const handleViewEventOnMap = useCallback(
    (event: CityEvent) => {
      setSelectedCategory('Todas');
      setDrawerExpanded(false);
      if (event.storeId && cityStores.some((s) => s.id === event.storeId)) {
        setSelectedStoreId(event.storeId);
        setEventFocus(null);
        return;
      }
      setSelectedStoreId(null);
      setEventFocus((prev) => ({
        lat: event.lat,
        lng: event.lng,
        address: event.location,
        label: event.title,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [cityStores]
  );

  // SEO automático (<title>, <meta name="description"> e JSON-LD LocalBusiness / WebApplication)
  useEffect(() => {
    const seoTargetStore = activeStore ?? focusedStore;
    if (seoTargetStore) {
      applySeoToDocument(generateStoreSeo(seoTargetStore, activeCity));
    } else if (activeCity) {
      applySeoToDocument(generateCitySeo(activeCity));
    }
  }, [activeCity, activeStore, focusedStore]);

  const handleSelectCity = useCallback(
    (slug: string, updateUrl = true) => {
      if (!cities.some((c) => c.slug === slug)) return;
      setPreviewCity(null);
      setActiveCitySlug(slug);
      setResolvedNeighborhood(null);
      setSelectedCategory('Todas');
      setOnlyOpenNow(false);
      setDrawerExpanded(false);
      setSelectedStoreId(null);
      setActiveStoreId(null);
      setGeoNotice(null);
      if (updateUrl) {
        syncCitySlugInUrl(slug);
      }
    },
    [cities]
  );

  const handleSelectNationalCity = useCallback(
    async (mun: IbgeMunicipality) => {
      const slug = slugifyText(`${mun.nome}-${mun.uf}`);
      const normName = normalizeIbgeSearch(mun.nome);
      const ufUpper = mun.uf.trim().toUpperCase();
      const existing = cities.find(
        (c) =>
          (c.codigoIbge !== undefined && c.codigoIbge === mun.id) ||
          c.slug === slug ||
          (normalizeIbgeSearch(c.nome) === normName && c.uf.toUpperCase() === ufUpper)
      );

      urlLockedRef.current = true;
      manualCityOverrideRef.current = true;

      if (existing) {
        handleSelectCity(existing.slug, true);
        return;
      }

      setResolvingCity(true);
      try {
        const coords = await resolveMunicipalityCoordinates(mun.nome, mun.uf);
        const resolvedLat = coords?.latitude ?? -14.235;
        const resolvedLng = coords?.longitude ?? -51.9253;
        const transientCity: CityRecord = {
          slug,
          nome: mun.nome,
          uf: ufUpper,
          codigoIbge: mun.id,
          latitude: resolvedLat,
          longitude: resolvedLng,
          zoom: coords ? 15 : 5,
          gpsRadiusKm: 15,
          status: 'em_implantacao',
          headerMode: 'galeria3d',
          gallery3dPreset: 'maquete-achou-local',
          banner_cidade_url: null,
          skylinePreset: 'default',
          customSkylineSvg: null,
        };
        setPreviewCity(transientCity);
        setActiveCitySlug(slug);
        setResolvedNeighborhood(null);
        setSelectedCategory('Todas');
        setOnlyOpenNow(false);
        setDrawerExpanded(false);
        setSelectedStoreId(null);
        setActiveStoreId(null);
        setGeoNotice(null);
      } finally {
        setResolvingCity(false);
      }
    },
    [cities, handleSelectCity]
  );

  const requestUserLocation = useCallback(
    (userInitiated: boolean) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setGeoStatus('denied');
        setGeoNotice(
          `Geolocalização indisponível. Exibindo ${formatCityDisplay(activeCity)} — escolha outra cidade no topo.`
        );
        return;
      }

      if (userInitiated) {
        manualCityOverrideRef.current = false;
        urlLockedRef.current = false;
      }

      setGeoStatus('locating');

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setUserCoords([lat, lng]);
          setGeoStatus('ready');

          if (!userInitiated && (urlLockedRef.current || manualCityOverrideRef.current)) {
            return;
          }

          const implantedOnly = cities.filter((c) => c.status === 'ativa');
          const radiusKm = activeCity.gpsRadiusKm || 15;
          const nearestImplanted = findNearestCityWithinRadius(
            lat,
            lng,
            implantedOnly,
            radiusKm
          );

          if (nearestImplanted) {
            if (nearestImplanted.city.slug !== activeCity.slug) {
              handleSelectCity(nearestImplanted.city.slug, true);
            } else {
              setGeoNotice(null);
            }
            if (userInitiated) {
              setLocateSeq((n) => n + 1);
            }
            return;
          }

          // Cidade fora das implantadas: identifica município/UF via Nominatim (cache local)
          // e centraliza o mapa exatamente nas ruas reais da posição GPS do usuário
          const detected = await reverseGeocodeCityNominatim(lat, lng);
          if (detected) {
            const normName = normalizeIbgeSearch(detected.nome);
            const ufUpper = detected.uf.trim().toUpperCase();
            const slug = slugifyText(`${detected.nome}-${ufUpper}`);
            const matchedExisting = cities.find(
              (c) =>
                c.slug === slug ||
                (normalizeIbgeSearch(c.nome) === normName &&
                  c.uf.trim().toUpperCase() === ufUpper)
            );

            if (matchedExisting && matchedExisting.status === 'ativa') {
              handleSelectCity(matchedExisting.slug, true);
              setLocateSeq((n) => n + 1);
              return;
            }

            const transientGpsCity: CityRecord = {
              slug: matchedExisting?.slug ?? slug,
              nome: matchedExisting?.nome ?? detected.nome,
              uf: matchedExisting?.uf ?? ufUpper,
              codigoIbge: matchedExisting?.codigoIbge,
              latitude: lat,
              longitude: lng,
              zoom: 16,
              gpsRadiusKm: 15,
              status: 'em_implantacao',
              headerMode: 'galeria3d',
              gallery3dPreset: 'maquete-achou-local',
              banner_cidade_url: null,
              skylinePreset: 'default',
              customSkylineSvg: null,
            };
            setPreviewCity(transientGpsCity);
            setActiveCitySlug(transientGpsCity.slug);
            setResolvedNeighborhood(detected.neighborhood);
            setSelectedCategory('Todas');
            setOnlyOpenNow(false);
            setDrawerExpanded(false);
            setSelectedStoreId(null);
            setActiveStoreId(null);
            setGeoNotice(null);
            setLocateSeq((n) => n + 1);
          } else {
            setGeoNotice(
              `Não foi possível identificar sua cidade pelo GPS. Exibindo ${formatCityDisplay(activeCity)}.`
            );
          }
        },
        () => {
          setGeoStatus('denied');
          setGeoNotice(
            `GPS não autorizado ou indisponível. Exibindo ${formatCityDisplay(activeCity)} — você pode trocar de cidade na pílula no topo.`
          );
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    },
    [activeCity, cities, handleSelectCity]
  );

  // Ao abrir o app sem cidade/loja na URL, tenta detectar automaticamente pelo GPS (15 km)
  useEffect(() => {
    if (!urlLockedRef.current && !adminModalOpen) {
      requestUserLocation(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escuta histórico, /admin e links diretos #loja=slug-da-loja ou URL antiga do eDirectory
  useEffect(() => {
    const applyHashStore = () => {
      const slug = readStoreSlugFromHash();
      if (!slug) return false;
      const target = publicStores.find((s) => s.id === slug || s.slug === slug);
      if (!target) return false;
      urlLockedRef.current = true;
      setActiveCitySlug(target.city_slug);
      syncCitySlugInUrl(target.city_slug);
      setSelectedCategory('Todas');
      setOnlyOpenNow(false);
      setSelectedStoreId(target.id);
      if (isStoreVitrineAuthorized(target, storeAuthMap)) {
        setLockedPreviewStore(null);
        setActiveStoreId(target.id);
      } else {
        setLockedPreviewStore(target);
      }
      return true;
    };

    applyHashStore();

    const onPopState = () => {
      if (new URLSearchParams(window.location.search).get('acesso') === 'VIPERDV2850br') {
        setAdminModalOpen(true);
        return;
      }
      const redirected = resolveInitialStoreRedirect(appState.stores);
      if (redirected) {
        setActiveCitySlug(redirected.citySlug);
        setSelectedStoreId(redirected.storeId);
        return;
      }
      if (applyHashStore()) return;
      const slugFromUrl = readCitySlugFromUrl(citiesBySlug);
      if (slugFromUrl && slugFromUrl !== activeCitySlug) {
        handleSelectCity(slugFromUrl, false);
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', applyHashStore);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', applyHashStore);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCitySlug, citiesBySlug, handleSelectCity, publicStores]);

  function handleSelectCategory(category: FilterCategory) {
    setSelectedCategory(category);
    if (category === 'Eventos') {
      setDrawerExpanded(false);
      return;
    }
    const nextList =
      category === 'Todas'
        ? cityStores
        : cityStores.filter((store) => store.category === category);

    if (nextList.length > 0 && !nextList.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(nextList[0].id);
    } else if (nextList.length === 0) {
      setSelectedStoreId(null);
    }
  }

  function handleEnterStore(store: StoreItem, focus: 'encarte' | 'video' | null = null) {
    setSelectedStoreId(store.id);
    if (isUnregisteredDutyPharmacy(store) || !isStoreSubscriber(store)) {
      setDrawerExpanded(false);
      return;
    }
    if (isStoreVitrineAuthorized(store, storeAuthMap)) {
      setLockedPreviewStore(null);
      setStoreInitialFocus(focus);
      setActiveStoreId(store.id);
    } else {
      setStoreInitialFocus(null);
      setLockedPreviewStore(store);
    }
  }

  function handleOpenStoreById(storeId: string, focus: 'encarte' | 'video' | null = null) {
    const found = cityStores.find((s) => s.id === storeId);
    if (found) {
      handleEnterStore(found, focus);
    }
  }

  function handleFocusStoreFromAdmin(citySlug: string, storeId: string) {
    urlLockedRef.current = true;
    setActiveCitySlug(citySlug);
    syncCitySlugInUrl(citySlug);
    setSelectedCategory('Todas');
    setOnlyOpenNow(false);
    setActiveStoreId(null);
    setSelectedStoreId(storeId);
    setDrawerExpanded(false);
  }

  const clearAdminFromUrl = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('acesso')) {
      url.searchParams.delete('acesso');
      changed = true;
    }
    if (url.searchParams.has('adm')) {
      url.searchParams.delete('adm');
      changed = true;
    }
    if (url.pathname.replace(/\/+$/, '') === '/admin') {
      url.pathname = '/';
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const handleCloseAdmin = () => {
    setAdminModalOpen(false);
    setSimulatedDutyDate(null);
    clearAdminFromUrl();
  };

  const maintenanceEnabled = Boolean(appState.maintenance?.enabled);

  const handleDisableMaintenance = () => {
    handleUpdateAppState((prev) => ({
      ...prev,
      maintenance: {
        enabled: false,
        message: prev.maintenance?.message?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  if (maintenanceEnabled && !isAdminAuthed) {
    return (
      <>
        <MaintenanceScreen
          message={appState.maintenance?.message}
          officialContact={appState.officialContact}
          cityLabel={`${activeCity.nome} - ${activeCity.uf}`}
          onOpenAdmin={() => setAdminModalOpen(true)}
        />
        {adminModalOpen && (
          <AdminPanelModal
            state={appState}
            activeCitySlug={activeCity.slug}
            onUpdateState={handleUpdateAppState}
            onResetAll={handleResetAppState}
            onFocusStoreOnMap={handleFocusStoreFromAdmin}
            simulatedDutyDate={simulatedDutyDate}
            onChangeSimulatedDutyDate={setSimulatedDutyDate}
            onExitAdminMode={handleCloseAdmin}
            onAuthChange={setIsAdminAuthed}
            onClose={handleCloseAdmin}
          />
        )}
        <OfflineIndicator />
      </>
    );
  }

  if (activeStore) {
    return (
      <>
        <StoreDetailView
          store={activeStore}
          instagramUrl={getStoreInstagramUrl(
            activeStore,
            storeInstagramMap[activeStore.id]
          )}
          initialFocus={storeInitialFocus}
          isDutyToday={Boolean(
            activeCityDuty?.storeId &&
              activeStore.city_slug === 'astolfo-dutra-mg' &&
              activeStore.id === activeCityDuty.storeId
          )}
          onBack={() => {
            setActiveStoreId(null);
            setStoreInitialFocus(null);
            clearStoreSlugFromHash();
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div
      className={[
        'h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-y-auto w-full min-w-0 max-w-full overflow-x-clip flex flex-col transition-colors duration-300',
        effectiveIsDay ? 'bg-[#F8FAFC] text-[#0F172A]' : 'bg-[#0B1322] text-slate-100',
      ].join(' ')}
    >
      {/* Faixa visível apenas para ADM logado quando o Modo Manutenção está ativo */}
      {maintenanceEnabled && isAdminAuthed && (
        <div className="w-full shrink-0 bg-amber-500 text-slate-950 px-3 sm:px-6 py-1.5 z-50 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-md">
          <div className="inline-flex items-center gap-1.5 min-w-0">
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Modo Manutenção ativo — visível apenas para administradores
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setAdminModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-slate-950/15 hover:bg-slate-950/25 text-slate-950 text-[11px] font-bold cursor-pointer"
            >
              Painel ADM
            </button>
            <button
              type="button"
              onClick={handleDisableMaintenance}
              className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 text-amber-300 text-[11px] font-bold cursor-pointer"
            >
              Religar site
            </button>
          </div>
        </div>
      )}

      {/* Banner Hero Oficial "Achou Local" integrado sobre a imagem panorâmica */}
      <AchouLocalHeader
        activeCity={activeCity}
        cities={cities}
        resolvedNeighborhood={resolvedNeighborhood}
        isCityInImplantation={isCityInImplantation}
        userCoords={userCoords}
        geoStatus={geoStatus}
        resolvingCity={resolvingCity}
        onRequestLocation={requestUserLocation}
        notices={publicCityNotices}
        onSelectNotice={(notice) => {
          if (!notice.storeId) return;
          const target = cityStores.find((s) => s.id === notice.storeId);
          if (!target) return;
          setSelectedStoreId(target.id);
          setDrawerExpanded(false);
          if (!notice.isDuty) {
            handleEnterStore(target);
          }
        }}
        onSelectCity={(slug) => {
          urlLockedRef.current = true;
          manualCityOverrideRef.current = true;
          handleSelectCity(slug, true);
        }}
        onSelectNationalCity={handleSelectNationalCity}
      />

      {/* Barra de filtros no topo preservando pílula "Aberto agora" + categorias */}
      {!isCityInImplantation && (
        <nav
          aria-label="Filtros e categorias de lojas"
          className={[
            'w-full min-w-0 max-w-full shrink-0 border-b px-3 sm:px-6 py-1.5 md:py-2 z-20 transition-colors duration-300',
            effectiveIsDay
              ? 'bg-[#F8FAFC] border-slate-200'
              : 'bg-[#0B1322] border-white/15',
          ].join(' ')}
        >
          <div className="w-full min-w-0 max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex-1 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0 max-w-full">
              <button
                type="button"
                onClick={() => setOnlyOpenNow((prev) => !prev)}
                aria-pressed={onlyOpenNow}
                className={[
                  'min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border',
                  onlyOpenNow
                    ? effectiveIsDay
                      ? 'bg-[#059669] border-emerald-600 text-white shadow-sm'
                      : 'bg-[#10B981] border-emerald-300 text-slate-950 shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                    : effectiveIsDay
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-emerald-950/70 border-emerald-500/45 text-emerald-300 hover:bg-emerald-900/70',
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'w-2 h-2 rounded-full shrink-0',
                    onlyOpenNow
                      ? 'bg-white shadow-[0_0_6px_#ffffff]'
                      : effectiveIsDay
                        ? 'bg-[#059669]'
                        : 'bg-[#10B981] shadow-[0_0_8px_#10B981]',
                  ].join(' ')}
                />
                <span>Aberto agora</span>
              </button>

              {CATEGORIES.map((category) => {
                const isActive = selectedCategory === category;
                const isEvents = category === 'Eventos';
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleSelectCategory(category)}
                    aria-pressed={isActive}
                    className={[
                      'min-h-[38px] px-3.5 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5',
                      isActive
                        ? effectiveIsDay
                          ? 'bg-[#0284C7] text-white shadow-sm'
                          : 'bg-[#1D4ED8] text-white shadow-sm shadow-blue-950/50'
                        : effectiveIsDay
                          ? 'bg-white text-[#0F172A] border border-slate-200 hover:bg-slate-100'
                          : 'bg-slate-800/80 text-slate-100 border border-white/15 hover:bg-slate-700 hover:text-white',
                    ].join(' ')}
                  >
                    {isEvents && <Calendar className="w-3.5 h-3.5 shrink-0 opacity-85" />}
                    <span>
                      {isEvents && activeCityEvents.length > 0
                        ? `${category} (${activeCityEvents.length})`
                        : category}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={[
                  'hidden md:inline-block text-xs font-medium whitespace-nowrap shrink-0 tabular-nums',
                  effectiveIsDay ? 'text-slate-600' : 'text-slate-400',
                ].join(' ')}
              >
                {filteredStores.length}{' '}
                {filteredStores.length === 1 ? 'loja' : 'lojas'}
              </span>
              <PWAInstallButton compact isDay={effectiveIsDay} />
            </div>
          </div>
        </nav>
      )}

      {/* Cards Superiores em Destaque (com botão rápido Instagram e selos configuráveis) */}
      {!isCityInImplantation && (
        <AdBannersStrip
          banners={cityBanners}
          stores={cityStores}
          selectedCategory={selectedCategory}
          onlyOpenNow={onlyOpenNow}
          isDay={effectiveIsDay}
          onOpenStoreById={handleOpenStoreById}
        />
      )}

      {/* Mapa real 2D / 3D inclinado (MapLibre GL JS + OpenFreeMap/OSM) sempre montado */}
      <AstolfoMap
        city={activeCity}
        cities={cities}
        stores={isCityInImplantation ? [] : cityStores}
        activeFilterIds={isCityInImplantation ? null : activeFilterIds}
        storeAuthMap={storeAuthMap}
        selectedStoreId={selectedStoreId}
        userCoords={userCoords}
        locateSeq={locateSeq}
        geoStatus={geoStatus}
        geoNotice={geoNotice}
        onDismissGeoNotice={() => setGeoNotice(null)}
        onRequestLocation={requestUserLocation}
        onSelectCity={(slug) => {
          urlLockedRef.current = true;
          handleSelectCity(slug, true);
        }}
        onSelectStore={(id) => {
          setSelectedStoreId(id);
          setDrawerExpanded(false);
        }}
        onEnterStore={handleEnterStore}
        onPopoverOpenChange={(isOpen) => {
          if (isOpen) setDrawerExpanded(false);
        }}
        onResolvedLocation={({ neighborhood, cityName }) => {
          if (cityName && !manualCityOverrideRef.current) {
            const norm = cityName
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .trim();
            const matched = cities.find(
              (c) =>
                c.nome
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase()
                  .trim() === norm
            );
            if (matched && matched.slug !== activeCity.slug) {
              handleSelectCity(matched.slug, true);
            }
          }
          const nextNeighborhood = neighborhood ?? null;
          if (nextNeighborhood !== resolvedNeighborhood) {
            setDrawerExpanded(false);
          }
          setResolvedNeighborhood(nextNeighborhood);
        }}
        dutyStoreId={isCityInImplantation ? null : (activeCityDuty?.storeId ?? null)}
        isDayOverride={isDayOverride}
        themeMode={themeMode}
        onCycleTheme={handleCycleTheme}
        onWeatherChange={handleWeatherChange}
        officialWhatsappNumber={appState.officialContact.whatsappNumber}
        eventFocus={eventFocus}
        implantationOverlay={
          isCityInImplantation ? (
            <CidadeEmImplantacaoCard
              city={activeCity}
              officialWhatsappNumber={appState.officialContact.whatsappNumber}
              onSelectActiveCity={(slug) => {
                urlLockedRef.current = true;
                manualCityOverrideRef.current = true;
                handleSelectCity(slug, true);
              }}
            />
          ) : undefined
        }
        eventsOverlay={
          !isCityInImplantation && selectedCategory === 'Eventos' ? (
            <CityEventsDrawer
              cityName={activeCity.nome}
              events={activeCityEvents}
              stores={cityStores}
              officialWhatsappNumber={appState.officialContact.whatsappNumber}
              isDay={effectiveIsDay}
              onClose={() => setSelectedCategory('Todas')}
              onViewEventOnMap={handleViewEventOnMap}
              onOpenSubmitModal={() => setEventSubmitModalOpen(true)}
            />
          ) : undefined
        }
      />

      {/* Gaveta Inferior Recolhível + Botão "Anunciar ↗" */}
      {!isCityInImplantation && (
        <StoreDrawer
          stores={filteredStores}
          storeAuthMap={storeAuthMap}
          selectedStoreId={selectedStoreId}
          expanded={drawerExpanded}
          gpsActive={geoStatus === 'ready' && userCoords !== null}
          userCoords={userCoords}
          locationLabel={resolvedNeighborhood?.trim() || activeCity.nome}
          dutyStoreId={activeCityDuty?.storeId ?? null}
          onToggleExpanded={() => setDrawerExpanded((prev) => !prev)}
          onOpenPlans={() => setPlansModalOpen(true)}
          onFocusStore={(store) => {
            setSelectedStoreId(store.id);
            setDrawerExpanded(false);
          }}
          onEnterStore={handleEnterStore}
        />
      )}

      {/* Barra Inferior Fixa de Utilidade Pública (Farmácias) */}
      <PharmacyTickerBar
        title={isCityInImplantation ? 'EM BREVE' : utilityBarData.title}
        stores={isCityInImplantation ? [] : utilityBarData.stores}
        isDay={effectiveIsDay}
        dutyEntry={isCityInImplantation ? null : activeCityDuty}
        onSelectDuty={(entry) => {
          if (!entry.storeId) return;
          const target = cityStores.find((s) => s.id === entry.storeId);
          if (!target) return;
          setSelectedStoreId(target.id);
          setDrawerExpanded(false);
          if (!isUnregisteredDutyPharmacy(target) && isStoreVitrineAuthorized(target, storeAuthMap)) {
            setLockedPreviewStore(null);
            setStoreInitialFocus(null);
            setActiveStoreId(target.id);
          }
        }}
        onFocusStore={(store) => {
          setSelectedStoreId(store.id);
          setDrawerExpanded(false);
        }}
      />

      {/* Rodapé Institucional discreto — LGPD e Termos de Uso */}
      <LegalFooterBar
        isDay={effectiveIsDay}
        onOpenModal={(type) => setLegalModalType(type)}
      />

      {plansModalOpen && (
        <SubscriberAreaModal
          city={activeCity}
          officialWhatsappNumber={appState.officialContact.whatsappNumber}
          onSubmitPendingStore={handleSubmitPendingStore}
          onClose={() => setPlansModalOpen(false)}
        />
      )}

      {adminModalOpen && (
        <AdminPanelModal
          state={appState}
          activeCitySlug={activeCity.slug}
          onUpdateState={handleUpdateAppState}
          onResetAll={handleResetAppState}
          onFocusStoreOnMap={handleFocusStoreFromAdmin}
          simulatedDutyDate={simulatedDutyDate}
          onChangeSimulatedDutyDate={setSimulatedDutyDate}
          onExitAdminMode={handleCloseAdmin}
          onAuthChange={setIsAdminAuthed}
          onClose={handleCloseAdmin}
        />
      )}

      {lockedPreviewStore && (
        <div
          className="fixed inset-0 z-[850] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Vitrine aguardando ativação"
          onClick={() => setLockedPreviewStore(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-amber-400/35 shadow-2xl p-5 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    Vitrine em preparação
                  </span>
                  <h2 className="text-base font-bold text-white leading-snug">
                    {lockedPreviewStore.name}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setLockedPreviewStore(null)}
                aria-label="Fechar aviso"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-300 leading-relaxed">
              Este estabelecimento já está marcado no mapa de{' '}
              <strong className="text-white">{formatCityDisplay(activeCity)}</strong>, mas
              sua página completa ainda aguarda liberação do administrador do{' '}
              <strong className="text-white">Achou Local</strong>.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <a
                href={`https://wa.me/${appState.officialContact.whatsappNumber || '5532999358006'}?text=${encodeURIComponent(
                  `Olá! Quero ativar/contratar a página vitrine de ${lockedPreviewStore.name} em ${formatCityDisplay(activeCity)} no Achou Local.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Sou o comerciante · Ativar página</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {eventSubmitModalOpen && (
        <EventSubmitModal
          citySlug={activeCity.slug}
          cityName={activeCity.nome}
          cityStores={cityStores}
          officialWhatsappNumber={appState.officialContact.whatsappNumber}
          isDay={effectiveIsDay}
          onSubmitPendingEvent={handleSubmitPendingEvent}
          onClose={() => setEventSubmitModalOpen(false)}
        />
      )}

      {legalModalType && (
        <LegalModal
          type={legalModalType}
          officialContact={appState.officialContact}
          onClose={() => setLegalModalType(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
