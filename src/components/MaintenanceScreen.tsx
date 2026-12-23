import { useRef, useState, type FormEvent } from 'react';
import {
  BadgePercent,
  Bell,
  Bike,
  Calendar,
  CheckCircle2,
  Instagram,
  Lock,
  MapPin,
  MessageCircle,
  Pill,
  Search,
  ShoppingBag,
  Store,
  Tag,
  Utensils,
} from 'lucide-react';
import achouLocalLogoImg from '../assets/images/achou_local_logo_256.jpg';
import achouLocalMascotImg from '../assets/images/achou_local_mascot_1798061334809.jpg';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  type OfficialContactConfig,
} from '../services/achouLocalStore';
import { CitySkylineSvg } from './AchouLocalHeader';

interface MaintenanceScreenProps {
  message?: string;
  officialContact: OfficialContactConfig;
  cityLabel?: string;
  onOpenAdmin: () => void;
}

const NOTIFY_STORAGE_KEY = 'achou_local_maintenance_notify_v1';

function resolveAssetUrl(url: string): string {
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

const LOGO_FALLBACK = resolveAssetUrl('/pwa-192x192.png');

const CONFETTI_LEFT = [
  { top: '8%', left: '3%', color: '#FBBF24', size: 'w-2.5 h-2.5', shape: 'rounded-full', delay: '0s' },
  { top: '18%', left: '9%', color: '#34D399', size: 'w-2 h-4', shape: 'rounded-sm rotate-12', delay: '0.7s' },
  { top: '31%', left: '4%', color: '#38BDF8', size: 'w-3 h-3', shape: 'rounded-full', delay: '1.3s' },
  { top: '48%', left: '7%', color: '#FB7185', size: 'w-2.5 h-2.5', shape: 'rounded-sm -rotate-12', delay: '0.4s' },
  { top: '64%', left: '3%', color: '#F97316', size: 'w-2 h-3.5', shape: 'rounded-sm rotate-45', delay: '1.8s' },
  { top: '79%', left: '8%', color: '#A78BFA', size: 'w-2.5 h-2.5', shape: 'rounded-full', delay: '1.1s' },
];

const CONFETTI_RIGHT = [
  { top: '10%', right: '4%', color: '#FB7185', size: 'w-2.5 h-2.5', shape: 'rounded-full', delay: '0.5s' },
  { top: '22%', right: '8%', color: '#FBBF24', size: 'w-2 h-4', shape: 'rounded-sm -rotate-12', delay: '1.2s' },
  { top: '36%', right: '3%', color: '#34D399', size: 'w-3 h-3', shape: 'rounded-sm rotate-45', delay: '0.2s' },
  { top: '52%', right: '7%', color: '#38BDF8', size: 'w-2.5 h-2.5', shape: 'rounded-full', delay: '1.6s' },
  { top: '68%', right: '4%', color: '#FBBF24', size: 'w-2 h-3.5', shape: 'rounded-sm -rotate-45', delay: '0.9s' },
  { top: '82%', right: '9%', color: '#2DD4BF', size: 'w-2.5 h-2.5', shape: 'rounded-full', delay: '1.4s' },
];

const PROMO_CATEGORIES = [
  {
    label: 'Lojas & Comércios',
    icon: Store,
    className: 'bg-amber-400/20 border-amber-300/50 text-amber-100',
    iconClass: 'text-amber-300',
  },
  {
    label: 'Bares & Restaurantes',
    icon: Utensils,
    className: 'bg-rose-400/20 border-rose-300/50 text-rose-100',
    iconClass: 'text-rose-300',
  },
  {
    label: 'Farmácias',
    icon: Pill,
    className: 'bg-sky-400/20 border-sky-300/50 text-sky-100',
    iconClass: 'text-sky-300',
  },
  {
    label: 'Eventos da Cidade',
    icon: Calendar,
    className: 'bg-violet-400/20 border-violet-300/50 text-violet-100',
    iconClass: 'text-violet-300',
  },
  {
    label: 'Encartes & Ofertas',
    icon: Tag,
    className: 'bg-emerald-400/20 border-emerald-300/50 text-emerald-100',
    iconClass: 'text-emerald-300',
  },
];

export function MaintenanceScreen({
  message,
  officialContact,
  cityLabel = 'Astolfo Dutra - MG',
  onOpenAdmin,
}: MaintenanceScreenProps) {
  const [logoSrc, setLogoSrc] = useState<string>(() => resolveAssetUrl(achouLocalLogoImg));
  const triedFallbackRef = useRef(false);

  const [notifyContact, setNotifyContact] = useState<string>('');
  const [savedNotify, setSavedNotify] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.localStorage.getItem(NOTIFY_STORAGE_KEY);
      return saved && saved.trim() ? saved.trim() : null;
    } catch {
      return null;
    }
  });
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const displayMessage = message?.trim() || DEFAULT_MAINTENANCE_MESSAGE;
  const whatsappDigits = officialContact.whatsappNumber?.replace(/\D/g, '') || '5532999358006';
  const advertiseWhatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    `Olá! Vi o Achou Local (${cityLabel}) e quero anunciar minha empresa grátis!`
  )}`;
  const contactWhatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    `Olá! Vim pelo Achou Local (${cityLabel}) durante a manutenção e gostaria de mais informações.`
  )}`;

  function handleNotifySubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = notifyContact.trim();
    if (!cleaned || cleaned.length < 6) {
      setNotifyError('Informe seu WhatsApp ou e-mail para receber o aviso.');
      return;
    }
    setNotifyError(null);
    setSavedNotify(cleaned);
    setNotifyContact('');
    try {
      window.localStorage.setItem(NOTIFY_STORAGE_KEY, cleaned);
    } catch {
      // ignore quota error
    }
  }

  return (
    <main className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[linear-gradient(155deg,#041D26_0%,#06353A_48%,#064E3B_100%)] text-slate-100 flex flex-col">
      {/* Brilho radial suave para profundidade */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,210,255,0.16),transparent_52%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(251,191,36,0.1),transparent_48%)]"
      />

      {/* Confetes e partículas coloridas flutuando nas laterais */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {CONFETTI_LEFT.map((p, idx) => (
          <span
            key={`l-${idx}`}
            className={`achou-confetti absolute ${p.size} ${p.shape} opacity-65`}
            style={{
              top: p.top,
              left: p.left,
              backgroundColor: p.color,
              animationDelay: p.delay,
            }}
          />
        ))}
        {CONFETTI_RIGHT.map((p, idx) => (
          <span
            key={`r-${idx}`}
            className={`achou-confetti absolute ${p.size} ${p.shape} opacity-65`}
            style={{
              top: p.top,
              right: p.right,
              backgroundColor: p.color,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Silhueta sutil dos pontos turísticos e igreja da cidade na base */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 right-0 h-32 sm:h-44 opacity-20 z-0 overflow-hidden"
      >
        <CitySkylineSvg
          preset="astolfo-dutra"
          citySlug="astolfo-dutra-mg-maintenance"
          centered
        />
      </div>

      {/* Conteúdo principal */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 flex-1 flex flex-col items-center">
        {/* TOPO: Logo oficial + selo da cidade */}
        <header className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-cyan-300/45 shadow-[0_0_26px_rgba(0,210,255,0.28)] bg-slate-900 shrink-0">
              <img
                src={logoSrc}
                alt="Achou Local"
                width={64}
                height={64}
                onError={() => {
                  if (!triedFallbackRef.current) {
                    triedFallbackRef.current = true;
                    setLogoSrc(LOGO_FALLBACK);
                  }
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-none">
                <span className="text-[#00D2FF]">Achou</span>{' '}
                <span className="text-[#34D399]">Local</span>
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-emerald-300/35 text-[11px] font-semibold text-emerald-100">
                <MapPin className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{cityLabel}</span>
              </div>
            </div>
          </div>
        </header>

        {/* DESTAQUE CENTRAL: Título + Mensagem + Mascote com ícones flutuantes */}
        <section className="mt-6 sm:mt-8 w-full flex flex-col items-center text-center">
          <h1
            className="text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight leading-[1.05] text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
            style={{ textWrap: 'balance' }}
          >
            <span className="bg-gradient-to-r from-amber-200 via-white to-cyan-200 bg-clip-text text-transparent">
              ESTAMOS EM MANUTENÇÃO
            </span>
          </h1>

          <p className="mt-3 max-w-2xl text-sm sm:text-lg font-medium text-emerald-50/95 leading-relaxed whitespace-pre-line">
            {displayMessage}
          </p>

          {/* Mascote central cercado por ícones e balões flutuantes */}
          <div className="relative mt-6 sm:mt-7 w-[270px] h-[230px] sm:w-[360px] sm:h-[260px] flex items-center justify-center">
            {/* Aura atrás do mascote */}
            <div
              aria-hidden="true"
              className="absolute w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-gradient-to-tr from-cyan-400/25 via-emerald-400/30 to-amber-300/20 blur-2xl"
            />

            {/* Mascote oficial */}
            <div
              className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.45)] border-2 border-white/25 bg-[#073036]"
              style={{
                maskImage: 'radial-gradient(circle, black 82%, transparent 100%)',
                WebkitMaskImage: 'radial-gradient(circle, black 82%, transparent 100%)',
              }}
            >
              <img
                src={resolveAssetUrl(achouLocalMascotImg)}
                alt="Assistente Achou Local"
                className="w-full h-full object-cover scale-105"
              />
            </div>

            {/* Balões/ícones flutuantes ao redor */}
            <div
              className="achou-float-slow absolute top-1 left-2 sm:left-4 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-400 text-slate-950 shadow-xl border-2 border-amber-100/80 flex items-center justify-center -rotate-6"
              style={{ animationDelay: '0s' }}
              title="Compras locais"
            >
              <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div
              className="achou-float-slow absolute top-2 right-2 sm:right-5 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-sky-400 text-slate-950 shadow-xl border-2 border-sky-100/80 flex items-center justify-center rotate-6"
              style={{ animationDelay: '0.8s' }}
              title="Localização no mapa"
            >
              <MapPin className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div
              className="achou-float-slow absolute bottom-10 -left-1 sm:left-0 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-rose-500 text-white shadow-xl border-2 border-rose-200/80 flex items-center justify-center rotate-3"
              style={{ animationDelay: '1.4s' }}
              title="Comércios da cidade"
            >
              <Store className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div
              className="achou-float-slow absolute bottom-9 -right-1 sm:right-1 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-orange-500 text-white shadow-xl border-2 border-orange-200/80 flex items-center justify-center -rotate-6"
              style={{ animationDelay: '1.9s' }}
              title="Entregas rápidas"
            >
              <Bike className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div
              className="achou-float-slow absolute -bottom-1 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#22C55E] text-white shadow-xl border-2 border-emerald-100/80 inline-flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap"
              style={{ animationDelay: '0.4s' }}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp Direto</span>
            </div>
          </div>
        </section>

        {/* CARTÃO PROMOCIONAL GLASSMORPHISM (2 COLUNAS) */}
        <section className="mt-8 sm:mt-10 w-full rounded-3xl bg-white/[0.08] backdrop-blur-xl border border-white/20 shadow-[0_24px_60px_rgba(0,0,0,0.42)] p-5 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* COLUNA ESQUERDA: Chamada + Etiquetas Coloridas + Banner Anuncie Grátis */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="space-y-2.5">
                <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
                  O Guia Comercial da Sua Cidade!
                </h2>
                <p className="text-sm sm:text-base text-emerald-50/85 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Tudo o que {cityLabel} tem de melhor em um só lugar: mapa interativo em tempo
                  real, vitrines completas, encartes e contato direto pelo WhatsApp.
                </p>
              </div>

              {/* Etiquetas/pílulas coloridas e vibrantes para cada categoria */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                {PROMO_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <span
                      key={cat.label}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-bold shadow-sm ${cat.className}`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${cat.iconClass}`} />
                      <span>{cat.label}</span>
                    </span>
                  );
                })}
              </div>

              {/* Banner destaque: ANUNCIE SUA EMPRESA GRÁTIS! */}
              <div className="rounded-2xl bg-gradient-to-r from-amber-400/20 via-orange-500/20 to-emerald-500/20 border border-amber-300/45 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
                <div className="text-center sm:text-left">
                  <p className="text-lg sm:text-xl font-black tracking-tight text-amber-200 leading-tight">
                    ANUNCIE SUA EMPRESA GRÁTIS!
                  </p>
                  <p className="mt-1 text-xs sm:text-sm text-white/90">
                    Coloque sua loja no mapa e receba clientes direto no WhatsApp.
                  </p>
                </div>

                <a
                  href={advertiseWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-extrabold shadow-[0_8px_22px_rgba(34,197,94,0.4)] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Fale Conosco pelo WhatsApp</span>
                </a>
              </div>
            </div>

            {/* COLUNA DIREITA: Mockup Realista de Smartphone */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-[292px] rounded-[38px] bg-slate-950 p-2.5 shadow-[0_28px_60px_rgba(0,0,0,0.65)] border-[3px] border-slate-700/80 ring-1 ring-white/15">
                {/* Notch / Câmera */}
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2 w-24 h-4 rounded-full bg-black/90 flex items-center justify-end px-2.5"
                >
                  <span className="w-2 h-2 rounded-full bg-slate-800 border border-slate-700" />
                </div>

                {/* Tela do App Achou Local */}
                <div className="rounded-[28px] bg-[#0B1322] overflow-hidden border border-white/10 text-left">
                  {/* Barra superior do app */}
                  <div className="px-3.5 pt-3 pb-2.5 bg-gradient-to-r from-[#072638] to-[#063B3A] border-b border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold tracking-tight">
                        <span className="text-[#00D2FF]">Achou</span>{' '}
                        <span className="text-[#34D399]">Local</span>
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-200">
                        {cityLabel.split(' - ')[0]}
                      </span>
                    </div>

                    {/* Barra de busca */}
                    <div className="mt-2 h-8 rounded-xl bg-slate-950/75 border border-white/15 px-2.5 flex items-center gap-1.5 text-[10.5px] text-slate-400">
                      <Search className="w-3 h-3 text-cyan-300 shrink-0" />
                      <span className="truncate">Buscar lojas, farmácias...</span>
                    </div>
                  </div>

                  {/* Mini-mapa com pins/etiquetas coloridas */}
                  <div className="relative h-32 bg-[#0F2433] overflow-hidden border-b border-white/10">
                    {/* Ruas estilizadas */}
                    <svg
                      viewBox="0 0 260 130"
                      className="absolute inset-0 w-full h-full opacity-45"
                      aria-hidden="true"
                    >
                      <path
                        d="M0 90 Q80 65 140 82 T260 55"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="6"
                        strokeOpacity="0.45"
                      />
                      <path d="M20 20 L240 35" stroke="#94A3B8" strokeWidth="2.5" />
                      <path d="M10 60 L250 72" stroke="#F59E0B" strokeWidth="3.5" strokeOpacity="0.8" />
                      <path d="M60 0 L52 130" stroke="#94A3B8" strokeWidth="2.5" />
                      <path d="M135 0 L145 130" stroke="#F59E0B" strokeWidth="3" strokeOpacity="0.7" />
                      <path d="M205 0 L195 130" stroke="#94A3B8" strokeWidth="2" />
                    </svg>

                    {/* Pins coloridos no mini-mapa */}
                    <span className="absolute top-4 left-4 px-2 py-0.5 rounded-md bg-sky-500 text-white text-[9px] font-extrabold shadow-md border border-sky-200/80">
                      Farma Center
                    </span>
                    <span className="absolute top-12 right-3 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-extrabold shadow-md border border-amber-100">
                      Quitanda
                    </span>
                    <span className="absolute bottom-5 left-12 px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[9px] font-extrabold shadow-md border border-emerald-200/80">
                      Pet Shop
                    </span>
                    <span className="absolute bottom-3 right-5 px-2 py-0.5 rounded-md bg-rose-500 text-white text-[9px] font-extrabold shadow-md border border-rose-200/80">
                      Espetaria
                    </span>
                  </div>

                  {/* Vitrine de lojas locais */}
                  <div className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                      <span>Destaques da cidade</span>
                      <span className="text-emerald-300">Abertos</span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="p-2 rounded-xl bg-slate-900/90 border border-cyan-400/30 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold text-white truncate">
                            Drogaria Portuense
                          </p>
                          <p className="text-[9px] text-slate-400 truncate">Centro · Entrega rápida</p>
                        </div>
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-200 text-[8.5px] font-extrabold">
                          DESTAQUE
                        </span>
                      </div>

                      <div className="p-2 rounded-xl bg-slate-900/90 border border-amber-400/30 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold text-white truncate">
                            Pet Shop é o Bicho
                          </p>
                          <p className="text-[9px] text-slate-400 truncate">Banho, tosa e rações</p>
                        </div>
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[8.5px] font-extrabold">
                          MASTER
                        </span>
                      </div>
                    </div>

                    {/* Seção de etiquetas/vouchers de desconto com ícone % */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <div className="p-2 rounded-xl bg-emerald-500/15 border border-dashed border-emerald-400/55 flex items-center gap-1.5">
                        <BadgePercent className="w-4 h-4 text-emerald-300 shrink-0" />
                        <div className="min-w-0 leading-tight">
                          <p className="text-[9.5px] font-extrabold text-emerald-200">10% OFF</p>
                          <p className="text-[8px] text-emerald-100/75 truncate">No balcão</p>
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-500/15 border border-dashed border-amber-400/55 flex items-center gap-1.5">
                        <BadgePercent className="w-4 h-4 text-amber-300 shrink-0" />
                        <div className="min-w-0 leading-tight">
                          <p className="text-[9.5px] font-extrabold text-amber-200">ENCARTE</p>
                          <p className="text-[8px] text-amber-100/75 truncate">Ofertas hoje</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Barra inferior do smartphone */}
                <div
                  aria-hidden="true"
                  className="mx-auto mt-2.5 w-24 h-1 rounded-full bg-slate-700"
                />
              </div>
            </div>
          </div>
        </section>

        {/* RODAPÉ: Notificação de retorno + Instagram / WhatsApp + Acesso Administrativo */}
        <footer className="mt-8 w-full max-w-2xl flex flex-col items-center gap-5 text-center">
          {/* Opção para ativar aviso de retorno */}
          <div className="w-full rounded-2xl bg-slate-950/45 border border-white/15 backdrop-blur-md p-4 sm:p-5">
            {savedNotify ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-emerald-200">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Aviso ativado para <strong className="text-white">{savedNotify}</strong>!
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSavedNotify(null);
                    try {
                      window.localStorage.removeItem(NOTIFY_STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer"
                >
                  Alterar contato
                </button>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="space-y-2.5">
                <p className="text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Quer ser avisado quando o site voltar ao ar?</span>
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={notifyContact}
                    onChange={(e) => {
                      setNotifyContact(e.target.value);
                      if (notifyError) setNotifyError(null);
                    }}
                    placeholder="Seu WhatsApp ou e-mail"
                    aria-label="WhatsApp ou e-mail para aviso de retorno"
                    className="flex-1 h-11 rounded-xl bg-slate-900/90 border border-white/20 px-3.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl bg-gradient-to-r from-[#00D2FF] to-[#10B981] hover:brightness-110 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Bell className="w-4 h-4 shrink-0" />
                    <span>Avise-me</span>
                  </button>
                </div>
                {notifyError && (
                  <p className="text-xs text-rose-300 font-medium">{notifyError}</p>
                )}
              </form>
            )}
          </div>

          {/* Redes e contato */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="https://www.instagram.com/achoulocal"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-md transition-all"
            >
              <Instagram className="w-4 h-4 shrink-0" />
              <span>Instagram</span>
            </a>

            <a
              href={contactWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-md transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>

          {/* Acesso Administrativo discreto */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11.5px] font-medium text-emerald-100/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Lock className="w-3 h-3 shrink-0" />
            <span>Acesso Administrativo</span>
          </button>
        </footer>
      </div>
    </main>
  );
}
