import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  Calendar,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  Instagram,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { PlanTier, StoreCategory } from '../data/stores';
import {
  DUTY_SIMULATION_PRESETS,
  getPharmacyDutyForDate,
} from '../data/pharmacyDuty2027';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  GALLERY_3D_SCENES,
  authenticateAdmin,
  formatWhatsappDisplay,
  getAdminDisplayUser,
  getGallery3dSceneUrl,
  isAdminAuthenticated,
  normalizeWhatsappDigits,
  parseEventDateTimeMs,
  signOutAdmin,
  type AchouLocalState,
  type BannerApprovalStatus,
  type CityEvent,
  type CityNotice,
  type CityRecord,
  type CityStatus,
  type EventApprovalStatus,
  type HighlightBadge,
  type ManagedBanner,
  type ManagedStoreItem,
  type NoticeApprovalStatus,
  type NoticeOriginType,
  type SkylinePreset,
  type StoreApprovalStatus,
} from '../services/achouLocalStore';
import {
  IMAGE_ACCEPT_ATTR,
  MEDIA_GUIDANCE_NOTICE,
  validateAndCompressImage,
  validateBannerWhatsAppOrInternalLink,
} from '../utils/mediaUpload';
import { buildStoreMapRedirectUrl, generateStoreSeo } from '../utils/seo';
import { CitySkylineSvg } from './AchouLocalHeader';
import { EventCardView } from './CityEventsPanel';
import {
  IbgeCityImplantForm,
  type ValidatedIbgeCityPayload,
} from './IbgeCityImplantForm';
import { StoreEditorModal } from './StoreEditorModal';

interface AdminPanelModalProps {
  state: AchouLocalState;
  activeCitySlug: string;
  onUpdateState: (updater: (prev: AchouLocalState) => AchouLocalState) => void;
  onResetAll: () => void;
  onFocusStoreOnMap: (citySlug: string, storeId: string) => void;
  simulatedDutyDate?: string | null;
  onChangeSimulatedDutyDate?: (isoDate: string | null) => void;
  onExitAdminMode?: () => void;
  onAuthChange?: (authenticated: boolean) => void;
  onClose: () => void;
}

type AdminTab =
  | 'cidades'
  | 'lojas'
  | 'destaques'
  | 'seo'
  | 'contato'
  | 'avisos'
  | 'eventos';
type StatusFilterValue = 'todos' | StoreApprovalStatus;

const STATUS_TABS: { id: StatusFilterValue; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'ativo', label: 'Ativos' },
  { id: 'pendente', label: 'Pendentes de Aprovação' },
  { id: 'pausado', label: 'Pausados / Bloqueados' },
];

const STATUS_META: Record<
  StoreApprovalStatus,
  { label: string; badgeClass: string; selectClass: string }
> = {
  ativo: {
    label: 'Ativo',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    selectClass: 'bg-emerald-950/60 border-emerald-400/45 text-emerald-200',
  },
  pendente: {
    label: 'Pendente de Aprovação',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    selectClass: 'bg-amber-950/60 border-amber-400/45 text-amber-200',
  },
  pausado: {
    label: 'Pausado / Bloqueado',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
    selectClass: 'bg-rose-950/60 border-rose-400/45 text-rose-200',
  },
};

const BADGE_OPTIONS: HighlightBadge[] = [
  'ANÚNCIO MASTER',
  'COLEÇÃO NOVA',
  'OFERTA DO DIA',
  'PLANTÃO',
];

const SKYLINE_PRESETS: { id: SkylinePreset; label: string }[] = [
  { id: 'astolfo-dutra', label: 'Astolfo Dutra (Igreja + Rio Pomba)' },
  { id: 'dona-euzebia', label: 'Dona Euzébia (Portal + Vegetação)' },
  { id: 'cataguases', label: 'Cataguases (Ponte Metálica + Casario)' },
  { id: 'default', label: 'Skyline Urbano Padrão' },
];

export function AdminPanelModal({
  state,
  activeCitySlug,
  onUpdateState,
  onResetAll,
  onFocusStoreOnMap,
  simulatedDutyDate = null,
  onChangeSimulatedDutyDate,
  onExitAdminMode,
  onAuthChange,
  onClose,
}: AdminPanelModalProps) {
  const [authed, setAuthed] = useState<boolean>(() => isAdminAuthenticated());
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('cidades');
  const [cityFilter, setCityFilter] = useState<string>(activeCitySlug);

  // Estado Etapa 1 — Cidades
  const [editingCitySlug, setEditingCitySlug] = useState<string>(activeCitySlug);
  const [newCityOpen, setNewCityOpen] = useState(false);

  // Estado Etapa 2 — Estabelecimentos
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('todos');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [planFilter, setPlanFilter] = useState<string>('Todos');
  const [storeSearch, setStoreSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<ManagedStoreItem | null>(null);
  const [pendingDeleteStore, setPendingDeleteStore] = useState<ManagedStoreItem | null>(null);
  const [contactSavedNotice, setContactSavedNotice] = useState(false);

  // Estado Etapa 6 — Avisos e Notificações (Plano Master)
  const [noticeStatusFilter, setNoticeStatusFilter] = useState<'todos' | NoticeApprovalStatus>('todos');
  const [newNoticeType, setNewNoticeType] = useState<NoticeOriginType>('institucional');
  const [newNoticeStoreId, setNewNoticeStoreId] = useState('');
  const [newNoticeTitle, setNewNoticeTitle] = useState('');
  const [newNoticeMessage, setNewNoticeMessage] = useState('');
  const [newNoticeError, setNewNoticeError] = useState<string | null>(null);
  const [pendingDeleteNotice, setPendingDeleteNotice] = useState<CityNotice | null>(null);

  // Estado Etapa 7 — Eventos da Cidade (com prévia ao vivo, edição e autoexpiração)
  const [eventStatusFilter, setEventStatusFilter] = useState<'todos' | EventApprovalStatus>('todos');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventStart, setNewEventStart] = useState('');
  const [newEventEnd, setNewEventEnd] = useState('');
  const [newEventLocation, setNewEventLocation] = useState('');
  const [newEventStoreId, setNewEventStoreId] = useState('');
  const [newEventDescription, setNewEventDescription] = useState('');
  const [newEventWhatsapp, setNewEventWhatsapp] = useState('');
  const [newEventImage, setNewEventImage] = useState('');
  const [newEventFeatured, setNewEventFeatured] = useState(false);
  const [newEventError, setNewEventError] = useState<string | null>(null);
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState<CityEvent | null>(null);
  const [editingEvent, setEditingEvent] = useState<CityEvent | null>(null);
  const [editEventTitle, setEditEventTitle] = useState('');
  const [editEventStart, setEditEventStart] = useState('');
  const [editEventEnd, setEditEventEnd] = useState('');
  const [editEventLocation, setEditEventLocation] = useState('');
  const [editEventStoreId, setEditEventStoreId] = useState('');
  const [editEventDescription, setEditEventDescription] = useState('');
  const [editEventWhatsapp, setEditEventWhatsapp] = useState('');
  const [editEventImage, setEditEventImage] = useState('');
  const [editEventFeatured, setEditEventFeatured] = useState(false);
  const [editEventStatus, setEditEventStatus] = useState<EventApprovalStatus>('pendente');
  const [editEventError, setEditEventError] = useState<string | null>(null);

  // Estado Etapa 3 — Destaques & Barra Inferior
  const [bannerStatusFilter, setBannerStatusFilter] = useState<'todos' | BannerApprovalStatus>('todos');
  const [addingBanner, setAddingBanner] = useState(false);
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSubtitle, setNewBannerSubtitle] = useState('');
  const [newBannerStoreId, setNewBannerStoreId] = useState('');
  const [newBannerBadge, setNewBannerBadge] = useState<HighlightBadge>('OFERTA DO DIA');
  const [newBannerImage, setNewBannerImage] = useState('');
  const [newBannerLink, setNewBannerLink] = useState('');
  const [newBannerError, setNewBannerError] = useState<string | null>(null);
  const [bannerUploadError, setBannerUploadError] = useState<string | null>(null);
  const [cityUploadError, setCityUploadError] = useState<string | null>(null);
  const [editingBanner, setEditingBanner] = useState<ManagedBanner | null>(null);
  const [editBannerTitle, setEditBannerTitle] = useState('');
  const [editBannerSubtitle, setEditBannerSubtitle] = useState('');
  const [editBannerStoreId, setEditBannerStoreId] = useState('');
  const [editBannerBadge, setEditBannerBadge] = useState<HighlightBadge>('OFERTA DO DIA');
  const [editBannerImage, setEditBannerImage] = useState('');
  const [editBannerLink, setEditBannerLink] = useState('');
  const [editBannerStatus, setEditBannerStatus] = useState<BannerApprovalStatus>('pendente');
  const [editBannerError, setEditBannerError] = useState<string | null>(null);
  const [pendingDeleteBanner, setPendingDeleteBanner] = useState<ManagedBanner | null>(null);

  // Estado Etapa 4 — SEO & Migração
  const [selectedSeoStoreId, setSelectedSeoStoreId] = useState<string>(
    () => state.stores.find((s) => s.city_slug === activeCitySlug)?.id ?? state.stores[0]?.id ?? ''
  );
  const [copiedJsonLd, setCopiedJsonLd] = useState(false);

  const selectedCityForEdit =
    state.cities.find((c) => c.slug === editingCitySlug) ?? state.cities[0];

  const cityFilteredStores = useMemo(() => {
    return state.stores.filter((s) =>
      cityFilter === 'todas' ? true : s.city_slug === cityFilter
    );
  }, [state.stores, cityFilter]);

  const tabStores = useMemo(() => {
    return cityFilteredStores.filter((s) => {
      if (statusFilter !== 'todos' && s.status !== statusFilter) return false;
      if (categoryFilter !== 'Todas' && s.category !== categoryFilter) return false;
      if (planFilter !== 'Todos' && (s.plan ?? s.planTier ?? 'basico') !== planFilter) {
        return false;
      }
      if (storeSearch.trim()) {
        const q = storeSearch.trim().toLowerCase();
        const hay = `${s.name} ${s.category} ${s.address} ${s.searchAliases ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cityFilteredStores, statusFilter, categoryFilter, planFilter, storeSearch]);

  const targetUtilityCitySlug =
    cityFilter === 'todas' ? activeCitySlug : cityFilter;

  const cityBanners = useMemo(() => {
    return state.banners
      .filter((b) => b.city_slug === targetUtilityCitySlug)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [state.banners, targetUtilityCitySlug]);

  const activeMasterStoresInCity = useMemo(() => {
    return state.stores.filter(
      (s) =>
        s.city_slug === targetUtilityCitySlug &&
        s.status === 'ativo' &&
        (s.plan ?? s.planTier ?? 'basico') === 'master'
    );
  }, [state.stores, targetUtilityCitySlug]);

  const cityNotices = useMemo(() => {
    return state.notices
      .filter((n) => n.city_slug === targetUtilityCitySlug)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [state.notices, targetUtilityCitySlug]);

  const cityEvents = useMemo(() => {
    const normalizedFilter = cityFilter.trim().toLowerCase();
    return (state.events ?? [])
      .filter((ev) =>
        cityFilter === 'todas'
          ? true
          : ev.city_slug.trim().toLowerCase() === normalizedFilter
      )
      .sort((a, b) => {
        const aMs = parseEventDateTimeMs(a.startDateTime, false) ?? 0;
        const bMs = parseEventDateTimeMs(b.startDateTime, false) ?? 0;
        return bMs - aMs;
      });
  }, [state.events, cityFilter]);

  const cityUtilityConfig = state.utilityBars[targetUtilityCitySlug] ?? {
    title: 'FARMÁCIAS',
    storeIds: [],
  };

  const storesInTargetCity = useMemo(
    () => state.stores.filter((s) => s.city_slug === targetUtilityCitySlug),
    [state.stores, targetUtilityCitySlug]
  );

  function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    if (authenticateAdmin(loginUser, loginPass)) {
      setAuthed(true);
      onAuthChange?.(true);
      setLoginError(null);
      setLoginPass('');
    } else {
      setLoginError('Usuário ou senha incorretos.');
    }
  }

  function handleSignOut() {
    signOutAdmin();
    setAuthed(false);
    onAuthChange?.(false);
    setLoginUser('');
    setLoginPass('');
    if (onExitAdminMode) {
      onExitAdminMode();
    } else {
      onClose();
    }
  }

  function handleToggleMaintenance() {
    onUpdateState((prev) => ({
      ...prev,
      maintenance: {
        enabled: !prev.maintenance.enabled,
        message: prev.maintenance.message?.trim() || DEFAULT_MAINTENANCE_MESSAGE,
        updatedAt: new Date().toISOString(),
      },
    }));
  }

  function handleMaintenanceMessageChange(message: string) {
    onUpdateState((prev) => ({
      ...prev,
      maintenance: {
        ...prev.maintenance,
        message,
        updatedAt: new Date().toISOString(),
      },
    }));
  }

  function updateCityField<K extends keyof CityRecord>(
    slug: string,
    key: K,
    value: CityRecord[K]
  ) {
    onUpdateState((prev) => ({
      ...prev,
      cities: prev.cities.map((c) => (c.slug === slug ? { ...c, [key]: value } : c)),
    }));
  }

  async function handleCityBannerUpload(slug: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCityUploadError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 540,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setCityUploadError(res.error ?? 'Imagem inválida.');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      cities: prev.cities.map((c) =>
        c.slug === slug
          ? { ...c, banner_cidade_url: res.dataUrl!, headerMode: 'foto' }
          : c
      ),
    }));
  }

  function handleCreateCityFromIbge(payload: ValidatedIbgeCityPayload) {
    const alreadyExists = state.cities.some(
      (c) =>
        c.slug === payload.slug ||
        (c.codigoIbge !== undefined && c.codigoIbge === payload.codigoIbge)
    );
    if (alreadyExists) return;

    const newCity: CityRecord = {
      slug: payload.slug,
      nome: payload.nome,
      uf: payload.uf,
      codigoIbge: payload.codigoIbge,
      latitude: payload.latitude,
      longitude: payload.longitude,
      zoom: 15,
      gpsRadiusKm: 15,
      status: 'em_implantacao',
      headerMode: 'galeria3d',
      gallery3dPreset: 'maquete-achou-local',
      banner_cidade_url: null,
      skylinePreset: 'default',
      customSkylineSvg: null,
    };

    onUpdateState((prev) => ({
      ...prev,
      cities: [...prev.cities, newCity],
      utilityBars: {
        ...prev.utilityBars,
        [payload.slug]: { title: 'FARMÁCIAS', storeIds: [] },
      },
    }));
    setEditingCitySlug(payload.slug);
    setCityFilter(payload.slug);
    setNewCityOpen(false);
  }

  function handleSaveStore(store: ManagedStoreItem) {
    onUpdateState((prev) => {
      const exists = prev.stores.some((s) => s.id === store.id);
      return {
        ...prev,
        stores: exists
          ? prev.stores.map((s) => (s.id === store.id ? store : s))
          : [store, ...prev.stores],
      };
    });
    setStatusFilter(store.status);
    setEditorOpen(false);
    setEditingStore(null);
  }

  function handleQuickStoreStatus(storeId: string, nextStatus: StoreApprovalStatus) {
    onUpdateState((prev) => ({
      ...prev,
      stores: prev.stores.map((s) =>
        s.id === storeId
          ? {
              ...s,
              status: nextStatus,
              vitrineAutorizada: nextStatus === 'ativo',
            }
          : s
      ),
    }));
  }

  function handleQuickStorePlan(storeId: string, nextPlan: PlanTier) {
    onUpdateState((prev) => ({
      ...prev,
      stores: prev.stores.map((s) =>
        s.id === storeId
          ? {
              ...s,
              plan: nextPlan,
              planTier: nextPlan,
              vitrineAutorizada: nextPlan !== 'free' && s.status === 'ativo',
            }
          : s
      ),
    }));
  }

  function handleCreateNotice(e: FormEvent) {
    e.preventDefault();
    setNewNoticeError(null);
    const title = newNoticeTitle.trim();
    const message = newNoticeMessage.trim();
    if (!title) {
      setNewNoticeError('Informe o título do aviso.');
      return;
    }
    if (!message) {
      setNewNoticeError('Informe o texto do aviso.');
      return;
    }
    if (newNoticeType === 'loja_master') {
      const eligible = activeMasterStoresInCity.find((s) => s.id === newNoticeStoreId);
      if (!eligible) {
        setNewNoticeError(
          'Apenas comércios ativos com Plano Master podem emitir avisos no sininho.'
        );
        return;
      }
    }

    const newNotice: CityNotice = {
      id: `notice-${Date.now()}`,
      city_slug: targetUtilityCitySlug,
      type: newNoticeType,
      storeId: newNoticeType === 'loja_master' ? newNoticeStoreId : undefined,
      title,
      message,
      createdAt: new Date().toISOString(),
      // Entra obrigatoriamente como Pendente de Aprovação
      status: 'pendente',
    };

    onUpdateState((prev) => ({
      ...prev,
      notices: [newNotice, ...prev.notices],
    }));
    setNewNoticeTitle('');
    setNewNoticeMessage('');
    setNewNoticeStoreId('');
    setNoticeStatusFilter('pendente');
  }

  function handleQuickNoticeStatus(noticeId: string, nextStatus: NoticeApprovalStatus) {
    onUpdateState((prev) => ({
      ...prev,
      notices: prev.notices.map((n) =>
        n.id === noticeId ? { ...n, status: nextStatus } : n
      ),
    }));
  }

  function handleConfirmDeleteNotice() {
    if (!pendingDeleteNotice) return;
    const deleteId = pendingDeleteNotice.id;
    onUpdateState((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== deleteId),
    }));
    setPendingDeleteNotice(null);
  }

  async function handleNewEventImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewEventError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 720,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setNewEventError(res.error ?? 'Imagem inválida.');
      return;
    }
    setNewEventImage(res.dataUrl);
  }

  function toDatetimeLocalValue(raw: string): string {
    const ms = parseEventDateTimeMs(raw, false);
    if (ms === null) return '';
    const dt = new Date(ms);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  }

  function submitNewEvent(initialStatus: EventApprovalStatus) {
    setNewEventError(null);

    const linkedStore = storesInTargetCity.find((s) => s.id === newEventStoreId);
    const title = newEventTitle.trim();
    const location = newEventLocation.trim() || linkedStore?.address || '';
    const description = newEventDescription.trim();

    if (!title) {
      setNewEventError('Informe o título do evento.');
      return;
    }

    const startMs = newEventStart.trim()
      ? parseEventDateTimeMs(newEventStart, false)
      : null;
    const endMs = newEventEnd.trim()
      ? parseEventDateTimeMs(newEventEnd, true)
      : null;

    if (newEventStart.trim() && startMs === null) {
      setNewEventError('Data de início inválida. Use o seletor de data ou DD/MM/AAAA.');
      return;
    }
    if (newEventEnd.trim() && endMs === null) {
      setNewEventError('Data de término inválida. Use o seletor de data ou deixe em branco.');
      return;
    }
    if (startMs !== null && endMs !== null && endMs <= startMs) {
      setNewEventError('A data/hora de término deve ser posterior ao início do evento.');
      return;
    }
    if (!location) {
      setNewEventError('Informe o local/endereço ou vincule um estabelecimento do mapa.');
      return;
    }

    const normalizedWa = newEventWhatsapp.trim()
      ? normalizeWhatsappDigits(newEventWhatsapp)
      : '';
    if (newEventWhatsapp.trim() && (normalizedWa.length < 10 || normalizedWa.length > 15)) {
      setNewEventError('Informe um WhatsApp válido com DDD (ex.: 32999990000) ou deixe em branco.');
      return;
    }

    const newEvent: CityEvent = {
      id: `event-${Date.now()}`,
      city_slug: targetUtilityCitySlug.trim().toLowerCase(),
      title,
      startDateTime: startMs !== null ? new Date(startMs).toISOString() : '',
      endDateTime: endMs !== null ? new Date(endMs).toISOString() : '',
      location,
      description,
      imageUrl: newEventImage.trim() || undefined,
      whatsappNumber: normalizedWa || undefined,
      storeId: linkedStore?.id || undefined,
      lat: linkedStore?.lat,
      lng: linkedStore?.lng,
      isFeatured: newEventFeatured,
      createdAt: new Date().toISOString(),
      status: initialStatus,
    };

    onUpdateState((prev) => ({
      ...prev,
      events: [newEvent, ...(prev.events ?? [])],
    }));

    setNewEventTitle('');
    setNewEventStart('');
    setNewEventEnd('');
    setNewEventLocation('');
    setNewEventStoreId('');
    setNewEventDescription('');
    setNewEventWhatsapp('');
    setNewEventImage('');
    setNewEventFeatured(false);
    setEventStatusFilter(initialStatus);
  }

  function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    submitNewEvent('pendente');
  }

  function handleQuickEventStatus(eventId: string, nextStatus: EventApprovalStatus) {
    onUpdateState((prev) => ({
      ...prev,
      events: (prev.events ?? []).map((ev) =>
        ev.id === eventId ? { ...ev, status: nextStatus } : ev
      ),
    }));
  }

  function handleToggleEventFeatured(eventId: string) {
    onUpdateState((prev) => ({
      ...prev,
      events: (prev.events ?? []).map((ev) =>
        ev.id === eventId ? { ...ev, isFeatured: !ev.isFeatured } : ev
      ),
    }));
  }

  function openEditEvent(ev: CityEvent) {
    setEditingEvent(ev);
    setEditEventTitle(ev.title);
    setEditEventStart(toDatetimeLocalValue(ev.startDateTime));
    setEditEventEnd(toDatetimeLocalValue(ev.endDateTime));
    setEditEventLocation(ev.location);
    setEditEventStoreId(ev.storeId ?? '');
    setEditEventDescription(ev.description);
    setEditEventWhatsapp(ev.whatsappNumber ?? '');
    setEditEventImage(ev.imageUrl ?? '');
    setEditEventFeatured(Boolean(ev.isFeatured));
    setEditEventStatus(ev.status);
    setEditEventError(null);
  }

  async function handleEditEventImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditEventError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 720,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setEditEventError(res.error ?? 'Imagem inválida.');
      return;
    }
    setEditEventImage(res.dataUrl);
  }

  function handleSaveEditedEvent(e: FormEvent) {
    e.preventDefault();
    if (!editingEvent) return;
    setEditEventError(null);

    const linkedStore = storesInTargetCity.find((s) => s.id === editEventStoreId);
    const title = editEventTitle.trim();
    const location = editEventLocation.trim() || linkedStore?.address || '';
    const startMs = editEventStart.trim()
      ? parseEventDateTimeMs(editEventStart, false)
      : null;
    const endMs = editEventEnd.trim()
      ? parseEventDateTimeMs(editEventEnd, true)
      : null;

    if (!title) {
      setEditEventError('Informe o título do evento.');
      return;
    }
    if (editEventStart.trim() && startMs === null) {
      setEditEventError('Data de início inválida.');
      return;
    }
    if (editEventEnd.trim() && endMs === null) {
      setEditEventError('Data de término inválida ou deixe em branco.');
      return;
    }
    if (startMs !== null && endMs !== null && endMs <= startMs) {
      setEditEventError('A data e hora de término devem ser posteriores ao início.');
      return;
    }
    if (!location) {
      setEditEventError('Informe o local/endereço do evento.');
      return;
    }

    const normalizedWa = editEventWhatsapp.trim()
      ? normalizeWhatsappDigits(editEventWhatsapp)
      : '';
    if (editEventWhatsapp.trim() && (normalizedWa.length < 10 || normalizedWa.length > 15)) {
      setEditEventError('Informe um WhatsApp válido com DDD ou deixe em branco.');
      return;
    }

    onUpdateState((prev) => ({
      ...prev,
      events: (prev.events ?? []).map((ev) =>
        ev.id === editingEvent.id
          ? {
              ...ev,
              title,
              startDateTime: startMs !== null ? new Date(startMs).toISOString() : '',
              endDateTime: endMs !== null ? new Date(endMs).toISOString() : '',
              location,
              description: editEventDescription.trim(),
              imageUrl: editEventImage.trim() || undefined,
              whatsappNumber: normalizedWa || undefined,
              storeId: linkedStore?.id || undefined,
              lat: linkedStore ? linkedStore.lat : ev.storeId ? undefined : ev.lat,
              lng: linkedStore ? linkedStore.lng : ev.storeId ? undefined : ev.lng,
              isFeatured: editEventFeatured,
              status: editEventStatus,
            }
          : ev
      ),
    }));
    setEditingEvent(null);
  }

  function handleConfirmDeleteEvent() {
    if (!pendingDeleteEvent) return;
    const deleteId = pendingDeleteEvent.id;
    onUpdateState((prev) => ({
      ...prev,
      events: (prev.events ?? []).filter((ev) => ev.id !== deleteId),
    }));
    setPendingDeleteEvent(null);
  }

  function handleConfirmDeleteStore() {
    if (!pendingDeleteStore) return;
    const deleteId = pendingDeleteStore.id;
    onUpdateState((prev) => ({
      ...prev,
      stores: prev.stores.filter((s) => s.id !== deleteId),
      banners: prev.banners.filter(
        (b) => b.storeId !== deleteId && b.storeSlug !== deleteId
      ),
      notices: prev.notices.filter((n) => n.storeId !== deleteId),
    }));
    setPendingDeleteStore(null);
  }

  function moveBannerOrder(bannerId: string, delta: -1 | 1) {
    const idx = cityBanners.findIndex((b) => b.id === bannerId);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= cityBanners.length) return;
    const reordered = [...cityBanners];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, item);
    const orderMap = new Map(reordered.map((b, i) => [b.id, i]));
    onUpdateState((prev) => ({
      ...prev,
      banners: prev.banners.map((b) =>
        orderMap.has(b.id) ? { ...b, order: orderMap.get(b.id)! } : b
      ),
    }));
  }

  async function handleNewBannerFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewBannerError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 640,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setNewBannerError(res.error ?? 'Imagem inválida.');
      return;
    }
    setNewBannerImage(res.dataUrl);
  }

  function handleAddBanner(e: FormEvent) {
    e.preventDefault();
    setNewBannerError(null);

    const linked = storesInTargetCity.find((s) => s.id === newBannerStoreId);
    const linkCheck = validateBannerWhatsAppOrInternalLink(newBannerLink);
    if (!linkCheck.ok) {
      setNewBannerError(linkCheck.error ?? 'Link inválido.');
      return;
    }

    if (!linked && !linkCheck.normalizedUrl) {
      setNewBannerError(
        'Vincule uma loja interna do mapa OU informe um link oficial do WhatsApp (https://wa.me/55...).'
      );
      return;
    }

    const fallbackStore = linked ?? storesInTargetCity[0];
    const resolvedTitle = newBannerTitle.trim() || linked?.name || '';
    if (!resolvedTitle) {
      setNewBannerError('Informe o título/identificação do comércio anunciado.');
      return;
    }

    const resolvedWaUrl =
      linkCheck.normalizedUrl ||
      (linked?.whatsappNumber ? `https://wa.me/${linked.whatsappNumber}` : undefined);

    const resolvedBannerImage =
      newBannerImage.trim() || linked?.facadePhoto?.trim() || linked?.logoUrl?.trim() || '';
    if (!resolvedBannerImage) {
      setNewBannerError(
        'Envie uma imagem para o anúncio (JPG, PNG ou WebP até 2 MB) ou vincule uma loja com foto.'
      );
      return;
    }

    const newBanner: ManagedBanner = {
      id: `banner-${Date.now()}`,
      city_slug: targetUtilityCitySlug,
      sponsorTag: `Destaque · ${resolvedTitle}`,
      storeId: linked?.id ?? fallbackStore?.id ?? '',
      storeSlug: linked?.slug ?? fallbackStore?.slug ?? undefined,
      category: linked?.category,
      campaignType: newBannerBadge,
      title: resolvedTitle,
      subtitle: newBannerSubtitle.trim() || linked?.deal.title || 'Oferta anunciada no Achou Local',
      ctaLabel: 'Ver vitrine',
      imageUrl: resolvedBannerImage,
      accentLabel: newBannerBadge,
      whatsappUrl: resolvedWaUrl,
      order: cityBanners.length,
      // Todo novo anúncio/banner entra obrigatoriamente como Pendente de Aprovação
      status: 'pendente',
    };
    onUpdateState((prev) => ({
      ...prev,
      banners: [...prev.banners, newBanner],
    }));
    setNewBannerTitle('');
    setNewBannerSubtitle('');
    setNewBannerStoreId('');
    setNewBannerImage('');
    setNewBannerLink('');
    setBannerStatusFilter('pendente');
    setAddingBanner(false);
  }

  function handleQuickBannerStatus(bannerId: string, nextStatus: BannerApprovalStatus) {
    onUpdateState((prev) => ({
      ...prev,
      banners: prev.banners.map((b) =>
        b.id === bannerId ? { ...b, status: nextStatus } : b
      ),
    }));
  }

  function openEditBanner(banner: ManagedBanner) {
    setEditingBanner(banner);
    setEditBannerTitle(banner.title);
    setEditBannerSubtitle(banner.subtitle);
    setEditBannerStoreId(banner.storeId);
    setEditBannerBadge(banner.campaignType ?? 'OFERTA DO DIA');
    setEditBannerImage(banner.imageUrl);
    setEditBannerLink(banner.whatsappUrl ?? '');
    setEditBannerStatus(banner.status ?? 'ativo');
    setEditBannerError(null);
  }

  async function handleEditBannerFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditBannerError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 640,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setEditBannerError(res.error ?? 'Imagem inválida.');
      return;
    }
    setEditBannerImage(res.dataUrl);
  }

  function handleSaveEditedBanner(e: FormEvent) {
    e.preventDefault();
    if (!editingBanner) return;
    setEditBannerError(null);

    const linked = storesInTargetCity.find((s) => s.id === editBannerStoreId);
    const linkCheck = validateBannerWhatsAppOrInternalLink(editBannerLink);
    if (!linkCheck.ok) {
      setEditBannerError(linkCheck.error ?? 'Link inválido.');
      return;
    }

    if (!linked && !linkCheck.normalizedUrl) {
      setEditBannerError(
        'Vincule uma loja interna do mapa OU informe um link oficial do WhatsApp (https://wa.me/55...).'
      );
      return;
    }

    if (!editBannerTitle.trim()) {
      setEditBannerError('Informe o título do anúncio.');
      return;
    }

    onUpdateState((prev) => ({
      ...prev,
      banners: prev.banners.map((b) =>
        b.id === editingBanner.id
          ? {
              ...b,
              title: editBannerTitle.trim(),
              subtitle: editBannerSubtitle.trim(),
              storeId: linked?.id ?? b.storeId,
              storeSlug: linked?.slug ?? b.storeSlug,
              category: linked?.category ?? b.category,
              campaignType: editBannerBadge,
              accentLabel: editBannerBadge,
              imageUrl: editBannerImage.trim() || b.imageUrl,
              whatsappUrl: linkCheck.normalizedUrl,
              status: editBannerStatus,
            }
          : b
      ),
    }));
    setEditingBanner(null);
  }

  async function handleBannerImageUpload(bannerId: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerUploadError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 640,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setBannerUploadError(res.error ?? 'Imagem inválida.');
      return;
    }
    onUpdateState((prev) => ({
      ...prev,
      banners: prev.banners.map((b) =>
        b.id === bannerId ? { ...b, imageUrl: res.dataUrl! } : b
      ),
    }));
  }

  function handleConfirmDeleteBanner() {
    if (!pendingDeleteBanner) return;
    const delId = pendingDeleteBanner.id;
    onUpdateState((prev) => ({
      ...prev,
      banners: prev.banners.filter((b) => b.id !== delId),
    }));
    setPendingDeleteBanner(null);
  }

  function toggleUtilityStore(storeId: string) {
    onUpdateState((prev) => {
      const curr = prev.utilityBars[targetUtilityCitySlug] ?? {
        title: 'FARMÁCIAS',
        storeIds: [],
      };
      const exists = curr.storeIds.includes(storeId);
      return {
        ...prev,
        utilityBars: {
          ...prev.utilityBars,
          [targetUtilityCitySlug]: {
            ...curr,
            storeIds: exists
              ? curr.storeIds.filter((id) => id !== storeId)
              : [...curr.storeIds, storeId],
          },
        },
      };
    });
  }

  function moveUtilityStore(storeId: string, delta: -1 | 1) {
    const ids = [...cityUtilityConfig.storeIds];
    const idx = ids.indexOf(storeId);
    const swap = idx + delta;
    if (idx < 0 || swap < 0 || swap >= ids.length) return;
    const [moved] = ids.splice(idx, 1);
    ids.splice(swap, 0, moved);
    onUpdateState((prev) => ({
      ...prev,
      utilityBars: {
        ...prev.utilityBars,
        [targetUtilityCitySlug]: { ...cityUtilityConfig, storeIds: ids },
      },
    }));
  }

  // Tela de autenticação
  if (!authed) {
    return (
      <div
        className="fixed inset-0 z-[940] bg-slate-950/88 backdrop-blur-sm p-4 flex items-center justify-center"
        role="dialog"
        aria-modal="true"
        aria-label="Acesso do Administrador Achou Local"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl overflow-hidden text-slate-100"
        >
          <div className="px-5 py-4 bg-[#0F172A] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
                <Lock className="w-4 h-4 text-[#00D2FF]" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Painel do Administrador</h2>
                <p className="text-[11px] text-slate-400">Achou Local • Acesso restrito</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar login"
              className="w-8 h-8 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleLoginSubmit} className="p-5 space-y-3.5">
            {loginError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                {loginError}
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">Usuário / Admin</span>
              <input
                type="text"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                autoComplete="username"
                placeholder="gilbertosouza"
                className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">Senha</span>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="w-full h-10 rounded-xl bg-slate-900 border border-white/15 pl-3 pr-10 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-gradient-to-r from-[#00D2FF] to-[#10B981] text-slate-950 text-xs sm:text-sm font-extrabold hover:brightness-110 transition-all cursor-pointer"
            >
              Entrar no Painel
            </button>
          </form>
        </div>
      </div>
    );
  }

  const seoStore =
    state.stores.find((s) => s.id === selectedSeoStoreId) ??
    cityFilteredStores[0] ??
    state.stores[0];
  const seoCity = state.cities.find((c) => c.slug === seoStore?.city_slug);
  const seoPreview = seoStore ? generateStoreSeo(seoStore, seoCity) : null;

  return (
    <div
      className="fixed inset-0 z-[940] bg-slate-950/90 backdrop-blur-sm p-1.5 sm:p-4 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Painel do Administrador Achou Local"
    >
      <div className="w-full max-w-6xl h-[96dvh] sm:h-[92dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top bar with global city filter & Sign out */}
        <div className="shrink-0 px-3 sm:px-5 py-3 bg-[#0F172A] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00D2FF]/25 to-[#10B981]/25 border border-[#00D2FF]/45 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#00D2FF]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                <span className="text-[#00D2FF]">Achou</span>{' '}
                <span className="text-[#10B981]">Local</span> · Painel Admin
              </h2>
              <p className="text-[10.5px] text-slate-400 truncate">
                Sessão ativa: {getAdminDisplayUser()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <select
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                if (e.target.value !== 'todas') {
                  setEditingCitySlug(e.target.value);
                }
              }}
              aria-label="Filtrar painel por cidade"
              className="h-9 rounded-xl bg-slate-900 border border-cyan-400/35 px-2.5 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
            >
              <option value="todas">Todas as cidades</option>
              {state.cities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nome} – {c.uf}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleMaintenance}
              aria-pressed={state.maintenance.enabled}
              title={
                state.maintenance.enabled
                  ? 'Modo Manutenção ativo. Clique para religar o site para visitantes.'
                  : 'Site no ar. Clique para ativar o Modo Manutenção.'
              }
              className={[
                'h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors',
                state.maintenance.enabled
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/60 text-amber-200'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/45 text-emerald-200',
              ].join(' ')}
            >
              <Power className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {state.maintenance.enabled ? 'Manutenção ON' : 'Site no ar'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="h-9 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-xs font-bold text-rose-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sair do modo ADM</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel admin"
              className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Abas / Etapas claras */}
        <div className="shrink-0 px-3 sm:px-5 py-2 bg-[#0D1628] border-b border-white/10 overflow-x-auto no-scrollbar">
          <div className="flex w-max min-w-full gap-1.5">
            {[
              { id: 'cidades', label: '1. Cidades & Capa', icon: MapPin },
              { id: 'lojas', label: '2. Estabelecimentos', icon: Store },
              { id: 'destaques', label: '3. Destaques & Barra', icon: Megaphone },
              { id: 'seo', label: '4. SEO & eDirectory', icon: Globe },
              { id: 'contato', label: '5. Contato & Site', icon: ShieldCheck },
              { id: 'avisos', label: '6. Avisos (Master)', icon: Bell },
              { id: 'eventos', label: '7. Eventos', icon: Calendar },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as AdminTab)}
                  className={[
                    'min-h-[36px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition-colors',
                    active
                      ? 'bg-gradient-to-r from-[#00D2FF]/20 to-[#10B981]/20 border-[#00D2FF]/60 text-white'
                      : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white',
                  ].join(' ')}
                >
                  <Icon className={['w-3.5 h-3.5', active ? 'text-[#00D2FF]' : ''].join(' ')} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Conteúdo da aba ativa */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-5">
          {/* ETAPA 1 – CIDADES & CAPA DO CABEÇALHO */}
          {activeTab === 'cidades' && selectedCityForEdit && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Lista de cidades */}
              <div className="lg:col-span-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Cidades ({state.cities.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setNewCityOpen((v) => !v)}
                    className="h-8 px-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nova cidade</span>
                  </button>
                </div>

                {newCityOpen && (
                  <IbgeCityImplantForm
                    existingCities={state.cities}
                    onCancel={() => setNewCityOpen(false)}
                    onCreateCity={handleCreateCityFromIbge}
                  />
                )}

                <div className="space-y-2">
                  {state.cities.map((c) => {
                    const selected = c.slug === selectedCityForEdit.slug;
                    return (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => setEditingCitySlug(c.slug)}
                        className={[
                          'w-full text-left rounded-xl border p-3 transition-colors cursor-pointer',
                          selected
                            ? 'bg-cyan-500/15 border-[#00D2FF]/60'
                            : 'bg-slate-900/80 border-white/10 hover:border-white/25',
                        ].join(' ')}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {c.nome} – {c.uf}
                          </span>
                          <span
                            className={[
                              'px-1.5 py-0.5 rounded text-[9.5px] font-bold whitespace-nowrap',
                              c.status === 'ativa'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300',
                            ].join(' ')}
                          >
                            {c.status === 'ativa' ? 'Ativa' : 'Em implantação'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-400 font-mono truncate">
                          /{c.slug} ·{' '}
                          {c.headerMode === 'foto'
                            ? 'Foto da Cidade'
                            : c.headerMode === 'galeria3d'
                              ? 'Galeria 3D Pronta'
                              : 'Contorno Neon'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editor da cidade selecionada + controle visual do cabeçalho */}
              <div className="lg:col-span-8 rounded-2xl bg-slate-900/80 border border-white/10 p-4 space-y-4">
                <h3 className="text-sm font-bold text-white">
                  Configurar: {selectedCityForEdit.nome} – {selectedCityForEdit.uf}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Nome oficial</span>
                    <div className="w-full h-9 rounded-lg bg-slate-950/70 border border-white/10 px-2.5 text-xs text-slate-100 flex items-center">
                      <span className="truncate">{selectedCityForEdit.nome}</span>
                    </div>
                  </div>
                  <div className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Estado (UF)</span>
                    <div className="w-full h-9 rounded-lg bg-slate-950/70 border border-white/10 px-2.5 text-xs text-slate-100 uppercase flex items-center">
                      {selectedCityForEdit.uf}
                    </div>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Status</span>
                    <select
                      value={selectedCityForEdit.status}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'status',
                          e.target.value as CityStatus
                        )
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    >
                      <option value="ativa">Ativa</option>
                      <option value="em_implantacao">Em implantação</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Latitude central</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={selectedCityForEdit.latitude}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'latitude',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Longitude central</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={selectedCityForEdit.longitude}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'longitude',
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Raio GPS (km)</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={selectedCityForEdit.gpsRadiusKm}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'gpsRadiusKm',
                          Number(e.target.value) || 15
                        )
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs font-mono text-white"
                    />
                  </label>
                </div>

                {/* Controle visual da capa do cabeçalho */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#00D2FF]">
                      Capa visual do cabeçalho
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCityField(selectedCityForEdit.slug, 'headerMode', 'neon')}
                        className={[
                          'h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer',
                          selectedCityForEdit.headerMode === 'neon'
                            ? 'bg-cyan-500/20 border-[#00D2FF] text-[#00D2FF]'
                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        Contorno Neon
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCityField(selectedCityForEdit.slug, 'headerMode', 'galeria3d')
                        }
                        className={[
                          'h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer',
                          selectedCityForEdit.headerMode === 'galeria3d'
                            ? 'bg-violet-500/20 border-violet-400 text-violet-300'
                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        Galeria 3D Pronta
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCityField(selectedCityForEdit.slug, 'headerMode', 'foto')}
                        className={[
                          'h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer',
                          selectedCityForEdit.headerMode === 'foto'
                            ? 'bg-emerald-500/20 border-[#10B981] text-[#10B981]'
                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        Foto da Cidade
                      </button>
                    </div>
                  </div>

                  {/* Prévia ao vivo da capa */}
                  <div className="relative h-24 rounded-xl bg-[#0B1322] border border-cyan-400/30 overflow-hidden">
                    <div className="absolute inset-y-0 right-0 w-[68%]">
                      {selectedCityForEdit.headerMode === 'foto' &&
                      selectedCityForEdit.banner_cidade_url?.trim() ? (
                        <img
                          src={selectedCityForEdit.banner_cidade_url.trim()}
                          alt=""
                          className="w-full h-full object-cover opacity-85"
                        />
                      ) : selectedCityForEdit.headerMode === 'galeria3d' &&
                        getGallery3dSceneUrl(selectedCityForEdit.gallery3dPreset)?.trim() ? (
                        <img
                          src={getGallery3dSceneUrl(selectedCityForEdit.gallery3dPreset).trim()}
                          alt=""
                          className="w-full h-full object-cover object-right opacity-95"
                        />
                      ) : (
                        <CitySkylineSvg
                          preset={selectedCityForEdit.skylinePreset}
                          customSvg={selectedCityForEdit.customSkylineSvg}
                          citySlug={selectedCityForEdit.slug}
                        />
                      )}
                    </div>
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(90deg, #0B1322 35%, rgba(11,19,34,0.2) 100%)',
                      }}
                    />
                    <div className="relative z-10 h-full px-4 flex flex-col justify-center">
                      <span className="text-sm font-extrabold">
                        <span className="text-[#00D2FF]">Achou</span>{' '}
                        <span className="text-[#10B981]">Local</span>
                      </span>
                      <span className="text-[11px] text-slate-300">
                        Centro • {selectedCityForEdit.nome} – {selectedCityForEdit.uf}
                      </span>
                    </div>
                  </div>

                  {/* Galeria 3D Pronta (miniaturas clicáveis) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-300">
                        Galeria 3D Pronta (clique em um cenário para aplicar):
                      </span>
                      {selectedCityForEdit.headerMode === 'galeria3d' && (
                        <span className="text-violet-300 font-bold">Ativo</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {GALLERY_3D_SCENES.map((scene) => {
                        const isSelected =
                          selectedCityForEdit.headerMode === 'galeria3d' &&
                          selectedCityForEdit.gallery3dPreset === scene.id;
                        return (
                          <button
                            key={scene.id}
                            type="button"
                            onClick={() =>
                              onUpdateState((prev) => ({
                                ...prev,
                                cities: prev.cities.map((c) =>
                                  c.slug === selectedCityForEdit.slug
                                    ? {
                                        ...c,
                                        headerMode: 'galeria3d',
                                        gallery3dPreset: scene.id,
                                      }
                                    : c
                                ),
                              }))
                            }
                            className={[
                              'group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer bg-[#0B1322]',
                              isSelected
                                ? 'border-[#00D2FF] ring-2 ring-[#00D2FF]/45'
                                : 'border-white/15 hover:border-cyan-400/50',
                            ].join(' ')}
                          >
                            <div className="aspect-[16/7] w-full overflow-hidden">
                              <img
                                src={scene.imageUrl}
                                alt={scene.label}
                                className="w-full h-full object-cover object-right group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                            <div className="px-2 py-1.5 flex items-center justify-between gap-1 bg-slate-950/90">
                              <span className="text-[10px] font-semibold text-slate-200 leading-tight line-clamp-1">
                                {scene.label}
                              </span>
                              {isSelected && (
                                <Check className="w-3 h-3 text-[#00D2FF] shrink-0" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Upload foto da cidade */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>Upload foto da cidade (JPG/PNG/WebP até 2 MB)</span>
                        <input
                          type="file"
                          accept={IMAGE_ACCEPT_ATTR}
                          onChange={(e) => void handleCityBannerUpload(selectedCityForEdit.slug, e)}
                          className="sr-only"
                        />
                      </label>
                      {selectedCityForEdit.banner_cidade_url && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateState((prev) => ({
                              ...prev,
                              cities: prev.cities.map((c) =>
                                c.slug === selectedCityForEdit.slug
                                  ? { ...c, banner_cidade_url: null, headerMode: 'neon' }
                                  : c
                              ),
                            }));
                          }}
                          className="h-9 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover foto</span>
                        </button>
                      )}
                    </div>
                    {cityUploadError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-xs font-semibold text-rose-200"
                      >
                        {cityUploadError}
                      </div>
                    )}
                  </div>

                  {/* Preset SVG e SVG personalizado */}
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Preset de contorno neon SVG</span>
                    <select
                      value={selectedCityForEdit.skylinePreset}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'skylinePreset',
                          e.target.value as SkylinePreset
                        )
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    >
                      {SKYLINE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">
                      Código SVG personalizado (opcional — sanitizado automaticamente)
                    </span>
                    <textarea
                      rows={3}
                      value={selectedCityForEdit.customSkylineSvg ?? ''}
                      onChange={(e) =>
                        updateCityField(
                          selectedCityForEdit.slug,
                          'customSkylineSvg',
                          e.target.value || null
                        )
                      }
                      placeholder='<svg viewBox="0 0 640 120">...</svg>'
                      className="w-full rounded-lg bg-slate-950 border border-white/15 p-2.5 text-[11px] font-mono text-cyan-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 2 – ESTABELECIMENTOS & ASSINANTES */}
          {activeTab === 'lojas' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center flex-wrap gap-1.5">
                  {STATUS_TABS.map((t) => {
                    const count =
                      t.id === 'todos'
                        ? cityFilteredStores.length
                        : cityFilteredStores.filter((s) => s.status === t.id).length;
                    const active = statusFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setStatusFilter(t.id)}
                        className={[
                          'h-8 px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer',
                          active
                            ? 'bg-[#00D2FF]/20 border-[#00D2FF] text-[#00D2FF]'
                            : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        <span>{t.label}</span>
                        <span className="px-1.5 rounded-full bg-black/35 text-[10px] font-mono">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingStore(null);
                    setEditorOpen(true);
                  }}
                  className="h-9 px-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Estabelecimento</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="Buscar nome, endereço ou apelido..."
                    className="w-full h-9 rounded-xl bg-slate-900 border border-white/15 pl-8 pr-3 text-xs text-white"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs text-white"
                >
                  <option value="Todas">Todas as categorias</option>
                  {([
                    'Farmácia',
                    'Padaria',
                    'Mercado',
                    'Moda',
                    'Bares e Restaurantes',
                    'Saúde',
                    'Pet Shop',
                    'Jardinagem',
                  ] as StoreCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={planFilter}
                  onChange={(e) => setPlanFilter(e.target.value)}
                  className="h-9 rounded-xl bg-slate-900 border border-white/15 px-3 text-xs text-white"
                >
                  <option value="Todos">Todos os planos</option>
                  {(['basico', 'destaque', 'master'] as PlanTier[]).map((p) => (
                    <option key={p} value={p}>
                      {p === 'basico' ? 'Básico' : p === 'destaque' ? 'Destaque' : 'Master'}
                    </option>
                  ))}
                </select>
              </div>

              {tabStores.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                  Nenhum estabelecimento neste filtro.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {tabStores.map((store) => {
                    const p = store.plan ?? store.planTier ?? 'basico';
                    const meta = STATUS_META[store.status] ?? STATUS_META.ativo;
                    return (
                      <div
                        key={store.id}
                        className={[
                          'rounded-2xl bg-slate-900/90 border p-3.5 flex flex-col justify-between gap-3 transition-colors',
                          store.status === 'pendente'
                            ? 'border-amber-400/40'
                            : store.status === 'pausado'
                              ? 'border-rose-500/35 opacity-90'
                              : 'border-white/10',
                        ].join(' ')}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {(() => {
                            const storeThumb =
                              store.logoUrl?.trim() || store.facadePhoto?.trim() || '';
                            return storeThumb ? (
                              <img
                                src={storeThumb}
                                alt=""
                                className="w-11 h-11 rounded-xl object-cover bg-slate-950 border border-white/10 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 text-slate-300 text-xs font-extrabold">
                                {store.name.slice(0, 2).toUpperCase()}
                              </div>
                            );
                          })()}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center flex-wrap gap-1.5 text-[10px]">
                              <span className="font-semibold text-cyan-300">{store.category}</span>
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded font-bold uppercase',
                                  p === 'master'
                                    ? 'bg-amber-400/20 text-amber-300'
                                    : p === 'destaque'
                                      ? 'bg-cyan-400/20 text-cyan-300'
                                      : 'bg-slate-800 text-slate-300',
                                ].join(' ')}
                              >
                                {p}
                              </span>
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded border font-bold whitespace-nowrap',
                                  meta.badgeClass,
                                ].join(' ')}
                              >
                                {meta.label}
                              </span>
                              {store.instagram && (
                                <Instagram className="w-3 h-3 text-pink-400" />
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-white truncate">{store.name}</h4>
                            <p className="text-[11px] text-slate-400 truncate">{store.address}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-400 font-semibold shrink-0">
                              Status público:
                            </span>
                            <select
                              value={store.status}
                              onChange={(e) =>
                                handleQuickStoreStatus(
                                  store.id,
                                  e.target.value as StoreApprovalStatus
                                )
                              }
                              aria-label={`Alterar status de ${store.name}`}
                              className={[
                                'flex-1 min-w-0 h-8 rounded-lg border px-2 text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-[#00D2FF] cursor-pointer',
                                meta.selectClass,
                              ].join(' ')}
                            >
                              <option value="ativo" className="bg-slate-950 text-emerald-300">
                                Ativo (visível no mapa e banners)
                              </option>
                              <option value="pendente" className="bg-slate-950 text-amber-300">
                                Pendente de Aprovação (oculto)
                              </option>
                              <option value="pausado" className="bg-slate-950 text-rose-300">
                                Pausado / Bloqueado (desligado)
                              </option>
                            </select>
                          </label>

                          <label className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-400 font-semibold shrink-0">
                              Plano:
                            </span>
                            <select
                              value={p}
                              onChange={(e) =>
                                handleQuickStorePlan(store.id, e.target.value as PlanTier)
                              }
                              aria-label={`Alterar plano de ${store.name}`}
                              className={[
                                'flex-1 min-w-0 h-8 rounded-lg border px-2 text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-[#00D2FF] cursor-pointer',
                                p === 'master'
                                  ? 'bg-amber-950/50 border-amber-400/50 text-amber-200'
                                  : p === 'destaque'
                                    ? 'bg-cyan-950/50 border-cyan-400/45 text-cyan-200'
                                    : p === 'free'
                                      ? 'bg-slate-900 border-slate-500/45 text-slate-400'
                                      : 'bg-slate-950 border-white/20 text-slate-200',
                              ].join(' ')}
                            >
                              <option value="free" className="bg-slate-950 text-slate-400">
                                Não Assinante (Esmaecido no mapa)
                              </option>
                              <option value="basico" className="bg-slate-950 text-slate-200">
                                Básico (vitrine + WhatsApp)
                              </option>
                              <option value="destaque" className="bg-slate-950 text-cyan-200">
                                Destaque (carrossel + selo)
                              </option>
                              <option value="master" className="bg-slate-950 text-amber-300">
                                Master (destaque máximo + avisos)
                              </option>
                            </select>
                          </label>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStore(store);
                                setEditorOpen(true);
                              }}
                              className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              disabled={store.status !== 'ativo'}
                              title={
                                store.status === 'ativo'
                                  ? 'Visualizar este comércio no mapa público'
                                  : 'Ative o comércio para exibi-lo no mapa público'
                              }
                              onClick={() => {
                                onFocusStoreOnMap(store.city_slug, store.id);
                                onClose();
                              }}
                              className="h-8 px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 disabled:cursor-not-allowed border border-cyan-400/35 text-[11px] font-bold text-cyan-300 cursor-pointer"
                            >
                              Ver no mapa
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingDeleteStore(store)}
                              className="ml-auto h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 border border-rose-400/30 text-[11px] font-bold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span className="hidden sm:inline">Excluir definitivamente</span>
                              <span className="sm:hidden">Excluir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ETAPA 3 – DESTAQUES SUPERIORES & BARRA DE UTILIDADE PÚBLICA */}
          {activeTab === 'destaques' && (
            <div className="space-y-6">
              {/* Gerenciador de Destaques Superiores */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Cards Superiores em Destaque ({cityBanners.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Moderação completa de anúncios para {targetUtilityCitySlug}. Novos cards entram sempre como Pendente de Aprovação.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingBanner((v) => !v);
                      setNewBannerError(null);
                    }}
                    className="h-8 px-3 rounded-lg bg-[#00D2FF] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo Card / Anúncio</span>
                  </button>
                </div>

                {/* Orientação direta obrigatória */}
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                  <strong className="text-amber-300">Orientação de envio:</strong>{' '}
                  {MEDIA_GUIDANCE_NOTICE}
                </div>

                {bannerUploadError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3.5 py-2.5 text-xs font-semibold text-rose-200 flex items-start justify-between gap-2"
                  >
                    <span>{bannerUploadError}</span>
                    <button
                      type="button"
                      onClick={() => setBannerUploadError(null)}
                      aria-label="Fechar alerta"
                      className="text-rose-200 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Filtros de status dos anúncios/banners */}
                <div className="flex items-center flex-wrap gap-1.5">
                  {STATUS_TABS.map((t) => {
                    const count =
                      t.id === 'todos'
                        ? cityBanners.length
                        : cityBanners.filter((b) => (b.status ?? 'ativo') === t.id).length;
                    const active = bannerStatusFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBannerStatusFilter(t.id)}
                        className={[
                          'h-8 px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer',
                          active
                            ? 'bg-[#00D2FF]/20 border-[#00D2FF] text-[#00D2FF]'
                            : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        <span>{t.label}</span>
                        <span className="px-1.5 rounded-full bg-black/35 text-[10px] font-mono">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {addingBanner && (
                  <form
                    onSubmit={handleAddBanner}
                    className="rounded-xl bg-slate-900 border border-cyan-400/35 p-3.5 space-y-2.5"
                  >
                    <p className="text-[11px] font-bold text-amber-300">
                      Novo anúncio entra como &ldquo;Pendente de Aprovação&rdquo; até liberação manual.
                    </p>
                    {newBannerError && (
                      <div
                        role="alert"
                        className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-xs font-semibold text-rose-200"
                      >
                        {newBannerError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={newBannerStoreId}
                        onChange={(e) => setNewBannerStoreId(e.target.value)}
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      >
                        <option value="">Vincular loja do mapa...</option>
                        {storesInTargetCity.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newBannerBadge}
                        onChange={(e) => setNewBannerBadge(e.target.value as HighlightBadge)}
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      >
                        {BADGE_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newBannerTitle}
                        onChange={(e) => setNewBannerTitle(e.target.value)}
                        placeholder="Título / comércio anunciado"
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newBannerLink}
                        onChange={(e) => setNewBannerLink(e.target.value)}
                        placeholder="Link WhatsApp oficial (https://wa.me/55...) ou #loja=..."
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={newBannerSubtitle}
                      onChange={(e) => setNewBannerSubtitle(e.target.value)}
                      placeholder="Oferta real / subtítulo curto"
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{newBannerImage ? 'Trocar imagem do anúncio' : 'Enviar imagem (JPG/PNG/WebP até 2 MB)'}</span>
                        <input
                          type="file"
                          accept={IMAGE_ACCEPT_ATTR}
                          onChange={(e) => void handleNewBannerFileUpload(e)}
                          className="sr-only"
                        />
                      </label>
                      {newBannerImage.trim() && (
                        <img
                          src={newBannerImage.trim()}
                          alt="Prévia"
                          className="h-9 w-16 rounded-md object-cover border border-white/15"
                        />
                      )}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAddingBanner(false);
                          setNewBannerError(null);
                        }}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="h-8 px-3.5 rounded-lg bg-[#10B981] text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Enviar para Aprovação
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {cityBanners
                    .filter((b) =>
                      bannerStatusFilter === 'todos'
                        ? true
                        : (b.status ?? 'ativo') === bannerStatusFilter
                    )
                    .map((banner, idx, arr) => {
                      const bStatus: BannerApprovalStatus = banner.status ?? 'ativo';
                      const bMeta = STATUS_META[bStatus];
                      return (
                        <div
                          key={banner.id}
                          className={[
                            'rounded-xl bg-slate-900/90 border p-3 flex flex-col gap-2.5',
                            bStatus === 'pendente'
                              ? 'border-amber-400/45'
                              : bStatus === 'pausado'
                                ? 'border-rose-500/35 opacity-90'
                                : 'border-white/10',
                          ].join(' ')}
                        >
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                            {banner.imageUrl?.trim() ? (
                              <img
                                src={banner.imageUrl.trim()}
                                alt=""
                                className="w-16 h-11 rounded-lg object-cover bg-slate-950 shrink-0"
                              />
                            ) : (
                              <div className="w-16 h-11 rounded-lg bg-slate-800 border border-white/10 flex items-center justify-center shrink-0 text-slate-400">
                                <ImagePlus className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center flex-wrap gap-1.5">
                                <p className="text-xs font-bold text-white truncate">
                                  {banner.title}
                                </p>
                                <span
                                  className={[
                                    'px-1.5 py-0.5 rounded border text-[9.5px] font-bold whitespace-nowrap',
                                    bMeta.badgeClass,
                                  ].join(' ')}
                                >
                                  {bMeta.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 truncate">
                                {banner.subtitle}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 ml-auto">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveBannerOrder(banner.id, -1)}
                                aria-label="Mover card para cima"
                                className="w-7 h-7 rounded-lg bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => moveBannerOrder(banner.id, 1)}
                                aria-label="Mover card para baixo"
                                className="w-7 h-7 rounded-lg bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={banner.campaignType ?? 'ANÚNCIO MASTER'}
                              onChange={(e) =>
                                onUpdateState((prev) => ({
                                  ...prev,
                                  banners: prev.banners.map((b) =>
                                    b.id === banner.id
                                      ? { ...b, campaignType: e.target.value as HighlightBadge }
                                      : b
                                  ),
                                }))
                              }
                              className="h-7 rounded-md bg-slate-950 border border-white/15 px-1.5 text-[10.5px] text-amber-300 font-bold"
                            >
                              {BADGE_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>

                            <label className="h-7 px-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/10 text-[10.5px] text-slate-200 inline-flex items-center gap-1 cursor-pointer">
                              <ImagePlus className="w-3 h-3 text-[#00D2FF]" />
                              <span>Trocar foto</span>
                              <input
                                type="file"
                                accept={IMAGE_ACCEPT_ATTR}
                                onChange={(e) => void handleBannerImageUpload(banner.id, e)}
                                className="sr-only"
                              />
                            </label>

                            {bStatus !== 'ativo' && (
                              <button
                                type="button"
                                onClick={() => handleQuickBannerStatus(banner.id, 'ativo')}
                                className="h-7 px-2.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10.5px] font-bold text-emerald-300 cursor-pointer"
                              >
                                Aprovar
                              </button>
                            )}

                            {bStatus !== 'pausado' && (
                              <button
                                type="button"
                                onClick={() => handleQuickBannerStatus(banner.id, 'pausado')}
                                className="h-7 px-2.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[10.5px] font-bold text-amber-300 cursor-pointer"
                              >
                                Pausar
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditBanner(banner)}
                              className="h-7 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/15 text-[10.5px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingDeleteBanner(banner)}
                              aria-label="Excluir anúncio"
                              className="ml-auto h-7 px-2.5 rounded-md bg-rose-500/10 hover:bg-rose-500/25 border border-rose-400/30 text-[10.5px] font-bold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Gerenciador da Barra Inferior Fixa */}
              <div className="rounded-2xl bg-slate-900/90 border border-cyan-400/25 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Barra Inferior Fixa de Utilidade Pública
                </h3>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="block space-y-1 flex-1 min-w-[200px]">
                    <span className="text-[11px] text-slate-300">
                      Título da barra (ex.: FARMÁCIAS ou PLANTÃO HOJE)
                    </span>
                    <input
                      type="text"
                      value={cityUtilityConfig.title}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          utilityBars: {
                            ...prev.utilityBars,
                            [targetUtilityCitySlug]: {
                              ...cityUtilityConfig,
                              title: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs font-bold uppercase text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-cyan-300">
                      Ordem exibida na barra ({cityUtilityConfig.storeIds.length})
                    </p>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {cityUtilityConfig.storeIds.map((id, idx) => {
                        const s = state.stores.find((item) => item.id === id);
                        if (!s) return null;
                        return (
                          <div
                            key={id}
                            className="rounded-lg bg-slate-950 border border-cyan-400/30 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate font-semibold text-white">
                              {idx + 1}. {s.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveUtilityStore(id, -1)}
                                className="w-6 h-6 rounded bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === cityUtilityConfig.storeIds.length - 1}
                                onClick={() => moveUtilityStore(id, 1)}
                                className="w-6 h-6 rounded bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUtilityStore(id)}
                                className="w-6 h-6 rounded bg-rose-500/20 text-rose-300 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-300">
                      Adicionar / remover lojas da cidade
                    </p>
                    <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                      {storesInTargetCity.map((s) => {
                        const checked = cityUtilityConfig.storeIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className="flex items-center gap-2 rounded-lg bg-slate-950/60 border border-white/10 px-2.5 py-1.5 text-xs cursor-pointer hover:border-white/25"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleUtilityStore(s.id)}
                              className="accent-[#00D2FF]"
                            />
                            <span className="truncate flex-1 text-slate-200">{s.name}</span>
                            <span className="text-[10px] text-slate-500 shrink-0">{s.category}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Simulador exclusivo do administrador: Testar plantão (Escala 2027) */}
              {onChangeSimulatedDutyDate && (
                <div className="rounded-2xl bg-slate-900/90 border border-amber-400/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4 text-amber-300" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          Testar plantão (Escala 2027 — exclusivo ADM)
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Simule qualquer data de dez/2026 a jan/2028 para conferir a farmácia escalada. Ao sair do modo ADM, o app volta automaticamente para a data real.
                        </p>
                      </div>
                    </div>

                    {simulatedDutyDate && (
                      <button
                        type="button"
                        onClick={() => onChangeSimulatedDutyDate(null)}
                        className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Voltar à data real</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Data exata para simulação
                      </span>
                      <input
                        type="date"
                        min="2026-12-25"
                        max="2028-01-01"
                        value={simulatedDutyDate ?? ''}
                        onChange={(e) => {
                          const value = e.target.value;
                          onChangeSimulatedDutyDate(value ? value : null);
                        }}
                        className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </label>

                    <div className="rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs min-h-[36px] flex items-center">
                      {(() => {
                        if (!simulatedDutyDate) {
                          return (
                            <span className="text-slate-400">
                              Exibindo a data real atual (America/Sao_Paulo).
                            </span>
                          );
                        }
                        const preview = getPharmacyDutyForDate(simulatedDutyDate);
                        if (!preview) {
                          return (
                            <span className="text-slate-400">
                              Sem farmácia escalada em {simulatedDutyDate}.
                            </span>
                          );
                        }
                        return (
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span className="font-bold text-rose-300 truncate">
                              {preview.displayName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[10px] font-bold shrink-0">
                              {preview.isRegistered ? 'Cadastrada' : 'Escala'}
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {DUTY_SIMULATION_PRESETS.map((preset) => {
                      const isActive = simulatedDutyDate === preset.isoDate;
                      return (
                        <button
                          key={preset.isoDate}
                          type="button"
                          onClick={() => onChangeSimulatedDutyDate(preset.isoDate)}
                          className={[
                            'px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer',
                            isActive
                              ? 'bg-rose-500/25 border-rose-400 text-white'
                              : 'bg-slate-950 border-white/10 text-slate-200 hover:bg-slate-800',
                          ].join(' ')}
                        >
                          <span className="block text-[10.5px] font-bold tabular-nums leading-tight">
                            {preset.label}
                          </span>
                          <span className="block text-[9.5px] text-slate-400 truncate leading-tight">
                            {preset.expectedName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ETAPA 4 – SEO AUTOMÁTICO & MIGRAÇÃO DO EDIRECTORY */}
          {activeTab === 'seo' && (
            <div className="space-y-5">
              {seoStore && seoPreview && (
                <div className="rounded-2xl bg-slate-900/90 border border-emerald-400/30 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Prévia Automática de SEO & JSON-LD (LocalBusiness)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Gerado automaticamente a partir de Nome, Categoria, Endereço e Cidade — sem meta keywords manual.
                      </p>
                    </div>
                    <select
                      value={seoStore.id}
                      onChange={(e) => setSelectedSeoStoreId(e.target.value)}
                      className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white max-w-full"
                    >
                      {state.stores.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl bg-slate-950 border border-white/10 p-3 space-y-1">
                    <p className="text-xs font-bold text-sky-400">{seoPreview.title}</p>
                    <p className="text-[11.5px] text-slate-300 leading-relaxed">
                      {seoPreview.description}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-300">
                        Dados estruturados JSON-LD
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            JSON.stringify(seoPreview.jsonLd, null, 2)
                          );
                          setCopiedJsonLd(true);
                          window.setTimeout(() => setCopiedJsonLd(false), 1800);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10.5px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedJsonLd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedJsonLd ? 'Copiado' : 'Copiar JSON-LD'}</span>
                      </button>
                    </div>
                    <pre className="max-h-40 overflow-auto rounded-xl bg-slate-950 border border-white/10 p-3 text-[10.5px] font-mono text-cyan-200">
                      {JSON.stringify(seoPreview.jsonLd, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Tabela de Migração do eDirectory */}
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Migração de URLs Antigas do eDirectory
                </h3>
                <p className="text-[11px] text-slate-400">
                  Qualquer visita para uma URL antiga abaixo é redirecionada automaticamente para <code className="text-cyan-300">?cidade=...&amp;loja=...</code> com o mapa já centralizado na loja.
                </p>

                <div className="space-y-2">
                  {cityFilteredStores.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl bg-slate-950 border border-white/10 p-3 flex flex-col md:flex-row md:items-center gap-2.5"
                    >
                      <div className="min-w-[180px] max-w-[240px]">
                        <p className="text-xs font-bold text-white truncate">{s.name}</p>
                        <p className="text-[10.5px] font-mono text-emerald-300 truncate">
                          → {buildStoreMapRedirectUrl(s)}
                        </p>
                      </div>

                      <input
                        type="text"
                        value={s.legacyEdirectoryUrl ?? ''}
                        onChange={(e) =>
                          onUpdateState((prev) => ({
                            ...prev,
                            stores: prev.stores.map((item) =>
                              item.id === s.id
                                ? { ...item, legacyEdirectoryUrl: e.target.value }
                                : item
                            ),
                          }))
                        }
                        placeholder="/empresa/exemplo.html"
                        className="flex-1 min-w-0 h-8 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-[11px] font-mono text-amber-200 placeholder:text-slate-600"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          onFocusStoreOnMap(s.city_slug, s.id);
                          onClose();
                        }}
                        className="h-8 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Testar no mapa
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {/* ETAPA 5 – MODO MANUTENÇÃO & CONTATO OFICIAL DO ACHOU LOCAL */}
          {activeTab === 'contato' && (
            <div className="max-w-2xl space-y-4">
              {/* Controle de Modo Manutenção (Ligar / Desligar Site) */}
              <div
                className={[
                  'rounded-2xl border p-5 space-y-4 transition-colors',
                  state.maintenance.enabled
                    ? 'bg-amber-950/35 border-amber-400/50'
                    : 'bg-slate-900/90 border-emerald-400/30',
                ].join(' ')}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={[
                        'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
                        state.maintenance.enabled
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
                      ].join(' ')}
                    >
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-white">
                          Modo Manutenção (Ligar / Desligar Site)
                        </h3>
                        <span
                          className={[
                            'px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border',
                            state.maintenance.enabled
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                              : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200',
                          ].join(' ')}
                        >
                          {state.maintenance.enabled ? 'Manutenção ativa' : 'Site no ar'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300/90 leading-relaxed">
                        Quando ativado, visitantes comuns veem apenas a tela limpa com a logo do
                        Achou Local e a mensagem abaixo. Você continua logado como administrador
                        com acesso total ao site e ao painel.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.maintenance.enabled}
                    aria-label="Ativar ou desativar Modo Manutenção"
                    onClick={handleToggleMaintenance}
                    className={[
                      'relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400',
                      state.maintenance.enabled
                        ? 'bg-amber-500 border-amber-300'
                        : 'bg-slate-700 border-slate-500',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-block h-6 w-6 rounded-full bg-white shadow transition-transform',
                        state.maintenance.enabled ? 'translate-x-7' : 'translate-x-1',
                      ].join(' ')}
                    />
                  </button>
                </div>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-200">
                      Mensagem exibida aos visitantes (opcional)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMaintenanceMessageChange(DEFAULT_MAINTENANCE_MESSAGE)}
                      className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      Restaurar mensagem padrão
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={state.maintenance.message}
                    onChange={(e) => handleMaintenanceMessageChange(e.target.value)}
                    placeholder={DEFAULT_MAINTENANCE_MESSAGE}
                    className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-y"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-400">
                  <span>
                    {state.maintenance.enabled
                      ? 'Visitantes comuns estão bloqueados na tela de manutenção.'
                      : 'O site está visível normalmente para todos os visitantes.'}
                  </span>
                  <span className="text-slate-300 font-medium">
                    Salvo automaticamente neste navegador
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900/90 border border-cyan-400/30 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      Contato Oficial do Achou Local
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                      Estes dados são exibidos automaticamente no rodapé institucional
                      (modais <strong className="text-slate-200">Política de Privacidade (LGPD)</strong> e{' '}
                      <strong className="text-slate-200">Termos de Uso e Moderação</strong>), no card de
                      cidades em implantação e no envio de novos cadastros.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-cyan-300" />
                      E-mail oficial (LGPD / Remoção / Suporte)
                    </span>
                    <input
                      type="email"
                      value={state.officialContact.email}
                      onChange={(e) => {
                        const value = e.target.value;
                        setContactSavedNotice(false);
                        onUpdateState((prev) => ({
                          ...prev,
                          officialContact: {
                            ...prev.officialContact,
                            email: value,
                          },
                        }));
                      }}
                      placeholder="achoulocal2026@gmail.com.br"
                      className="w-full h-10 rounded-xl bg-slate-950 border border-white/15 px-3 text-xs sm:text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#00D2FF]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      WhatsApp oficial (com DDD)
                    </span>
                    <input
                      type="tel"
                      value={state.officialContact.whatsappDisplay}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const digits = normalizeWhatsappDigits(raw);
                        setContactSavedNotice(false);
                        onUpdateState((prev) => ({
                          ...prev,
                          officialContact: {
                            ...prev.officialContact,
                            whatsappNumber: digits,
                            whatsappDisplay: raw,
                          },
                        }));
                      }}
                      onBlur={() => {
                        onUpdateState((prev) => ({
                          ...prev,
                          officialContact: {
                            ...prev.officialContact,
                            whatsappDisplay: formatWhatsappDisplay(
                              prev.officialContact.whatsappNumber
                            ),
                          },
                        }));
                      }}
                      placeholder="(32) 99935-8006"
                      className="w-full h-10 rounded-xl bg-slate-950 border border-white/15 px-3 text-xs sm:text-sm font-mono text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    {state.officialContact.whatsappNumber && (
                      <span className="block text-[10.5px] font-mono text-emerald-300 truncate">
                        Link ativo: https://wa.me/{state.officialContact.whatsappNumber}
                      </span>
                    )}
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="text-[11px] text-slate-400">
                    Alterações salvas automaticamente neste navegador.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState((prev) => ({
                        ...prev,
                        officialContact: {
                          email: prev.officialContact.email.trim(),
                          whatsappNumber: normalizeWhatsappDigits(
                            prev.officialContact.whatsappNumber
                          ),
                          whatsappDisplay: formatWhatsappDisplay(
                            prev.officialContact.whatsappNumber
                          ),
                        },
                      }));
                      setContactSavedNotice(true);
                      window.setTimeout(() => setContactSavedNotice(false), 2500);
                    }}
                    className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{contactSavedNotice ? 'Contato salvo!' : 'Confirmar contato oficial'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 6 – AVISOS E NOTIFICAÇÕES (PLANO MASTER) */}
          {activeTab === 'avisos' && (
            <div className="space-y-4 max-w-3xl">
              <div className="rounded-2xl bg-slate-900/90 border border-amber-400/35 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-white">
                        Avisos e Notificações (Plano Master)
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                        Somente <strong className="text-slate-200">avisos oficiais da plataforma</strong>{' '}
                        e lojas com <strong className="text-amber-300">Plano Master + Status Ativo</strong>{' '}
                        podem emitir alertas no sininho público de{' '}
                        <strong className="text-cyan-300">
                          {state.cities.find((c) => c.slug === targetUtilityCitySlug)?.nome ??
                            targetUtilityCitySlug}
                        </strong>
                        . Comércios dos planos Básico e Destaque ficam bloqueados.
                      </p>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleCreateNotice}
                  className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 space-y-3"
                >
                  <p className="text-xs font-bold text-white">Criar novo aviso</p>

                  {newNoticeError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-[11px] font-semibold text-rose-200"
                    >
                      {newNoticeError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Origem do aviso
                      </span>
                      <select
                        value={newNoticeType}
                        onChange={(e) => {
                          setNewNoticeType(e.target.value as NoticeOriginType);
                          setNewNoticeError(null);
                        }}
                        className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-xs text-white"
                      >
                        <option value="institucional">
                          Aviso Oficial da Plataforma (Institucional)
                        </option>
                        <option value="loja_master">
                          Comércio do Plano Master (Ativo)
                        </option>
                      </select>
                    </label>

                    {newNoticeType === 'loja_master' && (
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-amber-200">
                          Loja Master elegível
                        </span>
                        <select
                          value={newNoticeStoreId}
                          onChange={(e) => {
                            setNewNoticeStoreId(e.target.value);
                            setNewNoticeError(null);
                          }}
                          className="w-full h-9 rounded-lg bg-slate-900 border border-amber-400/40 px-2.5 text-xs text-white"
                        >
                          <option value="">Selecione uma loja Master ativa...</option>
                          {activeMasterStoresInCity.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        {activeMasterStoresInCity.length === 0 && (
                          <span className="block text-[10.5px] text-amber-300">
                            Nenhuma loja Master ativa nesta cidade. Altere o plano na aba 2.
                          </span>
                        )}
                      </label>
                    )}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">Título</span>
                    <input
                      type="text"
                      value={newNoticeTitle}
                      onChange={(e) => {
                        setNewNoticeTitle(e.target.value);
                        setNewNoticeError(null);
                      }}
                      placeholder="Ex.: Oferta relâmpago até 22h ou Comunicado oficial"
                      className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">Mensagem</span>
                    <textarea
                      rows={2}
                      value={newNoticeMessage}
                      onChange={(e) => {
                        setNewNoticeMessage(e.target.value);
                        setNewNoticeError(null);
                      }}
                      placeholder="Descreva o alerta ou oferta de forma objetiva..."
                      className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white resize-none"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] text-slate-400">
                      Todo aviso entra como <strong className="text-amber-300">Pendente de Aprovação</strong> antes de aparecer no sininho público.
                    </span>
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Salvar como Pendente</span>
                    </button>
                  </div>
                </form>

                {/* Filtros de status */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {STATUS_TABS.map((t) => {
                    const count =
                      t.id === 'todos'
                        ? cityNotices.length
                        : cityNotices.filter((n) => n.status === t.id).length;
                    const active = noticeStatusFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setNoticeStatusFilter(t.id)}
                        className={[
                          'h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors',
                          active
                            ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white',
                        ].join(' ')}
                      >
                        <span>{t.label}</span>
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Lista de avisos */}
                <div className="space-y-2">
                  {cityNotices
                    .filter((n) =>
                      noticeStatusFilter === 'todos' ? true : n.status === noticeStatusFilter
                    )
                    .map((notice) => {
                      const nMeta = STATUS_META[notice.status];
                      const linkedStore = notice.storeId
                        ? state.stores.find((s) => s.id === notice.storeId)
                        : null;
                      const storeStillEligible =
                        notice.type === 'institucional' ||
                        Boolean(
                          linkedStore &&
                            linkedStore.status === 'ativo' &&
                            (linkedStore.plan ?? linkedStore.planTier ?? 'basico') === 'master'
                        );
                      return (
                        <div
                          key={notice.id}
                          className={[
                            'rounded-xl bg-slate-950/85 border p-3 space-y-2',
                            notice.status === 'pendente'
                              ? 'border-amber-400/45'
                              : notice.status === 'pausado'
                                ? 'border-rose-500/35 opacity-90'
                                : 'border-white/10',
                          ].join(' ')}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded font-extrabold uppercase',
                                  notice.type === 'loja_master'
                                    ? 'bg-amber-400/20 text-amber-300'
                                    : 'bg-cyan-400/20 text-cyan-300',
                                ].join(' ')}
                              >
                                {notice.type === 'loja_master' ? 'MASTER' : 'OFICIAL'}
                              </span>
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded border font-bold whitespace-nowrap',
                                  nMeta.badgeClass,
                                ].join(' ')}
                              >
                                {nMeta.label}
                              </span>
                              {linkedStore && (
                                <span className="text-slate-300 font-semibold">
                                  {linkedStore.name}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums">
                              {new Date(notice.createdAt).toLocaleDateString('pt-BR')}
                            </span>
                          </div>

                          <div>
                            <p className="text-xs font-bold text-white">{notice.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-300 leading-relaxed">
                              {notice.message}
                            </p>
                          </div>

                          {!storeStillEligible && (
                            <p className="text-[10.5px] font-semibold text-amber-300">
                              Loja não elegível no momento (precisa estar Ativa e no Plano Master) — oculto no sininho público.
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                            {notice.status !== 'ativo' && (
                              <button
                                type="button"
                                onClick={() => handleQuickNoticeStatus(notice.id, 'ativo')}
                                className="h-7 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Aprovar</span>
                              </button>
                            )}
                            {notice.status !== 'pausado' && (
                              <button
                                type="button"
                                onClick={() => handleQuickNoticeStatus(notice.id, 'pausado')}
                                className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <EyeOff className="w-3 h-3" />
                                <span>Pausar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPendingDeleteNotice(notice)}
                              className="h-7 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-[11px] font-bold text-rose-200 inline-flex items-center gap-1 cursor-pointer ml-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}

                  {cityNotices.filter((n) =>
                    noticeStatusFilter === 'todos' ? true : n.status === noticeStatusFilter
                  ).length === 0 && (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Nenhum aviso cadastrado neste filtro para a cidade selecionada.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 7 – EVENTOS DA CIDADE (COM PRÉVIA AO VIVO, EDIÇÃO E AUTOEXPIRAÇÃO) */}
          {activeTab === 'eventos' && (() => {
            const targetCityName =
              state.cities.find((c) => c.slug === targetUtilityCitySlug)?.nome ??
              targetUtilityCitySlug;
            const newLinkedStore = storesInTargetCity.find((s) => s.id === newEventStoreId);
            return (
              <div className="space-y-4 max-w-5xl">
                <div className="rounded-2xl bg-slate-900/90 border border-cyan-400/35 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
                        <Calendar className="w-5 h-5 text-[#00D2FF]" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-white">
                          Eventos — {targetCityName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                          Confira a prévia real antes de publicar, marque <strong className="text-amber-300">Destaque no topo</strong>, teste o WhatsApp e edite qualquer dado. Eventos com data/hora de término vencida saem do ar automaticamente.
                        </p>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleCreateEvent}
                    className="rounded-xl bg-slate-950/75 border border-white/10 p-3.5 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                  >
                    <div className="lg:col-span-7 space-y-3">
                      <p className="text-xs font-bold text-white">Cadastrar novo evento</p>

                      <p className="rounded-lg bg-slate-900/90 border border-cyan-400/20 px-3 py-2 text-[10.5px] leading-relaxed text-slate-300">
                        {MEDIA_GUIDANCE_NOTICE}
                      </p>

                      {newEventError && (
                        <div
                          role="alert"
                          className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-[11px] font-semibold text-rose-200"
                        >
                          {newEventError}
                        </div>
                      )}

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-300">
                          Título do evento *
                        </span>
                        <input
                          type="text"
                          value={newEventTitle}
                          onChange={(e) => {
                            setNewEventTitle(e.target.value);
                            setNewEventError(null);
                          }}
                          placeholder="Ex.: Feira de Artesanato na Praça"
                          className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-300">
                            Data e hora de início *
                          </span>
                          <input
                            type="datetime-local"
                            value={newEventStart}
                            onChange={(e) => {
                              setNewEventStart(e.target.value);
                              setNewEventError(null);
                            }}
                            className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-xs text-white"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-cyan-200">
                            Data e hora de término (autoexpiração) *
                          </span>
                          <input
                            type="datetime-local"
                            value={newEventEnd}
                            onChange={(e) => {
                              setNewEventEnd(e.target.value);
                              setNewEventError(null);
                            }}
                            className="w-full h-9 rounded-lg bg-slate-900 border border-cyan-400/40 px-2.5 text-xs text-white"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-300">
                            Estabelecimento do mapa (opcional)
                          </span>
                          <select
                            value={newEventStoreId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setNewEventStoreId(nextId);
                              const found = storesInTargetCity.find((s) => s.id === nextId);
                              if (found && !newEventLocation.trim()) {
                                setNewEventLocation(found.address);
                              }
                              setNewEventError(null);
                            }}
                            className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-2.5 text-xs text-white"
                          >
                            <option value="">Outro endereço da cidade</option>
                            {storesInTargetCity.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-300">
                            WhatsApp de contato (opcional)
                          </span>
                          <input
                            type="tel"
                            value={newEventWhatsapp}
                            onChange={(e) => {
                              setNewEventWhatsapp(e.target.value);
                              setNewEventError(null);
                            }}
                            placeholder="Ex.: 32999990000"
                            className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-300">
                          Endereço / local *
                        </span>
                        <input
                          type="text"
                          value={newEventLocation}
                          onChange={(e) => {
                            setNewEventLocation(e.target.value);
                            setNewEventError(null);
                          }}
                          placeholder="Ex.: Praça Governador Valadares, Centro"
                          className="w-full h-9 rounded-lg bg-slate-900 border border-white/15 px-3 text-xs text-white"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-300">
                          Descrição
                        </span>
                        <textarea
                          rows={2}
                          value={newEventDescription}
                          onChange={(e) => {
                            setNewEventDescription(e.target.value);
                            setNewEventError(null);
                          }}
                          placeholder="Informações, atrações, entrada gratuita ou valores..."
                          className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white resize-none"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Foto / Banner (JPG, PNG ou WebP até 2 MB)</span>
                          <input
                            type="file"
                            accept={IMAGE_ACCEPT_ATTR}
                            onChange={(e) => void handleNewEventImageUpload(e)}
                            className="sr-only"
                          />
                        </label>

                        <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-200 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newEventFeatured}
                            onChange={(e) => setNewEventFeatured(e.target.checked)}
                            className="w-4 h-4 accent-amber-400"
                          />
                          <span>Destaque no topo</span>
                        </label>
                      </div>

                      {newEventImage.trim() && (
                        <div className="flex items-center gap-2">
                          <img
                            src={newEventImage.trim()}
                            alt="Prévia do evento"
                            className="h-9 w-16 rounded-md object-cover border border-white/15"
                          />
                          <button
                            type="button"
                            onClick={() => setNewEventImage('')}
                            className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            Remover foto
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[10.5px] text-slate-400">
                          Publique imediatamente ou salve como{' '}
                          <strong className="text-amber-300">Pendente</strong> para revisar antes.
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="submit"
                            className="h-9 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/45 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Salvar como Pendente</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => submitNewEvent('ativo')}
                            className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Publicar Agora</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D2FF]">
                        Prévia de como ficará no app
                      </p>
                      <EventCardView
                        data={{
                          title: newEventTitle,
                          startDateTime: newEventStart,
                          endDateTime: newEventEnd,
                          location: newEventLocation,
                          description: newEventDescription,
                          imageUrl: newEventImage,
                          whatsappNumber: newEventWhatsapp,
                          storeName: newLinkedStore?.name,
                          highlighted:
                            newEventFeatured ||
                            Boolean(
                              newLinkedStore &&
                                (newLinkedStore.plan ?? newLinkedStore.planTier ?? 'basico') ===
                                  'master'
                            ),
                        }}
                        cityName={targetCityName}
                        officialWhatsappNumber={state.officialContact.whatsappNumber}
                        isDay={false}
                        isPreview
                      />
                    </div>
                  </form>

                  {/* Filtros de status */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STATUS_TABS.map((t) => {
                      const count =
                        t.id === 'todos'
                          ? cityEvents.length
                          : cityEvents.filter((ev) => ev.status === t.id).length;
                      const active = eventStatusFilter === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setEventStatusFilter(t.id)}
                          className={[
                            'h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors',
                            active
                              ? 'bg-cyan-500/20 border-cyan-400/60 text-white'
                              : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white',
                          ].join(' ')}
                        >
                          <span>{t.label}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] tabular-nums">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Lista de eventos com prévia real */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {cityEvents
                      .filter((ev) =>
                        eventStatusFilter === 'todos' ? true : ev.status === eventStatusFilter
                      )
                      .map((ev) => {
                        const evMeta = STATUS_META[ev.status];
                        const endMs = parseEventDateTimeMs(ev.endDateTime, true);
                        const isExpired = endMs !== null && endMs <= Date.now();
                        const linkedStore = ev.storeId
                          ? state.stores.find((s) => s.id === ev.storeId)
                          : undefined;
                        const evCityName =
                          state.cities.find(
                            (c) => c.slug.trim().toLowerCase() === ev.city_slug.trim().toLowerCase()
                          )?.nome ?? ev.city_slug;
                        const isMasterLinked = Boolean(
                          linkedStore &&
                            linkedStore.status === 'ativo' &&
                            (linkedStore.plan ?? linkedStore.planTier ?? 'basico') === 'master'
                        );

                        return (
                          <div
                            key={ev.id}
                            className={[
                              'rounded-2xl bg-slate-950/85 border p-3 space-y-2.5 flex flex-col',
                              isExpired
                                ? 'border-slate-600/50 opacity-85'
                                : ev.status === 'pendente'
                                  ? 'border-amber-400/45'
                                  : ev.status === 'pausado'
                                    ? 'border-rose-500/35 opacity-90'
                                    : 'border-white/10',
                            ].join(' ')}
                          >
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded border font-bold whitespace-nowrap',
                                  evMeta.badgeClass,
                                ].join(' ')}
                              >
                                {evMeta.label}
                              </span>
                              {cityFilter === 'todas' && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-bold whitespace-nowrap">
                                  {evCityName}
                                </span>
                              )}
                              {ev.isFeatured && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-200 font-bold whitespace-nowrap">
                                  Destaque no topo
                                </span>
                              )}
                              {isExpired && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-700/80 border border-slate-500/60 text-slate-200 font-bold whitespace-nowrap">
                                  Encerrado — oculto
                                </span>
                              )}
                            </div>

                            <EventCardView
                              data={{
                                title: ev.title,
                                startDateTime: ev.startDateTime,
                                endDateTime: ev.endDateTime,
                                location: ev.location,
                                description: ev.description,
                                imageUrl: ev.imageUrl,
                                whatsappNumber: ev.whatsappNumber,
                                storeName: linkedStore?.name,
                                highlighted: Boolean(ev.isFeatured || isMasterLinked),
                              }}
                              cityName={targetCityName}
                              officialWhatsappNumber={state.officialContact.whatsappNumber}
                              isDay={false}
                              isPreview
                            />

                            <div className="flex flex-wrap items-center gap-1.5 pt-1 mt-auto border-t border-white/10">
                              <button
                                type="button"
                                onClick={() => openEditEvent(ev)}
                                className="h-7 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Editar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleEventFeatured(ev.id)}
                                className={[
                                  'h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer',
                                  ev.isFeatured
                                    ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                                    : 'bg-slate-800/80 border-white/15 text-slate-300 hover:text-white',
                                ].join(' ')}
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>{ev.isFeatured ? 'Remover destaque' : 'Destacar'}</span>
                              </button>

                              {ev.status !== 'ativo' && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickEventStatus(ev.id, 'ativo')}
                                  className="h-7 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-[11px] font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Aprovar</span>
                                </button>
                              )}

                              {ev.status !== 'pausado' && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickEventStatus(ev.id, 'pausado')}
                                  className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <EyeOff className="w-3 h-3" />
                                  <span>Pausar</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setPendingDeleteEvent(ev)}
                                className="h-7 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-[11px] font-bold text-rose-200 inline-flex items-center gap-1 cursor-pointer ml-auto"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Excluir</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {cityEvents.filter((ev) =>
                    eventStatusFilter === 'todos' ? true : ev.status === eventStatusFilter
                  ).length === 0 && (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Nenhum evento cadastrado neste filtro para a cidade selecionada.
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-3 sm:px-5 py-2.5 bg-[#0F172A] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 text-slate-400 hover:text-amber-300 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar catálogo padrão</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-xl bg-gradient-to-r from-[#00D2FF] to-[#10B981] text-slate-950 font-extrabold cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>

      {editorOpen && (
        <StoreEditorModal
          initialStore={editingStore}
          cities={state.cities}
          defaultCitySlug={cityFilter === 'todas' ? activeCitySlug : cityFilter}
          onSave={handleSaveStore}
          onClose={() => {
            setEditorOpen(false);
            setEditingStore(null);
          }}
        />
      )}

      {/* Modal de confirmação para exclusão definitiva */}
      {pendingDeleteStore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão definitiva"
          onClick={() => setPendingDeleteStore(null)}
          className="fixed inset-0 z-[980] bg-slate-950/85 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-rose-500/45 shadow-2xl p-5 space-y-4 text-slate-100"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Excluir definitivamente?
                </h3>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Tem certeza que deseja excluir{' '}
                  <strong className="text-white">{pendingDeleteStore.name}</strong>? O
                  estabelecimento e seus banners serão removidos imediatamente do Achou Local.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteStore(null)}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStore}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir definitivamente</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal de edição de banner / anúncio */}
      {editingBanner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Editar anúncio / banner"
          onClick={() => setEditingBanner(null)}
          className="fixed inset-0 z-[980] bg-slate-950/85 backdrop-blur-sm p-3 sm:p-5 flex items-center justify-center"
        >
          <form
            onSubmit={handleSaveEditedBanner}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
          >
            <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                Editar Anúncio / Banner
              </h3>
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                aria-label="Fechar edição"
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
              {editBannerError && (
                <div
                  role="alert"
                  className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-xs font-semibold text-rose-200"
                >
                  {editBannerError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Status do anúncio</span>
                  <select
                    value={editBannerStatus}
                    onChange={(e) => setEditBannerStatus(e.target.value as BannerApprovalStatus)}
                    className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                  >
                    <option value="ativo">Ativo</option>
                    <option value="pendente">Pendente de Aprovação</option>
                    <option value="pausado">Pausado / Bloqueado</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">Selo</span>
                  <select
                    value={editBannerBadge}
                    onChange={(e) => setEditBannerBadge(e.target.value as HighlightBadge)}
                    className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                  >
                    {BADGE_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Loja vinculada no mapa</span>
                <select
                  value={editBannerStoreId}
                  onChange={(e) => setEditBannerStoreId(e.target.value)}
                  className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                >
                  <option value="">Sem loja vinculada (exige WhatsApp oficial)</option>
                  {storesInTargetCity.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Título do anúncio</span>
                <input
                  type="text"
                  value={editBannerTitle}
                  onChange={(e) => setEditBannerTitle(e.target.value)}
                  className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">Oferta / subtítulo</span>
                <input
                  type="text"
                  value={editBannerSubtitle}
                  onChange={(e) => setEditBannerSubtitle(e.target.value)}
                  className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-300">
                  Link WhatsApp oficial (https://wa.me/55...) ou interno (#loja=...)
                </span>
                <input
                  type="text"
                  value={editBannerLink}
                  onChange={(e) => setEditBannerLink(e.target.value)}
                  placeholder="https://wa.me/5532999990000"
                  className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Trocar imagem (JPG/PNG/WebP até 2 MB)</span>
                  <input
                    type="file"
                    accept={IMAGE_ACCEPT_ATTR}
                    onChange={(e) => void handleEditBannerFileUpload(e)}
                    className="sr-only"
                  />
                </label>
                {editBannerImage.trim() && (
                  <img
                    src={editBannerImage.trim()}
                    alt="Prévia"
                    className="h-9 w-16 rounded-md object-cover border border-white/15"
                  />
                )}
              </div>
            </div>

            <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#0F172A] border-t border-white/10 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBanner(null)}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Salvar Anúncio
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de confirmação para exclusão definitiva de banner/anúncio */}
      {pendingDeleteBanner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão do anúncio"
          onClick={() => setPendingDeleteBanner(null)}
          className="fixed inset-0 z-[985] bg-slate-950/85 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-rose-500/45 shadow-2xl p-5 space-y-4 text-slate-100"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Excluir anúncio definitivamente?
                </h3>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Tem certeza que deseja excluir o anúncio{' '}
                  <strong className="text-white">{pendingDeleteBanner.title}</strong>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteBanner(null)}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBanner}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir anúncio</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal de confirmação para exclusão definitiva de aviso */}
      {pendingDeleteNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão do aviso"
          onClick={() => setPendingDeleteNotice(null)}
          className="fixed inset-0 z-[985] bg-slate-950/85 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-rose-500/45 shadow-2xl p-5 space-y-4 text-slate-100"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Excluir aviso definitivamente?
                </h3>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Tem certeza que deseja excluir o aviso{' '}
                  <strong className="text-white">{pendingDeleteNotice.title}</strong>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteNotice(null)}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteNotice}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir aviso</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de edição de evento com prévia ao vivo */}
      {editingEvent && (() => {
        const editCityName =
          state.cities.find((c) => c.slug === editingEvent.city_slug)?.nome ??
          editingEvent.city_slug;
        const editLinkedStore = storesInTargetCity.find((s) => s.id === editEventStoreId);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Editar evento"
            onClick={() => setEditingEvent(null)}
            className="fixed inset-0 z-[982] bg-slate-950/85 backdrop-blur-sm p-3 sm:p-5 flex items-center justify-center"
          >
            <form
              onSubmit={handleSaveEditedEvent}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90dvh] rounded-2xl bg-[#0B1322] border border-cyan-400/35 shadow-2xl flex flex-col overflow-hidden text-slate-100"
            >
              <div className="shrink-0 px-4 sm:px-5 py-3.5 bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  Editar Evento
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  aria-label="Fechar edição de evento"
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-7 space-y-3">
                  {editEventError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-xs font-semibold text-rose-200"
                    >
                      {editEventError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">Status</span>
                      <select
                        value={editEventStatus}
                        onChange={(e) =>
                          setEditEventStatus(e.target.value as EventApprovalStatus)
                        }
                        className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      >
                        <option value="ativo">Ativo</option>
                        <option value="pendente">Pendente de Aprovação</option>
                        <option value="pausado">Pausado / Bloqueado</option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-200 sm:pt-5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editEventFeatured}
                        onChange={(e) => setEditEventFeatured(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>Destaque no topo</span>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">Título *</span>
                    <input
                      type="text"
                      value={editEventTitle}
                      onChange={(e) => setEditEventTitle(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs text-white"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300">Início *</span>
                      <input
                        type="datetime-local"
                        value={editEventStart}
                        onChange={(e) => setEditEventStart(e.target.value)}
                        className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-cyan-200">
                        Término (autoexpiração) *
                      </span>
                      <input
                        type="datetime-local"
                        value={editEventEnd}
                        onChange={(e) => setEditEventEnd(e.target.value)}
                        className="w-full h-9 rounded-lg bg-slate-950 border border-cyan-400/40 px-2.5 text-xs text-white"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Estabelecimento do mapa (opcional)
                    </span>
                    <select
                      value={editEventStoreId}
                      onChange={(e) => setEditEventStoreId(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    >
                      <option value="">Outro endereço da cidade</option>
                      {storesInTargetCity.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Endereço / local *
                    </span>
                    <input
                      type="text"
                      value={editEventLocation}
                      onChange={(e) => setEditEventLocation(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      WhatsApp de contato
                    </span>
                    <input
                      type="tel"
                      value={editEventWhatsapp}
                      onChange={(e) => setEditEventWhatsapp(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-3 text-xs text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">Descrição</span>
                    <textarea
                      rows={3}
                      value={editEventDescription}
                      onChange={(e) => setEditEventDescription(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white resize-none"
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Trocar foto (JPG/PNG/WebP até 2 MB)</span>
                      <input
                        type="file"
                        accept={IMAGE_ACCEPT_ATTR}
                        onChange={(e) => void handleEditEventImageUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    {editEventImage.trim() && (
                      <button
                        type="button"
                        onClick={() => setEditEventImage('')}
                        className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        Remover foto
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D2FF]">
                    Prévia de como ficará no app
                  </p>
                  <EventCardView
                    data={{
                      title: editEventTitle,
                      startDateTime: editEventStart,
                      endDateTime: editEventEnd,
                      location: editEventLocation,
                      description: editEventDescription,
                      imageUrl: editEventImage,
                      whatsappNumber: editEventWhatsapp,
                      storeName: editLinkedStore?.name,
                      highlighted:
                        editEventFeatured ||
                        Boolean(
                          editLinkedStore &&
                            (editLinkedStore.plan ?? editLinkedStore.planTier ?? 'basico') ===
                              'master'
                        ),
                    }}
                    cityName={editCityName}
                    officialWhatsappNumber={state.officialContact.whatsappNumber}
                    isDay={false}
                    isPreview
                  />
                </div>
              </div>

              <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#0F172A] border-t border-white/10 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Salvar Evento
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Modal de confirmação para exclusão definitiva de evento */}
      {pendingDeleteEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão do evento"
          onClick={() => setPendingDeleteEvent(null)}
          className="fixed inset-0 z-[985] bg-slate-950/85 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#0F172A] border border-rose-500/45 shadow-2xl p-5 space-y-4 text-slate-100"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Excluir evento definitivamente?
                </h3>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  Tem certeza que deseja excluir o evento{' '}
                  <strong className="text-white">{pendingDeleteEvent.title}</strong>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteEvent(null)}
                className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEvent}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir evento</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
