import type { StoreItem } from './stores';

export type PharmacyDutyKey =
  | 'DutraFarma'
  | 'FarmaCenter'
  | 'Ideal'
  | 'FarmaPopular'
  | 'SantaCruz'
  | 'Portuense'
  | 'Vitoria'
  | 'FarmaBella';

export interface PharmacyDutyEntry {
  date: string; // YYYY-MM-DD (America/Sao_Paulo)
  key: PharmacyDutyKey;
  displayName: string;
  storeId: string;
  isRegistered: boolean;
}

/**
 * Farmácias assinantes/cadastradas na base ativa de Astolfo Dutra (MG).
 * Apenas estas exibem telefone, WhatsApp, Instagram e vitrine completa.
 */
export const ACTIVE_ASTOLFO_PHARMACY_IDS: readonly string[] = [
  'drogaria-ideal',
  'farma-center',
  'drogaria-portuense',
];

/**
 * IDs das drogarias da escala de plantão que NÃO são cadastradas/assinantes.
 * Aparecem no mapa e na faixa inferior de FARMÁCIAS apenas com nome, endereço
 * básico e selo PLANTÃO HOJE quando for a vez delas na escala.
 */
export const UNREGISTERED_DUTY_PHARMACY_IDS: ReadonlySet<string> = new Set([
  'plantao-dutra-farma',
  'plantao-farma-popular',
  'plantao-santa-cruz',
  'plantao-vitoria',
  'plantao-farma-bella',
]);

export const ALL_ASTOLFO_DUTY_PHARMACY_IDS: readonly string[] = [
  'drogaria-ideal',
  'farma-center',
  'drogaria-portuense',
  'plantao-dutra-farma',
  'plantao-farma-popular',
  'plantao-santa-cruz',
  'plantao-vitoria',
  'plantao-farma-bella',
];

interface DutyPharmacyMeta {
  displayName: string;
  storeId: string;
  isRegistered: boolean;
  address: string;
  lat: number;
  lng: number;
}

const PHARMACY_META: Record<PharmacyDutyKey, DutyPharmacyMeta> = {
  DutraFarma: {
    displayName: 'DutraFarma',
    storeId: 'plantao-dutra-farma',
    isRegistered: false,
    address: 'Rua José de Matos — Centro, Astolfo Dutra – MG',
    lat: -21.30955,
    lng: -42.85925,
  },
  FarmaCenter: {
    displayName: 'Farma Center Drogaria e Perfumaria',
    storeId: 'farma-center',
    isRegistered: true,
    address: 'Praça Gov. Valadares — Centro, Astolfo Dutra – MG',
    lat: -21.313721,
    lng: -42.862969,
  },
  Ideal: {
    displayName: 'Drogaria Ideal',
    storeId: 'drogaria-ideal',
    isRegistered: true,
    address: 'Astolfo Dutra – MG',
    lat: -21.308674,
    lng: -42.861727,
  },
  FarmaPopular: {
    displayName: 'FarmaPopular',
    storeId: 'plantao-farma-popular',
    isRegistered: false,
    address: 'Rua João Almada, 240 — Centro, Astolfo Dutra – MG',
    lat: -21.30905,
    lng: -42.86182,
  },
  SantaCruz: {
    displayName: 'Santa Cruz',
    storeId: 'plantao-santa-cruz',
    isRegistered: false,
    address: 'Rua Páscoa Benini, 75 — Cezira Lippi, Astolfo Dutra – MG',
    lat: -21.31528,
    lng: -42.86222,
  },
  Portuense: {
    displayName: 'Drogaria Portuense',
    storeId: 'drogaria-portuense',
    isRegistered: true,
    address: 'Rua Pedro Dutra, 21 — Centro, Astolfo Dutra – MG',
    lat: -21.318156,
    lng: -42.86384,
  },
  Vitoria: {
    displayName: 'Drogaria Vitória',
    storeId: 'plantao-vitoria',
    isRegistered: false,
    address: 'Rua Prefeito José Vieira, 141 — Centro, Astolfo Dutra – MG',
    lat: -21.3109,
    lng: -42.8619,
  },
  FarmaBella: {
    displayName: 'FarmaBella',
    storeId: 'plantao-farma-bella',
    isRegistered: false,
    address: 'Rua João Almada, 275 — Centro, Astolfo Dutra – MG',
    lat: -21.30938,
    lng: -42.86198,
  },
};

export const DUTY_BADGE_LABEL = 'PLANTÃO HOJE';

export function isUnregisteredDutyPharmacy(storeOrId: StoreItem | string): boolean {
  const id = typeof storeOrId === 'string' ? storeOrId : storeOrId.id;
  return UNREGISTERED_DUTY_PHARMACY_IDS.has(id);
}

/**
 * Registros leves das 5 drogarias participantes da escala de plantão que não são
 * assinantes cadastradas. Sem telefone, WhatsApp, Instagram ou vitrine comercial.
 */
export const NON_REGISTERED_DUTY_PHARMACIES: StoreItem[] = (
  Object.values(PHARMACY_META) as DutyPharmacyMeta[]
)
  .filter((meta) => !meta.isRegistered)
  .map((meta): StoreItem => ({
    id: meta.storeId,
    city_slug: 'astolfo-dutra-mg',
    name: meta.displayName,
    category: 'Farmácia',
    plan: 'basico',
    planTier: 'basico',
    vitrineAutorizada: false,
    brandColor: '#F43F5E',
    campaignTag: null,
    deliveryMode: 'local',
    pin_estilo: 'simples',
    pin_fonte: 'sans',
    pin_cor_fundo: '#0F172A',
    pin_cor_borda: 'rgba(255,255,255,0.22)',
    pin_cor_texto: '#F8FAFC',
    pin_cor_brilho: 'rgba(244,63,94,0.22)',
    lat: meta.lat,
    lng: meta.lng,
    facadePhoto: '',
    facadeCaption: `${meta.displayName} — ${meta.address}`,
    interiorPhoto: '',
    deal: {
      badge: 'Plantão',
      title: 'Farmácia integrante da escala de plantão',
      description: 'Atendimento 24h apenas nos dias escalados no rodízio oficial.',
      price: 'Plantão',
      unit: meta.address,
    },
    promotions: [],
    showcaseItems: [],
    events: [],
    gallery: [],
    panorama: {
      imageUrl: '',
      caption: '',
      initialHeading: 0,
      hotspots: [],
    },
    address: meta.address,
    reference: 'Participante da escala de plantão',
    hoursText: 'Escala de plantão (fora do plantão hoje)',
    schedule: {
      openMinutes: 0,
      closeMinutes: 0,
      daysOpen: [],
    },
    serviceInfo: '',
    whatsappNumber: '',
    whatsappDisplay: '',
    sellerName: '',
  }));

type DutyRange = readonly [startIso: string, endIso: string, key: PharmacyDutyKey];

const DUTY_RANGES_2027: readonly DutyRange[] = [
  // Encerramento de Dezembro 2026 (escala exata)
  ['2026-12-25', '2026-12-26', 'FarmaPopular'],

  // Janeiro 2027
  ['2027-01-01', '2027-01-03', 'DutraFarma'],
  ['2027-01-09', '2027-01-10', 'FarmaCenter'],
  ['2027-01-16', '2027-01-17', 'Ideal'],
  ['2027-01-23', '2027-01-24', 'FarmaPopular'],
  ['2027-01-30', '2027-01-31', 'SantaCruz'],

  // Fevereiro 2027
  ['2027-02-06', '2027-02-07', 'Portuense'],
  ['2027-02-09', '2027-02-09', 'Vitoria'],
  ['2027-02-13', '2027-02-14', 'Vitoria'],
  ['2027-02-20', '2027-02-21', 'FarmaBella'],
  ['2027-02-27', '2027-02-28', 'DutraFarma'],

  // Março 2027
  ['2027-03-06', '2027-03-07', 'FarmaCenter'],
  ['2027-03-13', '2027-03-14', 'Ideal'],
  ['2027-03-20', '2027-03-21', 'FarmaPopular'],
  ['2027-03-26', '2027-03-28', 'SantaCruz'],

  // Abril 2027
  ['2027-04-03', '2027-04-04', 'Portuense'],
  ['2027-04-10', '2027-04-11', 'Vitoria'],
  ['2027-04-17', '2027-04-18', 'FarmaBella'],
  ['2027-04-21', '2027-04-21', 'DutraFarma'],
  ['2027-04-24', '2027-04-25', 'DutraFarma'],

  // Maio 2027
  ['2027-05-01', '2027-05-02', 'FarmaCenter'],
  ['2027-05-08', '2027-05-09', 'Ideal'],
  ['2027-05-15', '2027-05-16', 'FarmaPopular'],
  ['2027-05-22', '2027-05-23', 'SantaCruz'],
  ['2027-05-27', '2027-05-27', 'Portuense'],
  ['2027-05-29', '2027-05-30', 'Portuense'],

  // Junho 2027
  ['2027-06-05', '2027-06-06', 'Vitoria'],
  ['2027-06-12', '2027-06-13', 'FarmaBella'],
  ['2027-06-19', '2027-06-20', 'DutraFarma'],
  ['2027-06-26', '2027-06-27', 'FarmaCenter'],

  // Julho / 1º Ago 2027
  ['2027-07-03', '2027-07-04', 'Ideal'],
  ['2027-07-10', '2027-07-11', 'FarmaPopular'],
  ['2027-07-17', '2027-07-18', 'SantaCruz'],
  ['2027-07-24', '2027-07-25', 'Portuense'],
  ['2027-07-31', '2027-08-01', 'Vitoria'],

  // Agosto 2027
  ['2027-08-07', '2027-08-08', 'FarmaBella'],
  ['2027-08-14', '2027-08-15', 'DutraFarma'],
  ['2027-08-21', '2027-08-22', 'FarmaCenter'],
  ['2027-08-28', '2027-08-29', 'Ideal'],

  // Setembro 2027
  ['2027-09-04', '2027-09-05', 'FarmaPopular'],
  ['2027-09-07', '2027-09-07', 'SantaCruz'],
  ['2027-09-11', '2027-09-12', 'SantaCruz'],
  ['2027-09-18', '2027-09-19', 'Portuense'],
  ['2027-09-25', '2027-09-26', 'Vitoria'],

  // Outubro 2027
  ['2027-10-02', '2027-10-03', 'FarmaBella'],
  ['2027-10-09', '2027-10-10', 'DutraFarma'],
  ['2027-10-12', '2027-10-12', 'FarmaCenter'],
  ['2027-10-16', '2027-10-17', 'FarmaCenter'],
  ['2027-10-23', '2027-10-24', 'Ideal'],
  ['2027-10-30', '2027-10-31', 'FarmaPopular'],

  // Novembro 2027
  ['2027-11-02', '2027-11-02', 'SantaCruz'],
  ['2027-11-06', '2027-11-07', 'SantaCruz'],
  ['2027-11-13', '2027-11-14', 'Portuense'],
  ['2027-11-15', '2027-11-15', 'Vitoria'],
  ['2027-11-20', '2027-11-21', 'Vitoria'],
  ['2027-11-27', '2027-11-28', 'FarmaBella'],

  // Dezembro 2027
  ['2027-12-04', '2027-12-05', 'DutraFarma'],
  ['2027-12-11', '2027-12-12', 'FarmaCenter'],
  ['2027-12-18', '2027-12-19', 'Ideal'],
  ['2027-12-25', '2027-12-26', 'FarmaPopular'],

  // 1º de janeiro de 2028
  ['2028-01-01', '2028-01-01', 'SantaCruz'],
];

const SAO_PAULO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Retorna a data no fuso America/Sao_Paulo no formato YYYY-MM-DD.
 */
export function getTodaySaoPauloIsoDate(now: Date = new Date()): string {
  const parts = SAO_PAULO_DATE_FORMATTER.formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  if (year && month && day) {
    return `${year}-${month}-${day}`;
  }
  return SAO_PAULO_DATE_FORMATTER.format(now);
}

/**
 * Consulta a escala oficial de plantões (dez/2026, 2027 e 2028-01-01)
 * para uma data ISO YYYY-MM-DD. Retorna null se não houver plantão.
 */
export function getPharmacyDutyForDate(isoDate: string): PharmacyDutyEntry | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;

  for (const [startIso, endIso, key] of DUTY_RANGES_2027) {
    if (isoDate >= startIso && isoDate <= endIso) {
      const meta = PHARMACY_META[key];
      return {
        date: isoDate,
        key,
        displayName: meta.displayName,
        storeId: meta.storeId,
        isRegistered: meta.isRegistered,
      };
    }
  }
  return null;
}

/**
 * Retorna o plantão do dia atual no fuso America/Sao_Paulo, ou null se não houver escala.
 */
export function getTodayPharmacyDuty(now: Date = new Date()): PharmacyDutyEntry | null {
  return getPharmacyDutyForDate(getTodaySaoPauloIsoDate(now));
}

export interface DutySimulationPreset {
  isoDate: string;
  label: string;
  expectedName: string;
}

export const DUTY_SIMULATION_PRESETS: readonly DutySimulationPreset[] = [
  { isoDate: '2026-12-26', label: '26/12/2026', expectedName: 'FarmaPopular' },
  { isoDate: '2027-01-02', label: '02/01/2027', expectedName: 'DutraFarma' },
  { isoDate: '2027-02-09', label: '09/02/2027', expectedName: 'Drogaria Vitória' },
  { isoDate: '2027-04-21', label: '21/04/2027', expectedName: 'DutraFarma' },
  { isoDate: '2027-05-27', label: '27/05/2027', expectedName: 'Drogaria Portuense' },
  { isoDate: '2027-11-02', label: '02/11/2027', expectedName: 'Santa Cruz' },
  { isoDate: '2027-11-15', label: '15/11/2027', expectedName: 'Drogaria Vitória' },
  { isoDate: '2028-01-01', label: '01/01/2028', expectedName: 'Santa Cruz' },
];

