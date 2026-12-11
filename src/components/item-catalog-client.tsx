"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Loader2, SlidersHorizontal, X } from "lucide-react";
import { ItemCard } from "@/components/item-card";
import {
  hasActiveCatalogFilters,
  parseCatalogSearchParams,
  patchCatalogFilters,
  serializeCatalogQuery,
  type CatalogFilterState,
} from "@/lib/catalog-query";
import { useTranslation } from "@/lib/i18n/context";
import {
  categories,
  conditions,
  getCategoryLabel,
  getConditionLabel,
  getListingTypeLabel,
  listingTypes,
} from "@/lib/labels";
import type { CatalogQuery } from "@/lib/listings";
import { localizePath } from "@/lib/locale";
import { cn } from "@/lib/utils";

const CACHE_TTL_MS = 30_000;
const MAX_CACHE_ENTRIES = 30;
const STICKY_HEADER_OFFSET_PX = 88;

type CacheEntry = {
  data: CatalogQuery;
  expiresAt: number;
};

function getCachedCatalog(
  cache: Map<string, CacheEntry>,
  key: string,
): CatalogQuery | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedCatalog(
  cache: Map<string, CacheEntry>,
  key: string,
  data: CatalogQuery,
) {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function fetchCatalogListings(
  queryKey: string,
  signal: AbortSignal,
): Promise<CatalogQuery> {
  const url = queryKey ? `/api/listings?${queryKey}` : "/api/listings";
  const response = await fetch(url, { signal });
  if (!response.ok) {
    return {
      listings: [],
      total: 0,
      page: 1,
      pageCount: 1,
      unavailable: true,
    };
  }
  const payload: unknown = await response.json();
  if (
    !payload ||
    typeof payload !== "object" ||
    !("listings" in payload) ||
    !Array.isArray(payload.listings)
  ) {
    return {
      listings: [],
      total: 0,
      page: 1,
      pageCount: 1,
      unavailable: true,
    };
  }
  return payload as CatalogQuery;
}

export function ItemCatalogClient({
  initialFilters,
  initialData,
}: {
  initialFilters: CatalogFilterState;
  initialData: CatalogQuery;
}) {
  const { locale, t } = useTranslation();
  const searchParams = useSearchParams();
  const initialKey = useMemo(
    () => serializeCatalogQuery(initialFilters),
    [initialFilters],
  );
  const filters = useMemo(
    () => parseCatalogSearchParams(searchParams),
    [searchParams],
  );
  const queryKey = useMemo(() => serializeCatalogQuery(filters), [filters]);

  const [resolved, setResolved] = useState<{
    key: string;
    data: CatalogQuery;
  }>(() => ({
    key: initialKey,
    data: initialData,
  }));
  const [isLoading, setIsLoading] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(() =>
    hasActiveCatalogFilters(initialFilters),
  );

  const cacheRef = useRef<Map<string, CacheEntry>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const lastSyncedKeyRef = useRef(initialKey);
  const catalogSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!initialData.unavailable) {
      setCachedCatalog(cacheRef.current, initialKey, initialData);
    }
  }, [initialKey, initialData]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (queryKey === lastSyncedKeyRef.current) return;
    lastSyncedKeyRef.current = queryKey;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    void (async () => {
      const cached = getCachedCatalog(cacheRef.current, queryKey);
      if (cached) {
        setResolved({ key: queryKey, data: cached });
        setIsLoading(false);
        return;
      }
      if (queryKey === initialKey) {
        setResolved({ key: queryKey, data: initialData });
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const result = await fetchCatalogListings(queryKey, controller.signal);
        if (!controller.signal.aborted) {
          if (!result.unavailable) {
            setCachedCatalog(cacheRef.current, queryKey, result);
          }
          setResolved({ key: queryKey, data: result });
          setIsLoading(false);
        }
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setResolved({
            key: queryKey,
            data: {
              listings: [],
              total: 0,
              page: filters.page,
              pageCount: 1,
              unavailable: true,
            },
          });
          setIsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [queryKey, initialKey, initialData, filters.page]);

  function applyFilters(
    nextFilters: CatalogFilterState,
    options?: { scrollToCatalog?: boolean },
  ) {
    const nextKey = serializeCatalogQuery(nextFilters);
    if (nextKey === lastSyncedKeyRef.current && resolved.key === nextKey) {
      return;
    }

    lastSyncedKeyRef.current = nextKey;
    const nextUrl = localizePath(locale, nextKey ? `/?${nextKey}` : "/");
    window.history.replaceState(null, "", nextUrl);

    if (options?.scrollToCatalog && catalogSectionRef.current) {
      const top = catalogSectionRef.current.getBoundingClientRect().top;
      if (top < STICKY_HEADER_OFFSET_PX) {
        catalogSectionRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }

    const cached = getCachedCatalog(cacheRef.current, nextKey);
    if (cached) {
      abortRef.current?.abort();
      setResolved({ key: nextKey, data: cached });
      setIsLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);

    void fetchCatalogListings(nextKey, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.unavailable) {
          setCachedCatalog(cacheRef.current, nextKey, result);
        }
        setResolved({ key: nextKey, data: result });
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setResolved({
            key: nextKey,
            data: {
              listings: [],
              total: 0,
              page: nextFilters.page,
              pageCount: 1,
              unavailable: true,
            },
          });
          setIsLoading(false);
        }
      });
  }

  const { listings, total, pageCount, unavailable } = resolved.data;
  const page = filters.page;
  const filtered = hasActiveCatalogFilters(filters);

  const filterBody = (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          {t.catalog.listingType}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <FilterPill
            active={!filters.listingType}
            onClick={() =>
              applyFilters(patchCatalogFilters(filters, { listingType: undefined }))
            }
          >
            {t.catalog.all}
          </FilterPill>
          {listingTypes.map((item) => (
            <FilterPill
              key={item}
              active={filters.listingType === item}
              onClick={() =>
                applyFilters(patchCatalogFilters(filters, { listingType: item }))
              }
            >
              {getListingTypeLabel(item, locale)}
            </FilterPill>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          {t.catalog.category}
        </p>
        <div className="space-y-0.5 text-xs">
          <FilterRow
            active={!filters.category}
            onClick={() =>
              applyFilters(patchCatalogFilters(filters, { category: undefined }))
            }
          >
            {t.catalog.all}
          </FilterRow>
          {categories.map((item) => (
            <FilterRow
              key={item}
              active={filters.category === item}
              onClick={() =>
                applyFilters(patchCatalogFilters(filters, { category: item }))
              }
            >
              {getCategoryLabel(item, locale)}
            </FilterRow>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          {t.catalog.condition}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <FilterPill
            active={!filters.condition}
            onClick={() =>
              applyFilters(patchCatalogFilters(filters, { condition: undefined }))
            }
          >
            {t.catalog.all}
          </FilterPill>
          {conditions.map((item) => (
            <FilterPill
              key={item}
              active={filters.condition === item}
              onClick={() =>
                applyFilters(patchCatalogFilters(filters, { condition: item }))
              }
            >
              {getConditionLabel(item, locale)}
            </FilterPill>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid items-start gap-5 md:grid-cols-4 md:gap-6">
      <aside className="md:col-span-1">
        {/* Mobile collapsible filters */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              className="flex flex-1 cursor-pointer items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900">
                <SlidersHorizontal className="size-4 text-primary" />
                {t.catalog.filters}
              </span>
              <ChevronDown
                className={cn(
                  "size-4 text-slate-500 transition-transform",
                  mobileOpen && "rotate-180",
                )}
              />
            </button>
            {filtered ? (
              <button
                type="button"
                onClick={() => applyFilters({ page: 1 })}
                className="cursor-pointer text-xs font-semibold text-primary hover:underline"
              >
                {t.catalog.clearFilters}
              </button>
            ) : null}
          </div>
          {mobileOpen ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {filterBody}
            </div>
          ) : null}
        </div>

        {/* Desktop sticky sidebar */}
        <div className="hidden space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm md:sticky md:top-28 md:block">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900">
              <SlidersHorizontal className="size-4 text-primary" />
              {t.catalog.filters}
            </h2>
            {filtered ? (
              <button
                type="button"
                onClick={() => applyFilters({ page: 1 })}
                className="cursor-pointer text-xs font-semibold text-primary hover:underline"
              >
                {t.catalog.clearFilters}
              </button>
            ) : null}
          </div>
          {filterBody}
        </div>
      </aside>

      <section
        ref={catalogSectionRef}
        aria-busy={isLoading}
        className="space-y-4 scroll-mt-24 md:col-span-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm sm:px-5 sm:py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900">
              {t.catalog.currentListings}
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              {isLoading ? (
                <Loader2 className="size-3 animate-spin text-primary" />
              ) : null}
              {t.catalog.listingsCount.replace("{count}", String(total))}
            </span>
            {filters.query ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {t.catalog.searchResult.replace("{query}", filters.query)}
                <button
                  type="button"
                  onClick={() =>
                    applyFilters(
                      patchCatalogFilters(filters, { query: undefined }),
                    )
                  }
                  className="cursor-pointer rounded-full p-0.5 hover:bg-primary/20"
                  title={t.search.clearSearch}
                  aria-label={t.search.clearSearch}
                >
                  <X className="size-3" />
                </button>
              </span>
            ) : null}
          </div>
        </div>

        <div
          className={cn(
            "transition-opacity duration-150",
            isLoading && "opacity-60",
          )}
        >
          {unavailable ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
              <p className="font-display text-lg font-semibold">
                {t.catalog.unavailable}
              </p>
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
              <p className="font-display text-lg font-semibold">
                {filters.query
                  ? t.catalog.noSearchResults.replace("{query}", filters.query)
                  : t.catalog.noListings}
              </p>
              {filters.query ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  <button
                    type="button"
                    onClick={() =>
                      applyFilters(
                        patchCatalogFilters(filters, { query: undefined }),
                      )
                    }
                    className="cursor-pointer font-semibold text-primary hover:underline"
                  >
                    {t.catalog.clearSearch}
                  </button>{" "}
                  {t.catalog.orBrowseCategories}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
              {listings.map((listing) => (
                <ItemCard
                  key={listing.id}
                  listing={listing}
                  locale={locale}
                  soldLabel={t.itemDetail.sold}
                  reservedLabel={t.itemDetail.reserved}
                  scoreLabel={t.profile.score}
                  locationLabel={t.common.location}
                  viewLabel={t.catalog.viewListing}
                />
              ))}
            </div>
          )}
        </div>

        {pageCount > 1 ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() =>
                applyFilters(
                  { ...filters, page: Math.max(1, page - 1) },
                  { scrollToCatalog: true },
                )
              }
              className={cn(
                "cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold transition-colors hover:bg-slate-50",
                (page <= 1 || isLoading) && "pointer-events-none opacity-40",
              )}
            >
              {t.catalog.previous}
            </button>
            <p className="text-muted-foreground">
              {t.catalog.pageStatus
                .replace("{page}", String(page))
                .replace("{pages}", String(pageCount))}
            </p>
            <button
              type="button"
              disabled={page >= pageCount || isLoading}
              onClick={() =>
                applyFilters(
                  { ...filters, page: Math.min(pageCount, page + 1) },
                  { scrollToCatalog: true },
                )
              }
              className={cn(
                "cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold transition-colors hover:bg-slate-50",
                (page >= pageCount || isLoading) &&
                  "pointer-events-none opacity-40",
              )}
            >
              {t.catalog.next}
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function FilterRow({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left transition-colors",
        active
          ? "bg-primary/10 font-bold text-primary"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
      )}
    >
      {active ? <span className="size-1.5 rounded-full bg-primary" /> : null}
      {children}
    </button>
  );
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-primary text-white shadow-sm"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200",
      )}
    >
      {children}
    </button>
  );
}
