import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Check,
  Croissant,
  Crown,
  ImagePlus,
  Instagram,
  Lock,
  Mail,
  MessageCircle,
  PawPrint,
  Pill,
  Rocket,
  Shirt,
  ShoppingBasket,
  Stethoscope,
  Store,
  Trash2,
  Utensils,
  Video,
  Newspaper,
  LayoutGrid,
  X,
} from 'lucide-react';
import { formatCityDisplay, type CityConfig } from '../data/cities';
import {
  normalizeInstagramUrl,
  type CampaignTag,
  type DeliveryMode,
  type PlanTier,
  type StoreCategory,
} from '../data/stores';
import {
  normalizeWhatsappDigits,
  slugifyText,
  type ManagedStoreItem,
} from '../services/achouLocalStore';
import {
  IMAGE_ACCEPT_ATTR,
  MEDIA_GUIDANCE_NOTICE,
  validateAndCompressImage,
} from '../utils/mediaUpload';

interface SubscriberAreaModalProps {
  city: CityConfig;
  officialWhatsappNumber?: string;
  onSubmitPendingStore?: (store: ManagedStoreItem) => void;
  onClose: () => void;
}

const DEFAULT_COMMERCIAL_WHATSAPP = '5532999358006';
const DRAFT_STORAGE_KEY = 'rua_viva_subscriber_draft_v1';
const CONDUCT_NOTICE_TEXT =
  'Todo conteúdo enviado passa por análise da administração do Achou Local. Conteúdos impróprios, ofensivos ou fora das diretrizes comerciais serão recusados ou removidos sem aviso prévio.';

const SUBSCRIBER_CATEGORIES: StoreCategory[] = [
  'Farmácia',
  'Padaria',
  'Mercado',
  'Moda',
  'Bares e Restaurantes',
  'Saúde',
  'Pet Shop',
  'Jardinagem',
];

const BRAND_SWATCHES = [
  '#3B82F6',
  '#F97316',
  '#22C55E',
  '#F43F5E',
  '#8B5CF6',
  '#F59E0B',
  '#06B6D4',
];

const CAMPAIGN_OPTIONS: Array<{ value: CampaignTag | ''; label: string }> = [
  { value: '', label: 'Sem selo' },
  { value: 'PROMOÇÃO', label: 'Promoção' },
  { value: 'QUEIMA DE ESTOQUE', label: 'Queima de Estoque' },
  { value: 'COLEÇÃO NOVA', label: 'Coleção Nova' },
  { value: 'HOJE NA BRASA', label: 'Hoje na Brasa' },
  { value: 'ENCARTE ATIVO', label: 'Encarte Ativo' },
];

const PLAN_LIMITS: Record<PlanTier, { maxPhotos: number; label: string }> = {
  free: { maxPhotos: 0, label: 'Não Assinante' },
  basico: { maxPhotos: 3, label: 'Básico' },
  destaque: { maxPhotos: 6, label: 'Destaque' },
  master: { maxPhotos: 10, label: 'Master' },
};

const CAMPAIGN_TAG_CLASS: Record<string, string> = {
  PROMOÇÃO: 'bg-orange-500 text-white border-orange-300/70',
  'QUEIMA DE ESTOQUE': 'bg-rose-600 text-white border-rose-300/70',
  'COLEÇÃO NOVA': 'bg-violet-600 text-white border-violet-300/70',
  'HOJE NA BRASA': 'bg-amber-500 text-slate-950 border-amber-200/80',
  'ENCARTE ATIVO': 'bg-cyan-500 text-slate-950 border-cyan-200/80',
};

function hexToRgba(hex: string, alpha: number): string {
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) {
    return `rgba(59, 130, 246, ${alpha})`;
  }
  let clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function CategoryMiniIcon({ category }: { category: StoreCategory }) {
  const cls = 'w-3 h-3 shrink-0';
  switch (category) {
    case 'Farmácia':
      return <Pill className={cls} />;
    case 'Padaria':
      return <Croissant className={cls} />;
    case 'Mercado':
      return <ShoppingBasket className={cls} />;
    case 'Moda':
      return <Shirt className={cls} />;
    case 'Bares e Restaurantes':
      return <Utensils className={cls} />;
    case 'Saúde':
      return <Stethoscope className={cls} />;
    case 'Pet Shop':
      return <PawPrint className={cls} />;
    default:
      return <Store className={cls} />;
  }
}

interface SubscriberDraft {
  email: string;
  plan: PlanTier;
  storeName: string;
  category: StoreCategory;
  deliveryMode: DeliveryMode;
  address: string;
  whatsapp: string;
  instagram: string;
  hours: string;
  brandColor: string;
  campaignTag: CampaignTag | '';
  enableFlyer: boolean;
  enableQuickVideo: boolean;
  enableSocialFeed: boolean;
  logoDataUrl: string | null;
  bannerDataUrl?: string | null;
  bannerSlides?: string[];
  photos: string[];
  status?: 'pendente_teste';
  updatedAt?: string;
}

function loadDraft(): Partial<SubscriberDraft> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SubscriberDraft>;
  } catch {
    return {};
  }
}

function saveDraft(draft: SubscriberDraft): void {
  if (typeof window === 'undefined') return;
  try {
    // Nunca salva senha em localStorage — apenas dados públicos/rascunho da vitrine
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignora caso localStorage atinja limite por imagens grandes
  }
}

export function SubscriberAreaModal({
  city,
  officialWhatsappNumber,
  onSubmitPendingStore,
  onClose,
}: SubscriberAreaModalProps) {
  const initialDraft = useMemo(() => loadDraft(), []);
  const commercialWaDigits =
    (officialWhatsappNumber || DEFAULT_COMMERCIAL_WHATSAPP).replace(/\D/g, '') ||
    DEFAULT_COMMERCIAL_WHATSAPP;

  // Passo 1: Acesso (preparado para Supabase Auth)
  const [authTab, setAuthTab] = useState<'signup' | 'login' | 'reset'>('signup');
  const [email, setEmail] = useState(initialDraft.email ?? '');
  const [password, setPassword] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Passo 2: Plano
  const [plan, setPlan] = useState<PlanTier>(initialDraft.plan ?? 'destaque');
  const [enableFlyer, setEnableFlyer] = useState(initialDraft.enableFlyer ?? true);
  const [enableQuickVideo, setEnableQuickVideo] = useState(initialDraft.enableQuickVideo ?? false);
  const [enableSocialFeed, setEnableSocialFeed] = useState(initialDraft.enableSocialFeed ?? true);

  // Passo 3: Vitrine com Prévia ao Vivo
  const [storeName, setStoreName] = useState(initialDraft.storeName ?? '');
  const [category, setCategory] = useState<StoreCategory>(initialDraft.category ?? 'Mercado');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>(initialDraft.deliveryMode ?? 'local');
  const [address, setAddress] = useState(initialDraft.address ?? '');
  const [whatsapp, setWhatsapp] = useState(initialDraft.whatsapp ?? '');
  const [instagram, setInstagram] = useState(initialDraft.instagram ?? '');
  const [hours, setHours] = useState(initialDraft.hours ?? 'Seg a Sáb · 08:00 às 19:00');
  const [brandColor, setBrandColor] = useState(initialDraft.brandColor ?? '#3B82F6');
  const [campaignTag, setCampaignTag] = useState<CampaignTag | ''>(
    initialDraft.campaignTag ?? 'PROMOÇÃO'
  );
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(initialDraft.logoDataUrl ?? null);
  const [bannerDataUrl, setBannerDataUrl] = useState<string | null>(initialDraft.bannerDataUrl ?? null);
  const [bannerSlides, setBannerSlides] = useState<string[]>(() =>
    (initialDraft.bannerSlides ?? []).slice(0, 4)
  );
  const [photos, setPhotos] = useState<string[]>(initialDraft.photos ?? []);

  // Passo 4: Termos e finalização
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [submittedWaUrl, setSubmittedWaUrl] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (termsOpen) {
          setTermsOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, termsOpen]);

  const maxPhotos = PLAN_LIMITS[plan].maxPhotos;
  const isBrandTier = plan === 'destaque' || plan === 'master';
  const isMaster = plan === 'master';
  const cityName = formatCityDisplay(city);

  function handlePlanSelect(nextPlan: PlanTier) {
    setPlan(nextPlan);
    const limit = PLAN_LIMITS[nextPlan].maxPhotos;
    setPhotos((prev) => prev.slice(0, limit));
    if (nextPlan === 'basico') {
      setCampaignTag('');
    }
  }

  function handleAuthAction() {
    if (!email.trim() || !email.includes('@')) {
      setAuthNotice('Informe um e-mail válido para continuar.');
      return;
    }
    if (authTab === 'reset') {
      setAuthNotice(
        `Instrução de recuperação preparada para ${email.trim()}. Quando a integração Supabase Auth estiver ativa, o link real será enviado automaticamente.`
      );
      return;
    }
    if (password.trim().length < 6) {
      setAuthNotice('Use uma senha com pelo menos 6 caracteres.');
      return;
    }
    setAuthNotice(
      authTab === 'signup'
        ? `Conta de teste registrada localmente para ${email.trim()}. Continue nos passos abaixo para montar sua vitrine.`
        : `Sessão de teste iniciada para ${email.trim()}. Seus dados salvos neste navegador foram carregados.`
    );
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 512,
      maxHeight: 512,
      quality: 0.82,
    });
    if (!res.ok || !res.dataUrl) {
      setUploadError(res.error ?? 'Imagem inválida.');
      return;
    }
    setLogoDataUrl(res.dataUrl);
  }

  async function handleBannerUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    const res = await validateAndCompressImage(file, {
      maxWidth: 1280,
      maxHeight: 720,
      quality: 0.8,
    });
    if (!res.ok || !res.dataUrl) {
      setUploadError(res.error ?? 'Imagem inválida.');
      return;
    }
    setBannerDataUrl(res.dataUrl);
  }

  async function handleBannerSlideUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadError(null);
    const remaining = Math.max(0, 4 - bannerSlides.length);
    const errors: string[] = [];
    const added: string[] = [];
    for (const file of files.slice(0, remaining)) {
      const res = await validateAndCompressImage(file, {
        maxWidth: 1280,
        maxHeight: 720,
        quality: 0.8,
      });
      if (!res.ok || !res.dataUrl) {
        errors.push(res.error ?? `Falha ao validar "${file.name}".`);
      } else {
        added.push(res.dataUrl);
      }
    }
    if (added.length > 0) {
      setBannerSlides((prev) => [...prev, ...added].slice(0, 4));
    }
    if (errors.length > 0) {
      setUploadError(errors[0]);
    }
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadError(null);
    const remaining = Math.max(0, maxPhotos - photos.length);
    const errors: string[] = [];
    const added: string[] = [];
    for (const file of files.slice(0, remaining)) {
      const res = await validateAndCompressImage(file, {
        maxWidth: 1280,
        maxHeight: 1280,
        quality: 0.8,
      });
      if (!res.ok || !res.dataUrl) {
        errors.push(res.error ?? `Falha ao validar "${file.name}".`);
      } else {
        added.push(res.dataUrl);
      }
    }
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added].slice(0, maxPhotos));
    }
    if (errors.length > 0) {
      setUploadError(errors[0]);
    }
  }

  function handleFinalize() {
    setValidationError(null);
    if (!storeName.trim()) {
      setValidationError('Informe o Nome da Loja no Passo 3 antes de finalizar.');
      return;
    }
    if (!acceptedTerms) {
      setValidationError('Marque o aceite dos Termos de Uso e Assinatura Mensal para continuar.');
      return;
    }

    const draft: SubscriberDraft = {
      email: email.trim(),
      plan,
      storeName: storeName.trim(),
      category,
      deliveryMode,
      address: deliveryMode === 'local' ? address.trim() : '',
      whatsapp: whatsapp.trim(),
      instagram: instagram.trim(),
      hours: hours.trim(),
      brandColor,
      campaignTag: isBrandTier ? campaignTag : '',
      enableFlyer: isMaster ? enableFlyer : false,
      enableQuickVideo: isMaster ? enableQuickVideo : false,
      enableSocialFeed: isMaster ? enableSocialFeed : false,
      logoDataUrl,
      bannerDataUrl,
      bannerSlides: isBrandTier ? bannerSlides.slice(0, 4) : [],
      photos: photos.slice(0, maxPhotos),
      status: 'pendente_teste',
      updatedAt: new Date().toISOString(),
    };
    saveDraft(draft);

    const masterExtras = isMaster
      ? [
          enableFlyer ? 'Encarte com Zoom' : null,
          enableQuickVideo ? 'Vídeo Rápido' : null,
          enableSocialFeed ? 'Feed de Fotos' : null,
        ]
          .filter(Boolean)
          .join(', ')
      : '';

    const message = [
      `Olá! Acabei de preencher a Área do Assinante do Achou Local (${cityName}) e quero ativar meu plano:`,
      `• Plano: *${PLAN_LIMITS[plan].label}*`,
      `• Loja: *${storeName.trim()}* (${category})`,
      `• Modalidade: ${deliveryMode === 'delivery_only' ? 'Só Delivery' : `Local (${address.trim() || 'endereço a confirmar'})`}`,
      whatsapp.trim() ? `• WhatsApp: ${whatsapp.trim()}` : null,
      instagram.trim() ? `• Instagram: ${instagram.trim()}` : null,
      hours.trim() ? `• Horário: ${hours.trim()}` : null,
      isBrandTier && campaignTag ? `• Selo: ${campaignTag}` : null,
      masterExtras ? `• Camadas Master: ${masterExtras}` : null,
      email.trim() ? `• E-mail: ${email.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const cleanStoreName = storeName.trim();
    const waDigits = normalizeWhatsappDigits(whatsapp);
    const normalizedIg = normalizeInstagramUrl(instagram);
    const submissionId = `${slugifyText(cleanStoreName) || 'loja'}-${Date.now().toString(36)}`;
    const fallbackPhoto =
      bannerDataUrl ||
      photos[0] ||
      logoDataUrl ||
      '/src/assets/images/banner_noite_centro_1797470993628.jpg';

    const pendingStore: ManagedStoreItem = {
      id: submissionId,
      slug: submissionId,
      city_slug: city.slug,
      name: cleanStoreName,
      category,
      plan,
      planTier: plan,
      deliveryMode,
      status: 'pendente',
      vitrineAutorizada: false,
      submittedAt: new Date().toISOString(),
      brandColor,
      campaignTag: isBrandTier && campaignTag ? campaignTag : null,
      lat: city.latitude,
      lng: city.longitude,
      logoUrl: logoDataUrl || undefined,
      facadePhoto: fallbackPhoto,
      facadeCaption: `${cleanStoreName} — ${cityName}`,
      interiorPhoto: bannerDataUrl || fallbackPhoto,
      bannerSlides:
        isBrandTier && bannerSlides.length > 0 ? bannerSlides.slice(0, 4) : undefined,
      deal: {
        badge: 'Aguardando aprovação',
        title: `Novidades e atendimento em ${cleanStoreName}`,
        description: `Cadastro enviado para análise da administração em ${cityName}.`,
        price: 'Consulte',
        unit: cityName,
      },
      promotions: [],
      showcaseItems: [],
      events: [],
      gallery: photos.slice(0, maxPhotos).map((url, idx) => ({
        id: `${submissionId}-g-${idx}`,
        url,
        label: `Foto ${idx + 1}`,
        caption: `${cleanStoreName} — foto ${idx + 1}`,
      })),
      panorama: {
        imageUrl: fallbackPhoto,
        caption: `Ambiente de ${cleanStoreName}`,
        initialHeading: 160,
        hotspots: [],
      },
      address:
        deliveryMode === 'delivery_only'
          ? `Só Delivery — ${cityName}`
          : address.trim() || `Centro, ${cityName}`,
      reference: deliveryMode === 'delivery_only' ? 'Atendimento por delivery' : cityName,
      hoursText: hours.trim() || 'Seg a Sáb · 08:00 às 19:00',
      schedule: {
        openMinutes: 8 * 60,
        closeMinutes: 19 * 60,
        daysOpen: [1, 2, 3, 4, 5, 6],
      },
      serviceInfo: `Atendimento em ${cityName}.`,
      whatsapp: waDigits || null,
      whatsappNumber: waDigits,
      whatsappDisplay: whatsapp.trim(),
      instagram: normalizedIg,
      instagramUrl: normalizedIg ?? undefined,
      sellerName: `Equipe ${cleanStoreName}`,
    };

    onSubmitPendingStore?.(pendingStore);

    const waUrl = `https://wa.me/${commercialWaDigits}?text=${encodeURIComponent(message)}`;
    setSubmittedWaUrl(waUrl);
    setSubmitNotice(
      `Solicitação de "${cleanStoreName}" enviada como Pendente de Aprovação! Ela não aparecerá no mapa público até ser analisada e liberada pelo administrador.`
    );
  }

  const previewName = storeName.trim() || 'Sua Loja Aqui';
  const previewInitials = previewName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscriber-area-title"
      className="fixed inset-0 z-[900] bg-slate-950/90 backdrop-blur-md overflow-y-auto"
    >
      <div className="min-h-full w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="rounded-3xl bg-[#0B1120] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
          {/* Header */}
          <div className="px-5 sm:px-8 py-5 border-b border-white/10 flex items-start justify-between gap-4 bg-gradient-to-r from-[#0F172A] via-[#0B1120] to-violet-950/40">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                Área do Assinante · {cityName}
              </p>
              <h2
                id="subscriber-area-title"
                className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
              >
                Anuncie para quem está perto de você
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                Monte sua vitrine em 4 passos rápidos e veja ao vivo como seu letreiro aparecerá no mapa.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Área do Assinante"
              className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 sm:p-8 space-y-8">
            {/* PASSO 1: ACESSO */}
            <section className="rounded-2xl bg-[#111827] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Passo 1 de 4
                  </span>
                  <h3 className="text-lg font-bold text-white">Acesso do Lojista</h3>
                </div>

                <div className="inline-flex rounded-xl bg-slate-900 border border-white/10 p-1 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setAuthNotice(null);
                    }}
                    className={[
                      'px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                      authTab === 'signup' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white',
                    ].join(' ')}
                  >
                    Criar Conta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setAuthNotice(null);
                    }}
                    className={[
                      'px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                      authTab === 'login' ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white',
                    ].join(' ')}
                  >
                    Entrar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    E-mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contato@sualoja.com.br"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                  />
                </label>

                {authTab !== 'reset' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      Senha
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAuthAction}
                  className="min-h-[38px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-white cursor-pointer transition-colors"
                >
                  {authTab === 'signup'
                    ? 'Validar Cadastro'
                    : authTab === 'login'
                      ? 'Acessar Painel'
                      : 'Enviar Recuperação'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthTab(authTab === 'reset' ? 'login' : 'reset');
                    setAuthNotice(null);
                  }}
                  className="text-xs font-semibold text-violet-300 hover:text-violet-200 underline underline-offset-2 cursor-pointer"
                >
                  {authTab === 'reset' ? 'Voltar para Entrar' : 'Esqueci minha senha'}
                </button>
              </div>

              {authNotice && (
                <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-xl px-3 py-2">
                  {authNotice}
                </p>
              )}
            </section>

            {/* PASSO 2: ESCOLHA DO PLANO */}
            <section className="space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Passo 2 de 4
                </span>
                <h3 className="text-lg font-bold text-white">Escolha seu Plano Mensal</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {/* Básico */}
                <button
                  type="button"
                  onClick={() => handlePlanSelect('basico')}
                  className={[
                    'text-left rounded-2xl p-5 border flex flex-col justify-between transition-all cursor-pointer',
                    plan === 'basico'
                      ? 'bg-sky-950/40 border-sky-400 ring-2 ring-sky-400/30'
                      : 'bg-[#111827] border-white/15 hover:border-white/30',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-base font-bold text-white">
                        <Store className="w-4 h-4 text-sky-400" />
                        Básico
                      </span>
                      {plan === 'basico' && <Check className="w-4 h-4 text-sky-400" />}
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Logo + Banner fixo · até 3 fotos e letreiro padrão com ícone da categoria.
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                      <li>• Vitrine com WhatsApp e Instagram</li>
                      <li>• Link direto compartilhável (#loja=...)</li>
                      <li>• Modo Local ou Só Delivery</li>
                    </ul>
                  </div>
                </button>

                {/* Destaque */}
                <button
                  type="button"
                  onClick={() => handlePlanSelect('destaque')}
                  className={[
                    'text-left rounded-2xl p-5 border flex flex-col justify-between transition-all cursor-pointer',
                    plan === 'destaque'
                      ? 'bg-violet-950/55 border-violet-400 ring-2 ring-violet-400/35 shadow-[0_0_24px_rgba(139,92,246,0.28)]'
                      : 'bg-[#111827] border-violet-500/45 hover:border-violet-400/80',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-base font-bold text-white">
                        <Rocket className="w-4 h-4 text-violet-300" />
                        Destaque
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-violet-500 text-white text-[9.5px] font-extrabold uppercase tracking-wider whitespace-nowrap">
                        MAIS ESCOLHIDO
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-200">
                      Até 6 fotos · logo + cor da marca no letreiro neon.
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                      <li>• Selos ativos no mapa (Promoção, Coleção Nova...)</li>
                      <li>• Prioridade no topo da gaveta de lojas</li>
                      <li>• Tudo do plano Básico incluso</li>
                    </ul>
                  </div>
                </button>

                {/* Master */}
                <button
                  type="button"
                  onClick={() => handlePlanSelect('master')}
                  className={[
                    'text-left rounded-2xl p-5 border flex flex-col justify-between transition-all cursor-pointer',
                    plan === 'master'
                      ? 'bg-amber-950/40 border-amber-400 ring-2 ring-amber-400/35 shadow-[0_0_24px_rgba(245,158,11,0.28)]'
                      : 'bg-[#111827] border-amber-400/40 hover:border-amber-300/80',
                  ].join(' ')}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-base font-bold text-white">
                        <Crown className="w-4 h-4 text-amber-400" />
                        Master
                      </span>
                      {plan === 'master' && <Check className="w-4 h-4 text-amber-400" />}
                    </div>
                    <p className="mt-1 text-xs text-slate-200">
                      Até 10 fotos · cartão grande no carrossel Anúncio Master do topo.
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                      <li>• Encarte / Tabloide com Zoom</li>
                      <li>• Vídeo Rápido do Dia sob demanda</li>
                      <li>• Feed Visual estilo Instagram (3 colunas)</li>
                    </ul>
                  </div>
                </button>
              </div>

              {/* Chaves Liga / Desliga exclusivas do plano Master */}
              <div
                className={[
                  'rounded-2xl border p-4 flex flex-col gap-3',
                  isMaster
                    ? 'bg-amber-950/20 border-amber-400/40'
                    : 'bg-slate-900/50 border-white/10 opacity-65',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    Camadas exclusivas do Plano Master
                  </span>
                  {!isMaster && (
                    <span className="text-[11px] font-semibold text-slate-400 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Selecione Master para liberar
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isMaster}
                      checked={isMaster && enableFlyer}
                      onChange={(e) => setEnableFlyer(e.target.checked)}
                      className="accent-amber-400 w-4 h-4"
                    />
                    <Newspaper className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Encarte com Zoom</span>
                  </label>

                  <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isMaster}
                      checked={isMaster && enableQuickVideo}
                      onChange={(e) => setEnableQuickVideo(e.target.checked)}
                      className="accent-amber-400 w-4 h-4"
                    />
                    <Video className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Vídeo Rápido (15–30s)</span>
                  </label>

                  <label className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 border border-white/10 px-3 py-2.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isMaster}
                      checked={isMaster && enableSocialFeed}
                      onChange={(e) => setEnableSocialFeed(e.target.checked)}
                      className="accent-amber-400 w-4 h-4"
                    />
                    <LayoutGrid className="w-4 h-4 text-violet-400 shrink-0" />
                    <span>Feed de Fotos</span>
                  </label>
                </div>
              </div>
            </section>

            {/* PASSO 3: MONTE SUA VITRINE COM PRÉVIA AO VIVO */}
            <section className="rounded-2xl bg-[#111827] border border-white/10 p-5 sm:p-6 space-y-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Passo 3 de 4
                </span>
                <h3 className="text-lg font-bold text-white">
                  Monte sua Vitrine com Prévia ao Vivo
                </h3>
                <div className="mt-3 rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                  <strong className="text-amber-300">Orientação de envio:</strong>{' '}
                  {MEDIA_GUIDANCE_NOTICE}
                </div>
                {uploadError && (
                  <div
                    role="alert"
                    className="mt-2.5 rounded-xl bg-rose-500/15 border border-rose-400/45 px-3.5 py-2.5 text-xs font-semibold text-rose-200 flex items-start justify-between gap-2"
                  >
                    <span>{uploadError}</span>
                    <button
                      type="button"
                      onClick={() => setUploadError(null)}
                      aria-label="Fechar alerta"
                      className="text-rose-200 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Formulário */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">Nome da Loja *</span>
                      <input
                        type="text"
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="Ex.: Empório do Bairro"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">Categoria</span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as StoreCategory)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-violet-400"
                      >
                        {SUBSCRIBER_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Modalidade */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">Modalidade</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('local')}
                        className={[
                          'min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
                          deliveryMode === 'local'
                            ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                            : 'bg-slate-950 border-white/15 text-slate-300',
                        ].join(' ')}
                      >
                        📍 Local com endereço
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('delivery_only')}
                        className={[
                          'min-h-[40px] px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
                          deliveryMode === 'delivery_only'
                            ? 'bg-amber-950/60 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-white/15 text-slate-300',
                        ].join(' ')}
                      >
                        🛵 Só Delivery
                      </button>
                    </div>
                  </div>

                  {deliveryMode === 'local' ? (
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">Endereço físico</span>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Rua, número, bairro"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                      />
                    </label>
                  ) : (
                    <p className="text-xs text-amber-300 bg-amber-950/35 border border-amber-400/30 rounded-xl px-3 py-2">
                      Seu comércio não exibirá endereço residencial no mapa: aparecerá no carrossel e na gaveta com selo <strong>🛵 Só Delivery</strong> e botão <strong>Pedir no WhatsApp</strong>.
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">WhatsApp</span>
                      <input
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="(32) 99999-0000"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1">
                        <Instagram className="w-3 h-3" /> Instagram
                      </span>
                      <input
                        type="text"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        placeholder="@sualoja"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-300">Horário</span>
                      <input
                        type="text"
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                        placeholder="Seg a Sáb 08h–18h"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                      />
                    </label>
                  </div>

                  {/* 1. LOGO DA EMPRESA (liberado para todos os planos) */}
                  <div className="rounded-xl border border-white/15 bg-slate-950/70 p-3.5 space-y-3">
                    <div>
                      <span className="text-xs font-bold text-white block">
                        1. Logo da Empresa (todos os planos)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Usado no card da rua e no letreiro do mapa.
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                        {logoDataUrl?.trim() ? (
                          <img src={logoDataUrl.trim()} alt="Prévia do logo" className="w-full h-full object-cover" />
                        ) : (
                          <ImagePlus className="w-5 h-5 text-slate-500" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="min-h-[38px] px-3.5 rounded-xl border border-dashed border-cyan-400/50 bg-slate-900/80 hover:border-cyan-300 text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer">
                          <ImagePlus className="w-4 h-4 text-[#00D2FF] shrink-0" />
                          <span>{logoDataUrl ? 'Trocar Logo' : 'Enviar Logo'}</span>
                          <input
                            type="file"
                            accept={IMAGE_ACCEPT_ATTR}
                            onChange={handleLogoUpload}
                            className="sr-only"
                          />
                        </label>
                        {logoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setLogoDataUrl(null)}
                            className="min-h-[38px] px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remover</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2. BANNER DA VITRINE INTERNA (liberado para todos os planos) */}
                  <div className="rounded-xl border border-emerald-400/30 bg-slate-950/70 p-3.5 space-y-3">
                    <div>
                      <span className="text-xs font-bold text-white block">
                        2. Banner da Vitrine Interna (todos os planos)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {isBrandTier
                          ? 'Exibido no topo ao entrar na loja. Nos planos Destaque e Master você pode adicionar até mais 4 slides (5 imagens no Slider).'
                          : 'Faixa exibida fixa no topo assim que o usuário entra dentro da loja.'}
                      </span>
                    </div>

                    <div className="relative w-full aspect-[16/5] rounded-xl bg-slate-900 border border-white/15 overflow-hidden flex items-center justify-center">
                      {bannerDataUrl?.trim() ? (
                        <img
                          src={bannerDataUrl.trim()}
                          alt="Prévia do banner da loja"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-slate-500 text-xs">
                          <ImagePlus className="w-6 h-6" />
                          <span>Nenhum banner selecionado</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[38px] px-3.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-bold text-emerald-200 inline-flex items-center gap-2 cursor-pointer">
                        <ImagePlus className="w-4 h-4 shrink-0" />
                        <span>{bannerDataUrl ? 'Trocar Banner da Loja' : 'Enviar Banner da Loja'}</span>
                        <input
                          type="file"
                          accept={IMAGE_ACCEPT_ATTR}
                          onChange={handleBannerUpload}
                          className="sr-only"
                        />
                      </label>
                      {bannerDataUrl && (
                        <button
                          type="button"
                          onClick={() => setBannerDataUrl(null)}
                          className="min-h-[38px] px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover</span>
                        </button>
                      )}
                    </div>

                    {isBrandTier && (
                      <div className="pt-3 border-t border-white/10 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#00D2FF]">
                            Slides extras do Slider ({bannerSlides.length + (bannerDataUrl ? 1 : 0)}/5 imagens)
                          </span>
                          <span className="text-slate-400">Opcional</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {bannerSlides.filter((u) => Boolean(u?.trim())).map((url, idx) => (
                            <div
                              key={`${idx}-${url.slice(0, 16)}`}
                              className="relative aspect-[16/9] rounded-lg overflow-hidden bg-slate-900 border border-cyan-400/30"
                            >
                              <img src={url.trim()} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => setBannerSlides((prev) => prev.filter((_, i) => i !== idx))}
                                aria-label={`Remover slide ${idx + 1}`}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-950/90 text-rose-400 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                          {bannerSlides.length < 4 && (
                            <label className="aspect-[16/9] rounded-lg border border-dashed border-cyan-400/45 bg-slate-900/70 hover:bg-slate-800/70 flex flex-col items-center justify-center gap-1 text-[10px] text-cyan-300 cursor-pointer">
                              <ImagePlus className="w-4 h-4" />
                              <span>+ Slide</span>
                              <input
                                type="file"
                                accept={IMAGE_ACCEPT_ATTR}
                                multiple
                                onChange={handleBannerSlideUpload}
                                className="sr-only"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Cor da Marca e Selo (destravados em Destaque/Master) */}
                  <div
                    className={[
                      'rounded-xl border p-3.5 space-y-3',
                      isBrandTier
                        ? 'bg-slate-950/70 border-white/15'
                        : 'bg-slate-950/40 border-white/10 opacity-65',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-200">
                        Cor Neon e Selo de Campanha no Mapa
                      </span>
                      {!isBrandTier && (
                        <span className="text-[10.5px] text-slate-400 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Destaque / Master
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold text-slate-400">Selo de campanha</span>
                        <select
                          disabled={!isBrandTier}
                          value={isBrandTier ? campaignTag : ''}
                          onChange={(e) => setCampaignTag(e.target.value as CampaignTag | '')}
                          className="w-full min-h-[40px] px-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white focus:outline-none focus:border-violet-400 disabled:cursor-not-allowed"
                        >
                          {CAMPAIGN_OPTIONS.map((opt) => (
                            <option key={opt.label} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-400 w-full">
                          Cor da Marca:
                        </span>
                        {BRAND_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            disabled={!isBrandTier}
                            onClick={() => setBrandColor(swatch)}
                            style={{ backgroundColor: swatch }}
                            aria-label={`Selecionar cor ${swatch}`}
                            className={[
                              'w-6 h-6 rounded-full border-2 transition-transform cursor-pointer disabled:cursor-not-allowed',
                              brandColor.toLowerCase() === swatch.toLowerCase()
                                ? 'border-white scale-110'
                                : 'border-transparent opacity-80',
                            ].join(' ')}
                          />
                        ))}
                        <input
                          type="color"
                          disabled={!isBrandTier}
                          value={brandColor}
                          onChange={(e) => setBrandColor(e.target.value)}
                          className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer disabled:cursor-not-allowed"
                          aria-label="Escolher cor personalizada"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Slots de fotos */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-300">
                        Fotos da vitrine ({photos.length}/{maxPhotos} no plano {PLAN_LIMITS[plan].label})
                      </span>
                      {photos.length < maxPhotos && (
                        <label className="text-violet-300 hover:text-violet-200 font-bold cursor-pointer inline-flex items-center gap-1">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Adicionar fotos</span>
                          <input
                            type="file"
                            accept={IMAGE_ACCEPT_ATTR}
                            multiple
                            onChange={handlePhotoUpload}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>

                    <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                      {photos.filter((u) => Boolean(u?.trim())).map((url, idx) => (
                        <div
                          key={`${idx}-${url.slice(0, 16)}`}
                          className="relative aspect-square rounded-lg overflow-hidden bg-slate-900 border border-white/15 group"
                        >
                          <img src={url.trim()} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remover foto"
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-950/90 text-rose-400 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {Array.from({ length: Math.min(3, maxPhotos - photos.length) }).map((_, i) => (
                        <label
                          key={`slot-${i}`}
                          className="aspect-square rounded-lg border border-dashed border-white/20 bg-slate-950/60 hover:border-violet-400/70 flex items-center justify-center text-slate-500 cursor-pointer"
                        >
                          <ImagePlus className="w-4 h-4" />
                          <input
                            type="file"
                            accept={IMAGE_ACCEPT_ATTR}
                            onChange={handlePhotoUpload}
                            className="sr-only"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* PRÉVIA AO VIVO DO LETREIRO NO MAPA */}
                <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-3">
                  <div className="rounded-2xl border border-white/15 bg-gradient-to-br from-[#070b14] via-[#0d1628] to-[#0a0e17] p-5 min-h-[210px] flex flex-col items-center justify-center relative overflow-hidden">
                    <span className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Prévia do Letreiro no Mapa
                    </span>

                    {/* Linhas sutis simulando ruas noturnas */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 h-[3px] bg-orange-500/35 -rotate-6 pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-1/2 w-[3px] bg-orange-500/25 rotate-12 pointer-events-none"
                    />

                    {deliveryMode === 'delivery_only' ? (
                      <div className="relative z-10 text-center space-y-2 max-w-[260px]">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold">
                          🛵 Só Delivery (sem pino residencial)
                        </span>
                        <p className="text-sm font-bold text-white">{previewName}</p>
                        <p className="text-[11px] text-slate-300">
                          Exibido no carrossel de destaques e na gaveta com botão <strong>Pedir no WhatsApp</strong>.
                        </p>
                      </div>
                    ) : (
                      <div className="relative z-10 flex flex-col items-center">
                        {isBrandTier && campaignTag && (
                          <span
                            className={[
                              'mb-1 px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border shadow-sm',
                              CAMPAIGN_TAG_CLASS[campaignTag] ?? 'bg-amber-400 text-slate-950',
                            ].join(' ')}
                          >
                            {campaignTag}
                          </span>
                        )}

                        <div
                          style={
                            isBrandTier
                              ? {
                                  backgroundColor: 'rgba(11, 17, 32, 0.92)',
                                  borderColor: brandColor,
                                  borderWidth: isMaster ? '2px' : '1.5px',
                                  borderStyle: 'solid',
                                  boxShadow: isMaster
                                    ? `0 0 22px ${hexToRgba(brandColor, 0.65)}, 0 6px 14px rgba(2,6,23,0.7)`
                                    : `0 0 12px ${hexToRgba(brandColor, 0.45)}, 0 4px 12px rgba(2,6,23,0.55)`,
                                }
                              : {
                                  backgroundColor: 'rgba(15, 23, 42, 0.94)',
                                  borderColor: 'rgba(255,255,255,0.22)',
                                  borderWidth: '1px',
                                  borderStyle: 'solid',
                                }
                          }
                          className="flex items-center gap-2 px-3 py-1.5 rounded-[10px]"
                        >
                          {logoDataUrl?.trim() ? (
                            <img
                              src={logoDataUrl.trim()}
                              alt="Logo prévia"
                              className="w-6 h-6 rounded-md object-cover border border-white/25 shrink-0"
                            />
                          ) : isBrandTier ? (
                            <span
                              style={{
                                backgroundColor: hexToRgba(brandColor, 0.28),
                                borderColor: hexToRgba(brandColor, 0.75),
                              }}
                              className="w-6 h-6 rounded-md border flex items-center justify-center text-[10px] font-extrabold text-white shrink-0"
                            >
                              {previewInitials || 'LV'}
                            </span>
                          ) : (
                            <span className="w-5 h-5 rounded bg-white/10 text-slate-200 flex items-center justify-center shrink-0">
                              <CategoryMiniIcon category={category} />
                            </span>
                          )}

                          <span className="text-xs font-bold text-white truncate max-w-[165px]">
                            {previewName}
                          </span>
                          <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" />
                        </div>

                        <div
                          style={{
                            backgroundColor: isBrandTier ? 'rgba(11, 17, 32, 0.94)' : 'rgba(15, 23, 42, 0.94)',
                            borderRight: `${isMaster ? '2px' : '1.5px'} solid ${isBrandTier ? brandColor : 'rgba(255,255,255,0.22)'}`,
                            borderBottom: `${isMaster ? '2px' : '1.5px'} solid ${isBrandTier ? brandColor : 'rgba(255,255,255,0.22)'}`,
                          }}
                          className="w-2.5 h-2.5 rotate-45 -mt-1.5"
                        />
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                    Plano ativo na prévia: <strong className="text-white">{PLAN_LIMITS[plan].label}</strong> · até {maxPhotos} fotos.
                  </p>
                </div>
              </div>
            </section>

            {/* PASSO 4: FINALIZAR E TERMOS */}
            <section className="rounded-2xl bg-[#111827] border border-white/10 p-5 sm:p-6 space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                  Passo 4 de 4
                </span>
                <h3 className="text-lg font-bold text-white">Finalizar e Termos de Uso</h3>
              </div>

              <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-500 shrink-0"
                />
                <span>
                  Li e aceito os{' '}
                  <button
                    type="button"
                    onClick={() => setTermsOpen(true)}
                    className="text-violet-300 hover:text-violet-200 underline underline-offset-2 font-semibold cursor-pointer"
                  >
                    Termos de Uso e Assinatura Mensal do Achou Local
                  </button>
                  .
                </span>
              </label>

              <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed">
                <strong className="text-amber-300">Aviso de Conduta:</strong>{' '}
                {CONDUCT_NOTICE_TEXT}
              </div>

              {validationError && (
                <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-xl px-3 py-2">
                  {validationError}
                </p>
              )}

              {submitNotice && (
                <div className="space-y-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 px-3.5 py-3 text-xs text-emerald-200">
                  <p>{submitNotice}</p>
                  {submittedWaUrl && (
                    <a
                      href={submittedWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Abrir WhatsApp comercial para confirmar</span>
                    </a>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleFinalize}
                className="w-full sm:w-auto min-h-[46px] px-6 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Enviar para Aprovação</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </section>
          </div>
        </div>
      </div>

      {/* Modal dos Termos de Uso */}
      {termsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Termos de Uso e Assinatura Mensal"
          onClick={() => setTermsOpen(false)}
          className="fixed inset-0 z-[950] bg-black/80 p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[#0F172A] border border-white/20 p-5 sm:p-6 text-slate-200 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-white">
                Termos de Uso e Assinatura Mensal
              </h4>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                aria-label="Fechar termos"
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs leading-relaxed space-y-2 text-slate-300 max-h-[55vh] overflow-y-auto pr-1">
              <p>
                1. <strong>Assinatura Mensal Recorrente:</strong> Os planos Básico, Destaque e Master oferecem espaço digital no mapa e vitrine informativa no Achou Local sem cobrança de comissão sobre vendas.
              </p>
              <p>
                2. <strong>Responsabilidade sobre Conteúdo:</strong> O lojista é responsável pela veracidade das fotos, preços, horários, telefones, WhatsApp, Instagram e ofertas exibidas em sua vitrine ou encarte.
              </p>
              <p>
                3. <strong>Ativação e Cancelamento:</strong> A ativação e confirmação mensal acontecem diretamente pelo WhatsApp comercial do Achou Local. O cancelamento pode ser solicitado a qualquer momento para o ciclo seguinte.
              </p>
              <p>
                4. <strong>Privacidade (Só Delivery):</strong> Lojas sem ponto físico aberto ao público podem optar pelo modo Só Delivery para não exibir endereço residencial no mapa.
              </p>
              <p>
                5. <strong>Análise e Moderação:</strong> {CONDUCT_NOTICE_TEXT}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setTermsOpen(false);
              }}
              className="w-full min-h-[40px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
            >
              Entendi e Aceito
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
