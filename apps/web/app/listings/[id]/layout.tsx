import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fetchListingForPreview, listingMetadata } from "../../../lib/seo";

/**
 * Server wrapper for the (client) listing page: gives each shared listing link
 * its own preview — title, price, area and cover photo.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await fetchListingForPreview(id);
  // Unknown/removed listing: fall back to the site-wide preview.
  return listing ? listingMetadata(listing) : {};
}

export default function ListingLayout({ children }: { children: ReactNode }) {
  return children;
}
