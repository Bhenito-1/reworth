import { apiFetch, ApiError } from "./api";
import type { FulfilmentPreference } from "./fulfilment-preference";
import { computeProtectionFeeKobo } from "./orders";
import type { PublicListing } from "./types";

const GUEST_CART_KEY = "reworth:guest-cart";
const GUEST_CART_CHANGED_EVENT = "reworth-guest-cart-changed";

export function cartAddErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Could not add to cart";
}

export type CartListing = {
  id: string;
  title: string;
  priceKobo: number;
  status: string;
  sellingMode: string;
  sellerId: string;
  geoLat: number | null;
  geoLng: number | null;
  quantityAvailable: number;
  quantityTotal: number;
  fulfilmentPreference?: FulfilmentPreference | null;
  fulfilmentDelivery?: boolean;
  fulfilmentMeet?: boolean;
  images: { id: string; variants: Record<string, unknown> }[];
};

export type CartItem = {
  id: string;
  quantity: number;
  unavailable: boolean;
  createdAt: string;
  updatedAt: string;
  listing: CartListing;
};

function readGuestCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(GUEST_CART_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed as CartItem[] : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(GUEST_CART_CHANGED_EVENT));
}

function guestCartItem(listing: PublicListing, quantity: number): CartItem {
  const now = new Date().toISOString();
  return {
    id: `guest:${listing.id}`,
    quantity,
    unavailable: listing.status !== "LIVE" || quantity > (listing.quantityAvailable ?? 1),
    createdAt: now,
    updatedAt: now,
    listing: {
      id: listing.id,
      title: listing.title,
      priceKobo: listing.priceKobo,
      status: listing.status,
      sellingMode: listing.sellingMode,
      sellerId: listing.seller.id,
      geoLat: listing.geoLat,
      geoLng: listing.geoLng,
      quantityAvailable: listing.quantityAvailable ?? 1,
      quantityTotal: listing.quantityTotal ?? listing.quantityAvailable ?? 1,
      fulfilmentPreference: listing.fulfilmentPreference,
      fulfilmentDelivery: listing.fulfilmentDelivery,
      fulfilmentMeet: listing.fulfilmentMeet,
      images: listing.images.map(({ id, variants }) => ({ id, variants })),
    },
  };
}

export type CartQuoteLine = {
  listingId: string;
  sellerId: string;
  title: string;
  quantity: number;
  unitPriceKobo: number;
  itemSubtotalKobo: number;
  deliveryFeeKobo: number;
  protectionFeeKobo: number;
  lineTotalKobo: number;
};

export type CartQuote = {
  lines: CartQuoteLine[];
  deliveryBySeller: {
    sellerId: string;
    deliveryFeeKobo: number;
    distanceKm: number | null;
  }[];
  itemsSubtotalKobo: number;
  deliveryTotalKobo: number;
  protectionTotalKobo: number;
  grandTotalKobo: number;
};

/** Totals for cart checkout without delivery (e.g. meetup). Matches API per-line protection. */
export function computeCartItemTotals(
  items: { quantity: number; listing: { priceKobo: number } }[],
): {
  itemsSubtotalKobo: number;
  protectionTotalKobo: number;
  grandTotalKobo: number;
} {
  let itemsSubtotalKobo = 0;
  let protectionTotalKobo = 0;
  for (const item of items) {
    const itemSubtotalKobo = item.listing.priceKobo * item.quantity;
    itemsSubtotalKobo += itemSubtotalKobo;
    protectionTotalKobo += computeProtectionFeeKobo(itemSubtotalKobo);
  }
  return {
    itemsSubtotalKobo,
    protectionTotalKobo,
    grandTotalKobo: itemsSubtotalKobo + protectionTotalKobo,
  };
}

export function listCart(token?: string | null): Promise<CartItem[]> {
  if (!token) return Promise.resolve(readGuestCart());
  return apiFetch<CartItem[]>("/cart", { token });
}

export function addToCart(
  token: string | null,
  listingId: string,
  quantity = 1,
  listing?: PublicListing,
): Promise<CartItem> {
  if (!token) {
    if (!listing) return Promise.reject(new Error("Listing details are required for a guest cart"));
    const items = readGuestCart();
    const current = items.find((item) => item.listing.id === listingId);
    if (!current && items.length > 0) {
      return Promise.reject(new Error("Your cart can hold one item at a time. Remove the current item to add another."));
    }
    const saved = guestCartItem(listing, quantity);
    saved.createdAt = current?.createdAt ?? saved.createdAt;
    writeGuestCart(current
      ? items.map((item) => item.listing.id === listingId ? saved : item)
      : [...items, saved]);
    return Promise.resolve(saved);
  }
  return apiFetch<CartItem>("/cart/items", {
    method: "POST",
    token,
    body: { listingId, quantity },
  });
}

export function updateCartQuantity(
  token: string | null,
  listingId: string,
  quantity: number,
): Promise<CartItem> {
  if (!token) {
    const items = readGuestCart();
    const next = items.map((item) => item.listing.id === listingId
      ? { ...item, quantity, unavailable: quantity > item.listing.quantityAvailable, updatedAt: new Date().toISOString() }
      : item);
    writeGuestCart(next);
    const updated = next.find((item) => item.listing.id === listingId);
    return updated ? Promise.resolve(updated) : Promise.reject(new Error("Cart item not found"));
  }
  return apiFetch<CartItem>(`/cart/items/${listingId}`, {
    method: "PATCH",
    token,
    body: { quantity },
  });
}

export function removeFromCart(
  token: string | null,
  listingId: string,
): Promise<{ removed: boolean }> {
  if (!token) {
    writeGuestCart(readGuestCart().filter((item) => item.listing.id !== listingId));
    return Promise.resolve({ removed: true });
  }
  return apiFetch(`/cart/items/${listingId}`, { method: "DELETE", token });
}

export async function migrateGuestCart(token: string): Promise<void> {
  const items = readGuestCart();
  if (!items.length) return;
  for (const item of items) await addToCart(token, item.listing.id, item.quantity);
  writeGuestCart([]);
}

export function quoteCart(
  token: string,
  body: {
    toLat: number;
    toLng: number;
    deliveryLine1?: string;
    deliveryCommunity?: string;
    deliveryCity?: string;
  },
): Promise<CartQuote> {
  return apiFetch<CartQuote>("/cart/quote", { method: "POST", token, body });
}

export function checkoutCart(
  token: string,
  body: {
    fulfilmentMethod: "DELIVERY";
    toLat: number;
    toLng: number;
    deliveryAddress: string;
    deliveryLine1?: string;
    deliveryCommunity?: string;
    deliveryCity?: string;
  },
): Promise<{
  checkoutId: string;
  orders: { id: string }[];
  quote: CartQuote;
}> {
  return apiFetch("/cart/checkout", { method: "POST", token, body });
}
