export type BoqLang = 'he' | 'en';

export function normalizeBoqLang(raw?: string | null): BoqLang {
  if (!raw) return 'he';
  const code = raw.trim().toLowerCase().split(/[-_]/)[0];
  return code === 'en' ? 'en' : 'he';
}

/** Resolve lang from query, Accept-Language, or project.language */
export function resolveBoqLang(opts: {
  queryLang?: string | null;
  acceptLanguage?: string | null;
  projectLang?: string | null;
}): BoqLang {
  if (opts.queryLang) return normalizeBoqLang(opts.queryLang);
  if (opts.acceptLanguage) {
    const first = opts.acceptLanguage.split(',')[0]?.trim();
    if (first) return normalizeBoqLang(first);
  }
  return normalizeBoqLang(opts.projectLang);
}

interface ItemCopy {
  he: string;
  en: string;
}

export const BOQ_DESCRIPTIONS: Record<string, ItemCopy> = {
  block15: { he: 'בלוק 15 ס"מ פנימי', en: 'Block 15cm internal' },
  block20: { he: 'בלוק 20 ס"מ חיצוני', en: 'Block 20cm external' },
  block_mortar: { he: 'טיט לבלוקים', en: 'Mortar for blocks' },
  concrete_slab: { he: 'בטון תקרה', en: 'Concrete slab' },
  concrete_columns: { he: 'בטון עמודים', en: 'Concrete columns' },
  concrete_beams: { he: 'בטון קורות', en: 'Concrete beams' },
  concrete_mamad: { he: 'בטון קירות ממ"ד', en: 'Safe-room (mamad) concrete walls' },
  formwork: { he: 'תבניות בטון', en: 'Concrete formwork' },
  steel_roof: { he: 'רשת פלדה לגג', en: 'Steel roof mesh' },
  steel_beams: { he: 'פלדת קורות', en: 'Steel beams' },
  steel_columns: { he: 'פלדת עמודים', en: 'Steel columns' },
  steel_bars: { he: 'מוטות פלדה 12 מ\'', en: 'Steel bars 12 m' },
  binding_wire: { he: 'חוט קשירה לפלדה', en: 'Steel binding wire' },
  floor_tiles: { he: 'ריצוף', en: 'Floor tiles' },
  wall_tiles: { he: 'חיפוי קירות (אמבטיה)', en: 'Bathroom wall tiles' },
  plaster: { he: 'טיח פנים', en: 'Interior plaster' },
  spackle: { he: 'שפכטל לפני צבע', en: 'Spackle before paint' },
  paint: { he: 'צבע (2 שכבות)', en: 'Paint (2 coats)' },
  gypsum_ceiling: { he: 'לוחות גבס לתקרה 120×260', en: 'Gypsum ceiling boards 120×260' },
  gypsum_walls: { he: 'לוחות גבס לקירות 120×260', en: 'Gypsum wall boards 120×260' },
  gypsum_tracks: { he: 'מסלולי גבס 3 מ\'', en: 'Gypsum tracks 3 m' },
  gypsum_studs: { he: 'ניצבי גבס 3 מ\'', en: 'Gypsum studs 3 m' },
  waterproofing: { he: 'איטום ביטומני', en: 'Bituminous waterproofing' },
  excavation: { he: 'חפירה', en: 'Excavation' },
  backfill: { he: 'מילוי חוזר', en: 'Backfill' },
  mamad_steel: { he: 'פלדת ממ"ד (קירות ממ"ד)', en: 'Safe-room (mamad) steel' },
  kitchen_tiles: { he: 'חיפוי קירות מטבח', en: 'Kitchen wall tiles' },
  doors: { he: 'דלתות פנים', en: 'Interior doors' },
  door_frames: { he: 'משקופי דלתות', en: 'Door frames' },
  windows: { he: 'חלונות', en: 'Windows' },
  window_glass: { he: 'זכוכית לחלונות', en: 'Window glass' },
};

/** Units keyed by itemKey */
const UNITS: Record<string, ItemCopy> = {
  block15: { he: 'יח\'', en: 'pcs' },
  block20: { he: 'יח\'', en: 'pcs' },
  block_mortar: { he: 'שק', en: 'bag' },
  mamad_steel: { he: 'ק"ג', en: 'kg' },
  concrete_slab: { he: 'מ"ק', en: 'm³' },
  concrete_columns: { he: 'מ"ק', en: 'm³' },
  concrete_beams: { he: 'מ"ק', en: 'm³' },
  concrete_mamad: { he: 'מ"ק', en: 'm³' },
  formwork: { he: 'מ"ר', en: 'm²' },
  steel_columns: { he: 'ק"ג', en: 'kg' },
  steel_beams: { he: 'ק"ג', en: 'kg' },
  steel_roof: { he: 'ק"ג', en: 'kg' },
  steel_bars: { he: 'יח\'', en: 'pcs' },
  binding_wire: { he: 'ק"ג', en: 'kg' },
  floor_tiles: { he: 'מ"ר', en: 'm²' },
  wall_tiles: { he: 'מ"ר', en: 'm²' },
  kitchen_tiles: { he: 'מ"ר', en: 'm²' },
  paint: { he: 'ליטר', en: 'L' },
  plaster: { he: 'שק', en: 'bag' },
  spackle: { he: 'ק"ג', en: 'kg' },
  gypsum_ceiling: { he: 'יח\'', en: 'pcs' },
  gypsum_walls: { he: 'יח\'', en: 'pcs' },
  gypsum_tracks: { he: 'יח\'', en: 'pcs' },
  gypsum_studs: { he: 'יח\'', en: 'pcs' },
  doors: { he: 'יח\'', en: 'pcs' },
  door_frames: { he: 'יח\'', en: 'pcs' },
  windows: { he: 'יח\'', en: 'pcs' },
  window_glass: { he: 'מ"ר', en: 'm²' },
  excavation: { he: 'מ"ק', en: 'm³' },
  backfill: { he: 'מ"ק', en: 'm³' },
  waterproofing: { he: 'מ"ר', en: 'm²' },
};

const HE_DESC_TO_KEY = new Map(
  Object.entries(BOQ_DESCRIPTIONS).map(([key, copy]) => [copy.he, key])
);
const EN_DESC_TO_KEY = new Map(
  Object.entries(BOQ_DESCRIPTIONS).map(([key, copy]) => [copy.en.toLowerCase(), key])
);

export function boqDescription(itemKey: string, lang: BoqLang): string {
  const copy = BOQ_DESCRIPTIONS[itemKey];
  if (!copy) return itemKey;
  return copy[lang];
}

export function boqUnit(itemKey: string, lang: BoqLang): string {
  const copy = UNITS[itemKey];
  if (!copy) return lang === 'he' ? 'יח\'' : 'pcs';
  return copy[lang];
}

export function resolveItemKey(opts: {
  itemKey?: string | null;
  descriptionHe?: string | null;
  description?: string | null;
}): string | null {
  if (opts.itemKey && BOQ_DESCRIPTIONS[opts.itemKey]) return opts.itemKey;
  if (opts.descriptionHe && HE_DESC_TO_KEY.has(opts.descriptionHe)) {
    return HE_DESC_TO_KEY.get(opts.descriptionHe)!;
  }
  if (opts.description) {
    const key = EN_DESC_TO_KEY.get(opts.description.toLowerCase());
    if (key) return key;
  }
  return opts.itemKey ?? null;
}

export function localizeBoqLine(
  lang: BoqLang,
  opts: {
    itemKey?: string | null;
    descriptionHe?: string | null;
    description?: string | null;
    unit?: string | null;
  }
): { description: string; unit: string; itemKey: string | null } {
  const key = resolveItemKey(opts);
  if (key) {
    return {
      itemKey: key,
      description: boqDescription(key, lang),
      unit: boqUnit(key, lang),
    };
  }
  // Fallback: prefer English description field when lang=en
  const description =
    lang === 'en' && opts.description
      ? opts.description
      : opts.descriptionHe ?? opts.description ?? '';
  return {
    itemKey: null,
    description,
    unit: opts.unit ?? '',
  };
}

export function generalRoomLabel(lang: BoqLang): string {
  return lang === 'he' ? 'כללי' : 'General';
}

export const EXPORT_COPY = {
  he: {
    sheetSummary: 'כתב כמויות',
    sheetDetail: 'פירוט לפי חדר',
    title: 'כתב כמויות (BOQ)',
    project: 'פרויקט',
    address: 'כתובת',
    date: 'תאריך',
    colNo: 'מס\'',
    colDescription: 'תיאור',
    colUnit: 'יחידה',
    colQty: 'כמות',
    colUnitPrice: 'מחיר יח\'',
    colTotal: 'סה"כ',
    colRoom: 'חדר',
    colFloor: 'קומה',
    colItem: 'פריט',
    empty: 'אין פריטים — הרץ חישוב BOQ',
    emptyDetail: 'אין פירוט — הרץ חישוב BOQ',
    footer: 'נוצר באמצעות Kammut AI — מערכת לניתוח תוכניות וחישוב כמויות',
    fallbackProject: 'פרויקט',
  },
  en: {
    sheetSummary: 'Bill of Quantities',
    sheetDetail: 'Breakdown by room',
    title: 'Bill of Quantities (BOQ)',
    project: 'Project',
    address: 'Address',
    date: 'Date',
    colNo: '#',
    colDescription: 'Description',
    colUnit: 'Unit',
    colQty: 'Quantity',
    colUnitPrice: 'Unit price',
    colTotal: 'Total',
    colRoom: 'Room',
    colFloor: 'Floor',
    colItem: 'Item',
    empty: 'No items — run BOQ calculation first',
    emptyDetail: 'No breakdown — run BOQ calculation first',
    footer: 'Generated by Kammut AI — plan analysis & quantity takeoff',
    fallbackProject: 'Project',
  },
} as const;
