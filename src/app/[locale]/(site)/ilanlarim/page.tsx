import { Suspense } from "react";
import { LocaleLink as Link } from "@/components/locale-link";
import { connection } from "next/server";
import { ArrowLeftRight, MessageCircle, Plus } from "lucide-react";
import { DeleteListingForm } from "@/components/delete-listing-form";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { getMyListings } from "@/lib/activity";
import { currentStudent } from "@/lib/current-student";
import {
  getCategoryLabel,
  getConditionLabel,
  getListingTypeLabel,
} from "@/lib/labels";
import { getServerDictionary } from "@/lib/i18n/server";
import { formatDate, formatPrice } from "@/lib/utils";

export default function MyListingsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <ListingsBody />
      </Suspense>
    </main>
  );
}

async function ListingsBody() {
  await connection();
  const [student, { t, locale }] = await Promise.all([
    currentStudent(),
    getServerDictionary(),
  ]);

  if (!student) {
    return (
      <SignInPrompt
        title={t.myListings.signInTitle}
        next="/ilanlarim"
      />
    );
  }

  const { items, unavailable } = await getMyListings(student.id);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            {t.myListings.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.myListings.activeCount.replace("{count}", String(items.length))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/takaslarim"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <ArrowLeftRight className="size-4 text-primary" />
            {t.common.nav.myTrades}
          </Link>
          <Link
            href="/ilan/yeni"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white"
          >
            <Plus className="size-4" />
            {t.common.nav.newListing}
          </Link>
        </div>
      </div>
      {unavailable ? (
        <p className="mt-6 rounded-xl border border-dashed border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          {t.catalog.unavailable}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          {t.myListings.empty}
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col rounded-xl border border-border bg-card p-4"
            >
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-bold tracking-wide text-slate-600 uppercase">
                  {getCategoryLabel(item.category, locale)}
                </span>
                <span className="rounded-full bg-secondary px-2 py-1 text-[10px] font-bold text-white">
                  {getConditionLabel(item.condition, locale)}
                </span>
                <span className="rounded-full bg-[#fff4ee] px-2 py-1 text-[10px] font-bold text-[#760009]">
                  {getListingTypeLabel(item.listingType, locale)}
                  {item.price !== null ? ` · ${formatPrice(item.price, locale)}` : ""}
                </span>
                {item.status === "SOLD" ? (
                  <span className="rounded-full bg-foreground px-2 py-1 text-[10px] font-bold text-white">
                    {t.itemDetail.sold}
                  </span>
                ) : item.status === "RESERVED" ? (
                  <span className="rounded-full bg-amber-400 px-2 py-1 text-[10px] font-bold text-slate-950">
                    {t.itemDetail.reserved}
                  </span>
                ) : null}
              </div>
              <Link
                href={`/ilan/${item.id}`}
                className="mt-3 font-display text-lg font-semibold hover:text-primary"
              >
                {item.title}
              </Link>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                {item.description}
              </p>
              <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ArrowLeftRight className="size-3.5 text-primary" />
                  {item._count.offers}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageCircle className="size-3.5" />
                  {item._count.comments}
                </span>
                <span className="ml-auto">
                  {formatDate(item.createdAt.toISOString(), locale)}
                </span>
              </div>
              {item.status === "RESERVED" ? (
                <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                  {t.itemDetail.cannotDeleteReserved}
                </p>
              ) : (
                <DeleteListingForm
                  itemId={item.id}
                  label={t.itemDetail.deleteListing}
                  size="sm"
                />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
