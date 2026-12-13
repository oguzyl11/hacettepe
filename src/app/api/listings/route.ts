import { NextRequest, NextResponse, connection } from "next/server";
import { getCatalogListings } from "@/lib/listings";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { catalogQuerySchema } from "@/lib/validations";

const LISTINGS_RATE_LIMIT_MAX = 120;
const LISTINGS_RATE_LIMIT_WINDOW_MS = 60 * 1000;

export async function GET(request: NextRequest) {
  await connection();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (
    !rateLimit(
      `listings:${ip}`,
      LISTINGS_RATE_LIMIT_MAX,
      LISTINGS_RATE_LIMIT_WINDOW_MS,
    )
  ) {
    return NextResponse.json(
      {
        listings: [],
        total: 0,
        page: 1,
        pageCount: 1,
        unavailable: true,
        error: "rate_limited",
      },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = request.nextUrl;
  const parsed = catalogQuerySchema.safeParse({
    kategori: searchParams.get("kategori") ?? undefined,
    durum: searchParams.get("durum") ?? undefined,
    tur: searchParams.get("tur") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    sayfa: searchParams.get("sayfa") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        listings: [],
        total: 0,
        page: 1,
        pageCount: 1,
        unavailable: false,
        error: "invalid_query",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const data = await getCatalogListings({
      category: parsed.data.kategori,
      condition: parsed.data.durum,
      listingType: parsed.data.tur,
      query: parsed.data.q,
      page: parsed.data.sayfa,
    });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    logger.error("api.listings.read", error);
    return NextResponse.json(
      {
        listings: [],
        total: 0,
        page: parsed.data.sayfa,
        pageCount: 1,
        unavailable: true,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
