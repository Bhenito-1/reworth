import type { PublicListing } from "./types";

export type SellWizardStep =
  | "photos"
  | "draft"
  | "location"
  | "fulfilment"
  | "bank"
  | "publish";

const ORDER: SellWizardStep[] = [
  "photos",
  "draft",
  "location",
  "fulfilment",
  "bank",
  "publish",
];

function skipsBank(listing: PublicListing): boolean {
  return listing.sellingMode === "GIVE_AWAY" || listing.sellingMode === "SWAP";
}

function visibleSteps(listing: PublicListing): SellWizardStep[] {
  return skipsBank(listing) ? ORDER.filter((s) => s !== "bank") : ORDER;
}

function stepIndex(
  listing: PublicListing,
  step: SellWizardStep,
): number {
  const steps = visibleSteps(listing);
  if (step === "bank" && skipsBank(listing)) return steps.indexOf("publish");
  return steps.indexOf(step);
}

function normalizeStep(
  listing: PublicListing,
  step: SellWizardStep,
): SellWizardStep {
  if (step === "bank" && skipsBank(listing)) return "publish";
  return step;
}

export function parseSellWizardStep(
  raw: string | null | undefined,
): SellWizardStep | null {
  if (!raw) return null;
  return (ORDER as readonly string[]).includes(raw) ? (raw as SellWizardStep) : null;
}

function photosComplete(listing: PublicListing): boolean {
  return (listing.images?.length ?? 0) >= 2;
}

function detailsComplete(listing: PublicListing): boolean {
  const priced =
    listing.sellingMode === "GIVE_AWAY" ||
    listing.sellingMode === "SWAP" ||
    listing.priceKobo > 0;
  return Boolean(
    listing.title?.trim() &&
      listing.description?.trim() &&
      priced,
  );
}

function locationComplete(listing: PublicListing): boolean {
  const pickup =
    listing.pickupAddress?.trim() ||
    "";
  return Boolean(listing.community?.trim() && pickup.length >= 8);
}

/** First sell step whose required listing fields are not satisfied yet. */
export function firstIncompleteDataStep(
  listing: PublicListing,
): SellWizardStep {
  if (!photosComplete(listing)) return "photos";
  if (!detailsComplete(listing)) return "draft";
  if (!locationComplete(listing)) return "location";
  return "fulfilment";
}

function canReachStep(
  listing: PublicListing,
  target: SellWizardStep,
  hasPayout: boolean,
): boolean {
  const targetIdx = stepIndex(listing, target);
  if (targetIdx < 0) return false;
  if (stepIndex(listing, "photos") < targetIdx && !photosComplete(listing)) {
    return false;
  }
  if (stepIndex(listing, "draft") < targetIdx && !detailsComplete(listing)) {
    return false;
  }
  if (stepIndex(listing, "location") < targetIdx && !locationComplete(listing)) {
    return false;
  }
  if (
    !skipsBank(listing) &&
    stepIndex(listing, "publish") <= targetIdx &&
    !hasPayout
  ) {
    return false;
  }
  return true;
}

function inferredLegacyStep(
  listing: PublicListing,
  hasPayout: boolean,
): SellWizardStep {
  if (skipsBank(listing)) return "publish";
  if (!hasPayout) return "bank";
  return "publish";
}

/** Whether resume logic needs a payout account lookup (bank/publish paths). */
export function resumeNeedsPayoutAccount(listing: PublicListing): boolean {
  if (skipsBank(listing)) return false;
  const saved = parseSellWizardStep(listing.sellWizardStep);
  if (saved === "bank" || saved === "publish") return true;
  if (
    saved === "photos" ||
    saved === "draft" ||
    saved === "location" ||
    saved === "fulfilment"
  ) {
    return false;
  }
  if (firstIncompleteDataStep(listing) === "fulfilment") return true;
  return false;
}

/** Resume step for an existing draft: saved wizard position or earliest incomplete data. */
export function resolveSellResumeStep(
  listing: PublicListing,
  hasPayout: boolean,
): SellWizardStep {
  const saved = parseSellWizardStep(listing.sellWizardStep);
  const floor = firstIncompleteDataStep(listing);

  if (saved) {
    const normalized = normalizeStep(listing, saved);
    if (canReachStep(listing, normalized, hasPayout)) {
      return normalized;
    }
    const savedIdx = stepIndex(listing, normalized);
    const floorIdx = stepIndex(listing, floor);
    if (savedIdx >= 0 && floorIdx >= 0 && savedIdx >= floorIdx) {
      return normalized;
    }
  }

  if (floor !== "fulfilment" || saved) return floor;
  return inferredLegacyStep(listing, hasPayout);
}