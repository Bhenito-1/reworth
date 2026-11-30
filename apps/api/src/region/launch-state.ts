import { BadRequestException } from '@nestjs/common';
import { DEFAULT_PILOT_CITY_KEYS } from './region-config.types';

const LAUNCH_ONLY_MESSAGE = 'ReWorth is only available in Lagos for now.';

/** Areas buyers and sellers can save while the launch is Lagos only. */
const LAGOS_AREAS = new Set([
  'bariga',
  'yaba',
  'surulere',
  'lekki',
  'lekki ph1',
  'lekki phase 1',
  'ikoyi',
  'vi',
  'victoria island',
  'oniru',
  'vgc',
  'chevron',
  'ajah',
  'other lagos',
  'lagos',
]);

export function launchCityKey(city: string): string {
  return city.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

/** Empty city is allowed and treated as Lagos. */
export function isLaunchState(city?: string | null): boolean {
  if (!city?.trim()) return true;
  return (DEFAULT_PILOT_CITY_KEYS as readonly string[]).includes(
    launchCityKey(city),
  );
}

export function assertLaunchState(city?: string | null): void {
  if (!isLaunchState(city)) {
    throw new BadRequestException(LAUNCH_ONLY_MESSAGE);
  }
}

export function assertLaunchArea(community?: string | null): void {
  const raw = community?.trim();
  if (!raw) return;
  const key = raw.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');
  if (!LAGOS_AREAS.has(key)) {
    throw new BadRequestException('Choose an area in Lagos.');
  }
}
