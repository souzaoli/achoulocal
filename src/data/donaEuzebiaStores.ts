import type {
  AdBanner,
  PinFontFamily,
  PinStyleVariant,
  StoreCategory,
  StoreItem,
} from './stores';

export interface DonaEuzebiaComercio {
  id: string;
  nome: string;
  categoria: StoreCategory;
  endereco: string;
  referencia?: string;
  lat: number;
  lng: number;
  whatsapp: string;
  whatsappExibicao?: string;
  instagram?: string | null;
  imagem: string;
  imagemInterna?: string;
  horarioTexto?: string;
  vendedor?: string;
  ofertaTitulo?: string;
  ofertaPreco?: string;
  pin_estilo?: PinStyleVariant;
  pin_cor_fundo?: string;
  pin_cor_borda?: string;
  pin_cor_texto?: string;
  pin_cor_brilho?: string;
  pin_fonte?: PinFontFamily;
}

export const DONA_EUZEBIA_SLUG = 'dona-euzebia-mg';

/**
 * Estrutura separada para cadastro dos comércios de Dona Euzébia — MG.
 * Basta adicionar novos itens neste array com nome, categoria, endereco, lat, lng, whatsapp e imagem.
 */
export const DONA_EUZEBIA_COMERCIOS: DonaEuzebiaComercio[] = [
  {
    id: 'de-mercado-central',
    nome: 'Mercearia & Hortifrúti Dona Euzébia',
    categoria: 'Mercado',
    endereco: 'Rua Amílcar Neves, Centro — Dona Euzébia — MG',
    referencia: 'Centro de Dona Euzébia',
    lat: -21.31829,
    lng: -42.81214,
    whatsapp: '5532999102030',
    whatsappExibicao: '(32) 99910-2030',
    imagem: '/src/assets/images/mercado_fachada_1797470222776.jpg',
    imagemInterna: '/src/assets/images/mercado_interior_1797470224715.jpg',
    horarioTexto: 'Seg a Sáb · 07:30 às 20:00',
    vendedor: 'Atendimento Local',
    ofertaTitulo: 'Hortifrúti Fresco + Itens Essenciais do Dia',
    ofertaPreco: 'Ofertas do dia',
  },
];

function formatWhatsAppDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw;
}

export function mapDonaEuzebiaToStoreItem(comercio: DonaEuzebiaComercio): StoreItem {
  const interior = comercio.imagemInterna ?? comercio.imagem;
  const whatsappClean = comercio.whatsapp.replace(/\D/g, '');
  const whatsappDisplay = comercio.whatsappExibicao ?? formatWhatsAppDisplay(whatsappClean);
  const sellerName = comercio.vendedor ?? `Equipe ${comercio.nome}`;
  const offerTitle = comercio.ofertaTitulo ?? `Atendimento e novidades em ${comercio.nome}`;
  const offerPrice = comercio.ofertaPreco ?? 'Consulte';

  return {
    id: comercio.id,
    city_slug: DONA_EUZEBIA_SLUG,
    name: comercio.nome,
    category: comercio.categoria,
    pin_estilo: comercio.pin_estilo,
    pin_cor_fundo: comercio.pin_cor_fundo,
    pin_cor_borda: comercio.pin_cor_borda,
    pin_cor_texto: comercio.pin_cor_texto,
    pin_cor_brilho: comercio.pin_cor_brilho,
    pin_fonte: comercio.pin_fonte,
    lat: comercio.lat,
    lng: comercio.lng,
    facadePhoto: comercio.imagem,
    facadeCaption: `${comercio.nome} · ${comercio.endereco}`,
    interiorPhoto: interior,
    audioWelcome: {
      title: `Apresentação de ${comercio.nome}`,
      scriptText: `Bem-vindo à ${comercio.nome}, em Dona Euzébia. Hoje destacamos ${offerTitle}. Clique em Fale com o Vendedor no WhatsApp para encomendar ou tirar dúvidas.`,
    },
    deal: {
      badge: 'Destaque Local',
      title: offerTitle,
      description: `Confira produtos disponíveis hoje na loja ${comercio.nome} e fale direto com o vendedor pelo WhatsApp.`,
      price: offerPrice,
      unit: comercio.endereco,
    },
    promotions: [
      {
        id: `${comercio.id}-p1`,
        tag: 'Oferta do Dia',
        title: offerTitle,
        description: `Condições especiais diretamente no balcão ou via WhatsApp em ${comercio.nome}.`,
        price: offerPrice,
        validity: 'Atendimento direto no WhatsApp',
      },
    ],
    showcaseItems: [
      {
        id: `${comercio.id}-i1`,
        categoryLabel: comercio.categoria,
        name: `Vitrine ${comercio.nome}`,
        description: 'Consulte disponibilidade, valores atualizados e reserva presencial com o vendedor.',
        price: 'Sob consulta',
        availability: 'Disponível na loja',
      },
    ],
    events: [
      {
        id: `${comercio.id}-e1`,
        title: `Atendimento presencial e encomendas — ${comercio.nome}`,
        dateLabel: 'Segunda a Sábado',
        timeLabel: comercio.horarioTexto ?? 'Horário comercial',
        locationInStore: comercio.endereco,
        description: 'Tire dúvidas sobre itens disponíveis e combine retirada rápida com o vendedor.',
      },
    ],
    gallery: [
      {
        id: `${comercio.id}-g1`,
        url: interior,
        caption: `Interior de ${comercio.nome}`,
        label: 'Interior',
      },
      {
        id: `${comercio.id}-g2`,
        url: comercio.imagem,
        caption: `Fachada de ${comercio.nome} — ${comercio.endereco}`,
        label: 'Fachada',
      },
    ],
    panorama: {
      imageUrl: interior,
      caption: `Explore o espaço de ${comercio.nome} em Dona Euzébia — MG`,
      initialHeading: 170,
      hotspots: [
        {
          id: `${comercio.id}-h1`,
          label: 'Balcão de Atendimento',
          description: 'Fale diretamente com o vendedor da loja sem intermediários.',
          angleDeg: 170,
        },
      ],
    },
    address: comercio.endereco,
    reference: comercio.referencia ?? 'Centro — Dona Euzébia — MG',
    hoursText: comercio.horarioTexto ?? 'Seg a Sáb · 08:00 às 19:00',
    schedule: {
      openMinutes: 7 * 60 + 30,
      closeMinutes: 20 * 60,
    },
    serviceInfo: `Atendimento presencial e contato direto pelo WhatsApp com ${sellerName}.`,
    whatsappNumber: whatsappClean,
    whatsappDisplay,
    instagram: comercio.instagram ?? null,
    sellerName,
  };
}

export const DONA_EUZEBIA_STORE_ITEMS: StoreItem[] =
  DONA_EUZEBIA_COMERCIOS.map(mapDonaEuzebiaToStoreItem);

export const DONA_EUZEBIA_BANNERS: AdBanner[] = DONA_EUZEBIA_COMERCIOS.slice(0, 1).map(
  (comercio) => ({
    id: `banner-${comercio.id}`,
    city_slug: DONA_EUZEBIA_SLUG,
    sponsorTag: `Patrocinado · ${comercio.nome}`,
    storeId: comercio.id,
    title: comercio.ofertaTitulo ?? comercio.nome,
    subtitle: `${comercio.endereco} · Fale direto no WhatsApp ${comercio.whatsappExibicao ?? formatWhatsAppDisplay(comercio.whatsapp)}.`,
    ctaLabel: 'Entrar na loja',
    imageUrl: comercio.imagemInterna ?? comercio.imagem,
    accentLabel: comercio.categoria,
  })
);
