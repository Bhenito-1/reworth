import { formatNgn } from "@reworth/shared";
import { apiFetch } from "./api";
import { cityDisplayName } from "./communities";
import type {
  CategoryNode,
  HomeResponse,
  MeFavouritesResponse,
  NlSearchResponse,
  PublicListing,
  RadiusKm,
  SavedSearch,
  SearchFilters,
  SearchResult,
} from "./types";

export function radiusOptionsForCity(
  cityLabel = "Lagos",
): Array<{ label: string; value: RadiusKm | "all" }> {
  return [
    { label: "2 km", value: 2 },
    { label: "5 km", value: 5 },
    { label: "10 km", value: 10 },
    { label: "25 km", value: 25 },
    { label: `All ${cityLabel}`, value: "all" },
  ];
}

/** @deprecated Prefer radiusOptionsForCity — kept for callers that ignore city. */
export const RADIUS_OPTIONS = radiusOptionsForCity("Lagos");

export const SORT_OPTIONS: Array<{
  label: string;
  value: NonNullable<SearchFilters["sort"]>;
}> = [
  { label: "Newest", value: "newest" },
  { label: "Price ↑", value: "price_asc" },
  { label: "Price ↓", value: "price_desc" },
  { label: "Distance", value: "distance" },
];

/** Heuristic: long / conversational queries → NL search. */
export function looksLikeNaturalLanguage(query: string): boolean {
  const q = query.trim();
  if (!q) return false;
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length >= 5) return true;
  if (/[?]/.test(q)) return true;
  const nlHints =
    /\b(under|over|near|around|within|cheap|budget|looking for|i want|show me|find me|with delivery|verified)\b/i;
  return words.length >= 3 && nlHints.test(q);
}

/** Why a saved listing cannot be ordered, if it cannot. */
export function savedListingNote(listing: {
  status: string;
  sellingMode?: string;
  quantityAvailable?: number;
}): string | null {
  if (listing.status === "SOLD") return "Sold";
  if (listing.status === "RESERVED") return "Reserved";
  if (listing.status === "EXPIRED") return "No longer listed";
  if (
    listing.sellingMode === "SELL" &&
    (listing.quantityAvailable ?? 0) < 1
  ) {
    return "No units left";
  }
  return null;
}

export function savedListingCanCart(listing: {
  status: string;
  sellingMode?: string;
  quantityAvailable?: number;
}): boolean {
  return (
    listing.status === "LIVE" &&
    listing.sellingMode === "SELL" &&
    (listing.quantityAvailable ?? 0) > 0
  );
}

export function listingPriceLabel(listing: PublicListing): string {
  if (listing.sellingMode === "GIVE_AWAY") return "Free";
  if (listing.sellingMode === "SWAP") {
    return "Swap";
  }
  return formatNgn({ amountKobo: listing.priceKobo });
}

function appendParam(
  params: URLSearchParams,
  key: string,
  value: string | number | boolean | undefined | null,
) {
  if (value === undefined || value === null || value === "") return;
  params.set(key, String(value));
}

export function buildSearchQueryString(filters: SearchFilters): string {
  const params = new URLSearchParams();
  appendParam(params, "q", filters.q);
  appendParam(params, "categoryId", filters.categoryId);
  appendParam(params, "subcategoryId", filters.subcategoryId);
  appendParam(params, "priceMinKobo", filters.priceMinKobo);
  appendParam(params, "priceMaxKobo", filters.priceMaxKobo);
  appendParam(params, "condition", filters.condition);
  appendParam(params, "community", filters.community);
  appendParam(params, "city", filters.city);
  appendParam(params, "radiusKm", filters.radiusKm);
  appendParam(params, "lat", filters.lat);
  appendParam(params, "lng", filters.lng);
  if (filters.verifiedOnly) params.set("verifiedOnly", "true");
  if (filters.deliveryAvailable) params.set("deliveryAvailable", "true");
  appendParam(params, "listedAfter", filters.listedAfter);
  appendParam(params, "sort", filters.sort);
  appendParam(params, "cursor", filters.cursor);
  appendParam(params, "limit", filters.limit);
  const s = params.toString();
  return s ? `?${s}` : "";
}

export function searchFiltersFromParams(
  params: URLSearchParams,
): SearchFilters {
  const num = (k: string) => {
    const v = params.get(k);
    if (v == null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const bool = (k: string) => {
    const v = params.get(k);
    if (v == null) return undefined;
    return v === "true" || v === "1";
  };
  const radiusRaw = num("radiusKm");
  const radiusKm =
    radiusRaw === 2 ||
    radiusRaw === 5 ||
    radiusRaw === 10 ||
    radiusRaw === 25
      ? (radiusRaw as RadiusKm)
      : undefined;

  const sortRaw = params.get("sort");
  const sort =
    sortRaw === "newest" ||
    sortRaw === "price_asc" ||
    sortRaw === "price_desc" ||
    sortRaw === "distance"
      ? sortRaw
      : undefined;

  return {
    q: params.get("q") || undefined,
    categoryId: params.get("categoryId") || undefined,
    subcategoryId: params.get("subcategoryId") || undefined,
    priceMinKobo: num("priceMinKobo"),
    priceMaxKobo: num("priceMaxKobo"),
    condition: params.get("condition") || undefined,
    community: params.get("community") || undefined,
    city: (() => {
      const c = params.get("city");
      return c ? cityDisplayName(c) : undefined;
    })(),
    radiusKm,
    lat: num("lat"),
    lng: num("lng"),
    verifiedOnly: bool("verifiedOnly") || undefined,
    deliveryAvailable: bool("deliveryAvailable") || undefined,
    listedAfter: params.get("listedAfter") || undefined,
    sort,
  };
}

/** Strip empty values for URL sync / saved search payloads. */
export function compactFilters(filters: SearchFilters): SearchFilters {
  const out: SearchFilters = {};
  if (filters.q) out.q = filters.q;
  if (filters.categoryId) out.categoryId = filters.categoryId;
  if (filters.subcategoryId) out.subcategoryId = filters.subcategoryId;
  if (filters.priceMinKobo != null) out.priceMinKobo = filters.priceMinKobo;
  if (filters.priceMaxKobo != null) out.priceMaxKobo = filters.priceMaxKobo;
  if (filters.condition) out.condition = filters.condition;
  if (filters.community) out.community = filters.community;
  if (filters.city) out.city = filters.city;
  if (filters.radiusKm != null) out.radiusKm = filters.radiusKm;
  if (filters.lat != null) out.lat = filters.lat;
  if (filters.lng != null) out.lng = filters.lng;
  if (filters.verifiedOnly) out.verifiedOnly = true;
  if (filters.deliveryAvailable) out.deliveryAvailable = true;
  if (filters.listedAfter) out.listedAfter = filters.listedAfter;
  if (filters.sort) out.sort = filters.sort;
  return out;
}

/** True when URL/draft has a query or any filter — idle search page stays empty without this. */
export function searchHasCriteria(filters: SearchFilters): boolean {
  return Object.keys(compactFilters(filters)).length > 0;
}

export type FlatCategoryOption = {
  id: string;
  name: string;
  slug: string;
};

/** Parents rolled into another for a shorter sell/search picker. */
const CATEGORY_PARENT_MERGE: Record<string, string> = {
  "phones-tablets": "electronics",
  computers: "electronics",
  "home-appliances": "home-furniture",
  "office-equipment": "tools-equipment",
};

/** Quick-pick parents on the sell form (consolidated tree). */
export const SELL_FEATURED_PARENT_SLUGS = [
  "electronics",
  "home-furniture",
  "fashion",
  "vehicles",
  "children-baby",
  "sports-fitness",
  "other",
] as const;

type RawCategoryRow = {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  iconUrl: string | null;
  parentId?: string | null;
  children?: RawCategoryRow[];
};

const CATEGORY_ARRAY_KEYS = [
  "data",
  "categories",
  "items",
  "results",
] as const;

function asNonEmptyString(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function rawChildRows(row: Record<string, unknown>): unknown[] | null {
  for (const key of ["children", "subcategories", "subCategories"] as const) {
    const nested = row[key];
    if (Array.isArray(nested)) return nested;
  }
  return null;
}

function normalizeCategoryRow(row: unknown): RawCategoryRow | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const id =
    asNonEmptyString(record.id) ??
    asNonEmptyString(record.categoryId) ??
    asNonEmptyString(record.value);
  if (!id) return null;
  const name =
    asNonEmptyString(record.name) ??
    asNonEmptyString(record.label) ??
    asNonEmptyString(record.title) ??
    id;
  const slug =
    asNonEmptyString(record.slug) ??
    asNonEmptyString(record.code) ??
    slugFromName(name);
  const sortOrder =
    typeof record.sortOrder === "number" && Number.isFinite(record.sortOrder)
      ? record.sortOrder
      : 0;
  const iconUrl =
    typeof record.iconUrl === "string"
      ? record.iconUrl
      : record.iconUrl === null
        ? null
        : null;
  const parentId =
    asNonEmptyString(record.parentId) ??
    (record.parentId === null ? null : undefined);

  const childSource = rawChildRows(record);
  const children = childSource
    ? childSource
        .map((child) => normalizeCategoryRow(child))
        .filter((child): child is RawCategoryRow => child != null)
    : undefined;

  return {
    id,
    slug,
    name,
    sortOrder,
    iconUrl,
    parentId,
    children,
  };
}

function toCategoryNode(row: RawCategoryRow): CategoryNode {
  const children = row.children ?? [];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sortOrder: row.sortOrder,
    iconUrl: row.iconUrl,
    children: children.map((child) => ({
      id: child.id,
      slug: child.slug,
      name: child.name,
      sortOrder: child.sortOrder,
      iconUrl: child.iconUrl,
    })),
  };
}

function extractCategoryRows(body: unknown): RawCategoryRow[] {
  const arrays: unknown[][] = [];

  const collect = (value: unknown) => {
    if (!Array.isArray(value)) return;
    arrays.push(value);
  };

  if (Array.isArray(body)) {
    collect(body);
  } else if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of CATEGORY_ARRAY_KEYS) {
      collect(record[key]);
    }
  }

  const preferred =
    arrays.find((rows) => rows.length > 0) ??
    arrays.find((rows) => Array.isArray(rows));
  if (!preferred) return [];

  return preferred
    .map((row) => normalizeCategoryRow(row))
    .filter((row): row is RawCategoryRow => row != null);
}

function buildCategoryTree(rows: RawCategoryRow[]): CategoryNode[] {
  const hasNestedChildren = rows.some((row) => (row.children?.length ?? 0) > 0);
  if (hasNestedChildren) {
    return rows
      .filter((row) => row.parentId == null)
      .map((row) => toCategoryNode(row));
  }

  const hasParentLinks = rows.some(
    (row) => typeof row.parentId === "string" && row.parentId.length > 0,
  );
  if (!hasParentLinks) {
    return rows.map((row) => toCategoryNode({ ...row, children: [] }));
  }

  const byId = new Map<string, RawCategoryRow>();
  for (const row of rows) {
    byId.set(row.id, { ...row, children: [] });
  }
  const roots: RawCategoryRow[] = [];
  for (const row of rows) {
    const current = byId.get(row.id)!;
    if (row.parentId && byId.has(row.parentId)) {
      byId.get(row.parentId)!.children!.push(current);
      continue;
    }
    roots.push(current);
  }
  return roots.map((row) => toCategoryNode(row));
}

function parseCategoryList(body: unknown): CategoryNode[] {
  const rows = extractCategoryRows(body);
  if (rows.length === 0) return [];
  return buildCategoryTree(rows);
}

export function consolidateCategoryTree(nodes: CategoryNode[]): CategoryNode[] {
  if (!Array.isArray(nodes) || nodes.length === 0) return [];
  const map = new Map(
    nodes.map((n) => [
      n.slug,
      { ...n, children: [...(n.children ?? [])] },
    ]),
  );
  for (const [fromSlug, toSlug] of Object.entries(CATEGORY_PARENT_MERGE)) {
    const from = map.get(fromSlug);
    const to = map.get(toSlug);
    if (!from || !to) continue;
    to.children.push(...from.children);
    map.delete(fromSlug);
  }
  return [...map.values()].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function flattenCategoryOptions(
  nodes: CategoryNode[],
): FlatCategoryOption[] {
  const out: FlatCategoryOption[] = [];
  for (const parent of nodes) {
    const children = parent.children ?? [];
    if (children.length > 0) {
      for (const child of children) {
        out.push({
          id: child.id,
          name: `${parent.name} · ${child.name}`,
          slug: child.slug,
        });
      }
    } else {
      out.push({
        id: parent.id,
        name: parent.name,
        slug: parent.slug,
      });
    }
  }
  return out;
}

export async function fetchCategories(): Promise<CategoryNode[]> {
  const body = await apiFetch<unknown>("/categories");
  return parseCategoryList(body);
}

export async function fetchHome(
  params: {
    community?: string;
    city?: string;
    radiusKm?: RadiusKm;
    lat?: number;
    lng?: number;
  },
  token?: string | null,
): Promise<HomeResponse> {
  const qs = buildSearchQueryString({
    community: params.community,
    city: params.city,
    radiusKm: params.radiusKm,
    lat: params.lat,
    lng: params.lng,
  });
  return apiFetch<HomeResponse>(`/home${qs}`, { token });
}

export async function searchListings(
  filters: SearchFilters,
  token?: string | null,
): Promise<SearchResult> {
  const qs = buildSearchQueryString(filters);
  return apiFetch<SearchResult>(`/search${qs}`, { token });
}

export async function searchNl(
  body: { query: string; lat?: number; lng?: number },
  token?: string | null,
): Promise<NlSearchResponse> {
  return apiFetch<NlSearchResponse>("/search/nl", {
    method: "POST",
    token,
    body,
  });
}

export async function favouriteListing(
  id: string,
  token: string,
): Promise<{ ok: boolean; favouriteId: string }> {
  return apiFetch(`/listings/${id}/favourite`, {
    method: "POST",
    token,
  });
}

export async function unfavouriteListing(
  id: string,
  token: string,
): Promise<{ ok: boolean }> {
  return apiFetch(`/listings/${id}/favourite`, {
    method: "DELETE",
    token,
  });
}

export async function getMeFavourites(
  token: string,
): Promise<MeFavouritesResponse> {
  return apiFetch<MeFavouritesResponse>("/me/favourites", { token });
}

export async function followSeller(
  id: string,
  token: string,
): Promise<{ ok: boolean }> {
  return apiFetch(`/users/${id}/follow`, { method: "POST", token });
}

export async function unfollowSeller(
  id: string,
  token: string,
): Promise<{ ok: boolean }> {
  return apiFetch(`/users/${id}/follow`, { method: "DELETE", token });
}

export async function listSavedSearches(
  token: string,
): Promise<SavedSearch[]> {
  return apiFetch<SavedSearch[]>("/me/saved-searches", { token });
}

export async function createSavedSearch(
  token: string,
  name: string,
  filters: Record<string, unknown>,
): Promise<SavedSearch> {
  return apiFetch<SavedSearch>("/me/saved-searches", {
    method: "POST",
    token,
    body: { name, filters },
  });
}

export async function deleteSavedSearch(
  token: string,
  id: string,
): Promise<{ ok: boolean }> {
  return apiFetch(`/me/saved-searches/${id}`, {
    method: "DELETE",
    token,
  });
}

export type UpdateSavedSearchBody = {
  name?: string;
  filters?: Record<string, unknown>;
  paused?: boolean;
  digestEnabled?: boolean;
  newMatchesCount?: number;
};

export async function updateSavedSearch(
  token: string,
  id: string,
  body: UpdateSavedSearchBody,
): Promise<SavedSearch> {
  return apiFetch<SavedSearch>(`/me/saved-searches/${id}`, {
    method: "PATCH",
    token,
    body,
  });
}

const LOC_KEY = "rw_discovery_location";

export type DiscoveryLocation = {
  city: string;
  community: string;
  radiusKm: RadiusKm | "all";
};

export function loadDiscoveryLocation(): DiscoveryLocation {
  if (typeof window === "undefined") {
    return { city: "lagos", community: "", radiusKm: "all" };
  }
  try {
    const raw = localStorage.getItem(LOC_KEY);
    if (!raw) return { city: "lagos", community: "", radiusKm: "all" };
    const parsed = JSON.parse(raw) as DiscoveryLocation;
    return {
      city: parsed.city || "lagos",
      community: parsed.community ?? "",
      radiusKm: parsed.radiusKm ?? "all",
    };
  } catch {
    return { city: "lagos", community: "", radiusKm: "all" };
  }
}

export function saveDiscoveryLocation(loc: DiscoveryLocation): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOC_KEY, JSON.stringify(loc));
}
