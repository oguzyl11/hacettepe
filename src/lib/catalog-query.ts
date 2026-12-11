import type {
  ItemCategory,
  ItemCondition,
  ListingType,
} from "@prisma/client";

export const MAX_CATALOG_QUERY_LENGTH = 100;
export const MAX_CATALOG_PAGE = 500;

const VALID_CATEGORIES: readonly ItemCategory[] = [
  "KITAP",
  "ELEKTRONIK",
  "GIYIM",
  "EV_ESYASI",
  "SPOR",
  "KIRTASIYE",
  "DIGER",
];

const VALID_CONDITIONS: readonly ItemCondition[] = [
  "AZ_KULLANILMIS",
  "ORTA_KULLANILMIS",
  "COK_KULLANILMIS",
  "YENI_GIBI",
];

const VALID_LISTING_TYPES: readonly ListingType[] = ["TRADE", "SALE", "BOTH"];

export type CatalogQueryParams = {
  kategori?: string;
  durum?: string;
  tur?: string;
  q?: string;
  sayfa?: string;
};

export type CatalogFilterState = {
  category?: ItemCategory;
  condition?: ItemCondition;
  listingType?: ListingType;
  query?: string;
  page: number;
};

function isValidCategory(value: string): value is ItemCategory {
  return VALID_CATEGORIES.some((item) => item === value);
}

function isValidCondition(value: string): value is ItemCondition {
  return VALID_CONDITIONS.some((item) => item === value);
}

function isValidListingType(value: string): value is ListingType {
  return VALID_LISTING_TYPES.some((item) => item === value);
}

export function parseCatalogFilterState(
  raw: CatalogQueryParams,
): CatalogFilterState {
  const category =
    raw.kategori && isValidCategory(raw.kategori) ? raw.kategori : undefined;
  const condition =
    raw.durum && isValidCondition(raw.durum) ? raw.durum : undefined;
  const listingType =
    raw.tur && isValidListingType(raw.tur) ? raw.tur : undefined;
  const trimmedQuery = raw.q?.trim().slice(0, MAX_CATALOG_QUERY_LENGTH);
  const query = trimmedQuery ? trimmedQuery : undefined;
  const parsedPage = Number.parseInt(raw.sayfa ?? "1", 10);
  const page = Number.isFinite(parsedPage)
    ? Math.min(MAX_CATALOG_PAGE, Math.max(1, parsedPage))
    : 1;

  return { category, condition, listingType, query, page };
}

export function parseCatalogSearchParams(
  params: Pick<URLSearchParams, "get">,
): CatalogFilterState {
  return parseCatalogFilterState({
    kategori: params.get("kategori") ?? undefined,
    durum: params.get("durum") ?? undefined,
    tur: params.get("tur") ?? undefined,
    q: params.get("q") ?? undefined,
    sayfa: params.get("sayfa") ?? undefined,
  });
}

export function serializeCatalogQuery(state: CatalogFilterState): string {
  const params = new URLSearchParams();
  if (state.listingType) params.set("tur", state.listingType);
  if (state.category) params.set("kategori", state.category);
  if (state.condition) params.set("durum", state.condition);
  if (state.query) params.set("q", state.query);
  if (state.page > 1) params.set("sayfa", String(state.page));
  return params.toString();
}

export function patchCatalogFilters(
  current: CatalogFilterState,
  patch: Partial<Omit<CatalogFilterState, "page">>,
): CatalogFilterState {
  return {
    ...current,
    ...patch,
    page: 1,
  };
}

export function hasActiveCatalogFilters(state: CatalogFilterState): boolean {
  return Boolean(
    state.category || state.condition || state.listingType || state.query,
  );
}
