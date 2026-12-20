import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type { PlanTier, StoreCategory } from '../data/stores';
import {
  GALLERY_3D_SCENES,
  authenticateAdmin,
  getAdminDisplayUser,
  getGallery3dSceneUrl,
  isAdminAuthenticated,
  signOutAdmin,
  slugifyText,
  type AchouLocalState,
  type CityRecord,
  type CityStatus,
  type HighlightBadge,
  type ManagedBanner,
  type ManagedStoreItem,
  type SkylinePreset,
  type StoreApprovalStatus,
} from '../services/achouLocalStore';
import { buildStoreMapRedirectUrl, generateStoreSeo } from '../utils/seo';
import { CitySkylineSvg } from './AchouLocalHeader';
import { StoreEditorModal } from './StoreEditorModal';

interface AdminPanelModalProps {
  state: AchouLocalState;
  activeCitySlug: string;
  onUpdateState: (updater: (prev: AchouLocalState) => AchouLocalState) => void;
  onResetAll: () => void;
  onFocusStoreOnMap: (citySlug: string, storeId: string) => void;
  onClose: () => void;
}

type AdminTab = 'cidades' | 'lojas' | 'destaques' | 'seo';

const STATUS_TABS: { id: StoreApprovalStatus; label: string }[] = [
  { id: 'pendente', label: 'Pendentes de Aprovação' },
  { id: 'ativo', label: 'Ativos' },
  { id: 'teste', label: 'Em Teste' },
  { id: 'pausado', label: 'Pausados' },
];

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
  const [newCityName, setNewCityName] = useState('');
  const [newCityUf, setNewCityUf] = useState('MG');
  const [newCityLat, setNewCityLat] = useState('-21.3106');
  const [newCityLng, setNewCityLng] = useState('-42.8639');

  // Estado Etapa 2 — Estabelecimentos
  const [statusFilter, setStatusFilter] = useState<StoreApprovalStatus>('ativo');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [planFilter, setPlanFilter] = useState<string>('Todos');
  const [storeSearch, setStoreSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<ManagedStoreItem | null>(null);

  // Estado Etapa 3 — Destaques & Barra Inferior
  const [addingBanner, setAddingBanner] = useState(false);
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerSubtitle, setNewBannerSubtitle] = useState('');
  const [newBannerStoreId, setNewBannerStoreId] = useState('');
  const [newBannerBadge, setNewBannerBadge] = useState<HighlightBadge>('OFERTA DO DIA');
  const [newBannerImage, setNewBannerImage] = useState('');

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
      if (s.status !== statusFilter) return false;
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
      setLoginError(null);
      setLoginPass('');
    } else {
      setLoginError('Usuário ou senha incorretos.');
    }
  }

  function handleSignOut() {
    signOutAdmin();
    setAuthed(false);
    setLoginUser('');
    setLoginPass('');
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

  function handleCityBannerUpload(slug: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateState((prev) => ({
          ...prev,
          cities: prev.cities.map((c) =>
            c.slug === slug
              ? { ...c, banner_cidade_url: reader.result as string, headerMode: 'foto' }
              : c
          ),
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleCreateCity(e: FormEvent) {
    e.preventDefault();
    const nm = newCityName.trim();
    const uf = newCityUf.trim().toUpperCase().slice(0, 2) || 'MG';
    if (!nm) return;
    const slug = slugifyText(`${nm}-${uf}`);
    if (!slug || state.cities.some((c) => c.slug === slug)) return;

    const newCity: CityRecord = {
      slug,
      nome: nm,
      uf,
      latitude: Number(newCityLat) || -21.31,
      longitude: Number(newCityLng) || -42.86,
      zoom: 15,
      gpsRadiusKm: 15,
      status: 'em_implantacao',
      headerMode: 'neon',
      gallery3dPreset: 'cidade-pino-neon',
      banner_cidade_url: null,
      skylinePreset: 'default',
      customSkylineSvg: null,
    };

    onUpdateState((prev) => ({
      ...prev,
      cities: [...prev.cities, newCity],
      utilityBars: {
        ...prev.utilityBars,
        [slug]: { title: 'FARMÁCIAS', storeIds: [] },
      },
    }));
    setEditingCitySlug(slug);
    setCityFilter(slug);
    setNewCityName('');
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
              vitrineAutorizada: nextStatus === 'ativo' || nextStatus === 'teste',
            }
          : s
      ),
    }));
  }

  function handleDeleteStore(storeId: string) {
    onUpdateState((prev) => ({
      ...prev,
      stores: prev.stores.filter((s) => s.id !== storeId),
    }));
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

  function handleAddBanner(e: FormEvent) {
    e.preventDefault();
    const linked =
      storesInTargetCity.find((s) => s.id === newBannerStoreId) ?? storesInTargetCity[0];
    if (!linked) return;
    const newBanner: ManagedBanner = {
      id: `banner-${Date.now()}`,
      city_slug: targetUtilityCitySlug,
      sponsorTag: `Destaque · ${linked.name}`,
      storeId: linked.id,
      storeSlug: linked.slug,
      category: linked.category,
      campaignType: newBannerBadge,
      title: newBannerTitle.trim() || linked.name,
      subtitle: newBannerSubtitle.trim() || linked.deal.title,
      ctaLabel: 'Ver vitrine',
      imageUrl: newBannerImage.trim() || linked.facadePhoto,
      accentLabel: newBannerBadge,
      whatsappUrl: linked.whatsappNumber ? `https://wa.me/${linked.whatsappNumber}` : undefined,
      order: cityBanners.length,
    };
    onUpdateState((prev) => ({
      ...prev,
      banners: [...prev.banners, newBanner],
    }));
    setNewBannerTitle('');
    setNewBannerSubtitle('');
    setNewBannerImage('');
    setAddingBanner(false);
  }

  function handleBannerImageUpload(bannerId: string, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateState((prev) => ({
          ...prev,
          banners: prev.banners.map((b) =>
            b.id === bannerId ? { ...b, imageUrl: reader.result as string } : b
          ),
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
              onClick={handleSignOut}
              className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-xs font-bold text-slate-200 hover:text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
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
                  <form
                    onSubmit={handleCreateCity}
                    className="rounded-xl bg-slate-900 border border-emerald-400/35 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newCityName}
                        onChange={(e) => setNewCityName(e.target.value)}
                        placeholder="Nome da cidade"
                        className="col-span-2 h-8 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        maxLength={2}
                        value={newCityUf}
                        onChange={(e) => setNewCityUf(e.target.value.toUpperCase())}
                        placeholder="UF"
                        className="h-8 rounded-lg bg-slate-950 border border-white/15 px-2 text-xs text-white uppercase"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newCityLat}
                        onChange={(e) => setNewCityLat(e.target.value)}
                        placeholder="Latitude"
                        className="h-8 rounded-lg bg-slate-950 border border-white/15 px-2 text-xs font-mono text-white"
                      />
                      <input
                        type="text"
                        value={newCityLng}
                        onChange={(e) => setNewCityLng(e.target.value)}
                        placeholder="Longitude"
                        className="h-8 rounded-lg bg-slate-950 border border-white/15 px-2 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setNewCityOpen(false)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="h-7 px-3 rounded-lg bg-[#10B981] text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Criar
                      </button>
                    </div>
                  </form>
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
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Nome</span>
                    <input
                      type="text"
                      value={selectedCityForEdit.nome}
                      onChange={(e) => updateCityField(selectedCityForEdit.slug, 'nome', e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Estado (UF)</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={selectedCityForEdit.uf}
                      onChange={(e) =>
                        updateCityField(selectedCityForEdit.slug, 'uf', e.target.value.toUpperCase())
                      }
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white uppercase"
                    />
                  </label>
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
                      selectedCityForEdit.banner_cidade_url ? (
                        <img
                          src={selectedCityForEdit.banner_cidade_url}
                          alt=""
                          className="w-full h-full object-cover opacity-85"
                        />
                      ) : selectedCityForEdit.headerMode === 'galeria3d' ? (
                        <img
                          src={getGallery3dSceneUrl(selectedCityForEdit.gallery3dPreset)}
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
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>Upload foto (banner_cidade_url)</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleCityBannerUpload(selectedCityForEdit.slug, e)}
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
                    const count = cityFilteredStores.filter((s) => s.status === t.id).length;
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
                    return (
                      <div
                        key={store.id}
                        className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <img
                            src={store.logoUrl ?? store.facadePhoto}
                            alt=""
                            className="w-11 h-11 rounded-xl object-cover bg-slate-950 border border-white/10 shrink-0"
                          />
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
                              {store.instagram && (
                                <Instagram className="w-3 h-3 text-pink-400" />
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-white truncate">{store.name}</h4>
                            <p className="text-[11px] text-slate-400 truncate">{store.address}</p>
                          </div>
                        </div>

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

                          {store.status !== 'ativo' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStoreStatus(store.id, 'ativo')}
                              className="h-8 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] font-bold text-emerald-300 cursor-pointer"
                            >
                              Aprovar / Ativar
                            </button>
                          )}

                          {store.status === 'ativo' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStoreStatus(store.id, 'pausado')}
                              className="h-8 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[11px] font-bold text-amber-300 cursor-pointer"
                            >
                              Pausar
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onFocusStoreOnMap(store.city_slug, store.id);
                              onClose();
                            }}
                            className="h-8 px-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-bold text-cyan-300 cursor-pointer"
                          >
                            Ver no mapa
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteStore(store.id)}
                            aria-label={`Excluir ${store.name}`}
                            className="ml-auto h-8 w-8 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
                      Ordene a posição, troque a foto e defina o selo do card para {targetUtilityCitySlug}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddingBanner((v) => !v)}
                    className="h-8 px-3 rounded-lg bg-[#00D2FF] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Novo Card</span>
                  </button>
                </div>

                {addingBanner && (
                  <form
                    onSubmit={handleAddBanner}
                    className="rounded-xl bg-slate-900 border border-cyan-400/35 p-3.5 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={newBannerStoreId}
                        onChange={(e) => setNewBannerStoreId(e.target.value)}
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      >
                        <option value="">Escolher estabelecimento...</option>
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
                        placeholder="Título do card (opcional)"
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newBannerImage}
                        onChange={(e) => setNewBannerImage(e.target.value)}
                        placeholder="URL da foto de fundo (opcional)"
                        className="h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={newBannerSubtitle}
                      onChange={(e) => setNewBannerSubtitle(e.target.value)}
                      placeholder="Subtítulo curto"
                      className="w-full h-9 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-xs text-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingBanner(false)}
                        className="text-xs text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="h-8 px-3.5 rounded-lg bg-[#10B981] text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Adicionar Card
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {cityBanners.map((banner, idx) => (
                    <div
                      key={banner.id}
                      className="rounded-xl bg-slate-900/90 border border-white/10 p-3 flex flex-wrap sm:flex-nowrap items-center gap-3"
                    >
                      <img
                        src={banner.imageUrl}
                        alt=""
                        className="w-16 h-11 rounded-lg object-cover bg-slate-950 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-bold text-white truncate">{banner.title}</p>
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
                              accept="image/*"
                              onChange={(e) => handleBannerImageUpload(banner.id, e)}
                              className="sr-only"
                            />
                          </label>
                        </div>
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
                          disabled={idx === cityBanners.length - 1}
                          onClick={() => moveBannerOrder(banner.id, 1)}
                          aria-label="Mover card para baixo"
                          className="w-7 h-7 rounded-lg bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              banners: prev.banners.filter((b) => b.id !== banner.id),
                            }))
                          }
                          aria-label="Remover card"
                          className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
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
    </div>
  );
}
