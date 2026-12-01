/** Lagos pilot area labels (sell / pickup / delivery). */
export const LAGOS_PILOT_AREA_LABELS = [
  'Agege',
  'Agbado',
  'Agboyi',
  'Aguda',
  'Ajeromi',
  'Alimosho',
  'Amuwo-Odofin',
  'Apapa',
  'Ayobo',
  'Badagry',
  'Baiyeku',
  'Bariga',
  'Coker',
  'Egbe',
  'Ejigbo',
  'Epe',
  'Eredo',
  'Ifako',
  'Ifelodun',
  'Igbogbo',
  'Igando',
  'Ijaiye',
  'Ijede',
  'Ikeja',
  'Ikate',
  'Ikoyi',
  'Ikorodu',
  'Ikosi-Ejinrin',
  'Ikosi-Isheri',
  'Ikotun',
  'Imota',
  'Ipaja',
  'Isolo',
  'Itire',
  'Ketu',
  'Lagos Island',
  'Lagos Mainland',
  'Lekki',
  'Mosan',
  'Mushin',
  'Obalende',
  'Odi-Olowo',
  'Ojo',
  'Ojodu',
  'Ojokoro',
  'Ojuwoye',
  'Oke-Odo',
  'Okunola',
  'Olorunda',
  'Onigbongbo',
  'Oniru',
  'Oriade',
  'Orile-Agege',
  'Oshodi',
  'Oto-Awori',
  'Shomolu',
  'Surulere',
  'Victoria Island',
  'Yaba',
  'other',
] as const;

export type LagosPilotAreaLabel = (typeof LAGOS_PILOT_AREA_LABELS)[number];

/** Region config community key (e.g. LAGOS_ISLAND). */
export function lagosCommunityKey(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'other') return 'OTHER';
  return trimmed.toUpperCase().replace(/-/g, '_').replace(/\s+/g, '_');
}

export function normalizeLagosAreaKey(community: string): string {
  return community
    .trim()
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LAGOS_AREA_ALIASES = [
  'lekki ph1',
  'lekki phase 1',
  'vi',
  'vgc',
  'chevron',
  'ajah',
  'other lagos',
  'lagos',
] as const;

const ALLOWED_LAGOS_AREAS = new Set<string>([
  ...LAGOS_PILOT_AREA_LABELS.map(normalizeLagosAreaKey),
  ...LAGOS_AREA_ALIASES,
]);

export function isAllowedLagosPilotArea(community?: string | null): boolean {
  const key = normalizeLagosAreaKey(community ?? '');
  if (!key) return true;
  return ALLOWED_LAGOS_AREAS.has(key);
}