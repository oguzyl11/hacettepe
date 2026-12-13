import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_CATALOG_PAGE,
  MAX_CATALOG_QUERY_LENGTH,
  hasActiveCatalogFilters,
  parseCatalogFilterState,
  parseCatalogSearchParams,
  patchCatalogFilters,
  serializeCatalogQuery,
} from "./catalog-query.ts";

test("parseCatalogFilterState ignores invalid enums and clamps page", () => {
  const parsed = parseCatalogFilterState({
    kategori: "INVALID",
    durum: "BROKEN",
    tur: "FREE",
    q: "  hesap makinesi  ",
    sayfa: "-5",
  });

  assert.deepEqual(parsed, {
    category: undefined,
    condition: undefined,
    listingType: undefined,
    query: "hesap makinesi",
    page: 1,
  });

  const maxPage = parseCatalogFilterState({ sayfa: "999999" });
  assert.equal(maxPage.page, MAX_CATALOG_PAGE);

  const longQuery = parseCatalogFilterState({ q: "a".repeat(250) });
  assert.equal(longQuery.query?.length, MAX_CATALOG_QUERY_LENGTH);
});

test("serializeCatalogQuery produces canonical query strings and omits page 1", () => {
  const query = serializeCatalogQuery({
    category: "KITAP",
    condition: "YENI_GIBI",
    listingType: "BOTH",
    query: "lineer",
    page: 1,
  });
  assert.equal(query, "tur=BOTH&kategori=KITAP&durum=YENI_GIBI&q=lineer");

  const pageTwo = serializeCatalogQuery({
    category: "KITAP",
    page: 2,
  });
  assert.equal(pageTwo, "kategori=KITAP&sayfa=2");

  const empty = serializeCatalogQuery({ page: 1 });
  assert.equal(empty, "");
});

test("patchCatalogFilters resets pagination to page 1", () => {
  const patched = patchCatalogFilters(
    { category: "KITAP", listingType: "TRADE", page: 4 },
    { listingType: "BOTH" },
  );

  assert.deepEqual(patched, {
    category: "KITAP",
    listingType: "BOTH",
    page: 1,
  });
});

test("parseCatalogSearchParams round-trips URLSearchParams", () => {
  const params = new URLSearchParams("kategori=ELEKTRONIK&tur=SALE&sayfa=3");
  const parsed = parseCatalogSearchParams(params);

  assert.deepEqual(parsed, {
    category: "ELEKTRONIK",
    condition: undefined,
    listingType: "SALE",
    query: undefined,
    page: 3,
  });
  assert.equal(hasActiveCatalogFilters(parsed), true);
  assert.equal(hasActiveCatalogFilters({ page: 2 }), false);
});
