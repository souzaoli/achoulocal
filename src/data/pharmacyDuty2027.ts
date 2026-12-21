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
  storeId: string | null;
}

/**
 * Farmácias efetivamente cadastradas na base ativa de Astolfo Dutra (MG).
 * Qualquer farmácia fora desta lista é removida da barra inferior.
 */
export const ACTIVE_ASTOLFO_PHARMACY_IDS: readonly string[] = [
  'drogaria-ideal',
  'farma-center',
  'drogaria-portuense',
];

const PHARMACY_META: Record<
  PharmacyDutyKey,
  { displayName: string; storeId: string | null }
> = {
  DutraFarma: { displayName: 'DutraFarma', storeId: null },
  FarmaCenter: {
    displayName: 'Farma Center Drogaria e Perfumaria',
    storeId: 'farma-center',
  },
  Ideal: { displayName: 'Drogaria Ideal', storeId: 'drogaria-ideal' },
  FarmaPopular: { displayName: 'FarmaPopular', storeId: null },
  SantaCruz: { displayName: 'SantaCruz', storeId: null },
  Portuense: {
    displayName: 'Drogaria Portuense',
    storeId: 'drogaria-portuense',
  },
  Vitoria: { displayName: 'Vitória', storeId: null },
  FarmaBella: { displayName: 'FarmaBella', storeId: null },
};

export const DUTY_BADGE_LABEL = 'PLANTÃO HOJE';

type DutyRange = readonly [startIso: string, endIso: string, key: PharmacyDutyKey];

const DUTY_RANGES_2027: readonly DutyRange[] = [
  // Dezembro 2026 (projeção exata do ciclo contínuo de 8 farmácias confirmado em 2027)
  ['2026-12-05', '2026-12-06', 'SantaCruz'],
  ['2026-12-12', '2026-12-13', 'Portuense'],
  ['2026-12-19', '2026-12-20', 'Vitoria'],
  ['2026-12-25', '2026-12-27', 'FarmaBella'],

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
 * Consulta a escala oficial de plantões de 2027 (incluindo 2028-01-01)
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
