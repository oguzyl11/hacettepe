export type ItemTradeStatus = "ACTIVE" | "RESERVED" | "SOLD";
export type ListingTradeType = "TRADE" | "SALE" | "BOTH";
export type OfferTradeType = "TRADE" | "PURCHASE";
export type OfferTradeStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED";

export function isOfferTypeAllowed(
  listingType: ListingTradeType,
  offerType: OfferTradeType,
) {
  if (listingType === "BOTH") return true;
  if (listingType === "TRADE") return offerType === "TRADE";
  return offerType === "PURCHASE";
}

export function canCreateOffer(input: {
  actorId: string;
  ownerId: string;
  itemStatus: ItemTradeStatus;
  listingType: ListingTradeType;
  offerType: OfferTradeType;
  hasActiveOfferFromActor: boolean;
}) {
  if (input.itemStatus !== "ACTIVE") return false;
  if (input.actorId === input.ownerId) return false;
  if (input.hasActiveOfferFromActor) return false;
  return isOfferTypeAllowed(input.listingType, input.offerType);
}

export function canRespondOffer(input: {
  actorId: string;
  ownerId: string;
  itemStatus: ItemTradeStatus;
  offerStatus: OfferTradeStatus;
  decision: "accept" | "reject";
}) {
  if (input.actorId !== input.ownerId) return false;
  if (input.offerStatus !== "PENDING") return false;
  if (input.decision === "accept") {
    return input.itemStatus === "ACTIVE";
  }
  return input.itemStatus !== "SOLD";
}

export function canCancelOffer(input: {
  actorId: string;
  ownerId: string;
  senderId: string;
  offerStatus: OfferTradeStatus;
}) {
  if (input.offerStatus === "PENDING") {
    return input.actorId === input.senderId;
  }
  if (input.offerStatus === "ACCEPTED") {
    return input.actorId === input.senderId || input.actorId === input.ownerId;
  }
  return false;
}

export function canConfirmHandover(input: {
  actorId: string;
  ownerId: string;
  senderId: string;
  itemStatus: ItemTradeStatus;
  offerStatus: OfferTradeStatus;
  sellerConfirmed: boolean;
  buyerConfirmed: boolean;
}) {
  if (input.itemStatus !== "RESERVED" || input.offerStatus !== "ACCEPTED") {
    return false;
  }
  if (input.actorId === input.ownerId) {
    return !input.sellerConfirmed;
  }
  if (input.actorId === input.senderId) {
    return !input.buyerConfirmed;
  }
  return false;
}

export function resolveHandoverConfirmation(input: {
  actorId: string;
  ownerId: string;
  senderId: string;
  sellerConfirmed: boolean;
  buyerConfirmed: boolean;
}) {
  const nextSellerConfirmed =
    input.sellerConfirmed || input.actorId === input.ownerId;
  const nextBuyerConfirmed =
    input.buyerConfirmed || input.actorId === input.senderId;
  return {
    nextSellerConfirmed,
    nextBuyerConfirmed,
    isCompleted: nextSellerConfirmed && nextBuyerConfirmed,
  };
}

export function canRate(input: {
  actorId: string;
  buyerId: string | null;
  status: ItemTradeStatus;
  alreadyRated: boolean;
}) {
  if (input.alreadyRated) return false;
  if (input.status !== "SOLD") return false;
  if (!input.buyerId) return false;
  return input.actorId === input.buyerId;
}

export function applyRating(
  current: { ratingAverage: number; ratingCount: number },
  score: number,
) {
  const ratingCount = current.ratingCount + 1;
  const ratingAverage =
    (current.ratingAverage * current.ratingCount + score) / ratingCount;
  return { ratingAverage, ratingCount };
}

export type PublicOwner = {
  id: string;
  name: string;
  image: string | null;
  instagramHandle: string | null;
  preferredContact: "EMAIL" | "INSTAGRAM";
  ratingAverage: number;
  ratingCount: number;
  soldCount: number;
};

export function toPublicOwner(
  owner: PublicOwner & { email?: string },
  fallbackName: string,
): PublicOwner {
  return {
    id: owner.id,
    name: owner.name.trim() || fallbackName,
    image: owner.image,
    instagramHandle: owner.instagramHandle,
    preferredContact: owner.preferredContact,
    ratingAverage: owner.ratingAverage,
    ratingCount: owner.ratingCount,
    soldCount: owner.soldCount,
  };
}
