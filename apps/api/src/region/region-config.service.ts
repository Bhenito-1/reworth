import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { COMMUNITY_LABEL_DISPLAY } from '@reworth/shared';
import type { GeocodeResult } from '../providers/geocoding.provider';
import { isLaunchState } from './launch-state';
import {
  DEFAULT_CITY_KEY,
  DEFAULT_PILOT_CITY_KEYS,
  REGION_REQUIRED_KEYS,
  type RegionConfig,
  type RegionLogistics,
  type RegionStatus,
} from './region-config.types';

function normalizeCityKey(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/_/g, '-');
}

function normalizeCommunityKey(community: string): string {
  return community.trim().toUpperCase().replace(/\s+/g, '_');
}

/** Great-circle distance in km (WGS84 sphere). */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class RegionConfigService implements OnModuleInit {
  private readonly logger = new Logger(RegionConfigService.name);
  private readonly byCity = new Map<string, RegionConfig>();
  private loaded = false;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    this.reload();
  }

  /** Absolute path to region JSON directory. */
  resolveConfigDir(override?: string): string {
    const fromEnv =
      override ??
      this.config.get<string>('REGION_CONFIG_DIR') ??
      process.env.REGION_CONFIG_DIR;
    if (fromEnv && fromEnv.trim()) {
      return resolve(fromEnv.trim());
    }
    // Prefer monorepo root config/regions from apps/api cwd or nested cwd
    const candidates = [
      resolve(process.cwd(), 'config', 'regions'),
      resolve(process.cwd(), '..', '..', 'config', 'regions'),
      resolve(__dirname, '..', '..', '..', '..', 'config', 'regions'),
    ];
    for (const c of candidates) {
      if (existsSync(c)) return c;
    }
    return candidates[0];
  }

  reload(dirOverride?: string): void {
    const dir = this.resolveConfigDir(dirOverride);
    this.byCity.clear();
    if (!existsSync(dir)) {
      this.logger.warn(`Region config dir missing: ${dir}`);
      this.loaded = true;
      return;
    }
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    for (const file of files) {
      const full = join(dir, file);
      try {
        const raw = JSON.parse(readFileSync(full, 'utf8')) as RegionConfig;
        this.validateConfig(raw, file);
        const key = normalizeCityKey(raw.city);
        this.byCity.set(key, { ...raw, city: key });
      } catch (err) {
        this.logger.error(
          `Failed to load region config ${file}: ${(err as Error).message}`,
        );
        throw err;
      }
    }
    this.loaded = true;
    this.logger.log(
      `Loaded ${this.byCity.size} region config(s) from ${dir}`,
    );
  }

  /** Load a single JSON blob (tests / config-only city proof). */
  loadInline(config: RegionConfig): void {
    this.validateConfig(config, config.city);
    const key = normalizeCityKey(config.city);
    this.byCity.set(key, { ...config, city: key });
    this.loaded = true;
  }

  ensureLoaded(): void {
    if (!this.loaded) this.reload();
  }

  validateConfig(raw: RegionConfig, label: string): void {
    for (const key of REGION_REQUIRED_KEYS) {
      if ((raw as Record<string, unknown>)[key] == null) {
        throw new Error(`${label}: missing required key "${key}"`);
      }
    }
    if (!Array.isArray(raw.communities) || raw.communities.length === 0) {
      throw new Error(`${label}: communities must be non-empty`);
    }
    if (raw.timezone !== 'Africa/Lagos') {
      throw new Error(`${label}: timezone must be Africa/Lagos`);
    }
    for (const c of raw.communities) {
      const g = raw.geocoding?.[c] ?? raw.geocoding?.[normalizeCommunityKey(c)];
      if (!g || typeof g.lat !== 'number' || typeof g.lng !== 'number') {
        throw new Error(`${label}: geocoding missing lat/lng for ${c}`);
      }
    }
    if (
      typeof raw.logistics?.baseFeeKobo !== 'number' ||
      typeof raw.logistics?.perKmKobo !== 'number'
    ) {
      throw new Error(`${label}: logistics.baseFeeKobo/perKmKobo required`);
    }
    if (typeof raw.psp?.enabled !== 'boolean') {
      throw new Error(`${label}: psp.enabled required`);
    }
  }

  listCities(opts?: {
    all?: boolean;
  }): Array<{
    city: string;
    displayName: string;
    status: RegionStatus;
    key: string;
  }> {
    this.ensureLoaded();
    const pilotOverride = this.pilotCitiesFromEnv();
    return [...this.byCity.values()]
      .map((c) => {
        const status = this.resolveStatus(c);
        return {
          city: c.city,
          key: c.city,
          displayName: c.displayName,
          status,
        };
      })
      .filter((c) => {
        if (opts?.all) return c.status !== 'disabled';
        if (!isLaunchState(c.city) || c.status !== 'pilot') return false;
        if (pilotOverride) return pilotOverride.has(c.city);
        return true;
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  /** Cities in the active consumer pilot (SW + Abuja + PH by default). */
  pilotCityKeys(): Set<string> {
    return this.pilotCitiesFromEnv() ?? new Set(DEFAULT_PILOT_CITY_KEYS);
  }

  private pilotCitiesFromEnv(): Set<string> | null {
    const fromEnv =
      this.config.get<string>('REGION_PILOT_CITIES') ??
      process.env.REGION_PILOT_CITIES;
    if (!fromEnv?.trim()) return null;
    return new Set(
      fromEnv
        .split(',')
        .map((s) => normalizeCityKey(s))
        .filter(Boolean),
    );
  }

  private resolveStatus(cfg: RegionConfig): RegionStatus {
    if (
      cfg.status === 'pilot' ||
      cfg.status === 'supply' ||
      cfg.status === 'disabled'
    ) {
      return cfg.status;
    }
    return DEFAULT_PILOT_CITY_KEYS.includes(
      normalizeCityKey(cfg.city) as (typeof DEFAULT_PILOT_CITY_KEYS)[number],
    )
      ? 'pilot'
      : 'supply';
  }

  getCity(key: string): RegionConfig | null {
    this.ensureLoaded();
    return this.byCity.get(normalizeCityKey(key)) ?? null;
  }

  /** Areas inside a state/city. Empty until that region is selected. */
  listAreas(city: string): Array<{ key: string; label: string }> {
    const cfg = this.getCity(city);
    if (!cfg) return [];
    return cfg.communities.map((key) => ({
      key,
      label: cfg.geocoding[key]?.label?.trim() || key,
    }));
  }

  /** Fallback to Lagos when city unknown. */
  requireCity(key?: string | null): RegionConfig {
    this.ensureLoaded();
    const wanted = key ? normalizeCityKey(key) : DEFAULT_CITY_KEY;
    return (
      this.byCity.get(wanted) ??
      this.byCity.get(DEFAULT_CITY_KEY) ??
      this.fallbackLagos()
    );
  }

  getCommunityGeo(
    city: string,
    community: string,
  ): GeocodeResult | null {
    const cfg = this.requireCity(city);
    const key = normalizeCommunityKey(community);
    const entry =
      cfg.geocoding[key] ??
      cfg.geocoding[community] ??
      this.fuzzyGeo(cfg, community);
    if (!entry) return null;
    return {
      community: key,
      geoLat: entry.lat,
      geoLng: entry.lng,
      label: entry.label ?? key,
    };
  }

  /**
   * Snap GPS to nearest community centroid (ADR-011 Phase A).
   * Prefers pilot cities; falls back to all non-disabled configs.
   */
  nearestFromLatLng(
    lat: number,
    lng: number,
    opts?: { pilotOnly?: boolean },
  ): {
    city: string;
    displayName: string;
    community: string;
    label: string;
    geoLat: number;
    geoLng: number;
    distanceKm: number;
  } | null {
    this.ensureLoaded();
    const pilotOnly = opts?.pilotOnly !== false;
    const cities = this.listCities({ all: !pilotOnly });
    let best: {
      city: string;
      displayName: string;
      community: string;
      label: string;
      geoLat: number;
      geoLng: number;
      distanceKm: number;
    } | null = null;

    for (const c of cities) {
      const cfg = this.getCity(c.city);
      if (!cfg) continue;
      for (const [code, entry] of Object.entries(cfg.geocoding)) {
        const distanceKm = haversineKm(lat, lng, entry.lat, entry.lng);
        if (!best || distanceKm < best.distanceKm) {
          best = {
            city: cfg.city,
            displayName: cfg.displayName,
            community: code,
            label: entry.label ?? code,
            geoLat: entry.lat,
            geoLng: entry.lng,
            distanceKm,
          };
        }
      }
    }
    if (best && best.distanceKm > 80) return null;
    return best;
  }

  getDeliveryRates(city?: string | null): RegionLogistics {
    return this.requireCity(city).logistics;
  }

  /** Helpers for search / analytics / notifications without code change. */
  resolveSearchCity(city?: string | null): string {
    return this.requireCity(city).displayName;
  }

  /** Values stored on listings.city for a search filter. */
  citySearchVariants(city?: string | null): string[] {
    if (!city?.trim()) return [];
    const cfg = this.requireCity(city);
    const raw = city.trim();
    return [...new Set([raw, cfg.displayName, cfg.city, normalizeCityKey(raw)])];
  }

  /** Values stored on listings.community for a search filter within a city. */
  communitySearchVariants(
    city: string | undefined | null,
    community: string,
  ): string[] {
    const raw = community.trim();
    if (!raw) return [];
    const cfg = this.requireCity(city);
    const out = new Set<string>([raw, normalizeCommunityKey(raw)]);
    const normRaw = normalizeCommunityKey(raw);

    for (const code of cfg.communities) {
      const entry = cfg.geocoding[code];
      const label = entry?.label?.trim() || code;
      const matches =
        code === normRaw ||
        normalizeCommunityKey(label) === normRaw ||
        label.toLowerCase() === raw.toLowerCase() ||
        code.toLowerCase() === raw.toLowerCase();
      if (matches) {
        out.add(code);
        out.add(label);
      }
    }

    const direct = cfg.geocoding[normRaw] ?? cfg.geocoding[raw];
    if (direct?.label) out.add(direct.label);

    const fuzzy = this.fuzzyGeo(cfg, raw);
    if (fuzzy) {
      for (const [code, entry] of Object.entries(cfg.geocoding)) {
        if (entry.lat === fuzzy.lat && entry.lng === fuzzy.lng) {
          out.add(code);
          if (entry.label?.trim()) out.add(entry.label.trim());
        }
      }
    }

    for (const code of [...out].map((v) => normalizeCommunityKey(v))) {
      const label = (COMMUNITY_LABEL_DISPLAY as Record<string, string>)[code];
      if (label) out.add(label);
    }

    return [...out];
  }

  resolveAnalyticsCity(city?: string | null): string {
    return this.requireCity(city).city;
  }

  pspEnabled(city?: string | null): boolean {
    return this.requireCity(city).psp.enabled;
  }

  private fuzzyGeo(
    cfg: RegionConfig,
    community: string,
  ): { lat: number; lng: number; label?: string } | null {
    const lower = community.toLowerCase();
    for (const [k, v] of Object.entries(cfg.geocoding)) {
      if (
        k.toLowerCase().includes(lower) ||
        lower.includes(k.toLowerCase().replace(/_/g, ' ')) ||
        (v.label && v.label.toLowerCase().includes(lower))
      ) {
        return v;
      }
    }
    const other = cfg.geocoding.OTHER_LAGOS;
    if (other) return other;
    return null;
  }

  private fallbackLagos(): RegionConfig {
    return {
      city: DEFAULT_CITY_KEY,
      displayName: 'Lagos',
      timezone: 'Africa/Lagos',
      communities: ['OTHER_LAGOS'],
      geocoding: {
        OTHER_LAGOS: { lat: 6.5244, lng: 3.3792, label: 'Lagos' },
      },
      logistics: { baseFeeKobo: 150_000, perKmKobo: 15_000 },
      priceBands: {
        budget: { minKobo: 0, maxKobo: 5_000_000 },
      },
      psp: { enabled: true },
    };
  }
}
