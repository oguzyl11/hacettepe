import { ItemCatalogClient } from "@/components/item-catalog-client";
import {
  parseCatalogFilterState,
  serializeCatalogQuery,
  type CatalogQueryParams,
} from "@/lib/catalog-query";
import { getCatalogListings } from "@/lib/listings";

export async function ItemCatalog({
  searchParams,
}: {
  searchParams: Promise<CatalogQueryParams>;
}) {
  const params = await searchParams;
  const initialFilters = parseCatalogFilterState(params);
  const initialData = await getCatalogListings({
    category: initialFilters.category,
    condition: initialFilters.condition,
    listingType: initialFilters.listingType,
    query: initialFilters.query,
    page: initialFilters.page,
  });
  const initialKey = serializeCatalogQuery(initialFilters);

  return (
    <ItemCatalogClient
      key={initialKey}
      initialFilters={initialFilters}
      initialData={initialData}
    />
  );
}
