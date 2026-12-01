/**
 * Link-preview (Open Graph / Twitter card) helpers. Server-only: no imports
 * from lib/api or lib/auth, which touch browser storage.
 */
import type { Metadata } from "next";
import { formatNgn } from "@reworth/shared";
import type { PublicListing } from "./types";

/**
 * Absolute site address used in link previews. Crawlers (WhatsApp, X…) need
 * full URLs, so this must be the domain people actually share.
 * Order: explicit NEXT_PUBLIC_WEB_URL → Vercel's production domain (custom
 * domain when one is assigned) → this deployment's Vercel URL → reworth.com.ng.
 */
function resolveSiteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_WEB_URL?.trim();
  if (explicit) return explicit;
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (process.env.VERCEL_ENV === "production" && productionHost) {
    return `https://${productionHost}`;
  }
  const deploymentHost = process.env.VERCEL_URL?.trim();
  if (deploymentHost) return `https://${deploymentHost}`;
  return "https://www.reworth.com.ng";
}

export const SITE_ORIGIN = resolveSiteOrigin().replace(/\/$/, "");

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1"
).replace(/\/$/, "");

export const SITE_NAME = "ReWorth";
export const SITE_TAGLINE = "Lagos, your unused things are worth something.";
export const SITE_DESCRIPTION =
  "Buy, sell, swap or give away preloved items with verified neighbours in Lagos. Escrow-protected payments and safe public meetups.";

/** 1200×630, ~120 KB — small enough for WhatsApp to show it. */
export const DEFAULT_OG_IMAGE = {
  url: "/brand/og/reworth-og-v2.jpg",
  width: 1200,
  height: 630,
  alt: "ReWorth — Lagos, your unused things are worth something. Buy, sell, swap or gift.",
  type: "image/jpeg",
};

type OgImage = { url: string; width?: number; height?: number; alt?: string; type?: string };

/**
 * Full preview block. Next.js replaces (does not merge) `openGraph`/`twitter`
 * from parent layouts, so every page that customises them goes through here.
 */
export function previewMetadata({
  title,
  description,
  path,
  image = DEFAULT_OG_IMAGE,
}: {
  title: string;
  description: string;
  path?: string;
  image?: OgImage;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_NG",
      title,
      description,
      ...(path ? { url: path } : {}),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}

const CONDITION_LABELS: Record<string, string> = {
  NEW: "New",
  LIKE_NEW: "Like new",
  VERY_GOOD: "Very good",
  GOOD: "Good",
  FAIR: "Fair",
  FOR_PARTS: "For parts",
};

/** Public listing for previews. Short timeout so a slow API never stalls a crawler. */
export async function fetchListingForPreview(id: string): Promise<PublicListing | null> {
  try {
    const res = await fetch(`${API_URL}/listings/${encodeURIComponent(id)}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicListing;
  } catch {
    return null;
  }
}

function absolute(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${SITE_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

/**
 * Cover photo for previews. Prefers the original upload (JPEG/PNG), because
 * WhatsApp and some other apps do not render WebP preview images.
 */
function listingPreviewImage(listing: PublicListing): OgImage | null {
  const cover = [...(listing.images ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)[0];
  const v = cover?.variants;
  if (!v) return null;
  const url =
    (typeof v.original === "string" ? v.original : null) ??
    v.w1080?.webp ??
    v.w1600?.webp ??
    v.w640?.webp ??
    null;
  if (!url) return null;
  return {
    url: absolute(url),
    ...(cover.width && cover.height ? { width: cover.width, height: cover.height } : {}),
    alt: listing.title,
  };
}

function priceLine(listing: PublicListing): string {
  if (listing.sellingMode === "GIVE_AWAY") return "Free to a good home";
  if (listing.sellingMode === "SWAP") return "Up for swap";
  const price = formatNgn({ amountKobo: listing.priceKobo });
  return listing.negotiable ? `${price} · Negotiable` : price;
}

export function listingMetadata(listing: PublicListing): Metadata {
  const price = priceLine(listing);
  const condition = CONDITION_LABELS[listing.condition] ?? null;
  const place = [listing.community, listing.city ?? "Lagos"].filter(Boolean).join(", ");
  const title = `${listing.title} · ${price}`;
  const description = [
    [price, condition, place].filter(Boolean).join(" · "),
    "Inspect at a safe meetup and pay with ReWorth escrow protection.",
  ].join(". ");
  const path = `/listings/${encodeURIComponent(listing.id)}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    ...previewMetadata({
      title,
      description,
      path,
      image: listingPreviewImage(listing) ?? DEFAULT_OG_IMAGE,
    }),
  };
}
