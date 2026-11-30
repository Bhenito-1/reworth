"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { nairaToKobo } from "@reworth/shared";
import {
  Button,
  Chip,
  EmptyState,
  Input,
  Skeleton,
  Toast,
} from "@reworth/ui-web";
import { DiscoveryListingCard } from "../../components/discovery/DiscoveryListingCard";
import { ApiError, apiFetch } from "../../lib/api";
import { getAccessToken } from "../../lib/auth";
import { addToCart, cartAddErrorMessage } from "../../lib/cart";
import { areaChoices, FALLBACK_AREAS } from "../../lib/areas";
import { cityDisplayName, normalizeCityKey } from "../../lib/communities";
import {
  SORT_OPTIONS,
  buildSearchQueryString,
  compactFilters,
  createSavedSearch,
  fetchCategories,
  favouriteListing,
  looksLikeNaturalLanguage,
  radiusOptionsForCity,
  searchFiltersFromParams,
  searchHasCriteria,
  searchListings,
  searchNl,
  unfavouriteListing,
} from "../../lib/discovery";
import { getRegion, listRegions, type RegionCity } from "../../lib/region";
import { CONDITIONS, CONDITION_LABELS, listingPdpHref } from "../../lib/listings";
import type { AreaChoice } from "../../lib/areas";
import type {
  CategoryNode,
  MeResponse,
  PublicListing,
  RadiusKm,
  SearchFilters,
  SearchResult,
} from "../../lib/types";

const filterControlClass =
  "w-full min-h-11 rounded-[var(--rw-radius)] border border-[var(--rw-border)] bg-[var(--rw-bg)] px-3 py-2.5 text-base sm:min-h-10 sm:py-2 sm:text-sm";

function filtersToUrl(filters: SearchFilters, nl?: boolean): string {
  const compact = compactFilters(filters);
  const qs = buildSearchQueryString(compact);
  const useNl = Boolean(filters.q?.trim() && nl);
  if (!useNl) return `/search${qs || ""}`;
  const params = new URLSearchParams(qs.startsWith("?") ? qs.slice(1) : qs);
  params.set("nl", "1");
  return `/search?${params.toString()}`;
}

function filtersMatchUrl(
  filters: SearchFilters,
  params: URLSearchParams,
  nl: boolean,
): boolean {
  const fromUrl = searchFiltersFromParams(params);
  const urlNl = params.get("nl") === "1";
  const a = buildSearchQueryString(compactFilters(filters));
  const b = buildSearchQueryString(compactFilters(fromUrl));
  const effectiveNl = Boolean(filters.q?.trim() && nl);
  return a === b && effectiveNl === urlNl;
}

export default function SearchPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [draft, setDraft] = useState<SearchFilters>(() =>
    searchFiltersFromParams(new URLSearchParams(searchParams.toString())),
  );
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [useNl, setUseNl] = useState(() => searchParams.get("nl") === "1");
  const [chips, setChips] = useState<string[]>([]);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [favourites, setFavourites] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{
    message: string;
    tone?: "info" | "success" | "warn" | "error";
  } | null>(null);
  const [savingSearch, setSavingSearch] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [cities, setCities] = useState<RegionCity[]>([]);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [communityAreas, setCommunityAreas] = useState<AreaChoice[]>([]);

  const cityLabel = useMemo(
    () => cityDisplayName(draft.city || "Lagos"),
    [draft.city],
  );
  const cityKey = normalizeCityKey(draft.city || "lagos");

  useEffect(() => {
    if (normalizeCityKey(draft.city || "lagos") === "lagos") return;
    setDraft((current) => ({ ...current, city: "Lagos", community: undefined }));
  }, [draft.city]);

  useEffect(() => {
    let cancelled = false;
  void getRegion(cityKey).then((region) => {
      if (cancelled) return;
      const source =
        region?.areas?.length && region.areas.length > 0
          ? region.areas
          : (FALLBACK_AREAS[cityKey] ?? []);
      setCommunityAreas(areaChoices(cityKey, source));
    });
    return () => {
      cancelled = true;
    };
  }, [cityKey]);
  const radiusOptions = useMemo(
    () => radiusOptionsForCity(cityLabel),
    [cityLabel],
  );

  const activeUrlFilters = useMemo(
    () =>
      searchFiltersFromParams(
        new URLSearchParams(searchParams.toString()),
      ),
    [searchParams],
  );
  const showResults = searchHasCriteria(activeUrlFilters);

  const exploreReturnPath = useMemo(() => {
    const qs = searchParams.toString();
    return qs ? `/search?${qs}` : "/search";
  }, [searchParams]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    let cancelled = false;
    void apiFetch<MeResponse>("/me", { token })
      .then((me) => {
        if (!cancelled) setMeId(me.id);
      })
      .catch(() => {
        if (!cancelled) setMeId(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void listRegions()
      .then(setCities)
      .catch(() => undefined);
    void fetchCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === draft.categoryId) ?? null,
    [categories, draft.categoryId],
  );
  const subcategoryOptions = selectedCategory?.children ?? [];

  const priceMinNaira =
    draft.priceMinKobo != null ? String(draft.priceMinKobo / 100) : "";
  const priceMaxNaira =
    draft.priceMaxKobo != null ? String(draft.priceMaxKobo / 100) : "";

  const runSearch = useCallback(
    async (
      filters: SearchFilters,
      opts?: { nl?: boolean; append?: boolean; prevItems?: PublicListing[] },
    ) => {
      const token = getAccessToken();
      const nl = Boolean(opts?.nl);
      if (!opts?.append) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }
      try {
        if (nl && filters.q && !opts?.append) {
          const nlRes = await searchNl(
            { query: filters.q, lat: filters.lat, lng: filters.lng },
            token,
          );
          setChips(nlRes.interpreted.chips ?? []);
          const merged = {
            ...compactFilters(nlRes.interpreted.filters),
            community:
              filters.community ?? nlRes.interpreted.filters.community,
            radiusKm: filters.radiusKm ?? nlRes.interpreted.filters.radiusKm,
          };
          setDraft((d) => ({ ...d, ...merged, q: filters.q }));
          setResult(nlRes.results);
        } else {
          if (!opts?.append) setChips([]);
          const res = await searchListings(
            { ...compactFilters(filters), limit: 24 },
            token,
          );
          if (opts?.append && opts.prevItems) {
            setResult({
              ...res,
              items: [...opts.prevItems, ...res.items],
            });
          } else {
            setResult(res);
          }
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Search failed");
        if (!opts?.append) setResult(null);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  useEffect(() => {
    const filters = searchFiltersFromParams(
      new URLSearchParams(searchParams.toString()),
    );
    const nlFlag = searchParams.get("nl") === "1";
    setDraft(filters);
    setQuery(filters.q ?? "");
    setUseNl(nlFlag);
    if (!searchHasCriteria(filters)) {
      setLoading(false);
      setLoadingMore(false);
      setError(null);
      setChips([]);
      setResult(null);
      return;
    }
    void runSearch(filters, {
      nl: nlFlag || looksLikeNaturalLanguage(filters.q ?? ""),
    });
  }, [searchParams, runSearch]);

  function currentSearchFilters(): SearchFilters {
    return { ...draft, q: query.trim() || undefined };
  }

  function applyAndNavigate(next: SearchFilters, nl?: boolean) {
    const compact = compactFilters(next);
    const q = next.q?.trim();
    const useNlSearch = Boolean(q && (nl ?? useNl));
    router.push(filtersToUrl(compact, useNlSearch));
  }

  function priceRangeInvalid(): boolean {
    return (
      draft.priceMinKobo != null &&
      draft.priceMaxKobo != null &&
      draft.priceMaxKobo < draft.priceMinKobo
    );
  }

  function applyFiltersFromDraft() {
    if (priceRangeInvalid()) {
      setPriceError("Maximum must be higher than the minimum.");
      return;
    }
    setPriceError(null);
    const q = query.trim() || undefined;
    const nl = Boolean(q && (useNl || looksLikeNaturalLanguage(q)));
    applyAndNavigate({ ...draft, q }, nl);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    applyFiltersFromDraft();
  }

  function updateDraft<K extends keyof SearchFilters>(
    key: K,
    value: SearchFilters[K],
  ) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function toggleFavourite(listing: PublicListing) {
    const token = getAccessToken();
    if (!token) {
      setToast({ message: "Sign in to save listings", tone: "warn" });
      router.push("/");
      return;
    }
    const isFav = favourites.has(listing.id);
    setFavourites((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(listing.id);
      else next.add(listing.id);
      return next;
    });
    try {
      if (isFav) await unfavouriteListing(listing.id, token);
      else await favouriteListing(listing.id, token);
      setToast({
        message: isFav ? "Removed from wishlist" : "Added to wishlist",
        tone: "success",
      });
    } catch (err) {
      setFavourites((prev) => {
        const next = new Set(prev);
        if (isFav) next.add(listing.id);
        else next.delete(listing.id);
        return next;
      });
      setToast({
        message:
          err instanceof ApiError ? err.message : "Could not update save",
        tone: "error",
      });
    }
  }

  async function addListingToCart(listing: PublicListing) {
    const token = getAccessToken();
    if (!token) {
      setToast({ message: "Sign in to use the cart", tone: "warn" });
      router.push("/");
      return;
    }
    try {
      await addToCart(token, listing.id, 1);
      setToast({ message: "Added to cart", tone: "success" });
    } catch (err) {
      setToast({ message: cartAddErrorMessage(err), tone: "error" });
    }
  }

  async function saveCurrentSearch() {
    if (!result || result.items.length === 0) return;
    const token = getAccessToken();
    if (!token) {
      setToast({ message: "Sign in to save searches", tone: "warn" });
      router.push("/");
      return;
    }
    const filters = compactFilters({ ...draft, q: query.trim() || undefined });
    const name =
      filters.q?.slice(0, 40) ||
      [filters.city, filters.community, filters.condition]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 40) ||
      "Saved search";
    setSavingSearch(true);
    try {
      await createSavedSearch(token, name, filters as Record<string, unknown>);
      setToast({ message: "Search saved", tone: "success" });
    } catch (err) {
      setToast({
        message:
          err instanceof ApiError ? err.message : "Could not save search",
        tone: "error",
      });
    } finally {
      setSavingSearch(false);
    }
  }

  async function loadMore() {
    if (!result?.nextCursor || loadingMore) return;
    await runSearch(
      {
        ...draft,
        q: query.trim() || undefined,
        cursor: result.nextCursor,
      },
      { nl: false, append: true, prevItems: result.items },
    );
  }

  function removeChip(chip: string) {
    setChips((c) => c.filter((x) => x !== chip));
    setUseNl(false);
    applyAndNavigate({ ...draft, q: query.trim() || undefined }, false);
  }

  return (
    <main className="min-h-[100dvh] bg-[var(--rw-bg)] text-[var(--rw-ink)]">
      <header data-scroll-mask-bar className="sticky top-14 z-30 border-b border-[var(--rw-border)]/70 bg-[var(--rw-bg)] backdrop-blur-md lg:top-[var(--rw-nav-offset,0px)]">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <form
            onSubmit={onSubmit}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap"
            role="search"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What do you need?"
              aria-label="Search"
              className="min-h-11 min-w-0 flex-1 basis-full rounded-[var(--rw-radius)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)] px-3 py-2 text-base sm:basis-0 sm:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rw-accent)]"
            />
            <label className="hidden items-center gap-1 text-xs text-[var(--rw-ink-muted)] sm:flex">
              <input
                type="checkbox"
                checked={useNl}
                onChange={(e) => setUseNl(e.target.checked)}
                className="accent-[var(--rw-accent)]"
              />
              NL
            </label>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="min-h-11 w-full sm:w-auto"
              disabled={priceRangeInvalid()}
            >
              <span className="sm:hidden">Search</span>
              <span className="hidden sm:inline">Search items</span>
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-3 py-4 sm:gap-8 sm:px-6 sm:py-6 lg:grid-cols-[minmax(0,16.5rem)_1fr] xl:grid-cols-[minmax(0,15rem)_1fr]">
        <aside
          aria-label="Filters"
          className="h-fit space-y-4 rounded-[var(--rw-radius-lg)] border border-[var(--rw-border)] bg-[var(--rw-bg-elevated)]/80 p-4 sm:p-5 lg:sticky lg:top-[calc(3.5rem+var(--rw-nav-offset,0px))] lg:max-h-[calc(100dvh-4.5rem)] lg:overflow-y-auto"
        >
          <h2 className="text-sm font-semibold text-[var(--rw-ink-muted)]">
            Filters
          </h2>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="f-city">
              State
            </label>
            <select
              id="f-city"
              value={normalizeCityKey(draft.city || "lagos")}
              onChange={(e) => {
                const nextCity = normalizeCityKey(e.target.value);
                const label = cityDisplayName(nextCity);
                const allowed = areaChoices(
                  nextCity,
                  FALLBACK_AREAS[nextCity] ?? [],
                ).map((a) => a.value);
                const community =
                  draft.community && allowed.includes(draft.community)
                    ? draft.community
                    : undefined;
                setDraft((d) => ({
                  ...d,
                  city: label,
                  community,
                }));
              }}
              className={filterControlClass}
            >
              {(cities.length
                ? cities
                : [{ key: "lagos", displayName: "Lagos" }]
              ).map((c) => (
                <option key={c.key} value={normalizeCityKey(c.key || c.city)}>
                  {c.displayName || c.key}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="f-category">
              Category
            </label>
            <select
              id="f-category"
              value={draft.categoryId ?? ""}
              onChange={(e) => {
                const id = e.target.value || undefined;
                setDraft((d) => ({
                  ...d,
                  categoryId: id,
                  subcategoryId: undefined,
                }));
              }}
              className={filterControlClass}
            >
              <option value="">Any</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {subcategoryOptions.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="f-subcategory">
                Subcategory
              </label>
              <select
                id="f-subcategory"
                value={draft.subcategoryId ?? ""}
                onChange={(e) =>
                  updateDraft("subcategoryId", e.target.value || undefined)
                }
                className={filterControlClass}
              >
                <option value="">All in category</option>
                {subcategoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="f-community">
              Community
            </label>
            <select
              id="f-community"
              value={draft.community ?? ""}
              onChange={(e) =>
                updateDraft("community", e.target.value || undefined)
              }
              className={filterControlClass}
            >
              <option value="">Any</option>
              {communityAreas.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">Radius</p>
            <div className="flex flex-wrap gap-1.5">
              {radiusOptions.map((opt) => (
                <Chip
                  key={String(opt.value)}
                  selected={
                    opt.value === "all"
                      ? draft.radiusKm == null
                      : draft.radiusKm === opt.value
                  }
                  onClick={() =>
                    updateDraft(
                      "radiusKm",
                      opt.value === "all"
                        ? undefined
                        : (opt.value as RadiusKm),
                    )
                  }
                >
                  {opt.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Min ₦"
              inputMode="numeric"
              value={priceMinNaira}
              onChange={(e) => {
                setPriceError(null);
                const raw = e.target.value.replace(/\D/g, "");
                if (!raw) {
                  updateDraft("priceMinKobo", undefined);
                  return;
                }
                updateDraft("priceMinKobo", nairaToKobo(Number(raw)));
              }}
            />
            <Input
              label="Max ₦"
              inputMode="numeric"
              value={priceMaxNaira}
              error={priceError ?? undefined}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                if (priceRangeInvalid()) {
                  e.preventDefault();
                  setPriceError("Maximum must be higher than the minimum.");
                } else {
                  setPriceError(null);
                }
              }}
              onChange={(e) => {
                setPriceError(null);
                const raw = e.target.value.replace(/\D/g, "");
                if (!raw) {
                  updateDraft("priceMaxKobo", undefined);
                  return;
                }
                updateDraft("priceMaxKobo", nairaToKobo(Number(raw)));
              }}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="f-condition">
              Condition
            </label>
            <select
              id="f-condition"
              value={draft.condition ?? ""}
              onChange={(e) =>
                updateDraft("condition", e.target.value || undefined)
              }
              className={filterControlClass}
            >
              <option value="">Any</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {CONDITION_LABELS[c] ?? c}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(draft.verifiedOnly)}
              onChange={(e) =>
                updateDraft(
                  "verifiedOnly",
                  e.target.checked ? true : undefined,
                )
              }
              className="accent-[var(--rw-accent)]"
            />
            Verified sellers
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(draft.deliveryAvailable)}
              onChange={(e) =>
                updateDraft(
                  "deliveryAvailable",
                  e.target.checked ? true : undefined,
                )
              }
              className="accent-[var(--rw-accent)]"
            />
            Delivery available
          </label>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="f-sort">
              Sort
            </label>
            <select
              id="f-sort"
              value={draft.sort ?? "newest"}
              onChange={(e) =>
                updateDraft(
                  "sort",
                  (e.target.value as SearchFilters["sort"]) || "newest",
                )
              }
              className={filterControlClass}
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="primary"
            className="min-h-11 w-full"
            disabled={priceRangeInvalid()}
            onClick={applyFiltersFromDraft}
          >
            Apply filters
          </Button>
          <Button
            variant="secondary"
            className="min-h-11 w-full"
            disabled={
              savingSearch ||
              !filtersMatchUrl(
                currentSearchFilters(),
                new URLSearchParams(searchParams.toString()),
                useNl,
              ) ||
              !result ||
              result.items.length === 0
            }
            onClick={() => void saveCurrentSearch()}
          >
            {savingSearch ? "Saving…" : "Save this search"}
          </Button>
        </aside>

        <section>
          {chips.length > 0 ? (
            <div className="mb-4" aria-live="polite">
              <p className="text-sm font-medium text-[var(--rw-ink-muted)]">
                Interpreted as:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <Chip
                    key={chip}
                    selected
                    onClick={() => removeChip(chip)}
                    aria-label={`Remove ${chip}`}
                  >
                    {chip} ×
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}

          {!showResults ? (
            <EmptyState
              title="Find what you need"
              description="Search above, or set filters and tap Apply."
            />
          ) : loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="aspect-[3/4] w-full max-h-52 rounded-[var(--rw-radius-lg)]"
                  label="Loading result"
                />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              title="Search failed"
              description={error}
              action={
                <Button
                  variant="primary"
                  onClick={() =>
                    void runSearch({
                      ...draft,
                      q: query.trim() || undefined,
                    })
                  }
                >
                  Retry
                </Button>
              }
            />
          ) : !result || result.items.length === 0 ? (
            <EmptyState
              title="No matches"
              description="Try different filters or a broader radius."
              action={
                <Link href="/">
                  <Button variant="secondary">Back home</Button>
                </Link>
              }
            />
          ) : (
            <>
              <p className="mb-4 text-sm text-[var(--rw-ink-muted)]">
                {result.total} result{result.total === 1 ? "" : "s"}
                {result.tookMs != null ? ` · ${result.tookMs}ms` : ""}
              </p>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {result.items.map((item) => {
                  const own = meId != null && item.seller.id === meId;
                  return (
                    <li key={item.id} className="min-w-0">
                      <DiscoveryListingCard
                        listing={item}
                        href={listingPdpHref(item.id, exploreReturnPath)}
                        favourited={favourites.has(item.id)}
                        onToggleFavourite={
                          own ? undefined : (l) => void toggleFavourite(l)
                        }
                        onAddToCart={
                          own ? undefined : (l) => void addListingToCart(l)
                        }
                      />
                    </li>
                  );
                })}
              </ul>
              {result.nextCursor ? (
                <div className="mt-8 flex justify-center">
                  <Button
                    variant="secondary"
                    disabled={loadingMore}
                    onClick={() => void loadMore()}
                  >
                    {loadingMore ? "Loading…" : "Load more"}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>

      {toast ? (
        <div className="fixed bottom-6 left-1/2 z-50 w-[min(100%-2rem,24rem)] -translate-x-1/2">
          <Toast
            message={toast.message}
            tone={toast.tone}
            onDismiss={() => setToast(null)}
          />
        </div>
      ) : null}
    </main>
  );
}
