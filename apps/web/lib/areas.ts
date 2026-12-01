import { LAGOS_PILOT_AREA_LABELS, lagosCommunityKey } from "@reworth/shared";
import type { RegionArea } from "./region";

export type AreaChoice = {
  value: string;
  label: string;
};

export const FALLBACK_STATES = [{ key: "lagos", displayName: "Lagos" }] as const;

function pilotAreaLabel(label: string): string {
  return label === "other" ? "Other" : label;
}

export function lagosPilotAreaChoices(): AreaChoice[] {
  return LAGOS_PILOT_AREA_LABELS.map((label) => ({
    value: label,
    label: pilotAreaLabel(label),
  }));
}

export const FALLBACK_AREAS: Record<string, { key: string; label: string }[]> = {
  lagos: LAGOS_PILOT_AREA_LABELS.map((label) => ({
    key: lagosCommunityKey(label),
    label: pilotAreaLabel(label),
  })),
};

/** Areas for a selected state. Lagos uses the pilot dropdown list. */
export function areaChoices(
  stateKey: string,
  areas: RegionArea[],
): AreaChoice[] {
  if (stateKey === "lagos") {
    if (areas.length > 0) {
      return areas.map((area) => {
        const raw = area.label?.trim() || area.key;
        const value = raw.toLowerCase() === "other" ? "other" : raw;
        return { value, label: pilotAreaLabel(value) };
      });
    }
    return lagosPilotAreaChoices();
  }
  return areas.map((area) => {
    const label = area.label?.trim() || area.key;
    return { value: label, label };
  });
}