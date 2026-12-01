import { BadRequestException } from '@nestjs/common';
import { isAllowedLagosPilotArea } from '@reworth/shared';
import { DEFAULT_PILOT_CITY_KEYS } from './region-config.types';

const LAUNCH_ONLY_MESSAGE = 'ReWorth is only available in Lagos for now.';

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
  if (!isAllowedLagosPilotArea(community)) {
    throw new BadRequestException('Choose an area in Lagos.');
  }
}
