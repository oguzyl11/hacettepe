import assert from "node:assert/strict";
import test from "node:test";
import {
  applyRating,
  canCancelOffer,
  canConfirmHandover,
  canCreateOffer,
  canRate,
  canRespondOffer,
  isOfferTypeAllowed,
  resolveHandoverConfirmation,
  toPublicOwner,
} from "./trade.ts";

test("public owner drops email", () => {
  const owner = toPublicOwner(
    {
      id: "u1",
      name: "Ada",
      email: "ada@hacettepe.edu.tr",
      image: null,
      instagramHandle: "ada",
      preferredContact: "INSTAGRAM",
      ratingAverage: 4,
      ratingCount: 2,
      soldCount: 1,
    },
    "Student",
  );
  assert.equal("email" in owner, false);
  assert.equal(owner.name, "Ada");
});

test("offer type respects listing type", () => {
  assert.equal(isOfferTypeAllowed("TRADE", "TRADE"), true);
  assert.equal(isOfferTypeAllowed("TRADE", "PURCHASE"), false);
  assert.equal(isOfferTypeAllowed("SALE", "PURCHASE"), true);
  assert.equal(isOfferTypeAllowed("SALE", "TRADE"), false);
  assert.equal(isOfferTypeAllowed("BOTH", "TRADE"), true);
  assert.equal(isOfferTypeAllowed("BOTH", "PURCHASE"), true);
});

test("only non-owners without an active offer can propose on active items", () => {
  assert.equal(
    canCreateOffer({
      actorId: "buyer",
      ownerId: "seller",
      itemStatus: "ACTIVE",
      listingType: "BOTH",
      offerType: "TRADE",
      hasActiveOfferFromActor: false,
    }),
    true,
  );
  assert.equal(
    canCreateOffer({
      actorId: "seller",
      ownerId: "seller",
      itemStatus: "ACTIVE",
      listingType: "BOTH",
      offerType: "TRADE",
      hasActiveOfferFromActor: false,
    }),
    false,
  );
  assert.equal(
    canCreateOffer({
      actorId: "buyer",
      ownerId: "seller",
      itemStatus: "RESERVED",
      listingType: "BOTH",
      offerType: "PURCHASE",
      hasActiveOfferFromActor: false,
    }),
    false,
  );
  assert.equal(
    canCreateOffer({
      actorId: "buyer",
      ownerId: "seller",
      itemStatus: "ACTIVE",
      listingType: "BOTH",
      offerType: "PURCHASE",
      hasActiveOfferFromActor: true,
    }),
    false,
  );
});

test("only the listing owner can accept or reject pending offers", () => {
  assert.equal(
    canRespondOffer({
      actorId: "seller",
      ownerId: "seller",
      itemStatus: "ACTIVE",
      offerStatus: "PENDING",
      decision: "accept",
    }),
    true,
  );
  assert.equal(
    canRespondOffer({
      actorId: "buyer",
      ownerId: "seller",
      itemStatus: "ACTIVE",
      offerStatus: "PENDING",
      decision: "accept",
    }),
    false,
  );
  assert.equal(
    canRespondOffer({
      actorId: "seller",
      ownerId: "seller",
      itemStatus: "RESERVED",
      offerStatus: "PENDING",
      decision: "accept",
    }),
    false,
  );
  assert.equal(
    canRespondOffer({
      actorId: "seller",
      ownerId: "seller",
      itemStatus: "RESERVED",
      offerStatus: "PENDING",
      decision: "reject",
    }),
    true,
  );
});

test("pending offers can only be cancelled by sender; accepted deals by either party", () => {
  assert.equal(
    canCancelOffer({
      actorId: "buyer",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "PENDING",
    }),
    true,
  );
  assert.equal(
    canCancelOffer({
      actorId: "seller",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "PENDING",
    }),
    false,
  );
  assert.equal(
    canCancelOffer({
      actorId: "seller",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "ACCEPTED",
    }),
    true,
  );
  assert.equal(
    canCancelOffer({
      actorId: "buyer",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "ACCEPTED",
    }),
    true,
  );
  assert.equal(
    canCancelOffer({
      actorId: "stranger",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "ACCEPTED",
    }),
    false,
  );
  assert.equal(
    canCancelOffer({
      actorId: "buyer",
      ownerId: "seller",
      senderId: "buyer",
      offerStatus: "COMPLETED",
    }),
    false,
  );
});

test("two-sided handover requires both seller and buyer confirmation", () => {
  assert.equal(
    canConfirmHandover({
      actorId: "seller",
      ownerId: "seller",
      senderId: "buyer",
      itemStatus: "RESERVED",
      offerStatus: "ACCEPTED",
      sellerConfirmed: false,
      buyerConfirmed: false,
    }),
    true,
  );
  assert.equal(
    canConfirmHandover({
      actorId: "stranger",
      ownerId: "seller",
      senderId: "buyer",
      itemStatus: "RESERVED",
      offerStatus: "ACCEPTED",
      sellerConfirmed: false,
      buyerConfirmed: false,
    }),
    false,
  );
  assert.equal(
    canConfirmHandover({
      actorId: "seller",
      ownerId: "seller",
      senderId: "buyer",
      itemStatus: "RESERVED",
      offerStatus: "ACCEPTED",
      sellerConfirmed: true,
      buyerConfirmed: false,
    }),
    false,
  );

  const first = resolveHandoverConfirmation({
    actorId: "seller",
    ownerId: "seller",
    senderId: "buyer",
    sellerConfirmed: false,
    buyerConfirmed: false,
  });
  assert.deepEqual(first, {
    nextSellerConfirmed: true,
    nextBuyerConfirmed: false,
    isCompleted: false,
  });

  const second = resolveHandoverConfirmation({
    actorId: "buyer",
    ownerId: "seller",
    senderId: "buyer",
    sellerConfirmed: true,
    buyerConfirmed: false,
  });
  assert.deepEqual(second, {
    nextSellerConfirmed: true,
    nextBuyerConfirmed: true,
    isCompleted: true,
  });
});

test("only the chosen buyer can rate a sold listing once", () => {
  assert.equal(
    canRate({ actorId: "buyer", buyerId: "buyer", status: "SOLD", alreadyRated: false }),
    true,
  );
  assert.equal(
    canRate({ actorId: "other", buyerId: "buyer", status: "SOLD", alreadyRated: false }),
    false,
  );
  assert.equal(
    canRate({ actorId: "buyer", buyerId: "buyer", status: "RESERVED", alreadyRated: false }),
    false,
  );
  assert.equal(
    canRate({ actorId: "buyer", buyerId: "buyer", status: "SOLD", alreadyRated: true }),
    false,
  );
});

test("seller average includes the new score", () => {
  const next = applyRating({ ratingAverage: 4, ratingCount: 1 }, 2);
  assert.equal(next.ratingCount, 2);
  assert.equal(next.ratingAverage, 3);
});
