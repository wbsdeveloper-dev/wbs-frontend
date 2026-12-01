export const KERTAS_KERJA_REALISASI_FIELDS = [
  "terima",
  "pemakaian",
  "stock_akhir_bulan",
  "shop_akhir_bulan",
] as const;

export type KertasKerjaRealisasiField =
  (typeof KERTAS_KERJA_REALISASI_FIELDS)[number];

export const KERTAS_KERJA_RENOMINASI_FIELDS = [
  "renominasi_pesan",
  "renominaso_proyeksi_akhir_bulan",
] as const;

export type KertasKerjaRenominasiField =
  (typeof KERTAS_KERJA_RENOMINASI_FIELDS)[number];

export const KERTAS_KERJA_NOMINASI_FIELDS = [
  "rencana_pesan",
  "rencana_hop",
] as const;

export type KertasKerjaNominasiField =
  (typeof KERTAS_KERJA_NOMINASI_FIELDS)[number];

export const KERTAS_KERJA_KETERANGAN_FIELDS = [
  "keterangan",
  "detail_keterangan",
] as const;

export type KertasKerjaKeteranganField =
  (typeof KERTAS_KERJA_KETERANGAN_FIELDS)[number];

const MONTH_INDEX_BY_LABEL: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  mei: 4,
  jun: 5,
  jul: 6,
  agu: 7,
  sep: 8,
  okt: 9,
  nov: 10,
  des: 11,
};

function getJakartaYearMonth(now: Date): { year: number; monthIndex: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);

  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return { year, monthIndex: month - 1 };
}

function parseMonthWork(
  monthWork: string,
): { year: number; monthIndex: number } | null {
  const match = monthWork.trim().match(/^([A-Za-z]+)\s+'?(\d{2}|\d{4})$/);
  if (!match) return null;

  const monthIndex = MONTH_INDEX_BY_LABEL[match[1].toLowerCase()];
  if (monthIndex === undefined) return null;

  const yearNumber = Number(match[2]);
  const year = match[2].length === 2 ? 2000 + yearNumber : yearNumber;
  return { year, monthIndex };
}

export function isKertasKerjaRealisasiField(
  field: string,
): field is KertasKerjaRealisasiField {
  return KERTAS_KERJA_REALISASI_FIELDS.includes(
    field as KertasKerjaRealisasiField,
  );
}

export function isKertasKerjaRenominasiField(
  field: string,
): field is KertasKerjaRenominasiField {
  return KERTAS_KERJA_RENOMINASI_FIELDS.includes(
    field as KertasKerjaRenominasiField,
  );
}

export function isKertasKerjaNominasiField(
  field: string,
): field is KertasKerjaNominasiField {
  return KERTAS_KERJA_NOMINASI_FIELDS.includes(
    field as KertasKerjaNominasiField,
  );
}

export function isKertasKerjaKeteranganField(
  field: string,
): field is KertasKerjaKeteranganField {
  return KERTAS_KERJA_KETERANGAN_FIELDS.includes(
    field as KertasKerjaKeteranganField,
  );
}

/**
 * Non-SUPERADMIN users may edit REALISASI (SAP) only for the current and
 * immediately preceding calendar month in Asia/Jakarta. Older and future
 * months are locked.
 */
export function isKertasKerjaRealisasiMonthLocked({
  monthWork,
  isSuperAdmin,
  now = new Date(),
}: {
  monthWork: string;
  isSuperAdmin: boolean;
  now?: Date;
}): boolean {
  if (isSuperAdmin) return false;

  const recordMonth = parseMonthWork(monthWork);
  if (!recordMonth) return true;

  const currentMonth = getJakartaYearMonth(now);
  const recordSequence = recordMonth.year * 12 + recordMonth.monthIndex;
  const currentSequence = currentMonth.year * 12 + currentMonth.monthIndex;

  return (
    recordSequence < currentSequence - 1 || recordSequence > currentSequence
  );
}

/**
 * Non-SUPERADMIN users may edit RENOMINASI/KONFIRMASI only for the current
 * calendar month in Asia/Jakarta. Older and future months are locked.
 */
export function isKertasKerjaRenominasiMonthLocked({
  monthWork,
  isSuperAdmin,
  now = new Date(),
}: {
  monthWork: string;
  isSuperAdmin: boolean;
  now?: Date;
}): boolean {
  if (isSuperAdmin) return false;

  const recordMonth = parseMonthWork(monthWork);
  if (!recordMonth) return true;

  const currentMonth = getJakartaYearMonth(now);
  const recordSequence = recordMonth.year * 12 + recordMonth.monthIndex;
  const currentSequence = currentMonth.year * 12 + currentMonth.monthIndex;

  return recordSequence !== currentSequence;
}

/**
 * Non-SUPERADMIN users may edit NOMINASI only for the next calendar month in
 * Asia/Jakarta. Every other month is locked.
 */
export function isKertasKerjaNominasiMonthLocked({
  monthWork,
  isSuperAdmin,
  now = new Date(),
}: {
  monthWork: string;
  isSuperAdmin: boolean;
  now?: Date;
}): boolean {
  if (isSuperAdmin) return false;

  const recordMonth = parseMonthWork(monthWork);
  if (!recordMonth) return true;

  const currentMonth = getJakartaYearMonth(now);
  const recordSequence = recordMonth.year * 12 + recordMonth.monthIndex;
  const currentSequence = currentMonth.year * 12 + currentMonth.monthIndex;

  return recordSequence !== currentSequence + 1;
}

/**
 * Non-SUPERADMIN users may edit KETERANGAN only for the current and
 * immediately preceding calendar month in Asia/Jakarta. Older and future
 * months are locked.
 */
export function isKertasKerjaKeteranganMonthLocked({
  monthWork,
  isSuperAdmin,
  now = new Date(),
}: {
  monthWork: string;
  isSuperAdmin: boolean;
  now?: Date;
}): boolean {
  if (isSuperAdmin) return false;

  const recordMonth = parseMonthWork(monthWork);
  if (!recordMonth) return true;

  const currentMonth = getJakartaYearMonth(now);
  const recordSequence = recordMonth.year * 12 + recordMonth.monthIndex;
  const currentSequence = currentMonth.year * 12 + currentMonth.monthIndex;

  return (
    recordSequence < currentSequence - 1 || recordSequence > currentSequence
  );
}
