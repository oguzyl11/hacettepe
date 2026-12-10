"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import {
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  Clock,
  Inbox,
  Send,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";
import { LocaleLink as Link } from "@/components/locale-link";
import { InstagramLink } from "@/components/instagram-link";
import { Button } from "@/components/ui/button";
import {
  cancelOffer,
  confirmHandover,
  respondOffer,
} from "@/app/actions/trade";
import { emptyActionState } from "@/lib/action-state";
import type {
  CompletedTradeRecord,
  TradeOfferRecord,
} from "@/lib/activity";
import { useTranslation } from "@/lib/i18n/context";
import {
  getListingTypeLabel,
  getOfferStatusLabel,
  getOfferTypeLabel,
} from "@/lib/labels";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { OfferStatus } from "@prisma/client";

type TabKey = "incoming" | "sent" | "completed";

const statusBadgeTone: Record<OfferStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  REJECTED: "bg-slate-200 text-slate-700",
  CANCELLED: "bg-slate-200 text-slate-700",
};

export function TradesDashboard({
  viewerId,
  incoming,
  sent,
  completed,
}: {
  viewerId: string;
  incoming: TradeOfferRecord[];
  sent: TradeOfferRecord[];
  completed: CompletedTradeRecord[];
}) {
  const { t } = useTranslation();
  const initialTab: TabKey =
    incoming.some((o) => o.status === "PENDING" || o.status === "ACCEPTED")
      ? "incoming"
      : sent.some((o) => o.status === "ACCEPTED" || o.status === "PENDING")
        ? "sent"
        : completed.length > 0
          ? "completed"
          : "incoming";
  const [tab, setTab] = useState<TabKey>(initialTab);

  const tabs: {
    key: TabKey;
    label: string;
    count: number;
    icon: typeof Inbox;
  }[] = [
    { key: "incoming", label: t.trades.tabIncoming, count: incoming.length, icon: Inbox },
    { key: "sent", label: t.trades.tabSent, count: sent.length, icon: Send },
    {
      key: "completed",
      label: t.trades.tabCompleted,
      count: completed.length,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            {t.trades.dashboardTitle}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.trades.dashboardSubtitle}
          </p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors",
              tab === entry.key
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <entry.icon className="size-4" />
            {entry.label}
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-bold",
                tab === entry.key
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700",
              )}
            >
              {entry.count}
            </span>
          </button>
        ))}
      </div>

      {tab === "incoming" ? (
        incoming.length === 0 ? (
          <EmptyBox message={t.trades.emptyIncoming} />
        ) : (
          <ul className="space-y-4">
            {incoming.map((offer) => (
              <OfferDashboardCard
                key={offer.id}
                offer={offer}
                viewerId={viewerId}
                direction="incoming"
              />
            ))}
          </ul>
        )
      ) : null}

      {tab === "sent" ? (
        sent.length === 0 ? (
          <EmptyBox message={t.trades.emptySent} />
        ) : (
          <ul className="space-y-4">
            {sent.map((offer) => (
              <OfferDashboardCard
                key={offer.id}
                offer={offer}
                viewerId={viewerId}
                direction="sent"
              />
            ))}
          </ul>
        )
      ) : null}

      {tab === "completed" ? (
        completed.length === 0 ? (
          <EmptyBox message={t.trades.emptyCompleted} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {completed.map((record) => (
              <CompletedTradeCard
                key={`${record.role}-${record.itemId}`}
                record={record}
              />
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

function EmptyBox({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-14 text-center text-sm text-muted-foreground">
      {message}
    </p>
  );
}

function OfferDashboardCard({
  offer,
  viewerId,
  direction,
}: {
  offer: TradeOfferRecord;
  viewerId: string;
  direction: "incoming" | "sent";
}) {
  const { t, locale } = useTranslation();
  const [respondState, respondAction, respondPending] = useActionState(
    respondOffer,
    emptyActionState,
  );
  const [confirmState, confirmAction, confirmPending] = useActionState(
    confirmHandover,
    emptyActionState,
  );
  const [cancelState, cancelAction, cancelPending] = useActionState(
    cancelOffer,
    emptyActionState,
  );

  const isOwner = viewerId === offer.item.ownerId;
  const sellerConfirmed = Boolean(offer.sellerConfirmedAt);
  const buyerConfirmed = Boolean(offer.buyerConfirmedAt);
  const viewerConfirmed = isOwner ? sellerConfirmed : buyerConfirmed;
  const otherConfirmed = isOwner ? buyerConfirmed : sellerConfirmed;
  const counterpartyId = isOwner ? offer.sender.id : offer.item.ownerId;
  const counterpartyName = isOwner ? offer.sender.name : offer.item.ownerName;
  const counterpartyInstagram = isOwner
    ? offer.sender.instagramHandle
    : offer.item.ownerInstagram;

  const feedback =
    respondState.message || confirmState.message || cancelState.message;
  const feedbackSuccess =
    (respondState.message && respondState.success) ||
    (confirmState.message && confirmState.success) ||
    (cancelState.message && cancelState.success);

  return (
    <li className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Link
          href={`/ilan/${offer.item.id}`}
          className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:size-20"
        >
          {offer.item.image ? (
            <Image
              src={offer.item.image}
              alt={offer.item.title}
              fill
              sizes="(min-width: 640px) 80px, 100vw"
              className="object-cover"
            />
          ) : null}
        </Link>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/ilan/${offer.item.id}`}
                className="font-display text-base font-bold text-slate-900 hover:text-primary"
              >
                {offer.item.title}
              </Link>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.trades.counterparty}:{" "}
                <Link
                  href={`/profil/${counterpartyId}`}
                  className="font-semibold text-slate-800 hover:text-primary"
                >
                  {counterpartyName}
                </Link>
                {" · "}
                {formatDate(offer.createdAt, locale)}
              </p>
            </div>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-bold",
                statusBadgeTone[offer.status],
              )}
            >
              {getOfferStatusLabel(offer.status, locale)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
              {offer.offerType === "PURCHASE" ? (
                <Banknote className="size-3.5 text-emerald-700" />
              ) : (
                <ArrowLeftRight className="size-3.5 text-primary" />
              )}
              {getOfferTypeLabel(offer.offerType, locale)}
            </span>
            {offer.offeredPrice !== null ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900">
                {formatPrice(offer.offeredPrice, locale)}
              </span>
            ) : null}
            {offer.offeredItem ? (
              <Link
                href={`/ilan/${offer.offeredItem.id}`}
                className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-800 hover:underline"
              >
                {t.trades.offeredItemLabel}: {offer.offeredItem.title}
              </Link>
            ) : null}
          </div>

          <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
            {offer.message}
          </p>

          {offer.status === "ACCEPTED" ? (
            <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs">
              <p className="inline-flex items-center gap-1.5 font-bold text-blue-950">
                <ShieldCheck className="size-4 text-blue-700" />
                {t.trades.activeDealTitle}
              </p>
              <div className="flex flex-wrap gap-3">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-semibold",
                    sellerConfirmed ? "text-emerald-700" : "text-slate-600",
                  )}
                >
                  {sellerConfirmed ? (
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                  ) : (
                    <Clock className="size-3.5 text-amber-600" />
                  )}
                  {sellerConfirmed
                    ? t.trades.sellerConfirmed
                    : t.trades.sellerPending}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-semibold",
                    buyerConfirmed ? "text-emerald-700" : "text-slate-600",
                  )}
                >
                  {buyerConfirmed ? (
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                  ) : (
                    <Clock className="size-3.5 text-amber-600" />
                  )}
                  {buyerConfirmed
                    ? t.trades.buyerConfirmed
                    : t.trades.buyerPending}
                </span>
              </div>
              {otherConfirmed && !viewerConfirmed ? (
                <p className="font-semibold text-amber-900">
                  {t.trades.otherPartyConfirmedAlert}
                </p>
              ) : null}
            </div>
          ) : null}

          {feedback ? (
            <p
              className={cn(
                "rounded-lg px-3 py-2 text-xs font-medium",
                feedbackSuccess
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-red-50 text-red-700",
              )}
            >
              {feedback}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {direction === "incoming" &&
            offer.status === "PENDING" &&
            offer.item.status === "ACTIVE" ? (
              <>
                <form action={respondAction}>
                  <input type="hidden" name="offerId" value={offer.id} />
                  <input type="hidden" name="decision" value="accept" />
                  <Button type="submit" size="sm" disabled={respondPending}>
                    {t.trades.acceptOffer}
                  </Button>
                </form>
                <form action={respondAction}>
                  <input type="hidden" name="offerId" value={offer.id} />
                  <input type="hidden" name="decision" value="reject" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={respondPending}
                  >
                    {t.trades.rejectOffer}
                  </Button>
                </form>
              </>
            ) : null}

            {direction === "sent" && offer.status === "PENDING" ? (
              <form action={cancelAction}>
                <input type="hidden" name="offerId" value={offer.id} />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={cancelPending}
                >
                  {t.trades.withdrawOffer}
                </Button>
              </form>
            ) : null}

            {offer.status === "ACCEPTED" ? (
              <>
                {viewerConfirmed ? (
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-100 px-3 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="size-4" />
                    {t.trades.waitingOtherParty}
                  </span>
                ) : (
                  <form action={confirmAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={confirmPending}
                      className="bg-emerald-700 hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="mr-1.5 size-4" />
                      {isOwner
                        ? t.trades.confirmAsSeller
                        : t.trades.confirmAsBuyer}
                    </Button>
                  </form>
                )}
                <form action={cancelAction}>
                  <input type="hidden" name="offerId" value={offer.id} />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={cancelPending}
                  >
                    <XCircle className="mr-1 size-4" />
                    {t.trades.cancelDeal}
                  </Button>
                </form>
              </>
            ) : null}

            {counterpartyInstagram ? (
              <InstagramLink
                handle={counterpartyInstagram}
                label={t.profile.viewInstagram}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              />
            ) : null}

            {offer.status === "COMPLETED" &&
            !isOwner &&
            offer.item.ratingScore === null ? (
              <Button asChild size="sm">
                <Link href={`/ilan/${offer.item.id}#teklif-paneli`}>
                  <Star className="mr-1.5 size-3.5" />
                  {t.trades.rateNow}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

function CompletedTradeCard({ record }: { record: CompletedTradeRecord }) {
  const { t, locale } = useTranslation();

  return (
    <li className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <Link
          href={`/ilan/${record.itemId}`}
          className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-slate-100"
        >
          {record.image ? (
            <Image
              src={record.image}
              alt={record.title}
              fill
              sizes="64px"
              className="object-cover"
            />
          ) : null}
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                record.role === "buyer"
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-slate-100 text-slate-700",
              )}
            >
              {record.role === "buyer" ? t.trades.roleBuyer : t.trades.roleSeller}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {getListingTypeLabel(record.listingType, locale)}
              {record.price !== null
                ? ` · ${formatPrice(record.price, locale)}`
                : ""}
            </span>
          </div>
          <Link
            href={`/ilan/${record.itemId}`}
            className="mt-1 block truncate font-display text-sm font-bold text-slate-900 hover:text-primary"
          >
            {record.title}
          </Link>
          {record.counterparty ? (
            <p className="mt-0.5 text-xs text-slate-500">
              {record.role === "buyer" ? t.trades.sellerLabel : t.trades.buyerLabel}:{" "}
              <Link
                href={`/profil/${record.counterparty.id}`}
                className="font-semibold text-slate-800 hover:text-primary"
              >
                {record.counterparty.name}
              </Link>
            </p>
          ) : null}
          {record.soldAt ? (
            <p className="mt-0.5 text-[11px] text-slate-400">
              {t.trades.completedDate.replace(
                "{date}",
                formatDate(record.soldAt, locale),
              )}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
        {record.ratingScore !== null ? (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
            <Star className="size-3.5 fill-amber-500 text-amber-500" />
            {(record.role === "buyer"
              ? t.trades.yourRating
              : t.trades.receivedRating
            ).replace("{score}", String(record.ratingScore))}
          </span>
        ) : record.role === "buyer" ? (
          <Link
            href={`/ilan/${record.itemId}#teklif-paneli`}
            className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
          >
            <Star className="size-3.5" />
            {t.trades.rateNow}
          </Link>
        ) : (
          <span className="text-slate-400">{t.profile.noScore}</span>
        )}
        <Link
          href={`/ilan/${record.itemId}`}
          className="font-semibold text-slate-700 hover:text-primary"
        >
          {t.catalog.viewListing}
        </Link>
      </div>
    </li>
  );
}
