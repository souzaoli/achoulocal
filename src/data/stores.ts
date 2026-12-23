import {
  CITIES_BY_SLUG,
  formatCityDisplay,
} from './cities';
import {
  DONA_EUZEBIA_BANNERS,
  DONA_EUZEBIA_STORE_ITEMS,
} from './donaEuzebiaStores';
import { NON_REGISTERED_DUTY_PHARMACIES } from './pharmacyDuty2027';

export type StoreCategory =
  | 'Farmácia'
  | 'Padaria'
  | 'Mercado'
  | 'Moda'
  | 'Bares e Restaurantes'
  | 'Saúde'
  | 'Jardinagem'
  | 'Pet Shop';

export type FilterCategory =
  | 'Todas'
  | 'Eventos'
  | 'Farmácia'
  | 'Padaria'
  | 'Mercado'
  | 'Moda'
  | 'Bares e Restaurantes'
  | 'Saúde';

export const CATEGORIES: FilterCategory[] = [
  'Todas',
  'Eventos',
  'Farmácia',
  'Padaria',
  'Mercado',
  'Moda',
  'Bares e Restaurantes',
  'Saúde',
];

export type CampaignTag =
  | 'PROMOÇÃO'
  | 'QUEIMA DE ESTOQUE'
  | 'COLEÇÃO NOVA'
  | 'HOJE NA BRASA'
  | 'ENCARTE ATIVO';

export type DeliveryMode = 'local' | 'delivery_only';

export type CampaignType =
  | 'ANÚNCIO MASTER'
  | 'ENCARTE ATIVO'
  | 'PROMOÇÃO'
  | 'QUEIMA DE ESTOQUE'
  | 'COLEÇÃO NOVA';

export type PlanTier = 'free' | 'basico' | 'destaque' | 'master';

export function isSubscriberPlan(plan?: PlanTier | string | null): boolean {
  if (!plan) return false;
  const normalized = String(plan).toLowerCase().trim();
  return normalized === 'basico' || normalized === 'destaque' || normalized === 'master';
}

export function normalizePlanTier(plan?: PlanTier | string | null): PlanTier {
  const normalized = String(plan ?? '').toLowerCase().trim();
  if (normalized === 'free' || normalized === 'nao_assinante' || normalized === 'não_assinante') {
    return 'free';
  }
  if (normalized === 'master') return 'master';
  if (normalized === 'destaque') return 'destaque';
  return 'basico';
}

export function isStoreSubscriber(store: { plan?: PlanTier; planTier?: PlanTier; vitrineAutorizada?: boolean }): boolean {
  const effectivePlan = store.plan ?? store.planTier ?? 'basico';
  if (!isSubscriberPlan(effectivePlan)) return false;
  return true;
}

export interface StoreFlyerPage {
  id: string;
  imageUrl: string;
  caption?: string;
}

export interface StoreFlyer {
  title: string;
  validUntil: string;
  pages: StoreFlyerPage[];
}

export interface StoreQuickVideo {
  title: string;
  durationLabel: string;
  posterUrl: string;
  videoUrl: string;
  caption?: string;
}

export interface StoreSocialPost {
  id: string;
  imageUrl: string;
  caption: string;
  priceLabel?: string;
}

export interface AdBanner {
  id: string;
  city_slug: string;
  sponsorTag: string;
  storeId: string;
  storeSlug?: string;
  category?: StoreCategory;
  campaignType?: CampaignType;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  accentLabel: string;
  whatsappUrl?: string;
  corFundo?: string;
  corBorda?: string;
  corTexto?: string;
}

export interface StorePromotion {
  id: string;
  tag: string;
  title: string;
  description: string;
  price: string;
  originalPrice?: string;
  validity: string;
}

export interface ShowcaseProduct {
  id: string;
  categoryLabel: string;
  name: string;
  description: string;
  price: string;
  availability: string;
}

export interface StoreEvent {
  id: string;
  title: string;
  dateLabel: string;
  timeLabel: string;
  locationInStore: string;
  description: string;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  caption: string;
  label: string;
}

export interface PanoramaHotspot {
  id: string;
  label: string;
  description: string;
  angleDeg: number;
}

export interface StoreAudioWelcome {
  title: string;
  scriptText: string;
  audioUrl?: string | null;
  audioAutoplay?: boolean;
}

export type PinStyleVariant =
  | 'simples'
  | 'moderno'
  | 'neon'
  | 'futurista'
  | 'editorial'
  | 'retro'
  | 'wood-emblem';

export type PinFontFamily = 'sans' | 'display' | 'mono' | 'serif';

export interface StoreDaySchedule {
  openMinutes: number;
  closeMinutes: number;
}

export interface StoreItem {
  id: string;
  city_slug: string;
  name: string;
  category: StoreCategory;
  lat: number;
  lng: number;
  logoUrl?: string;
  facadePhoto: string;
  facadeCaption: string;
  interiorPhoto: string;
  bannerSlides?: string[];
  vitrineAutorizada?: boolean;
  plan?: PlanTier;
  planTier?: PlanTier;
  brandColor?: string;
  campaignTag?: CampaignTag | null;
  campaignType?: CampaignType;
  campaignLabel?: string;
  deliveryMode?: DeliveryMode;
  flyer?: StoreFlyer;
  quickVideo?: StoreQuickVideo;
  socialFeed?: StoreSocialPost[];
  pin_estilo?: PinStyleVariant;
  pin_cor_fundo?: string;
  pin_cor_borda?: string;
  pin_cor_texto?: string;
  pin_cor_brilho?: string;
  pin_fonte?: PinFontFamily;
  cor_fundo?: string;
  cor_destaque?: string;
  cor_texto?: string;
  audioWelcome?: StoreAudioWelcome;
  deal: {
    badge: string;
    title: string;
    description: string;
    price: string;
    originalPrice?: string;
    unit: string;
  };
  promotions: StorePromotion[];
  showcaseItems: ShowcaseProduct[];
  events: StoreEvent[];
  gallery: GalleryPhoto[];
  panorama: {
    imageUrl: string;
    caption: string;
    initialHeading: number;
    hotspots: PanoramaHotspot[];
  };
  address: string;
  reference: string;
  hoursText: string;
  schedule: {
    openMinutes: number;
    closeMinutes: number;
    daysOpen?: number[];
    byDay?: Partial<Record<number, StoreDaySchedule>>;
  };
  serviceInfo: string;
  telefone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  instagram?: string | null;
  instagramUrl?: string;
  landlineDisplay?: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  externalContactUrl?: string;
  externalContactLabel?: string;
  sellerName: string;
}

export const SPONSORED_BANNERS: AdBanner[] = [
  {
    id: 'balao-pet-shop-e-o-bicho-astolfo-dutra',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · Pet Shop · Rua José de Matos, 253',
    storeId: 'pet-shop-e-o-bicho',
    storeSlug: 'pet-shop-e-o-bicho',
    category: 'Pet Shop',
    campaignType: 'ANÚNCIO MASTER',
    title: 'Pet Shop é o Bicho',
    subtitle: 'Rações, banho e tosa, medicamentos veterinários e entrega na cidade para cães e gatos.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/pet_shop_fachada_1797557845529.jpg',
    accentLabel: 'Banho & Entrega',
    whatsappUrl: 'https://wa.me/5532999358006',
    corFundo: '#111827',
    corBorda: '#F97316',
    corTexto: '#FFFFFF',
  },
  {
    id: 'banner-quitanda-tico',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · Quitanda do Tico',
    storeId: 'quitanda-do-tico',
    category: 'Mercado',
    campaignType: 'ENCARTE ATIVO',
    title: 'Quitanda do Tico — Encarte & Feijão Tropeiro',
    subtitle: 'Frutas, verduras, legumes frescos e o famoso frango assado de domingo com encomenda pelo WhatsApp.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/assets/aistudio/IMG-20261218-WA0112_75abad64.jpg',
    accentLabel: 'Encarte ativo',
    whatsappUrl: 'https://wa.me/5532999328452',
  },
  {
    id: 'banner-mercado-aparecida',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · Supermercado N. Sra. Aparecida',
    storeId: 'mercado-aparecida',
    category: 'Mercado',
    campaignType: 'QUEIMA DE ESTOQUE',
    title: 'Supermercado Nossa Senhora Aparecida',
    subtitle: 'Queijo Minas artesanal + Café 500g com desconto e hortifrúti da manhã.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/mercado_fachada_1797470222776.jpg',
    accentLabel: 'Queima de estoque',
    whatsappUrl: 'https://wa.me/5532999318820',
  },
  {
    id: 'banner-farma-center',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · Farma Center Drogaria e Perfumaria',
    storeId: 'farma-center',
    category: 'Farmácia',
    campaignType: 'PROMOÇÃO',
    title: 'Farma Center Drogaria e Perfumaria',
    subtitle: 'Medicamentos, genéricos, perfumaria e atendimento pelo programa Farmácia Popular no Centro.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/farma_center_interior_1797471440639.jpg',
    accentLabel: 'Farmácia Popular',
    whatsappUrl: 'https://wa.me/5532999852770',
  },
  {
    id: 'balao-bar-e-espetaria-do-juninho',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Balão Comercial · Bar e Espetaria · N. Sra. de Fátima',
    storeId: 'bar-e-espetaria-do-juninho',
    storeSlug: 'bar-e-espetaria-do-juninho',
    category: 'Bares e Restaurantes',
    campaignType: 'ANÚNCIO MASTER',
    title: 'Bar e Espetaria do Juninho',
    subtitle: 'Espetinhos assados na brasa na hora e cerveja gelada em ambiente familiar no N. Sra. de Fátima.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
    accentLabel: 'Qua a Dom',
    whatsappUrl: 'https://wa.me/5532999669341',
    corFundo: '#24130A',
    corBorda: '#D97706',
    corTexto: '#FEF3C7',
  },
  {
    id: 'banner-moda-casarao',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · O Casarão do Estilo',
    storeId: 'casarao-do-estilo',
    category: 'Moda',
    campaignType: 'COLEÇÃO NOVA',
    title: 'O Casarão do Estilo — Coleção Linho',
    subtitle: 'Nova vitrine em linho e algodão respirável. Consulte numeração no WhatsApp.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/moda_interior_360_1797470991922.jpg',
    accentLabel: 'Coleção nova',
    whatsappUrl: 'https://wa.me/5532998703344',
  },
  {
    id: 'banner-padaria-praca',
    city_slug: 'astolfo-dutra-mg',
    sponsorTag: 'Patrocinado · Padaria & Café da Praça',
    storeId: 'padaria-ouro-preto',
    category: 'Padaria',
    campaignType: 'PROMOÇÃO',
    title: 'Padaria & Café da Praça',
    subtitle: 'Fornada de pão de queijo da Canastra + café coado especial saindo toda hora.',
    ctaLabel: 'Ver vitrine',
    imageUrl: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
    accentLabel: 'Cesta R$ 24,50',
    whatsappUrl: 'https://wa.me/5532998457710',
  },
  {
    id: 'banner-cataguases-cafe',
    city_slug: 'cataguases-mg',
    sponsorTag: 'Patrocinado · Empório & Café Rui Barbosa',
    storeId: 'emporio-rui-barbosa-cataguases',
    title: 'Cafés Especiais & Quitandas Mineiras no Centro de Cataguases',
    subtitle: 'Rua Coronel Vieira, ao lado da Praça Rui Barbosa · Retirada rápida e WhatsApp.',
    ctaLabel: 'Entrar na loja',
    imageUrl: '/src/assets/images/padaria_interior_1797470223669.jpg',
    accentLabel: 'Combo R$ 26,90',
  },
  ...DONA_EUZEBIA_BANNERS,
];

export const STORES: StoreItem[] = [
  {
    id: 'quitanda-do-tico',
    city_slug: 'astolfo-dutra-mg',
    name: 'Quitanda do Tico',
    category: 'Mercado',
    plan: 'master',
    planTier: 'master',
    brandColor: '#F59E0B',
    campaignTag: 'ENCARTE ATIVO',
    campaignType: 'ENCARTE ATIVO',
    campaignLabel: 'Encarte Ativo',
    deliveryMode: 'local',
    flyer: {
      title: 'Encarte Quitanda do Tico — Especial Feijão Tropeiro & Hortifrúti',
      validUntil: '20/11 · Enquanto durar o lote',
      pages: [
        {
          id: 'qt-fl-1',
          imageUrl: '/assets/aistudio/IMG-20261218-WA0112_75abad64.jpg',
          caption: 'Feijão Tropeiro 20/11 — Serve 2 pessoas · Opção com lombo assado',
        },
        {
          id: 'qt-fl-2',
          imageUrl: '/src/assets/images/quitanda_tico_interior_1797471635370.jpg',
          caption: 'Bancada diária de frutas, verduras folhosas e legumes direto do produtor',
        },
      ],
    },
    socialFeed: [
      {
        id: 'qt-sf-1',
        imageUrl: '/assets/aistudio/IMG-20261218-WA0112_75abad64.jpg',
        caption: 'Encomendas abertas para 20/11! Feijão Tropeiro completo.',
        priceLabel: 'Serve 2 pessoas',
      },
      {
        id: 'qt-sf-2',
        imageUrl: '/src/assets/images/quitanda_tico_interior_1797471635370.jpg',
        caption: 'Reposição diária de frutas frescas e ovos caipiras.',
        priceLabel: 'Cesta R$ 34,90',
      },
      {
        id: 'qt-sf-3',
        imageUrl: '/src/assets/images/quitanda_tico_fachada_1797471636410.jpg',
        caption: 'Rua José de Matos, 647 — retirada rápida e delivery.',
        priceLabel: 'Aberto hoje',
      },
    ],
    pin_estilo: 'retro',
    pin_fonte: 'display',
    pin_cor_fundo: '#FEF3C7',
    pin_cor_borda: '#B45309',
    pin_cor_texto: '#451A03',
    // Rua José de Matos, 647 — Astolfo Dutra — MG (OSM verified)
    lat: -21.309574,
    lng: -42.856559,
    logoUrl: '/src/assets/images/quitanda_tico_logo_1797471635691.jpg',
    facadePhoto: '/src/assets/images/quitanda_tico_fachada_1797471636410.jpg',
    facadeCaption: 'Quitanda do Tico na Rua José de Matos, 647 — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/quitanda_tico_interior_1797471635370.jpg',
    deal: {
      badge: 'Domingo Especial',
      title: 'Frango Assado, Salpicão e Farofa com Tempero Especial',
      description:
        'Frutas, verduras, legumes frescos e o famoso frango assado de domingo com encomenda pelo WhatsApp.',
      price: 'Sob encomenda',
      unit: 'Rua José de Matos, 647 · Atendimento na loja, delivery e WhatsApp',
    },
    promotions: [
      {
        id: 'qt-p0',
        tag: 'Encomenda 20/11',
        title: 'Feijão Tropeiro — Serve 2 Pessoas (Opção com Lombo Assado)',
        description:
          'O sabor autêntico de Minas! Garanta a sua encomenda para 20/11 pelo WhatsApp (32) 99932-8452 ou na Rua José de Matos, 647.',
        price: 'Faça sua encomenda',
        validity: '20/11 · Serve 2 pessoas · Opção com lombo assado',
      },
      {
        id: 'qt-p1',
        tag: 'Domingo Especial',
        title: 'Frango Assado + Salpicão + Farofa com Tempero Especial',
        description:
          'Reserve o seu combo de domingo pelo WhatsApp (32) 99932-8452 ou passe na Rua José de Matos, 647.',
        price: 'Reserve já',
        validity: 'Todos os domingos · Reservas pelo WhatsApp',
      },
      {
        id: 'qt-p2',
        tag: 'Oferta do Dia',
        title: 'Cesta Feira da Semana (Frutas + Verduras + Legumes)',
        description:
          'Alimentos selecionados, frescos e com preço justo para montar a feira completa da sua família.',
        price: 'R$ 34,90',
        originalPrice: 'R$ 44,00',
        validity: 'Direto do produtor · Estoque fresco diário',
      },
      {
        id: 'qt-p3',
        tag: 'Sabor da Roça',
        title: 'Ovos Caipiras + Suco Natural & Polpa Selecionada',
        description:
          'Combinação prática e saudável para o café da manhã e almoço de todos os dias.',
        price: 'R$ 22,50',
        validity: 'Disponível na loja e no delivery',
      },
    ],
    showcaseItems: [
      {
        id: 'qt-i1',
        categoryLabel: 'Hortifrúti',
        name: 'Frutas da Estação & Verduras Folhosas',
        description:
          'Seleção diária de bananas, laranjas, mamões, mangas, alface, couve e cheiro-verde fresco.',
        price: 'Preço de feira',
        availability: 'Fresco todo dia',
      },
      {
        id: 'qt-i2',
        categoryLabel: 'Cozinha Diária',
        name: 'Legumes Variados & Temperos Frescos',
        description:
          'Tomate, mandioca, batata, cebola, alho e temperos frescos para o preparo do almoço.',
        price: 'A partir de R$ 4,50/kg',
        availability: 'Disponível na bancada',
      },
      {
        id: 'qt-i3',
        categoryLabel: 'Naturais & Roça',
        name: 'Ovos Caipiras, Polpas & Sucos Naturais',
        description:
          'Ovos caipiras selecionados, polpas de frutas e sucos naturais prontos para levar.',
        price: 'A partir de R$ 8,50',
        availability: 'Reposição diária',
      },
      {
        id: 'qt-i4',
        categoryLabel: 'Praticidade',
        name: 'Congelados & Itens de Mercearia',
        description:
          'Alimentos congelados práticos e itens essenciais de mercearia reunidos em um só lugar.',
        price: 'Sob consulta',
        availability: 'Loja e delivery',
      },
    ],
    events: [
      {
        id: 'qt-e1',
        title: 'Domingo Especial na Quitanda do Tico',
        dateLabel: 'Todos os Domingos',
        timeLabel: '08:00 às 13:30',
        locationInStore: 'Balcão de Encomendas · Rua José de Matos, 647',
        description:
          'Frango assado, salpicão e farofa com tempero especial! Reserve já o seu pelo WhatsApp (32) 99932-8452 ou passe na loja.',
      },
      {
        id: 'qt-e2',
        title: 'Chegada de Hortifrúti Direto do Produtor',
        dateLabel: 'Diariamente',
        timeLabel: 'Manhã cedo',
        locationInStore: 'Caixas de madeira na entrada e corredor hortifrúti',
        description:
          'Escolha cuidadosa das melhores frutas da estação, verduras folhosas, legumes e temperos frescos.',
      },
    ],
    gallery: [
      {
        id: 'qt-g0',
        url: '/assets/aistudio/IMG-20261218-WA0112_75abad64.jpg',
        caption: 'Anúncio Feijão Tropeiro (20/11) — Serve 2 pessoas, opção com lombo assado · Faça sua encomenda',
        label: 'Anúncio 20/11',
      },
      {
        id: 'qt-g1',
        url: '/src/assets/images/quitanda_tico_interior_1797471635370.jpg',
        caption: 'Corredor de hortifrúti fresco, ovos caipiras, sucos naturais e mercearia',
        label: 'Interior',
      },
      {
        id: 'qt-g2',
        url: '/src/assets/images/quitanda_tico_fachada_1797471636410.jpg',
        caption: 'Fachada acolhedora na Rua José de Matos, 647 com bancadas de frutas frescas',
        label: 'Fachada',
      },
      {
        id: 'qt-g3',
        url: '/src/assets/images/quitanda_tico_logo_1797471635691.jpg',
        caption: 'Marca Quitanda do Tico — Qualidade e sabor direto do produtor',
        label: 'Marca',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/quitanda_tico_interior_1797471635370.jpg',
      caption: 'Explore em 360° o hortifrúti e a mercearia da Quitanda do Tico',
      initialHeading: 165,
      hotspots: [
        {
          id: 'qt-h1',
          label: 'Hortifrúti & Frutas da Estação',
          description: 'Frutas, verduras folhosas, legumes variados e temperos frescos selecionados todo dia.',
          angleDeg: 75,
        },
        {
          id: 'qt-h2',
          label: 'Ovos Caipiras & Sucos Naturais',
          description: 'Estante de ovos caipiras, polpas, sucos naturais, congelados e itens de mercearia.',
          angleDeg: 245,
        },
        {
          id: 'qt-h3',
          label: 'Balcão Delivery & Domingo Especial',
          description: 'Atendimento atencioso para retirada na loja, delivery e encomendas do Domingo Especial.',
          angleDeg: 170,
        },
      ],
    },
    address: 'Rua José de Matos, 647',
    reference: 'Atendimento na loja, delivery e encomendas no WhatsApp',
    hoursText: 'Seg a Sex, 08:00 às 19:00',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 19 * 60,
      daysOpen: [1, 2, 3, 4, 5],
    },
    serviceInfo:
      'Alimentos selecionados direto para a sua mesa: frutas da estação, verduras folhosas, legumes frescos, temperos naturais, ovos caipiras, polpas, sucos e itens de mercearia. Todo domingo tem frango assado, salpicão e farofa especial — reserve o seu pelo WhatsApp ou passe na loja.',
    whatsapp: '5532999328452',
    whatsappNumber: '5532999328452',
    whatsappDisplay: '(32) 99932-8452',
    instagram: 'https://www.instagram.com/quitanda_lucas_neto',
    instagramUrl: 'https://www.instagram.com/quitanda_lucas_neto',
    sellerName: 'Equipe Quitanda do Tico',
  },
  {
    id: 'farma-center',
    city_slug: 'astolfo-dutra-mg',
    name: 'Farma Center Drogaria e Perfumaria',
    category: 'Farmácia',
    plan: 'destaque',
    planTier: 'destaque',
    brandColor: '#38BDF8',
    campaignTag: 'PROMOÇÃO',
    campaignType: 'PROMOÇÃO',
    campaignLabel: 'Promoção',
    deliveryMode: 'local',
    pin_estilo: 'futurista',
    pin_fonte: 'mono',
    pin_cor_fundo: '#0B1324',
    pin_cor_borda: '#38BDF8',
    pin_cor_texto: '#E0F2FE',
    pin_cor_brilho: 'rgba(56, 189, 248, 0.35)',
    // Rua Pedro Dutra, 40 - Loja A, Centro (OSM verified)
    lat: -21.313805,
    lng: -42.86314,
    logoUrl: '/assets/aistudio/sitemgr_photo_179_69413d21.png',
    facadePhoto: '/src/assets/images/farma_center_fachada_1797471441521.jpg',
    facadeCaption: 'Farma Center na Rua Pedro Dutra, 40 - Loja A, Centro — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/farma_center_interior_1797471440639.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Linha Dermocosméticos & Higiene Diária + Farmácia Popular',
      description:
        'Medicamentos, genéricos, perfumaria e atendimento pelo programa Farmácia Popular no Centro.',
      price: 'R$ 39,90',
      originalPrice: 'R$ 54,90',
      unit: 'Ofertas diárias na loja · Rua Pedro Dutra, 40 - Loja A, Centro',
    },
    promotions: [
      {
        id: 'fc-p1',
        tag: 'Oferta do Dia',
        title: 'Kit Cuidados Diários (Sabonete Líquido + Hidratante)',
        description:
          'Seleção de higiene pessoal e cuidados diários para toda a família com preço especial de balcão.',
        price: 'R$ 39,90',
        originalPrice: 'R$ 54,90',
        validity: 'Válido hoje na loja ou pelo WhatsApp',
      },
      {
        id: 'fc-p2',
        tag: 'Farmácia Popular',
        title: 'Atendimento Credenciado Programa Farmácia Popular',
        description:
          'Retirada facilitada de medicamentos gratuitos e com desconto para hipertensão, diabetes, asma e uso contínuo.',
        price: 'Até 90% OFF',
        validity: 'Com receita médica e documento com foto',
      },
      {
        id: 'fc-p3',
        tag: 'Perfumaria & Dermocosméticos',
        title: 'Protetor Solar + Água Micelar Facial',
        description:
          'Linha completa de cosméticos e dermocosméticos com orientação atenciosa no setor de perfumaria.',
        price: 'R$ 64,90',
        originalPrice: 'R$ 82,00',
        validity: 'Enquanto durar o lote promocional',
      },
    ],
    showcaseItems: [
      {
        id: 'fc-i1',
        categoryLabel: 'Medicamentos',
        name: 'Linha Completa de Genéricos e Similares',
        description:
          'Medicamentos de referência, genéricos e similares com orientação atenciosa para sua receita.',
        price: 'Sob consulta',
        availability: 'Disponível no balcão',
      },
      {
        id: 'fc-i2',
        categoryLabel: 'Farmácia Popular',
        name: 'Medicamentos Credenciados Farmácia Popular',
        description:
          'Praticidade e economia no atendimento contínuo para moradores de Astolfo Dutra e região.',
        price: 'Gratuito / Desconto',
        availability: 'Credenciada no programa',
      },
      {
        id: 'fc-i3',
        categoryLabel: 'Perfumaria',
        name: 'Colônias, Desodorantes e Kits Presente',
        description:
          'Fragrâncias selecionadas e estojos para presentear no dia a dia.',
        price: 'A partir de R$ 29,90',
        availability: 'Setor de perfumaria',
      },
      {
        id: 'fc-i4',
        categoryLabel: 'Higiene Pessoal',
        name: 'Itens de Higiene e Cuidados para Toda a Família',
        description:
          'Shampoos, cremes dentais, cuidados infantis e proteção diária.',
        price: 'A partir de R$ 12,90',
        availability: 'Pronta entrega na loja',
      },
    ],
    events: [
      {
        id: 'fc-e1',
        title: 'Atendimento Especial Programa Farmácia Popular',
        dateLabel: 'Segunda a Sábado',
        timeLabel: 'Horário comercial',
        locationInStore: 'Balcão Farmácia Popular',
        description:
          'Conferência ágil de receitas e renovação mensal para moradores de Astolfo Dutra e região.',
      },
      {
        id: 'fc-e2',
        title: 'Consultoria de Perfumaria e Dermocosméticos',
        dateLabel: 'Sextas e Sábados',
        timeLabel: '09:00 às 13:00',
        locationInStore: 'Setor de Perfumaria e Cosméticos',
        description:
          'Orientação personalizada para escolha de protetores solares, hidratantes e fragrâncias.',
      },
    ],
    gallery: [
      {
        id: 'fc-g1',
        url: '/src/assets/images/farma_center_interior_1797471440639.jpg',
        caption: 'Setor de medicamentos, perfumaria e balcão Farmácia Popular da Farma Center',
        label: 'Interior',
      },
      {
        id: 'fc-g2',
        url: '/src/assets/images/farma_center_fachada_1797471441521.jpg',
        caption: 'Fachada na Rua Pedro Dutra, 40, Loja A — Centro de Astolfo Dutra',
        label: 'Fachada',
      },
      {
        id: 'fc-g3',
        url: '/assets/aistudio/sitemgr_photo_179_69413d21.png',
        caption: 'Identidade visual Farma Center Drogaria e Perfumaria',
        label: 'Marca',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/farma_center_interior_1797471440639.jpg',
      caption: 'Explore em 360° os setores da Farma Center Drogaria e Perfumaria',
      initialHeading: 170,
      hotspots: [
        {
          id: 'fc-h1',
          label: 'Balcão Farmácia Popular',
          description: 'Atendimento credenciado com agilidade, economia e orientação farmacêutica.',
          angleDeg: 225,
        },
        {
          id: 'fc-h2',
          label: 'Setor de Perfumaria & Cosméticos',
          description: 'Linha completa de perfumaria, cosméticos e dermocosméticos.',
          angleDeg: 145,
        },
        {
          id: 'fc-h3',
          label: 'Higiene Pessoal & Família',
          description: 'Corredor dedicado a higiene pessoal e cuidados diários para toda a família.',
          angleDeg: 65,
        },
      ],
    },
    address: 'Rua Pedro Dutra, 40 - Loja A, Centro',
    reference: 'Centro · Credenciada no programa Farmácia Popular',
    hoursText: 'Seg a Sex, 07:00 às 19:30 | Sáb, 07:00 às 14:00',
    schedule: {
      openMinutes: 7 * 60,
      closeMinutes: 19 * 60 + 30,
      daysOpen: [1, 2, 3, 4, 5, 6],
      byDay: {
        1: { openMinutes: 7 * 60, closeMinutes: 19 * 60 + 30 },
        2: { openMinutes: 7 * 60, closeMinutes: 19 * 60 + 30 },
        3: { openMinutes: 7 * 60, closeMinutes: 19 * 60 + 30 },
        4: { openMinutes: 7 * 60, closeMinutes: 19 * 60 + 30 },
        5: { openMinutes: 7 * 60, closeMinutes: 19 * 60 + 30 },
        6: { openMinutes: 7 * 60, closeMinutes: 14 * 60 },
      },
    },
    serviceInfo:
      'Referência em saúde e cuidados pessoais no Centro de Astolfo Dutra: medicamentos éticos, genéricos e similares, dermocosméticos, perfumaria, higiene diária e convênio com o programa Farmácia Popular. Consulte disponibilidade e peça pelo WhatsApp.',
    telefone: '(32) 3451-2150',
    landlineDisplay: '(32) 3451-2150',
    whatsapp: '5532999852770',
    whatsappNumber: '5532999852770',
    whatsappDisplay: '(32) 99985-2770',
    instagram: 'https://www.instagram.com/farmacenterad',
    instagramUrl: 'https://www.instagram.com/farmacenterad',
    sellerName: 'Equipe Farma Center',
  },
  {
    id: 'drogaria-central',
    city_slug: 'astolfo-dutra-mg',
    name: 'Drogaria Minas Gerais',
    category: 'Farmácia',
    plan: 'basico',
    brandColor: '#0EA5E9',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'simples',
    pin_fonte: 'sans',
    pin_cor_fundo: '#FFFFFF',
    pin_cor_borda: '#CBD5E1',
    pin_cor_texto: '#0F172A',
    lat: -21.31325,
    lng: -42.86236,
    facadePhoto: '/src/assets/images/farmacia_fachada_1797470221979.jpg',
    facadeCaption: 'Fachada na Av. Presidente Vargas, em frente à Praça Governador Valadares',
    interiorPhoto: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Kit Vitamina C + Protetor Solar FPS 60',
      description:
        'Combinação diária para imunidade e proteção da pele no calor mineiro, com orientação farmacêutica no balcão.',
      price: 'R$ 54,90',
      originalPrice: 'R$ 72,00',
      unit: 'Combo 2 itens · Retirada ou entrega no Centro',
    },
    promotions: [
      {
        id: 'pharm-p1',
        tag: 'Oferta do Dia',
        title: 'Kit Vitamina C 1g + Protetor Solar FPS 60',
        description: 'Combo para uso diário com foco em imunidade e proteção solar facial.',
        price: 'R$ 54,90',
        originalPrice: 'R$ 72,00',
        validity: 'Válido hoje no balcão ou pelo WhatsApp',
      },
      {
        id: 'pharm-p2',
        tag: 'Promoção da Semana',
        title: 'Hidratante Corporal Dermocosmético 400ml',
        description: 'Fórmula sem fragrância para pele seca com rápida absorção.',
        price: 'R$ 38,50',
        originalPrice: 'R$ 49,90',
        validity: 'Enquanto durar o estoque da semana',
      },
      {
        id: 'pharm-p3',
        tag: 'Leve 2 pague menos',
        title: 'Soro Fisiológico Estéril 500ml (2 unidades)',
        description: 'Ideal para higiene nasal e cuidados diários da família.',
        price: 'R$ 15,80',
        originalPrice: 'R$ 19,80',
        validity: 'Promoção ativa na loja física',
      },
    ],
    showcaseItems: [
      {
        id: 'pharm-i1',
        categoryLabel: 'Dermocosméticos',
        name: 'Protetor Solar Facial Toque Seco FPS 60',
        description: 'Controle de oleosidade por 12h, resistente à água.',
        price: 'R$ 44,90',
        availability: 'Disponível na prateleira',
      },
      {
        id: 'pharm-i2',
        categoryLabel: 'Vitaminas',
        name: 'Complexo Vitamínico C + Zinco (30 comp.)',
        description: 'Suplemento diário efervescente sabor laranja.',
        price: 'R$ 22,90',
        availability: 'Disponível na loja',
      },
      {
        id: 'pharm-i3',
        categoryLabel: 'Cuidados Infantis',
        name: 'Fralda Conforto Pacote Jumbo',
        description: 'Tamanhos P, M, G e XG disponíveis no setor infantil.',
        price: 'R$ 52,00',
        availability: 'Todos os tamanhos',
      },
      {
        id: 'pharm-i4',
        categoryLabel: 'Primeiros Socorros',
        name: 'Termômetro Digital Clínico Flexível',
        description: 'Leitura rápida com alarme sonoro e memória.',
        price: 'R$ 28,90',
        availability: 'No balcão principal',
      },
    ],
    events: [
      {
        id: 'pharm-e1',
        title: 'Aferição de Pressão e Orientação Farmacêutica',
        dateLabel: 'Quartas e Sextas',
        timeLabel: '08:30 às 11:30',
        locationInStore: 'Sala de Atenção Farmacêutica (lateral esquerda)',
        description: 'Atendimento gratuito para moradores de Astolfo Dutra sem necessidade de agendamento.',
      },
      {
        id: 'pharm-e2',
        title: 'Manhã de Cuidados com a Pele & Amostras',
        dateLabel: 'Próximo Sábado',
        timeLabel: '09:00 às 13:00',
        locationInStore: 'Corredor de Dermocosméticos',
        description: 'Demonstração de protetores solares e hidratantes com consultora especializada.',
      },
    ],
    gallery: [
      {
        id: 'pharm-g1',
        url: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
        caption: 'Corredor principal iluminado e balcão de atendimento farmacêutico',
        label: 'Interior',
      },
      {
        id: 'pharm-g2',
        url: '/src/assets/images/farmacia_fachada_1797470221979.jpg',
        caption: 'Entrada na Av. Presidente Vargas, em frente à praça',
        label: 'Fachada',
      },
      {
        id: 'pharm-g3',
        url: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
        caption: 'Movimento do comércio no Centro de Astolfo Dutra ao entardecer',
        label: 'Entorno',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
      caption: 'Explore o interior da Drogaria Minas Gerais arrastando a visão panorâmica',
      initialHeading: 145,
      hotspots: [
        {
          id: 'ph-h1',
          label: 'Balcão Farmacêutico',
          description: 'Atendimento humano direto com farmacêutica para tirar dúvidas sobre receitas e posologia.',
          angleDeg: 215,
        },
        {
          id: 'ph-h2',
          label: 'Prateleira de Dermocosméticos',
          description: 'Linha completa de proteção solar, hidratantes e cuidados faciais na entrada esquerda.',
          angleDeg: 65,
        },
        {
          id: 'ph-h3',
          label: 'Porta para a Av. Presidente Vargas',
          description: 'Acesso plano pela calçada principal do Centro de Astolfo Dutra.',
          angleDeg: 145,
        },
      ],
    },
    address: 'Av. Presidente Vargas, 148 — Centro, Astolfo Dutra — MG',
    reference: 'Ao lado da Praça Governador Valadares',
    hoursText: 'Seg a Dom · 07:00 às 23:30',
    schedule: {
      openMinutes: 7 * 60,
      closeMinutes: 23 * 60 + 30,
    },
    serviceInfo: 'Atendimento farmacêutico presencial e entrega rápida no Centro em até 30 min.',
    whatsappNumber: '5532999124401',
    whatsappDisplay: '(32) 99912-4401',
    sellerName: 'Atendente Cláudia',
  },
  {
    id: 'padaria-ouro-preto',
    city_slug: 'astolfo-dutra-mg',
    name: 'Padaria & Café da Praça',
    category: 'Padaria',
    plan: 'basico',
    brandColor: '#D97706',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'editorial',
    pin_fonte: 'serif',
    pin_cor_fundo: '#FFFBEB',
    pin_cor_borda: '#92400E',
    pin_cor_texto: '#1C1917',
    lat: -21.31368,
    lng: -42.86228,
    facadePhoto: '/src/assets/images/padaria_fachada_1797470223002.jpg',
    facadeCaption: 'Portas de madeira e vitrine na esquina da Praça Governador Valadares',
    interiorPhoto: '/src/assets/images/padaria_interior_1797470223669.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Cesta Café Mineiro com Pão de Queijo Quentinho',
      description:
        '12 pães de queijo da canastra assados na hora, 1 broa de milho cremosa e café coado especial da Zona da Mata.',
      price: 'R$ 24,50',
      originalPrice: 'R$ 31,00',
      unit: 'Serve até 3 pessoas · Fornada de hora em hora',
    },
    promotions: [
      {
        id: 'pad-p1',
        tag: 'Oferta do Dia',
        title: 'Cesta Café Mineiro (12 pães de queijo + broa + café)',
        description: 'Combo completo assado na hora para levar ou saborear nas mesas da praça.',
        price: 'R$ 24,50',
        originalPrice: 'R$ 31,00',
        validity: 'Fornadas até 21h00',
      },
      {
        id: 'pad-p2',
        tag: 'Fim de Tarde',
        title: 'Combo Café Coado + Fatia de Bolo de Fubá Cremoso',
        description: 'Receita tradicional mineira com queijo meia cura e erva-doce.',
        price: 'R$ 11,90',
        originalPrice: 'R$ 15,00',
        validity: 'Diariamente das 15h às 20h',
      },
      {
        id: 'pad-p3',
        tag: 'Fermentação Natural',
        title: 'Pão Rústico de Massa Madre (unidade 500g)',
        description: 'Casca crocante e miolo macio, assado no forno de lastro.',
        price: 'R$ 16,00',
        validity: 'Fornada das 10h e 16h',
      },
    ],
    showcaseItems: [
      {
        id: 'pad-i1',
        categoryLabel: 'Fornada Quente',
        name: 'Pão de Queijo da Canastra (6 unidades)',
        description: 'Feito com polvilho artesanal e queijo curado da serra.',
        price: 'R$ 12,00',
        availability: 'Saindo do forno',
      },
      {
        id: 'pad-i2',
        categoryLabel: 'Bolos Caseiros',
        name: 'Bolo de Fubá com Goiabada Cascão',
        description: 'Forma inteira caseira pronta para levar.',
        price: 'R$ 26,00',
        availability: 'Disponível na vitrine',
      },
      {
        id: 'pad-i3',
        categoryLabel: 'Cafeteria',
        name: 'Café Especial Zona da Mata (250g moído)',
        description: 'Torra média com notas de chocolate e caramelo.',
        price: 'R$ 24,00',
        availability: 'Pronta entrega',
      },
      {
        id: 'pad-i4',
        categoryLabel: 'Confeitaria',
        name: 'Rosca Doce Trançada com Coco',
        description: 'Macia e coberta com calda leve de leite condensado.',
        price: 'R$ 18,50',
        availability: 'Disponível hoje',
      },
    ],
    events: [
      {
        id: 'pad-e1',
        title: 'Mesa Aberta de Café Coado & Broa Quente',
        dateLabel: 'Todos os Sábados',
        timeLabel: '08:00 às 11:00',
        locationInStore: 'Mesa comunitária junto à janela da praça',
        description: 'Degustação gratuita de novos lotes de café da Zona da Mata com fornada especial de broa.',
      },
      {
        id: 'pad-e2',
        title: 'Happy Hour do Pão Rústico',
        dateLabel: 'Quintas e Sextas',
        timeLabel: '17:30 às 19:30',
        locationInStore: 'Balcão principal e mesinhas da calçada',
        description: 'Pães artesanais quentinhos saindo direto do forno para encerrar o expediente.',
      },
    ],
    gallery: [
      {
        id: 'pad-g1',
        url: '/src/assets/images/padaria_interior_1797470223669.jpg',
        caption: 'Balcão de mármore com cestos de pão de queijo e atendimento da Dona Maria',
        label: 'Balcão',
      },
      {
        id: 'pad-g2',
        url: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
        caption: 'Mesa comunitária dos sábados com café coado e bolo de fubá',
        label: 'Eventos',
      },
      {
        id: 'pad-g3',
        url: '/src/assets/images/padaria_fachada_1797470223002.jpg',
        caption: 'Vitrine de madeira e mesinhas na calçada da Praça Governador Valadares',
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/padaria_interior_1797470223669.jpg',
      caption: 'Navegue pelo balcão da Padaria & Café da Praça arrastando para os lados',
      initialHeading: 165,
      hotspots: [
        {
          id: 'pa-h1',
          label: 'Cestos de Pão de Queijo',
          description: 'Fornadas repostas a cada hora com queijo da Canastra.',
          angleDeg: 110,
        },
        {
          id: 'pa-h2',
          label: 'Máquina de Café & Quadro do Dia',
          description: 'Cafés coados na hora, espressos e cardápio atualizado no quadro negro.',
          angleDeg: 210,
        },
        {
          id: 'pa-h3',
          label: 'Janela para a Praça',
          description: 'Vista direta para as mesinhas externas na Praça Governador Valadares.',
          angleDeg: 40,
        },
      ],
    },
    address: 'Praça Governador Valadares, 42 — Centro, Astolfo Dutra — MG',
    reference: 'Esquina com a Rua Catarina de Lucca',
    hoursText: 'Todos os dias · 05:30 às 23:00',
    schedule: {
      openMinutes: 5 * 60 + 30,
      closeMinutes: 23 * 60,
    },
    serviceInfo: 'Balcão para café na hora, encomendas pelo WhatsApp e retirada sem fila.',
    whatsappNumber: '5532998457710',
    whatsappDisplay: '(32) 99845-7710',
    sellerName: 'Dona Maria',
  },
  {
    id: 'mercado-aparecida',
    city_slug: 'astolfo-dutra-mg',
    name: 'Supermercado Nossa Senhora Aparecida',
    category: 'Mercado',
    plan: 'destaque',
    planTier: 'destaque',
    brandColor: '#10B981',
    campaignTag: 'QUEIMA DE ESTOQUE',
    campaignType: 'QUEIMA DE ESTOQUE',
    campaignLabel: 'Queima de Estoque',
    deliveryMode: 'local',
    pin_estilo: 'moderno',
    pin_fonte: 'sans',
    lat: -21.31458,
    lng: -42.862235,
    facadePhoto: '/src/assets/images/mercado_fachada_1797470222776.jpg',
    facadeCaption: 'Bancada de hortifruti fresco na calçada da Rua Catarina de Lucca',
    interiorPhoto: '/src/assets/images/mercado_interior_1797470224715.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Queijo Minas Artesanal + Café Torrado 500g',
      description:
        'Queijo curado da região de Minas acompanhado de café arábica moído na semana e frutas frescas selecionadas.',
      price: 'R$ 49,90',
      originalPrice: 'R$ 62,00',
      unit: 'Kit mercearia · Estoque do dia',
    },
    promotions: [
      {
        id: 'mer-p1',
        tag: 'Oferta do Dia',
        title: 'Queijo Minas Artesanal + Café Torrado 500g',
        description: 'Dupla mineira selecionada direto dos produtores da região.',
        price: 'R$ 49,90',
        originalPrice: 'R$ 62,00',
        validity: 'Válido hoje até o fechamento',
      },
      {
        id: 'mer-p2',
        tag: 'Hortifruti do Dia',
        title: 'Laranja Pêra + Banana Prata (combo 2kg)',
        description: 'Colheita fresca da manhã direto nas caixas de madeira da entrada.',
        price: 'R$ 13,50',
        originalPrice: 'R$ 17,90',
        validity: 'Oferta diária de hortifruti',
      },
      {
        id: 'mer-p3',
        tag: 'Empório Mineiro',
        title: 'Mel Silvestre Puro 500g em Pote de Vidro',
        description: 'Produção local da Zona da Mata mineira, sem aditivos.',
        price: 'R$ 25,00',
        validity: 'Lote da safra atual',
      },
    ],
    showcaseItems: [
      {
        id: 'mer-i1',
        categoryLabel: 'Laticínios',
        name: 'Queijo Canastra Curado (peça ~900g)',
        description: 'Maturação equilibrada, ideal para café ou tábuas.',
        price: 'R$ 58,90',
        availability: 'Disponível na prateleira',
      },
      {
        id: 'mer-i2',
        categoryLabel: 'Hortifruti',
        name: 'Tomate Italiano Selecionado (kg)',
        description: 'Maduros e firmes, colheita da região.',
        price: 'R$ 8,50',
        availability: 'Fresco hoje',
      },
      {
        id: 'mer-i3',
        categoryLabel: 'Mercearia',
        name: 'Café Arábica da Serra 500g',
        description: 'Grãos selecionados com moagem fina para coador.',
        price: 'R$ 22,00',
        availability: 'Em estoque',
      },
      {
        id: 'mer-i4',
        categoryLabel: 'Doces Artesanais',
        name: 'Doce de Leite Mineiro em Pote 400g',
        description: 'Textura cremosa tradicional cozida no tacho.',
        price: 'R$ 19,90',
        availability: 'Disponível na loja',
      },
    ],
    events: [
      {
        id: 'mer-e1',
        title: 'Feirinha de Produtos da Roça & Degustação de Queijos',
        dateLabel: 'Sextas e Sábados',
        timeLabel: '08:00 às 12:30',
        locationInStore: 'Bancada de Queijos & Mel no salão central',
        description: 'Degustação de queijos curados, mel silvestre e café passado na hora para os clientes.',
      },
      {
        id: 'mer-e2',
        title: 'Quarta Verde do Hortifruti Direto do Produtor',
        dateLabel: 'Todas as Quartas',
        timeLabel: '07:30 às 19:00',
        locationInStore: 'Entrada principal e corredor de frutas',
        description: 'Reposição especial de legumes, verduras e frutas da estação com preço de feira.',
      },
    ],
    gallery: [
      {
        id: 'mer-g1',
        url: '/src/assets/images/mercado_interior_1797470224715.jpg',
        caption: 'Prateleiras de queijos curados, cafés e caixotes de hortifruti',
        label: 'Empório',
      },
      {
        id: 'mer-g2',
        url: '/src/assets/images/mercado_queijos_cafe_1797470993722.jpg',
        caption: 'Tábua de queijo mineiro, mel silvestre e grãos de café da degustação',
        label: 'Degustação',
      },
      {
        id: 'mer-g3',
        url: '/src/assets/images/mercado_fachada_1797470222776.jpg',
        caption: 'Entrada aberta na Rua Catarina de Lucca com frutas na calçada',
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/mercado_interior_1797470224715.jpg',
      caption: 'Explore o corredor de queijos e hortifruti em 360°',
      initialHeading: 170,
      hotspots: [
        {
          id: 'me-h1',
          label: 'Estante de Queijos Artesanais',
          description: 'Peças da Canastra e do Serro armazenadas em madeira natural.',
          angleDeg: 185,
        },
        {
          id: 'me-h2',
          label: 'Hortifruti Fresco',
          description: 'Caixotes de frutas e verduras colhidas na região.',
          angleDeg: 115,
        },
        {
          id: 'me-h3',
          label: 'Caixa & Atendimento',
          description: 'Separação rápida de listas enviadas pelo WhatsApp.',
          angleDeg: 255,
        },
      ],
    },
    address: 'Rua Catarina de Lucca, 215 — Centro, Astolfo Dutra — MG',
    reference: 'A 80m da Igreja Matriz',
    hoursText: 'Seg a Sáb · 07:30 às 20:00',
    schedule: {
      openMinutes: 7 * 60 + 30,
      closeMinutes: 20 * 60,
    },
    serviceInfo: 'Hortifruti fresco todo dia, separação de lista pelo WhatsApp e entrega local.',
    whatsappNumber: '5532999318820',
    whatsappDisplay: '(32) 99931-8820',
    sellerName: 'Vendedor Ricardo',
  },
  {
    id: 'casarao-do-estilo',
    city_slug: 'astolfo-dutra-mg',
    name: 'O Casarão do Estilo',
    category: 'Moda',
    plan: 'destaque',
    planTier: 'destaque',
    brandColor: '#F43F5E',
    campaignTag: 'COLEÇÃO NOVA',
    campaignType: 'COLEÇÃO NOVA',
    campaignLabel: 'Coleção Nova',
    deliveryMode: 'local',
    pin_estilo: 'editorial',
    pin_fonte: 'display',
    pin_cor_fundo: '#18181B',
    pin_cor_borda: '#F43F5E',
    pin_cor_texto: '#FFF1F2',
    lat: -21.31195,
    lng: -42.86232,
    facadePhoto: '/src/assets/images/moda_fachada_1797470223777.jpg',
    facadeCaption: 'Vitrine ampla com peças de linho na Rua Antônio Carlos, Centro',
    interiorPhoto: '/src/assets/images/moda_interior_360_1797470991922.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Camisa de Linho Leve + Bermudas Alfaiataria',
      description:
        'Conjunto em algodão e linho respirável nas cores areia e azul celeste, disponível dos tamanhos P ao GG.',
      price: 'R$ 139,00',
      originalPrice: 'R$ 178,00',
      unit: 'Peças selecionadas na vitrine',
    },
    promotions: [
      {
        id: 'mod-p1',
        tag: 'Oferta do Dia',
        title: 'Conjunto Camisa Linho + Bermuda Alfaiataria',
        description: 'Tecido natural leve, caimento confortável e acabamento refinado.',
        price: 'R$ 139,00',
        originalPrice: 'R$ 178,00',
        validity: 'Condição especial de hoje na loja',
      },
      {
        id: 'mod-p2',
        tag: 'Vitrine da Semana',
        title: 'Vestido Midi em Linho Rústico Areia',
        description: 'Modelagem evasê com bolsos laterais e alças ajustáveis.',
        price: 'R$ 159,00',
        originalPrice: 'R$ 199,00',
        validity: 'Tamanhos P, M e G disponíveis',
      },
      {
        id: 'mod-p3',
        tag: 'Últimas Peças',
        title: 'Bata Feminina Algodão Off-White',
        description: 'Peça versátil para o dia a dia, toque macio e respirável.',
        price: 'R$ 89,00',
        originalPrice: 'R$ 115,00',
        validity: 'Até encerrar a grade atual',
      },
    ],
    showcaseItems: [
      {
        id: 'mod-i1',
        categoryLabel: 'Masculino',
        name: 'Camisa Manga Curta Linho Azul Celeste',
        description: 'Corte reto confortável em mistura de linho e algodão.',
        price: 'R$ 94,00',
        availability: 'P, M, G e GG na arara',
      },
      {
        id: 'mod-i2',
        categoryLabel: 'Feminino',
        name: 'Conjunto Camisa & Short Terracota',
        description: 'Tecido natural leve ideal para os dias quentes de verão.',
        price: 'R$ 168,00',
        availability: 'Disponível para prova',
      },
      {
        id: 'mod-i3',
        categoryLabel: 'Feminino',
        name: 'Vestido Longo Branco Algodão Cru',
        description: 'Forro leve em viscose e caimento fluido.',
        price: 'R$ 179,00',
        availability: 'Na vitrine principal',
      },
      {
        id: 'mod-i4',
        categoryLabel: 'Acessórios',
        name: 'Bolsa de Palha Trançada Artesanal',
        description: 'Acabamento com alça de couro sintético.',
        price: 'R$ 74,00',
        availability: 'Edição limitada na loja',
      },
    ],
    events: [
      {
        id: 'mod-e1',
        title: 'Lançamento Coleção Linho & Fibras Naturais',
        dateLabel: 'Sábado · Fim de Tarde',
        timeLabel: '10:00 às 14:00',
        locationInStore: 'Salão principal e provadores',
        description: 'Apresentação das novas peças da estação com café de boas-vindas e consultoria de estilo.',
      },
      {
        id: 'mod-e2',
        title: 'Atendimento Personalizado por WhatsApp com Fotos Reais',
        dateLabel: 'Segunda a Sábado',
        timeLabel: '09:00 às 18:30',
        locationInStore: 'Mesa central de atendimento',
        description: 'Peça medidas exatas e fotos das peças no cabide antes mesmo de passar na loja.',
      },
    ],
    gallery: [
      {
        id: 'mod-g1',
        url: '/src/assets/images/moda_interior_360_1797470991922.jpg',
        caption: 'Araras douradas com peças em linho e amplas janelas em arco',
        label: 'Salão',
      },
      {
        id: 'mod-g2',
        url: '/src/assets/images/moda_fachada_1797470223777.jpg',
        caption: 'Vitrine iluminada no casarão histórico da Rua Antônio Carlos',
        label: 'Fachada',
      },
      {
        id: 'mod-g3',
        url: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
        caption: 'Movimento noturno nas vitrines do Centro de Astolfo Dutra',
        label: 'Rua',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/moda_interior_360_1797470991922.jpg',
      caption: 'Explore o salão e as araras d’O Casarão do Estilo em visão panorâmica 360°',
      initialHeading: 175,
      hotspots: [
        {
          id: 'mo-h1',
          label: 'Arara Coleção Linho',
          description: 'Peças em linho areia, terracota e azul celeste organizadas por tamanho.',
          angleDeg: 75,
        },
        {
          id: 'mo-h2',
          label: 'Mesa de Acessórios & Dobras',
          description: 'Bolsas artesanais, chapéus e peças dobradas para combinação rápida.',
          angleDeg: 225,
        },
        {
          id: 'mo-h3',
          label: 'Espelho Corpo Inteiro & Luz Natural',
          description: 'Espaço de prova ao lado das janelas em arco com iluminação natural.',
          angleDeg: 295,
        },
      ],
    },
    address: 'Rua Antônio Carlos, 96 — Centro, Astolfo Dutra — MG',
    reference: 'Próximo ao Banco do Brasil',
    hoursText: 'Seg a Sex 09:00–18:30 · Sáb 09:00–13:00',
    schedule: {
      openMinutes: 9 * 60,
      closeMinutes: 18 * 60 + 30,
    },
    serviceInfo: 'Prova presencial na loja, consulta de numeração por foto no WhatsApp e troca fácil.',
    whatsappNumber: '5532998703344',
    whatsappDisplay: '(32) 99870-3344',
    sellerName: 'Consultora Juliana',
  },
  {
    id: 'emporio-rui-barbosa-cataguases',
    city_slug: 'cataguases-mg',
    name: 'Empório & Café Rui Barbosa',
    category: 'Padaria',
    pin_estilo: 'retro',
    pin_fonte: 'serif',
    // Rua Coronel Vieira, Centro de Cataguases — MG (ao lado da Praça Rui Barbosa)
    lat: -21.38916,
    lng: -42.69467,
    facadePhoto: '/src/assets/images/padaria_fachada_1797470223002.jpg',
    facadeCaption: 'Fachada na Rua Coronel Vieira, ao lado da Praça Rui Barbosa — Centro, Cataguases — MG',
    interiorPhoto: '/src/assets/images/padaria_interior_1797470223669.jpg',
    deal: {
      badge: 'Oferta do Dia',
      title: 'Combo Café Especial da Serra + Pão de Queijo Recheado',
      description:
        'Quitandas mineiras assadas no dia, bolos caseiros e café passado na hora no coração do Centro de Cataguases.',
      price: 'R$ 26,90',
      originalPrice: 'R$ 34,00',
      unit: 'Combo individual ou para dividir · Retirada na loja',
    },
    promotions: [
      {
        id: 'cat-p1',
        tag: 'Oferta do Dia',
        title: 'Combo Café Especial + 8 Pães de Queijo Artesanais',
        description: 'Fornada quentinha com café coado na hora no balcão da Rua Coronel Vieira.',
        price: 'R$ 26,90',
        originalPrice: 'R$ 34,00',
        validity: 'Válido hoje até o fechamento',
      },
      {
        id: 'cat-p2',
        tag: 'Tarde Mineira',
        title: 'Bolo de Milho Cremoso + Cappuccino da Casa',
        description: 'Receita caseira preparada diariamente com queijo minas curado.',
        price: 'R$ 14,50',
        originalPrice: 'R$ 18,00',
        validity: 'Das 14h às 19h',
      },
      {
        id: 'cat-p3',
        tag: 'Empório Regional',
        title: 'Queijo Minas Meia Cura + Doce de Leite 400g',
        description: 'Produtos artesanais da Zona da Mata mineira prontos para levar.',
        price: 'R$ 54,00',
        validity: 'Enquanto durar o lote',
      },
    ],
    showcaseItems: [
      {
        id: 'cat-i1',
        categoryLabel: 'Fornada Quente',
        name: 'Pão de Queijo Tradicional (6 unidades)',
        description: 'Casquinha crocante e interior macio com queijo da serra.',
        price: 'R$ 13,00',
        availability: 'Saindo toda hora',
      },
      {
        id: 'cat-i2',
        categoryLabel: 'Cafeteria',
        name: 'Café Arábica Torra Média (250g)',
        description: 'Moído na hora para coador de pano ou prensa.',
        price: 'R$ 25,00',
        availability: 'Disponível na prateleira',
      },
      {
        id: 'cat-i3',
        categoryLabel: 'Bolos & Quitandas',
        name: 'Broa de Fubá com Goiabada (bandeja)',
        description: 'Assada pela manhã sem conservantes.',
        price: 'R$ 19,50',
        availability: 'Pronta entrega',
      },
      {
        id: 'cat-i4',
        categoryLabel: 'Empório',
        name: 'Mel Silvestre da Região (300g)',
        description: 'Colheita artesanal local em pote de vidro.',
        price: 'R$ 21,00',
        availability: 'Em estoque',
      },
    ],
    events: [
      {
        id: 'cat-e1',
        title: 'Degustação de Cafés da Zona da Mata na Praça',
        dateLabel: 'Todos os Sábados',
        timeLabel: '08:30 às 11:30',
        locationInStore: 'Balcão da entrada · Rua Coronel Vieira',
        description: 'Prove novos lotes de café especial harmonizados com broa quente e queijo artesanal.',
      },
      {
        id: 'cat-e2',
        title: 'Fim de Tarde com Fornada Especial de Pães',
        dateLabel: 'Quintas e Sextas',
        timeLabel: '17:00 às 19:00',
        locationInStore: 'Salão interno',
        description: 'Pães rústicos e roscas doces saindo direto do forno.',
      },
    ],
    gallery: [
      {
        id: 'cat-g1',
        url: '/src/assets/images/padaria_interior_1797470223669.jpg',
        caption: 'Balcão de atendimento e vitrine de quitandas no Centro de Cataguases',
        label: 'Interior',
      },
      {
        id: 'cat-g2',
        url: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
        caption: 'Mesa de café coado e bolos caseiros nos sábados pela manhã',
        label: 'Eventos',
      },
      {
        id: 'cat-g3',
        url: '/src/assets/images/padaria_fachada_1797470223002.jpg',
        caption: 'Fachada na Rua Coronel Vieira, próxima à Praça Rui Barbosa',
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/padaria_interior_1797470223669.jpg',
      caption: 'Explore em 360° o espaço interno do Empório & Café Rui Barbosa em Cataguases',
      initialHeading: 165,
      hotspots: [
        {
          id: 'cat-h1',
          label: 'Balcão de Quitandas & Pão de Queijo',
          description: 'Fornadas quentes repostas ao longo do dia.',
          angleDeg: 110,
        },
        {
          id: 'cat-h2',
          label: 'Estação de Cafés Especiais',
          description: 'Cafés coados, espressos e empório de grãos da região.',
          angleDeg: 210,
        },
        {
          id: 'cat-h3',
          label: 'Saída para a Rua Coronel Vieira',
          description: 'A poucos passos da Praça Rui Barbosa no Centro de Cataguases.',
          angleDeg: 40,
        },
      ],
    },
    address: 'Rua Coronel Vieira, 128 — Centro, Cataguases — MG',
    reference: 'Ao lado da Praça Rui Barbosa (loja exemplo)',
    hoursText: 'Seg a Sáb · 06:30 às 20:30',
    schedule: {
      openMinutes: 6 * 60 + 30,
      closeMinutes: 20 * 60 + 30,
    },
    serviceInfo: 'Atendimento presencial no balcão, encomendas e reservas diretas pelo WhatsApp.',
    whatsappNumber: '5532999001122',
    whatsappDisplay: '(32) 99900-1122',
    sellerName: 'Atendente Marcos',
  },
  {
    id: 'oliveira-gardens',
    city_slug: 'astolfo-dutra-mg',
    name: 'Oliveira Gardens',
    category: 'Jardinagem',
    plan: 'destaque',
    planTier: 'destaque',
    brandColor: '#22C55E',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'neon',
    pin_fonte: 'sans',
    pin_cor_fundo: '#071A12',
    pin_cor_borda: '#22C55E',
    pin_cor_texto: '#ECFDF5',
    pin_cor_brilho: 'rgba(34, 197, 94, 0.4)',
    // Astolfo Dutra, MG
    lat: -21.313684,
    lng: -42.865211,
    logoUrl: '/src/assets/images/oliveira_gardens/6_photo_123.jpg',
    facadePhoto: '/src/assets/images/oliveira_gardens/6_photo_106.jpg',
    facadeCaption: 'Oliveira Gardens · Astolfo Dutra, MG',
    interiorPhoto: '/src/assets/images/oliveira_gardens/6_photo_134.jpg',
    deal: {
      badge: 'Plantas Raras',
      title: 'Monstera Borsigiana Albo Variegata, Aurea & Thai Constellation',
      description:
        'Cultivo e coleção de plantas raras, variegatas e aráceas exclusivas em Astolfo Dutra.',
      price: 'Sob consulta',
      unit: 'Astolfo Dutra, MG',
    },
    promotions: [
      {
        id: 'og-p1',
        tag: 'Destaque da Coleção',
        title: 'Monstera Borsigiana Albo Variegata',
        description:
          'Manchas brancas intensas que tornam cada folha uma peça única, cultivada e acompanhada individualmente.',
        price: 'Sob consulta',
        validity: 'Consultar mudas disponíveis pelo Instagram',
      },
      {
        id: 'og-p2',
        tag: 'Variegata Especial',
        title: 'Monstera Borsigiana Aurea & Thai Constellation',
        description:
          'Nuances em amarelo-ouro e verde-limão ou pontinhos claros que lembram um céu estrelado.',
        price: 'Sob consulta',
        validity: 'Disponibilidade conforme crescimento das mudas',
      },
      {
        id: 'og-p3',
        tag: 'Aráceas Raras',
        title: 'Monstera Adansonii, Philodendron & Anthurium',
        description:
          'Variedades especiais da família das aráceas, Epipremnum, Jiboias e Syngonium para colecionadores.',
        price: 'Sob consulta',
        validity: 'Veja exemplares na galeria ou chame no direct',
      },
    ],
    showcaseItems: [
      {
        id: 'og-i1',
        categoryLabel: 'Monsteras Variegatas',
        name: 'Monstera Borsigiana Albo Variegata',
        description: 'Variegação branca de alto contraste em cultivo acompanhado folha a folha.',
        price: 'Sob consulta',
        availability: 'Exemplares em cultivo',
      },
      {
        id: 'og-i2',
        categoryLabel: 'Monsteras Raras',
        name: 'Monstera Borsigiana Aurea & Thai Constellation',
        description: 'Variedades cobiçadas por colecionadores com coloração exclusiva.',
        price: 'Sob consulta',
        availability: 'Consultar disponibilidade',
      },
      {
        id: 'og-i3',
        categoryLabel: 'Aráceas & Folhagens',
        name: 'Monstera Adansonii, Epipremnum & Jiboias',
        description: 'Folhagens leves, recortadas e pendentes selecionadas para ambientes internos.',
        price: 'Sob consulta',
        availability: 'Mudas disponíveis',
      },
      {
        id: 'og-i4',
        categoryLabel: 'Coleção Botânica',
        name: 'Philodendron, Anthurium & Syngonium',
        description: 'Espécies especiais e incomuns da família das aráceas separadas com cuidado.',
        price: 'Sob consulta',
        availability: 'Ver exemplares no @oliveiragardens',
      },
    ],
    events: [
      {
        id: 'og-e1',
        title: 'Separação de Mudas Raras & Orientação de Cultivo',
        dateLabel: 'Segunda a Sexta',
        timeLabel: '08:00 às 22:00',
        locationInStore: 'Rua Emiliano Lavorato · Astolfo Dutra — MG',
        description:
          'Acompanhamento próximo do desenvolvimento de cada muda e dicas para quem busca um exemplar especial para casa.',
      },
      {
        id: 'og-e2',
        title: 'Atualizações da Coleção no Instagram @oliveiragardens',
        dateLabel: 'Durante a semana',
        timeLabel: 'Atendimento online',
        locationInStore: 'Instagram @oliveiragardens',
        description:
          'Veja novas folhas, exemplares variegados disponíveis e tire dúvidas diretamente pelo perfil oficial.',
      },
    ],
    gallery: [
      {
        id: 'og-g1',
        url: '/src/assets/images/oliveira_gardens/6_photo_134.jpg',
        caption: 'Folha de Monstera Borsigiana Albo Variegata em cultivo na Oliveira Gardens',
        label: 'Albo Variegata',
      },
      {
        id: 'og-g2',
        url: '/src/assets/images/oliveira_gardens/6_photo_133.jpg',
        caption: 'Muda envasada de Monstera Variegata separada para colecionadores',
        label: 'Muda em Vaso',
      },
      {
        id: 'og-g3',
        url: '/src/assets/images/oliveira_gardens/6_photo_106.jpg',
        caption: 'Exemplar half-moon variegado cultivado em Astolfo Dutra',
        label: 'Coleção',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/oliveira_gardens/6_photo_134.jpg',
      caption: 'Explore em 360° os exemplares de plantas raras e variegatas da Oliveira Gardens',
      initialHeading: 170,
      hotspots: [
        {
          id: 'og-h1',
          label: 'Monstera Borsigiana Albo Variegata',
          description: 'Manchas brancas intensas que tornam cada folha única.',
          angleDeg: 150,
        },
        {
          id: 'og-h2',
          label: 'Thai Constellation & Aurea',
          description: 'Variedades especiais com tons dourados e pontilhados claros.',
          angleDeg: 230,
        },
        {
          id: 'og-h3',
          label: 'Aráceas Selecionadas',
          description: 'Philodendron, Anthurium, Syngonium, Epipremnum e Jiboias.',
          angleDeg: 85,
        },
      ],
    },
    address: 'Astolfo Dutra, MG',
    reference: 'Jardinagem e Paisagismo · Instagram @oliveiragardens',
    hoursText: 'Seg a Sex, 08:00 às 22:00',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 22 * 60,
      daysOpen: [1, 2, 3, 4, 5],
    },
    serviceInfo:
      'Mudas selecionadas e cultivo especializado de plantas raras e variegadas para colecionadores e apaixonados por jardinagem: Monstera Borsigiana Albo Variegata, Aurea, Thai Constellation, Adansonii, Philodendrons, Anthurium, Syngonium e jiboias especiais. Chame no Instagram para conferir a disponibilidade.',
    whatsappNumber: '',
    whatsappDisplay: '@oliveiragardens',
    instagram: 'https://www.instagram.com/oliveiragardens',
    instagramUrl: 'https://www.instagram.com/oliveiragardens',
    externalContactUrl: 'https://www.instagram.com/oliveiragardens',
    externalContactLabel: 'Fale com o Vendedor no Instagram (@oliveiragardens)',
    sellerName: 'Oliveira Gardens',
  },
  {
    id: 'pet-shop-e-o-bicho',
    city_slug: 'astolfo-dutra-mg',
    name: 'Pet Shop é o Bicho',
    category: 'Pet Shop',
    plan: 'master',
    planTier: 'master',
    brandColor: '#F97316',
    campaignTag: 'PROMOÇÃO',
    campaignType: 'ANÚNCIO MASTER',
    campaignLabel: 'Master',
    deliveryMode: 'local',
    socialFeed: [
      {
        id: 'peb-sf-1',
        imageUrl: '/src/assets/images/pet_shop_fachada_1797557845529.jpg',
        caption: 'Banho e tosa com hora marcada no Centro de Astolfo Dutra.',
        priceLabel: 'Agende no Zap',
      },
      {
        id: 'peb-sf-2',
        imageUrl: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
        caption: 'Rações premium para cães e gatos com entrega rápida.',
        priceLabel: 'Entrega local',
      },
      {
        id: 'peb-sf-3',
        imageUrl: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
        caption: 'Linha completa de acessórios, brinquedos e higiene pet.',
        priceLabel: 'A partir de R$ 24,90',
      },
    ],
    pin_estilo: 'neon',
    pin_fonte: 'display',
    pin_cor_fundo: '#111827',
    pin_cor_borda: '#F97316',
    pin_cor_texto: '#FFFFFF',
    pin_cor_brilho: 'rgba(249, 115, 22, 0.42)',
    // Rua José de Matos, 253 - Centro
    lat: -21.309254,
    lng: -42.860034,
    facadePhoto: '/src/assets/images/pet_shop_fachada_1797557845529.jpg',
    facadeCaption: 'Pet Shop é o Bicho na Rua José de Matos, 253 - Centro — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
    audioWelcome: {
      title: 'Ouça a apresentação da Pet Shop é o Bicho',
      scriptText:
        'Bem-vindo à Pet Shop é o Bicho, na Rua José de Matos, 253, no Centro de Astolfo Dutra. Temos banho e tosa com hora marcada, rações das melhores marcas e entrega rápida na cidade pelo WhatsApp.',
    },
    deal: {
      badge: 'Destaque Pet',
      title: 'Banho & Tosa Completo + Hidratação com Entrega na Cidade',
      description:
        'Rações, banho e tosa, medicamentos veterinários e entrega na cidade para cães e gatos.',
      price: 'Consulte agenda',
      unit: 'Rua José de Matos, 253 - Centro · Atendimento e entrega pelo WhatsApp',
    },
    promotions: [
      {
        id: 'peb-p1',
        tag: 'Mais Pedido',
        title: 'Pacote Banho & Tosa Higiênica (Cães Pequeno/Médio Porte)',
        description:
          'Banho morno, escovação, limpeza de ouvidos, corte de unhas e perfume suave com equipe especializada.',
        price: 'Agende no Zap',
        validity: 'Seg a Sáb · Atendimento com horário marcado',
      },
      {
        id: 'peb-p2',
        tag: 'Entrega Grátis Centro',
        title: 'Rações Premium & Super Premium (Pacotes Fechados e a Granel)',
        description:
          'Peça a ração favorita do seu cão ou gato pelo WhatsApp e receba em casa no mesmo dia.',
        price: 'Sob consulta',
        validity: 'Entrega rápida em Astolfo Dutra',
      },
      {
        id: 'peb-p3',
        tag: 'Cuidado & Bem-Estar',
        title: 'Kit Antipulgas, Vermífugos e Acessórios de Passeio',
        description:
          'Coleiras, guias peitorais, comedouros, brinquedos e proteção mensal para o seu pet.',
        price: 'A partir de R$ 24,90',
        validity: 'Disponível na loja da Rua José de Matos, 253',
      },
    ],
    showcaseItems: [
      {
        id: 'peb-i1',
        categoryLabel: 'Estética Animal',
        name: 'Banho, Tosa na Máquina e Tesoura',
        description:
          'Ambiente climatizado, secagem cuidadosa e produtos hipoalergênicos para cães e gatos.',
        price: 'Agendamento',
        availability: 'Seg a Sáb · WhatsApp',
      },
      {
        id: 'peb-i2',
        categoryLabel: 'Alimentação',
        name: 'Rações para Cães, Gatos e Aves',
        description:
          'Sacos fechados e opções fracionadas para filhotes, adultos e pets com necessidades especiais.',
        price: 'Várias marcas',
        availability: 'Entrega na cidade',
      },
      {
        id: 'peb-i3',
        categoryLabel: 'Acessórios',
        name: 'Caminhas, Casinhas, Guias e Brinquedos',
        description:
          'Peitorais confortáveis, mordedores resistentes, caixas de transporte e tapetes higiênicos.',
        price: 'Consulte cores',
        availability: 'Retirada e delivery',
      },
      {
        id: 'peb-i4',
        categoryLabel: 'Farmácia Pet',
        name: 'Antipulgas, Shampoos e Suplementos',
        description:
          'Linha de higiene, prevenção contra parasitas e suplementos recomendados para a saúde do pet.',
        price: 'Pronta entrega',
        availability: 'Rua José de Matos, 253',
      },
    ],
    events: [
      {
        id: 'peb-e1',
        title: 'Sábado do Banho & Tosa com Hora Marcada',
        dateLabel: 'Todos os Sábados',
        timeLabel: '08:00 às 13:00',
        locationInStore: 'Espaço Estética Pet · Rua José de Matos, 253',
        description:
          'Reserve o horário do seu pet com antecedência pelo WhatsApp (32) 99935-8006 e evite espera.',
      },
      {
        id: 'peb-e2',
        title: 'Rota Diária de Entregas de Rações no Centro e Bairros',
        dateLabel: 'Segunda a Sábado',
        timeLabel: 'Manhã e Tarde',
        locationInStore: 'Delivery em Astolfo Dutra',
        description:
          'Envie o pedido pelo WhatsApp e receba rações, areias sanitárias e acessórios no endereço.',
      },
    ],
    gallery: [
      {
        id: 'peb-g1',
        url: '/src/assets/images/pet_shop_fachada_1797557845529.jpg',
        label: 'Fachada na Rua',
        caption: 'Pet Shop é o Bicho na Rua José de Matos, 253 — Centro de Astolfo Dutra',
      },
      {
        id: 'peb-g2',
        url: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
        label: 'Loja e Banho & Tosa',
        caption: 'Corredor de rações, brinquedos e área envidraçada de banho e tosa',
      },
      {
        id: 'peb-g3',
        url: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
        label: 'Rações e Acessórios',
        caption: 'Variedade em nutrição animal, petiscos e acessórios para seu pet',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/pet_shop_interior_1797557847337.jpg',
      caption: 'Interior do Pet Shop é o Bicho: rações, acessórios e centro de banho e tosa',
      initialHeading: 20,
      hotspots: [
        {
          id: 'peb-h1',
          label: 'Rações Premium',
          description: 'Prateleiras organizadas para cães, gatos e filhotes.',
          angleDeg: -35,
        },
        {
          id: 'peb-h2',
          label: 'Brinquedos & Guias',
          description: 'Acessórios de passeio, caminhas e petiscos.',
          angleDeg: 10,
        },
        {
          id: 'peb-h3',
          label: 'Área de Banho e Tosa',
          description: 'Espaço envidraçado dedicado ao cuidado do seu pet.',
          angleDeg: 75,
        },
      ],
    },
    address: 'Rua José de Matos, 253 - Centro',
    reference: 'Rua José de Matos, 253 · Centro',
    hoursText: 'Seg a Sex, 08:00 às 18:00 | Sáb, 08:00 às 12:00',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 18 * 60,
      daysOpen: [1, 2, 3, 4, 5, 6],
      byDay: {
        1: { openMinutes: 8 * 60, closeMinutes: 18 * 60 },
        2: { openMinutes: 8 * 60, closeMinutes: 18 * 60 },
        3: { openMinutes: 8 * 60, closeMinutes: 18 * 60 },
        4: { openMinutes: 8 * 60, closeMinutes: 18 * 60 },
        5: { openMinutes: 8 * 60, closeMinutes: 18 * 60 },
        6: { openMinutes: 8 * 60, closeMinutes: 12 * 60 },
      },
    },
    serviceInfo:
      'Tudo para o bem-estar do seu melhor amigo: banho e tosa com corte de unhas e higienização completa, rações secas e úmidas das melhores marcas, petiscos, antipulgas, vermífugos, camas, brinquedos e acessórios. Agende horário ou peça entrega pelo WhatsApp.',
    whatsapp: '5532999358006',
    whatsappNumber: '5532999358006',
    whatsappDisplay: '(32) 99935-8006',
    instagram: 'https://www.instagram.com/petshopeobicho',
    instagramUrl: 'https://www.instagram.com/petshopeobicho',
    externalContactUrl: 'https://wa.me/5532999358006',
    externalContactLabel: 'Fale com o Vendedor no WhatsApp',
    sellerName: 'Equipe Pet Shop é o Bicho',
  },
  {
    id: 'drogaria-portuense',
    city_slug: 'astolfo-dutra-mg',
    name: 'Drogaria Portuense',
    category: 'Farmácia',
    plan: 'basico',
    brandColor: '#3B82F6',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'moderno',
    pin_fonte: 'sans',
    pin_cor_fundo: '#0F254A',
    pin_cor_borda: '#DC2626',
    pin_cor_texto: '#FFFFFF',
    pin_cor_brilho: 'rgba(220, 38, 38, 0.35)',
    // Rua Pedro Dutra, 21 - Centro
    lat: -21.31383,
    lng: -42.862754,
    facadePhoto: '/src/assets/images/farmacia_fachada_1797470221979.jpg',
    facadeCaption: 'Drogaria Portuense na Rua Pedro Dutra, 21 - Centro — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
    deal: {
      badge: 'Atendimento no Centro',
      title: 'Medicamentos, Genéricos e Cuidados Diários na Rua Pedro Dutra',
      description:
        'Drogaria tradicional no Centro com Farmácia Popular, perfumaria e entrega rápida pelo WhatsApp.',
      price: 'Sob consulta',
      unit: 'Rua Pedro Dutra, 21 - Centro',
    },
    promotions: [
      {
        id: 'dp-p1',
        tag: 'Balcão Central',
        title: 'Linha Completa de Medicamentos de Referência e Genéricos',
        description: 'Consulte disponibilidade e valores diretamente no balcão ou pelo telefone fixo.',
        price: 'Sob consulta',
        validity: 'Atendimento diário na loja',
      },
      {
        id: 'dp-p2',
        tag: 'Cuidados Diários',
        title: 'Higiene Pessoal, Vitaminas e Primeiros Socorros',
        description: 'Itens essenciais para o cuidado da família no Centro de Astolfo Dutra.',
        price: 'Na loja',
        validity: 'Rua Pedro Dutra, 21',
      },
      {
        id: 'dp-p3',
        tag: 'Orientação',
        title: 'Atenção Farmacêutica Presencial',
        description: 'Esclareça dúvidas sobre receitas e posologia diretamente com nossa equipe.',
        price: 'Presencial',
        validity: 'Segunda a Sábado',
      },
    ],
    showcaseItems: [
      {
        id: 'dp-i1',
        categoryLabel: 'Medicamentos',
        name: 'Genéricos, Similares e Referência',
        description: 'Estoque completo para prescrições médicas e uso contínuo.',
        price: 'Sob consulta',
        availability: 'Disponível no balcão',
      },
      {
        id: 'dp-i2',
        categoryLabel: 'Higiene & Perfumaria',
        name: 'Cuidados Pessoais & Dermocosméticos',
        description: 'Sabonetes, protetores solares e itens de higiene diária.',
        price: 'Sob consulta',
        availability: 'Pronta entrega na loja',
      },
    ],
    events: [
      {
        id: 'dp-e1',
        title: 'Atendimento Farmacêutico no Centro',
        dateLabel: 'Segunda a Sábado',
        timeLabel: 'Horário comercial',
        locationInStore: 'Rua Pedro Dutra, 21 — Centro',
        description: 'Atendimento presencial ágil e telefone fixo (32) 3451-1055.',
      },
    ],
    gallery: [
      {
        id: 'dp-g1',
        url: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
        caption: 'Balcão de atendimento e prateleiras da Drogaria Portuense',
        label: 'Interior',
      },
      {
        id: 'dp-g2',
        url: '/src/assets/images/farmacia_fachada_1797470221979.jpg',
        caption: 'Localização na Rua Pedro Dutra, 21 — Centro de Astolfo Dutra',
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
      caption: 'Visão interna ilustrativa do atendimento farmacêutico da Drogaria Portuense',
      initialHeading: 145,
      hotspots: [
        {
          id: 'dp-h1',
          label: 'Balcão de Receitas',
          description: 'Atendimento direto para conferência de receitas e medicamentos.',
          angleDeg: 210,
        },
      ],
    },
    address: 'Rua Pedro Dutra, 21 - Centro',
    reference: 'Centro · Próximo à Praça Governador Valadares',
    hoursText: 'Seg a Sex, 08:00 às 18:45 | Sáb, 08:00 às 12:45',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 18 * 60 + 45,
      daysOpen: [1, 2, 3, 4, 5, 6],
      byDay: {
        1: { openMinutes: 8 * 60, closeMinutes: 18 * 60 + 45 },
        2: { openMinutes: 8 * 60, closeMinutes: 18 * 60 + 45 },
        3: { openMinutes: 8 * 60, closeMinutes: 18 * 60 + 45 },
        4: { openMinutes: 8 * 60, closeMinutes: 18 * 60 + 45 },
        5: { openMinutes: 8 * 60, closeMinutes: 18 * 60 + 45 },
        6: { openMinutes: 8 * 60, closeMinutes: 12 * 60 + 45 },
      },
    },
    serviceInfo:
      'Tradição, confiança e atendimento próximo no Centro de Astolfo Dutra: linha completa de medicamentos de referência, genéricos e similares, credenciamento no Farmácia Popular, dermocosméticos e perfumaria. Agilize seu pedido direto pelo WhatsApp.',
    telefone: '(32) 3451-1055',
    whatsapp: '5532991411077',
    landlineDisplay: '(32) 3451-1055',
    whatsappNumber: '5532991411077',
    whatsappDisplay: '(32) 99141-1077',
    instagram: 'https://www.instagram.com/drogariaportuense',
    instagramUrl: 'https://www.instagram.com/drogariaportuense',
    sellerName: 'Equipe Drogaria Portuense',
  },
  {
    id: 'drogaria-ideal',
    city_slug: 'astolfo-dutra-mg',
    name: 'Drogaria Ideal',
    category: 'Farmácia',
    plan: 'basico',
    brandColor: '#22C55E',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'simples',
    pin_fonte: 'sans',
    pin_cor_fundo: '#ECFDF5',
    pin_cor_borda: '#DC2626',
    pin_cor_texto: '#14532D',
    // Rua Alencar Ribeiro, 17
    lat: -21.308674,
    lng: -42.861727,
    facadePhoto: '/src/assets/images/farma_center_fachada_1797471441521.jpg',
    facadeCaption: 'Drogaria Ideal na Rua Alencar Ribeiro, 17 — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/farma_center_interior_1797471440639.jpg',
    deal: {
      badge: 'Atendimento Local',
      title: 'Medicamentos, Perfumaria e Cuidados para a Família',
      description:
        'Medicamentos, perfumaria, disk entrega pelo WhatsApp e atendimento no Plantão de Farmácias.',
      price: 'Sob consulta',
      unit: 'Rua Alencar Ribeiro, 17 · Astolfo Dutra',
    },
    promotions: [
      {
        id: 'di-p1',
        tag: 'Oferta da Loja',
        title: 'Genéricos e Medicamentos de Uso Contínuo',
        description: 'Consulte preços e estoque diretamente na loja ou pelo telefone (32) 99815-6976.',
        price: 'Sob consulta',
        validity: 'R. Alençar Ribeiro, 17',
      },
      {
        id: 'di-p2',
        tag: 'Família',
        title: 'Cuidados Infantis, Fraldas e Higiene',
        description: 'Linha completa para bebês, adultos e idosos.',
        price: 'Na loja',
        validity: 'Atendimento presencial',
      },
    ],
    showcaseItems: [
      {
        id: 'di-i1',
        categoryLabel: 'Medicamentos',
        name: 'Medicamentos Éticos, Genéricos e Similares',
        description: 'Orientação cuidadosa na escolha e conferência da receita.',
        price: 'Sob consulta',
        availability: 'Disponível no balcão',
      },
      {
        id: 'di-i2',
        categoryLabel: 'Saúde & Higiene',
        name: 'Suplementos, Vitaminas e Higiene Diária',
        description: 'Seleção prática para o dia a dia em Astolfo Dutra.',
        price: 'Sob consulta',
        availability: 'Na prateleira',
      },
    ],
    events: [
      {
        id: 'di-e1',
        title: 'Atendimento na R. Alençar Ribeiro',
        dateLabel: 'Segunda a Sábado',
        timeLabel: '08:00 às 19:00',
        locationInStore: 'R. Alençar Ribeiro, 17 — Astolfo Dutra',
        description: 'Atendimento presencial e contato pelo telefone (32) 99815-6976.',
      },
    ],
    gallery: [
      {
        id: 'di-g1',
        url: '/src/assets/images/farma_center_interior_1797471440639.jpg',
        caption: 'Setores de medicamentos e cuidados pessoais da Drogaria Ideal',
        label: 'Interior',
      },
      {
        id: 'di-g2',
        url: '/src/assets/images/farma_center_fachada_1797471441521.jpg',
        caption: 'R. Alençar Ribeiro, 17 — Astolfo Dutra — MG',
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/farma_center_interior_1797471440639.jpg',
      caption: 'Visão interna ilustrativa da Drogaria Ideal em Astolfo Dutra',
      initialHeading: 170,
      hotspots: [
        {
          id: 'di-h1',
          label: 'Balcão Principal',
          description: 'Atendimento direto para medicamentos e dúvidas.',
          angleDeg: 200,
        },
      ],
    },
    address: 'Rua Alencar Ribeiro, 17',
    reference: 'Próximo à Praça Atílio Bonfante',
    hoursText: 'Seg a Sex, 08:00 às 18:00',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 18 * 60,
      daysOpen: [1, 2, 3, 4, 5],
    },
    serviceInfo:
      'Linha completa de medicamentos de referência, genéricos e similares, perfumaria, higiene pessoal e cuidados infantis com orientação farmacêutica ágil. Participa da escala oficial de Plantão de Farmácias de Astolfo Dutra. Peça sua entrega direto pelo WhatsApp.',
    telefone: '(32) 3451-1664',
    whatsapp: '5532998156976',
    landlineDisplay: '(32) 3451-1664',
    whatsappNumber: '5532998156976',
    whatsappDisplay: '(32) 99815-6976',
    sellerName: 'Equipe Drogaria Ideal',
  },
  {
    id: 'bar-e-espetaria-do-juninho',
    city_slug: 'astolfo-dutra-mg',
    name: 'Bar e Espetaria do Juninho',
    category: 'Bares e Restaurantes',
    plan: 'master',
    planTier: 'master',
    brandColor: '#D97706',
    campaignTag: 'HOJE NA BRASA',
    campaignType: 'ANÚNCIO MASTER',
    campaignLabel: 'Hoje na Brasa',
    deliveryMode: 'local',
    socialFeed: [
      {
        id: 'bj-sf-1',
        imageUrl: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
        caption: 'Espetinhos na brasa feitos na hora de quinta a domingo.',
        priceLabel: 'Qui a Dom',
      },
      {
        id: 'bj-sf-2',
        imageUrl: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
        caption: 'Cerveja gelada e ambiente familiar no bairro N. Sra. de Fátima.',
        priceLabel: 'Rua Marino Defilipo, 82',
      },
    ],
    pin_estilo: 'wood-emblem',
    pin_fonte: 'display',
    pin_cor_fundo: '#3A2213',
    pin_cor_borda: '#D97706',
    pin_cor_texto: '#FEF3C7',
    pin_cor_brilho: 'rgba(217, 119, 6, 0.36)',
    // Rua Marino Defilippo, 82 - Nossa Senhora de Fátima
    lat: -21.3137,
    lng: -42.864782,
    facadePhoto: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
    facadeCaption: 'Bar e Espetaria do Juninho — Rua Marino Defilippo, 82 - Nossa Senhora de Fátima',
    interiorPhoto: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
    audioWelcome: {
      title: 'Apresentação — Bar e Espetaria do Juninho',
      scriptText:
        'Bem-vindo ao Bar e Espetaria do Juninho, na Rua Marino Defilippo, 82, bairro Nossa Senhora de Fátima, em Astolfo Dutra. Espetinhos na brasa feitos na hora e cerveja gelada de quarta a domingo.',
      audioUrl: null,
      audioAutoplay: false,
    },
    deal: {
      badge: 'Bar e Espetaria',
      title: 'Espetinhos na brasa e cerveja gelada',
      description:
        'Espetinhos assados na brasa na hora e cerveja gelada em ambiente familiar no N. Sra. de Fátima.',
      price: 'Feito na brasa',
      unit: 'Rua Marino Defilippo, 82 - Nossa Senhora de Fátima',
    },
    promotions: [
      {
        id: 'bj-p1',
        tag: 'Na Brasa',
        title: 'Espetinhos variados assados na hora',
        description:
          'Espetinhos preparados e assados na brasa na hora em ambiente descontraído e familiar no bairro Nossa Senhora de Fátima.',
        price: 'Consulte no WhatsApp',
        validity: 'Qui e Dom 19h–23h · Sex e Sáb 19h–01h',
      },
      {
        id: 'bj-p2',
        tag: 'Bebidas Geladas',
        title: 'Cerveja gelada e atendimento acolhedor',
        description:
          'Ponto de encontro ideal em Astolfo Dutra para reunir amigos e aproveitar a noite com tranquilidade.',
        price: 'Na casa',
        validity: 'Rua Marino Defilipo, 82 · CEP 36780-000',
      },
    ],
    showcaseItems: [
      {
        id: 'bj-i1',
        categoryLabel: 'Churrasqueira',
        name: 'Espetinhos na brasa feitos na hora',
        description: 'Variedade de espetinhos preparados e assados na hora na Rua Marino Defilipo, 82.',
        price: 'Consulte opções',
        availability: 'Quinta a domingo',
      },
      {
        id: 'bj-i2',
        categoryLabel: 'Bebidas',
        name: 'Cerveja gelada e bebidas da noite',
        description: 'Bebidas sempre bem geladas para acompanhar os espetinhos na mesa.',
        price: 'Consulte no balcão',
        availability: 'Disponível no local',
      },
    ],
    events: [
      {
        id: 'bj-e1',
        title: 'Noites de Espetinhos na Brasa',
        dateLabel: 'Quinta a Domingo',
        timeLabel: 'Qui/Dom 19h–23h · Sex/Sáb 19h–01h',
        locationInStore: 'Rua Marino Defilipo, 82 — Nossa Senhora de Fátima',
        description:
          'Reúna os amigos e aproveite espetinhos na brasa e cerveja gelada em Astolfo Dutra.',
      },
    ],
    gallery: [
      {
        id: 'bj-g1',
        url: '/src/assets/images/banner_noite_centro_1797470993628.jpg',
        caption: 'Clima noturno em Astolfo Dutra próximo à Rua Marino Defilipo, 82',
        label: 'Noite Local',
      },
      {
        id: 'bj-g2',
        url: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
        caption: 'Ambiente acolhedor ilustrativo para reunir amigos no bairro Nossa Senhora de Fátima',
        label: 'Ambiente',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/padaria_evento_cafe_1797470993520.jpg',
      caption: 'Visão ilustrativa do espaço do Bar e Espetaria do Juninho (aguardando fotos oficiais)',
      initialHeading: 165,
      hotspots: [
        {
          id: 'bj-h1',
          label: 'Churrasqueira & Balcão',
          description: 'Espetinhos assados na brasa na hora e bebidas bem geladas.',
          angleDeg: 140,
        },
      ],
    },
    address: 'Rua Marino Defilippo, 82 - Nossa Senhora de Fátima',
    reference: 'Bairro Nossa Senhora de Fátima',
    hoursText: 'Qua a Dom, 19:00 às 00:00',
    schedule: {
      openMinutes: 19 * 60,
      closeMinutes: 24 * 60,
      daysOpen: [0, 3, 4, 5, 6],
    },
    serviceInfo:
      'Ponto de encontro para reunir os amigos e a família com espetinhos variados assados na brasa na hora, porções de boteco e bebidas sempre bem geladas. Fale pelo WhatsApp para conferir a programação da noite ou fazer seu pedido.',
    telefone: '(32) 99966-9341',
    whatsapp: '5532999669341',
    instagram: 'https://www.instagram.com/bareespetariajuninho',
    instagramUrl: 'https://www.instagram.com/bareespetariajuninho',
    landlineDisplay: '(32) 99966-9341',
    whatsappNumber: '5532999669341',
    whatsappDisplay: '(32) 99966-9341',
    sellerName: 'Juninho & Equipe',
  },
  {
    id: 'portoclin',
    city_slug: 'astolfo-dutra-mg',
    name: 'PORTOCLIM',
    category: 'Saúde',
    plan: 'basico',
    brandColor: '#06B6D4',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'moderno',
    pin_fonte: 'sans',
    pin_cor_fundo: '#0E3A47',
    pin_cor_borda: '#22D3EE',
    pin_cor_texto: '#ECFEFF',
    pin_cor_brilho: 'rgba(34, 211, 238, 0.35)',
    // Praça Gov. Valadares, 54 - Centro
    lat: -21.31348,
    lng: -42.86238,
    facadePhoto: '/src/assets/images/farmacia_fachada_1797470221979.jpg',
    facadeCaption: 'PORTOCLIM na Praça Gov. Valadares, 54 - Centro — Astolfo Dutra — MG',
    interiorPhoto: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
    deal: {
      badge: 'Clínica Médica',
      title: 'Consultas, Especialidades e Atendimento em Saúde no Centro',
      description:
        'Saúde, fisioterapia, reabilitação e aulas de natação infantil e adulto no Centro de Astolfo Dutra.',
      price: 'Agendamento',
      unit: 'Praça Gov. Valadares, 54 - Centro',
    },
    promotions: [
      {
        id: 'pc-p1',
        tag: 'Agendamento',
        title: 'Consultas Clínicas & Acompanhamento Médico',
        description: 'Agende seu horário diretamente na recepção ou pelo telefone (32) 99989-2639.',
        price: 'Com hora marcada',
        validity: 'Praça Gov. Valadares, 54',
      },
      {
        id: 'pc-p2',
        tag: 'Atendimento',
        title: 'Informações e Solicitações por E-mail',
        description: 'Envie dúvidas sobre especialidades e horários para amanda77freitas@hotmail.com.',
        price: 'Atendimento local',
        validity: 'Segunda a Sexta',
      },
    ],
    showcaseItems: [
      {
        id: 'pc-i1',
        categoryLabel: 'Consultas',
        name: 'Atendimento Médico & Avaliações Clínicas',
        description: 'Recepção localizada no coração do Centro de Astolfo Dutra.',
        price: 'Sob consulta',
        availability: 'Mediante agendamento',
      },
      {
        id: 'pc-i2',
        categoryLabel: 'Recepção',
        name: 'Agendamento Presencial, Telefone e E-mail',
        description: 'Contato direto pelo (32) 99989-2639 ou amanda77freitas@hotmail.com.',
        price: 'Horário comercial',
        availability: 'Praça Gov. Valadares, 54',
      },
    ],
    events: [
      {
        id: 'pc-e1',
        title: 'Horários de Atendimento na PORTOCLIN',
        dateLabel: 'Segunda a Sexta',
        timeLabel: '08:00 às 18:00',
        locationInStore: 'Praça Gov. Valadares, 54 — Centro',
        description: 'Atendimento por telefone (32) 99989-2639 e e-mail amanda77freitas@hotmail.com.',
      },
    ],
    gallery: [
      {
        id: 'pc-g1',
        url: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
        caption: 'Ambiente de atendimento e recepção ilustrativo da PORTOCLIN',
        label: 'Recepção',
      },
    ],
    panorama: {
      imageUrl: '/src/assets/images/farmacia_interior_360_1797470991692.jpg',
      caption: 'Visão ilustrativa do espaço de atendimento da PORTOCLIN no Centro',
      initialHeading: 150,
      hotspots: [
        {
          id: 'pc-h1',
          label: 'Recepção Central',
          description: 'Localizada na Praça Gov. Valadares, 54 — Centro.',
          angleDeg: 180,
        },
      ],
    },
    address: 'Praça Gov. Valadares, 54 - Centro',
    reference: 'Centro · Praça Governador Valadares, 54',
    hoursText: 'Seg a Sex · 08:00 às 18:00',
    schedule: {
      openMinutes: 8 * 60,
      closeMinutes: 18 * 60,
      daysOpen: [1, 2, 3, 4, 5],
    },
    serviceInfo:
      'Cuidado completo com a saúde e o bem-estar de toda a família: atendimento especializado em fisioterapia, reabilitação física, cuidados clínicos e aulas de natação para crianças e adultos em ambiente acolhedor. Fale direto com a nossa equipe pelo WhatsApp.',
    telefone: '32999892639',
    email: 'amanda77freitas@hotmail.com',
    whatsapp: '5532999892639',
    landlineDisplay: '(32) 99989-2639',
    whatsappNumber: '5532999892639',
    whatsappDisplay: '(32) 99989-2639',
    instagram: 'https://www.instagram.com/portoclin_astolfodutra',
    instagramUrl: 'https://www.instagram.com/portoclin_astolfodutra',
    sellerName: 'Recepção PORTOCLIM',
  },
  ...NON_REGISTERED_DUTY_PHARMACIES,
  ...DONA_EUZEBIA_STORE_ITEMS,
];

export function isStoreOpenNow(store: StoreItem, now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = weekdayMap[parts.find((p) => p.type === 'weekday')?.value ?? ''] ?? now.getDay();
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const currentMinutes = hour * 60 + minute;

  if (store.schedule.byDay) {
    const yesterday = (weekday + 6) % 7;
    const yesterdayRange = store.schedule.byDay[yesterday];
    if (
      yesterdayRange &&
      yesterdayRange.closeMinutes > 24 * 60 &&
      currentMinutes + 24 * 60 <= yesterdayRange.closeMinutes
    ) {
      return true;
    }

    const todayRange = store.schedule.byDay[weekday];
    if (!todayRange) return false;
    return (
      currentMinutes >= todayRange.openMinutes &&
      currentMinutes <= todayRange.closeMinutes
    );
  }

  if (store.schedule.daysOpen && !store.schedule.daysOpen.includes(weekday)) {
    return false;
  }

  return (
    currentMinutes >= store.schedule.openMinutes &&
    currentMinutes <= store.schedule.closeMinutes
  );
}

export function normalizeInstagramUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (/(^|\.)instagram\.com$/i.test(parsed.hostname)) {
        const cleanPath = parsed.pathname.replace(/\/+$/, '');
        if (!cleanPath || cleanPath === '/') return null;
        return `https://www.instagram.com${cleanPath}/`;
      }
      return null;
    } catch {
      return null;
    }
  }

  if (/^(www\.)?instagram\.com\//i.test(trimmed)) {
    const pathPart = trimmed.replace(/^(www\.)?instagram\.com\//i, '').replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '');
    if (!pathPart) return null;
    return `https://www.instagram.com/${pathPart}/`;
  }

  const handle = trimmed.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
  if (!handle || !/^[A-Za-z0-9._]+$/.test(handle)) return null;
  return `https://www.instagram.com/${handle}/`;
}

export function getStoreInstagramUrl(
  store: StoreItem,
  overrideRaw?: string | null
): string | null {
  if (overrideRaw !== undefined) {
    return normalizeInstagramUrl(overrideRaw);
  }
  return normalizeInstagramUrl(store.instagram ?? store.instagramUrl ?? null);
}

export function hasDirectWhatsApp(store: StoreItem): boolean {
  if (store.whatsapp === null) return false;
  const digits = (store.whatsapp ?? store.whatsappNumber ?? '').replace(/\D/g, '');
  return digits.length > 0;
}

export function buildPhoneHref(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits ? `tel:${digits}` : '';
}

export function buildWhatsAppLink(store: StoreItem, customSubject?: string): string {
  if (store.whatsapp === null) {
    return store.externalContactUrl ?? '';
  }
  const digits = (store.whatsapp ?? store.whatsappNumber ?? '').replace(/\D/g, '');
  if (!digits && store.externalContactUrl) {
    return store.externalContactUrl;
  }
  if (!digits) {
    return '';
  }
  const city = CITIES_BY_SLUG[store.city_slug];
  const cityName = city ? formatCityDisplay(city) : 'sua cidade';
  const subject =
    customSubject ??
    `a Oferta do Dia: ${store.deal.title} (${store.deal.price})`;
  const text = encodeURIComponent(
    `Olá, ${store.sellerName}! Vi a loja ${store.name} no mapa de ${cityName} e gostaria de saber mais sobre ${subject}.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}
