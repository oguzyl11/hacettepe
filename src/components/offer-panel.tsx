"use client";

import { useActionState, useState } from "react";
import {
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";
import { LocaleLink as Link } from "@/components/locale-link";
import { InstagramLink } from "@/components/instagram-link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelOffer,
  confirmHandover,
  createOffer,
  rateSeller,
  respondOffer,
} from "@/app/actions/trade";
import { emptyActionState } from "@/lib/action-state";
import { useTranslation } from "@/lib/i18n/context";
import {
  getOfferStatusLabel,
  getOfferTypeLabel,
} from "@/lib/labels";
import type {
  Listing,
  ListingOffer,
  ViewerActiveItem,
} from "@/lib/listings";
import { signInHref } from "@/lib/locale";
import { cn, formatDate, formatPrice } from "@/lib/utils";
import type { OfferType } from "@prisma/client";

type OfferPanelProps = {
  listing: Listing;
  viewerId: string | null;
  offers: ListingOffer[];
  viewerActiveItems: ViewerActiveItem[];
  buyerSummary: {
    id: string;
    name: string;
    instagramHandle: string | null;
  } | null;
};

export function OfferPanel({
  listing,
  viewerId,
  offers,
  viewerActiveItems,
  buyerSummary,
}: OfferPanelProps) {
  const { t, locale } = useTranslation();
  const isOwner = viewerId !== null && viewerId === listing.owner.id;
  const isBuyer = viewerId !== null && viewerId === listing.buyerId;
  const acceptedOffer = offers.find((offer) => offer.status === "ACCEPTED") ?? null;
  const completedOffer =
    offers.find((offer) => offer.status === "COMPLETED") ?? null;
  const pendingOffers = offers.filter((offer) => offer.status === "PENDING");
  const pastOffers = offers.filter(
    (offer) => offer.status === "REJECTED" || offer.status === "CANCELLED",
  );
  const viewerPendingOffer = !isOwner
    ? pendingOffers.find((offer) => offer.sender.id === viewerId) ?? null
    : null;

  return (
    <section
      id="teklif-paneli"
      className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="inline-flex items-center gap-2 text-base font-bold text-[#0b1c30]">
          <ArrowLeftRight className="size-4 text-[#760009]" />
          {t.trades.panelTitle}
        </h2>
        <Link
          href="/takaslarim"
          className="text-xs font-semibold text-[#760009] hover:underline"
        >
          {t.common.nav.myTrades}
        </Link>
      </div>

      {/* COMPLETED / SOLD STATE */}
      {listing.status === "SOLD" ? (
        <div className="mt-4 space-y-4">
          {isBuyer ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
              <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                {t.trades.completedForBuyerTitle}
              </p>
              {listing.soldAt ? (
                <p className="mt-1 text-xs text-emerald-800">
                  {t.trades.completedDate.replace(
                    "{date}",
                    formatDate(listing.soldAt, locale),
                  )}
                </p>
              ) : null}
              {completedOffer ? (
                <OfferSummaryChips offer={completedOffer} />
              ) : null}
              <div className="mt-4 border-t border-emerald-200/80 pt-3">
                {listing.ratingScore !== null ? (
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                    <Star className="size-4 fill-amber-500 text-amber-500" />
                    {t.trades.yourRating.replace(
                      "{score}",
                      String(listing.ratingScore),
                    )}
                  </p>
                ) : (
                  <RateSellerForm itemId={listing.id} />
                )}
              </div>
            </div>
          ) : isOwner ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
              <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                {t.trades.completedForSellerTitle}
              </p>
              {buyerSummary ? (
                <p className="mt-1 text-xs text-emerald-900">
                  {t.trades.buyerLabel}:{" "}
                  <Link
                    href={`/profil/${buyerSummary.id}`}
                    className="font-bold underline"
                  >
                    {buyerSummary.name}
                  </Link>
                </p>
              ) : null}
              {listing.soldAt ? (
                <p className="mt-1 text-xs text-emerald-800">
                  {t.trades.completedDate.replace(
                    "{date}",
                    formatDate(listing.soldAt, locale),
                  )}
                </p>
              ) : null}
              {completedOffer ? (
                <OfferSummaryChips offer={completedOffer} />
              ) : null}
              {listing.ratingScore !== null ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                  <Star className="size-4 fill-amber-500 text-amber-500" />
                  {t.trades.receivedRating.replace(
                    "{score}",
                    String(listing.ratingScore),
                  )}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-100 p-4 text-sm font-medium text-slate-700">
              {t.trades.completedForPublic}
            </div>
          )}
        </div>
      ) : null}

      {/* RESERVED / ACCEPTED HANDOVER STATE */}
      {listing.status === "RESERVED" ? (
        <div className="mt-4 space-y-4">
          {acceptedOffer && (isOwner || viewerId === acceptedOffer.sender.id) ? (
            <ActiveHandoverCard
              offer={acceptedOffer}
              isOwner={isOwner}
              ownerName={listing.owner.name}
              ownerId={listing.owner.id}
              ownerInstagram={listing.owner.instagramHandle}
            />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="inline-flex items-center gap-2 font-semibold">
                <Clock className="size-4 shrink-0" />
                {t.trades.reservedNotice}
              </p>
            </div>
          )}
        </div>
      ) : null}

      {/* ACTIVE LISTING STATE */}
      {listing.status === "ACTIVE" ? (
        <div className="mt-4 space-y-4">
          {!viewerId ? (
            <Button asChild className="w-full">
              <Link href={signInHref(locale, `/ilan/${listing.id}`)}>
                {t.trades.signInToOffer}
              </Link>
            </Button>
          ) : isOwner ? (
            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                {t.trades.incomingOffers} ({pendingOffers.length})
              </h3>
              {pendingOffers.length === 0 ? (
                <p className="rounded-xl bg-[#f8f9ff] p-4 text-sm text-[#59413e]">
                  {t.trades.noIncomingOffers}
                </p>
              ) : (
                <ul className="space-y-3">
                  {pendingOffers.map((offer) => (
                    <IncomingOfferCard key={offer.id} offer={offer} />
                  ))}
                </ul>
              )}
            </div>
          ) : viewerPendingOffer ? (
            <PendingSentOfferCard offer={viewerPendingOffer} />
          ) : (
            <CreateOfferForm
              listing={listing}
              viewerActiveItems={viewerActiveItems}
            />
          )}
        </div>
      ) : null}

      {/* PAST OFFERS (OWNER OR SENDER HISTORY) */}
      {pastOffers.length > 0 ? (
        <details className="mt-4 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-slate-800">
            {t.trades.pastOffers} ({pastOffers.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {pastOffers.map((offer) => (
              <li
                key={offer.id}
                className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    {offer.sender.name} · {getOfferTypeLabel(offer.offerType, locale)}
                  </span>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                    {getOfferStatusLabel(offer.status, locale)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-slate-500">{offer.message}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function OfferSummaryChips({ offer }: { offer: ListingOffer }) {
  const { t, locale } = useTranslation();
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 font-semibold text-slate-800">
        {offer.offerType === "PURCHASE" ? (
          <Banknote className="size-3.5 text-emerald-700" />
        ) : (
          <ArrowLeftRight className="size-3.5 text-[#760009]" />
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
          className="rounded-full bg-[#eff4ff] px-2.5 py-1 font-semibold text-[#0058be] hover:underline"
        >
          {t.trades.offeredItemLabel}: {offer.offeredItem.title}
        </Link>
      ) : null}
    </div>
  );
}

function CreateOfferForm({
  listing,
  viewerActiveItems,
}: {
  listing: Listing;
  viewerActiveItems: ViewerActiveItem[];
}) {
  const { t, locale } = useTranslation();
  const [state, action, pending] = useActionState(createOffer, emptyActionState);
  const defaultType: OfferType =
    listing.listingType === "SALE" ? "PURCHASE" : "TRADE";
  const [offerType, setOfferType] = useState<OfferType>(defaultType);

  const allowBoth = listing.listingType === "BOTH";

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="itemId" value={listing.id} />
      <input type="hidden" name="offerType" value={offerType} />

      {allowBoth ? (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#eff4ff] p-1">
          <button
            type="button"
            onClick={() => setOfferType("TRADE")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors",
              offerType === "TRADE"
                ? "bg-[#760009] text-white shadow-sm"
                : "text-[#59413e] hover:text-[#0b1c30]",
            )}
          >
            <ArrowLeftRight className="size-3.5" />
            {t.trades.offerTypeTrade}
          </button>
          <button
            type="button"
            onClick={() => setOfferType("PURCHASE")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors",
              offerType === "PURCHASE"
                ? "bg-[#760009] text-white shadow-sm"
                : "text-[#59413e] hover:text-[#0b1c30]",
            )}
          >
            <Banknote className="size-3.5" />
            {t.trades.offerTypePurchase}
          </button>
        </div>
      ) : (
        <p className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4ff] px-3 py-1 text-xs font-bold text-[#760009]">
          {offerType === "PURCHASE" ? (
            <Banknote className="size-3.5" />
          ) : (
            <ArrowLeftRight className="size-3.5" />
          )}
          {getOfferTypeLabel(offerType, locale)}
        </p>
      )}

      {offerType === "TRADE" ? (
        <div className="space-y-1">
          <label
            htmlFor="offeredItemId"
            className="block text-xs font-semibold text-[#0b1c30]"
          >
            {t.trades.selectYourItem}
          </label>
          {viewerActiveItems.length > 0 ? (
            <select
              id="offeredItemId"
              name="offeredItemId"
              defaultValue=""
              className="h-10 w-full rounded-lg border border-slate-200 bg-[#f8f9ff] px-3 text-sm text-[#0b1c30] outline-none focus:border-[#760009]"
            >
              <option value="">{t.trades.noItemSelected}</option>
              {viewerActiveItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-[#59413e]">{t.trades.noActiveItemsHint}</p>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          <label
            htmlFor="offeredPrice"
            className="block text-xs font-semibold text-[#0b1c30]"
          >
            {t.trades.offeredPriceLabel} <span className="text-[#760009]">*</span>
          </label>
          <input
            id="offeredPrice"
            name="offeredPrice"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000000}
            required
            defaultValue={listing.price ?? ""}
            placeholder={t.newListing.pricePlaceholder}
            className="h-10 w-full rounded-lg border border-slate-200 bg-[#f8f9ff] px-3 text-sm font-semibold text-[#0b1c30] outline-none focus:border-[#760009]"
          />
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor="offer-message"
          className="block text-xs font-semibold text-[#0b1c30]"
        >
          {t.trades.offerMessageLabel} <span className="text-[#760009]">*</span>
        </label>
        <Textarea
          id="offer-message"
          name="message"
          required
          minLength={2}
          maxLength={1000}
          rows={3}
          placeholder={t.trades.offerMessagePlaceholder}
        />
      </div>

      {state.message ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-medium",
            state.success
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-700",
          )}
        >
          {state.message}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="h-11 w-full font-bold">
        {pending ? t.trades.sendingOffer : t.trades.sendOffer}
      </Button>
    </form>
  );
}

function PendingSentOfferCard({ offer }: { offer: ListingOffer }) {
  const { t, locale } = useTranslation();
  const [state, action, pending] = useActionState(cancelOffer, emptyActionState);

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-950">
          <Clock className="size-4 text-amber-700" />
          {t.trades.yourPendingOffer}
        </p>
        <span className="text-xs text-amber-800">
          {formatDate(offer.createdAt, locale)}
        </span>
      </div>
      <OfferSummaryChips offer={offer} />
      <p className="mt-2 text-sm leading-6 text-slate-800">{offer.message}</p>
      {state.message ? (
        <p
          className={cn(
            "mt-2 text-xs font-medium",
            state.success ? "text-emerald-700" : "text-red-700",
          )}
        >
          {state.message}
        </p>
      ) : null}
      <form action={action} className="mt-3">
        <input type="hidden" name="offerId" value={offer.id} />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {t.trades.withdrawOffer}
        </Button>
      </form>
    </div>
  );
}

function IncomingOfferCard({ offer }: { offer: ListingOffer }) {
  const { t, locale } = useTranslation();
  const [state, action, pending] = useActionState(respondOffer, emptyActionState);

  return (
    <li className="rounded-xl border border-slate-200 bg-[#f8f9ff] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-full bg-[#991b1b] text-xs font-bold text-white">
            {offer.sender.name.slice(0, 1).toLocaleUpperCase("tr")}
          </span>
          <div>
            <Link
              href={`/profil/${offer.sender.id}`}
              className="text-sm font-bold text-[#0b1c30] hover:text-[#760009]"
            >
              {offer.sender.name}
            </Link>
            <p className="text-[11px] text-slate-500">
              {formatDate(offer.createdAt, locale)}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#760009] shadow-xs">
          {getOfferTypeLabel(offer.offerType, locale)}
        </span>
      </div>

      <OfferSummaryChips offer={offer} />
      <p className="mt-2.5 text-sm leading-6 text-[#0b1c30]">{offer.message}</p>

      {state.message ? (
        <p
          className={cn(
            "mt-2 text-xs font-medium",
            state.success ? "text-emerald-700" : "text-red-700",
          )}
        >
          {state.message}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <form action={action}>
          <input type="hidden" name="offerId" value={offer.id} />
          <input type="hidden" name="decision" value="accept" />
          <Button type="submit" size="sm" disabled={pending}>
            {t.trades.acceptOffer}
          </Button>
        </form>
        <form action={action}>
          <input type="hidden" name="offerId" value={offer.id} />
          <input type="hidden" name="decision" value="reject" />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            {t.trades.rejectOffer}
          </Button>
        </form>
        {offer.sender.instagramHandle ? (
          <InstagramLink
            handle={offer.sender.instagramHandle}
            label={t.profile.viewInstagram}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          />
        ) : null}
      </div>
    </li>
  );
}

function ActiveHandoverCard({
  offer,
  isOwner,
  ownerName,
  ownerId,
  ownerInstagram,
}: {
  offer: ListingOffer;
  isOwner: boolean;
  ownerName: string;
  ownerId: string;
  ownerInstagram: string | null;
}) {
  const { t } = useTranslation();
  const [confirmState, confirmAction, confirmPending] = useActionState(
    confirmHandover,
    emptyActionState,
  );
  const [cancelState, cancelAction, cancelPending] = useActionState(
    cancelOffer,
    emptyActionState,
  );

  const sellerConfirmed = Boolean(offer.sellerConfirmedAt);
  const buyerConfirmed = Boolean(offer.buyerConfirmedAt);
  const viewerConfirmed = isOwner ? sellerConfirmed : buyerConfirmed;
  const otherConfirmed = isOwner ? buyerConfirmed : sellerConfirmed;
  const counterpartyId = isOwner ? offer.sender.id : ownerId;
  const counterpartyName = isOwner ? offer.sender.name : ownerName;
  const counterpartyInstagram = isOwner
    ? offer.sender.instagramHandle
    : ownerInstagram;

  return (
    <div className="space-y-3 rounded-xl border border-blue-200 bg-[#eff4ff] p-4">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#0058be]" />
        <div>
          <p className="text-sm font-bold text-[#0b1c30]">
            {t.trades.activeDealTitle}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-[#59413e]">
            {t.trades.activeDealHint}
          </p>
        </div>
      </div>

      <div className="rounded-lg bg-white p-3 text-xs">
        <p className="text-slate-500">
          {t.trades.counterparty}:{" "}
          <Link
            href={`/profil/${counterpartyId}`}
            className="font-bold text-[#0b1c30] hover:text-[#760009]"
          >
            {counterpartyName}
          </Link>
        </p>
        <OfferSummaryChips offer={offer} />
        <p className="mt-2 text-slate-700">{offer.message}</p>
        {counterpartyInstagram ? (
          <InstagramLink
            handle={counterpartyInstagram}
            label={t.profile.viewInstagram}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          />
        ) : null}
      </div>

      <div className="space-y-1.5 rounded-lg bg-white/80 p-3 text-xs">
        <p
          className={cn(
            "flex items-center gap-2 font-semibold",
            sellerConfirmed ? "text-emerald-700" : "text-slate-600",
          )}
        >
          {sellerConfirmed ? (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          ) : (
            <Clock className="size-4 shrink-0 text-amber-600" />
          )}
          {sellerConfirmed ? t.trades.sellerConfirmed : t.trades.sellerPending}
        </p>
        <p
          className={cn(
            "flex items-center gap-2 font-semibold",
            buyerConfirmed ? "text-emerald-700" : "text-slate-600",
          )}
        >
          {buyerConfirmed ? (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          ) : (
            <Clock className="size-4 shrink-0 text-amber-600" />
          )}
          {buyerConfirmed ? t.trades.buyerConfirmed : t.trades.buyerPending}
        </p>
      </div>

      {otherConfirmed && !viewerConfirmed ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          {t.trades.otherPartyConfirmedAlert}
        </p>
      ) : null}

      {confirmState.message ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-medium",
            confirmState.success
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-700",
          )}
        >
          {confirmState.message}
        </p>
      ) : null}

      {cancelState.message ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs font-medium",
            cancelState.success
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-700",
          )}
        >
          {cancelState.message}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {viewerConfirmed ? (
          <span className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-100 px-3 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="size-4" />
            {t.trades.waitingOtherParty}
          </span>
        ) : (
          <form action={confirmAction} className="flex-1">
            <input type="hidden" name="offerId" value={offer.id} />
            <Button
              type="submit"
              disabled={confirmPending}
              className="h-10 w-full bg-emerald-700 text-xs font-bold hover:bg-emerald-800"
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              {isOwner ? t.trades.confirmAsSeller : t.trades.confirmAsBuyer}
            </Button>
          </form>
        )}

        <form action={cancelAction}>
          <input type="hidden" name="offerId" value={offer.id} />
          <Button
            type="submit"
            variant="outline"
            disabled={cancelPending}
            className="h-10 text-xs"
          >
            <XCircle className="mr-1 size-4" />
            {t.trades.cancelDeal}
          </Button>
        </form>
      </div>
    </div>
  );
}

function RateSellerForm({ itemId }: { itemId: string }) {
  const { t } = useTranslation();
  const [state, action, pending] = useActionState(rateSeller, emptyActionState);

  return (
    <form action={action} className="space-y-2.5">
      <input type="hidden" name="itemId" value={itemId} />
      <p className="text-xs font-semibold text-emerald-900">
        {t.trades.ratePrompt}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`score-${itemId}`}>
          {t.itemDetail.rateSeller}
        </label>
        <select
          id={`score-${itemId}`}
          name="score"
          defaultValue="5"
          className="h-10 rounded-lg border border-emerald-300 bg-white px-3 text-sm font-semibold text-slate-900"
        >
          {[5, 4, 3, 2, 1].map((score) => (
            <option key={score} value={score}>
              {"★".repeat(score)} ({score} / 5)
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" disabled={pending} className="h-10">
          {t.itemDetail.rateSeller}
        </Button>
      </div>
      {state.message ? (
        <p
          className={cn(
            "text-xs font-medium",
            state.success ? "text-emerald-800" : "text-red-700",
          )}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
