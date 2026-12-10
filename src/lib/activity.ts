import type {
  ItemStatus,
  ListingType,
  OfferStatus,
  OfferType,
} from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

const fallbackName = "Öğrenci";

export async function getMyListings(userId: string) {
  const prisma = getPrisma();
  if (!prisma) return { items: [], unavailable: true };

  try {
    const items = await prisma.item.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        condition: true,
        listingType: true,
        price: true,
        status: true,
        images: true,
        createdAt: true,
        _count: { select: { comments: true, offers: true } },
      },
    });
    return { items, unavailable: false };
  } catch (error) {
    logger.error("my-listings.read", error);
    return { items: [], unavailable: true };
  }
}

export type PurchasedItemSummary = {
  id: string;
  title: string;
  image: string | null;
  status: ItemStatus;
  listingType: ListingType;
  price: number | null;
  soldAt: string | null;
  owner: {
    id: string;
    name: string;
  };
  ratingScore: number | null;
};

export async function getMyPurchasedItems(userId: string): Promise<{
  items: PurchasedItemSummary[];
  unavailable: boolean;
}> {
  const prisma = getPrisma();
  if (!prisma) return { items: [], unavailable: true };

  try {
    const rows = await prisma.item.findMany({
      where: { buyerId: userId, status: "SOLD" },
      orderBy: { soldAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        images: true,
        status: true,
        listingType: true,
        price: true,
        soldAt: true,
        owner: { select: { id: true, name: true } },
        rating: { select: { score: true } },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        image: row.images[0] ?? null,
        status: row.status,
        listingType: row.listingType,
        price: row.price,
        soldAt: row.soldAt ? row.soldAt.toISOString() : null,
        owner: {
          id: row.owner.id,
          name: row.owner.name?.trim() || fallbackName,
        },
        ratingScore: row.rating?.score ?? null,
      })),
      unavailable: false,
    };
  } catch (error) {
    logger.error("my-purchases.read", error);
    return { items: [], unavailable: true };
  }
}

export type TradeOfferRecord = {
  id: string;
  offerType: OfferType;
  message: string;
  offeredPrice: number | null;
  status: OfferStatus;
  createdAt: string;
  acceptedAt: string | null;
  sellerConfirmedAt: string | null;
  buyerConfirmedAt: string | null;
  completedAt: string | null;
  item: {
    id: string;
    title: string;
    image: string | null;
    status: ItemStatus;
    listingType: ListingType;
    price: number | null;
    ownerId: string;
    ownerName: string;
    ownerInstagram: string | null;
    ratingScore: number | null;
  };
  sender: {
    id: string;
    name: string;
    instagramHandle: string | null;
  };
  offeredItem: {
    id: string;
    title: string;
    image: string | null;
  } | null;
};

export type CompletedTradeRecord = {
  itemId: string;
  title: string;
  image: string | null;
  listingType: ListingType;
  price: number | null;
  soldAt: string | null;
  role: "buyer" | "seller";
  counterparty: {
    id: string;
    name: string;
  } | null;
  ratingScore: number | null;
};

export async function getMyTradesData(userId: string): Promise<{
  incoming: TradeOfferRecord[];
  sent: TradeOfferRecord[];
  completed: CompletedTradeRecord[];
  unavailable: boolean;
}> {
  const prisma = getPrisma();
  if (!prisma) {
    return { incoming: [], sent: [], completed: [], unavailable: true };
  }

  const offerSelect = {
    id: true,
    offerType: true,
    message: true,
    offeredPrice: true,
    status: true,
    createdAt: true,
    acceptedAt: true,
    sellerConfirmedAt: true,
    buyerConfirmedAt: true,
    completedAt: true,
    item: {
      select: {
        id: true,
        title: true,
        images: true,
        status: true,
        listingType: true,
        price: true,
        ownerId: true,
        owner: { select: { name: true, instagramHandle: true } },
        rating: { select: { score: true } },
      },
    },
    sender: {
      select: {
        id: true,
        name: true,
        instagramHandle: true,
      },
    },
    offeredItem: {
      select: {
        id: true,
        title: true,
        images: true,
      },
    },
  } as const;

  try {
    const [incomingRows, sentRows, boughtRows, soldRows] = await Promise.all([
      prisma.offer.findMany({
        where: { item: { ownerId: userId } },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: offerSelect,
      }),
      prisma.offer.findMany({
        where: { senderId: userId },
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: offerSelect,
      }),
      prisma.item.findMany({
        where: { buyerId: userId, status: "SOLD" },
        orderBy: { soldAt: "desc" },
        take: 50,
        select: {
          id: true,
          title: true,
          images: true,
          listingType: true,
          price: true,
          soldAt: true,
          owner: { select: { id: true, name: true } },
          rating: { select: { score: true } },
        },
      }),
      prisma.item.findMany({
        where: { ownerId: userId, status: "SOLD" },
        orderBy: { soldAt: "desc" },
        take: 50,
        select: {
          id: true,
          title: true,
          images: true,
          listingType: true,
          price: true,
          soldAt: true,
          buyer: { select: { id: true, name: true } },
          rating: { select: { score: true } },
        },
      }),
    ]);

    const mapOffer = (row: (typeof incomingRows)[number]): TradeOfferRecord => ({
      id: row.id,
      offerType: row.offerType,
      message: row.message,
      offeredPrice: row.offeredPrice,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
      sellerConfirmedAt: row.sellerConfirmedAt
        ? row.sellerConfirmedAt.toISOString()
        : null,
      buyerConfirmedAt: row.buyerConfirmedAt
        ? row.buyerConfirmedAt.toISOString()
        : null,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      item: {
        id: row.item.id,
        title: row.item.title,
        image: row.item.images[0] ?? null,
        status: row.item.status,
        listingType: row.item.listingType,
        price: row.item.price,
        ownerId: row.item.ownerId,
        ownerName: row.item.owner.name?.trim() || fallbackName,
        ownerInstagram: row.item.owner.instagramHandle,
        ratingScore: row.item.rating?.score ?? null,
      },
      sender: {
        id: row.sender.id,
        name: row.sender.name?.trim() || fallbackName,
        instagramHandle: row.sender.instagramHandle,
      },
      offeredItem: row.offeredItem
        ? {
            id: row.offeredItem.id,
            title: row.offeredItem.title,
            image: row.offeredItem.images[0] ?? null,
          }
        : null,
    });

    const completed: CompletedTradeRecord[] = [
      ...boughtRows.map((row) => ({
        itemId: row.id,
        title: row.title,
        image: row.images[0] ?? null,
        listingType: row.listingType,
        price: row.price,
        soldAt: row.soldAt ? row.soldAt.toISOString() : null,
        role: "buyer" as const,
        counterparty: {
          id: row.owner.id,
          name: row.owner.name?.trim() || fallbackName,
        },
        ratingScore: row.rating?.score ?? null,
      })),
      ...soldRows.map((row) => ({
        itemId: row.id,
        title: row.title,
        image: row.images[0] ?? null,
        listingType: row.listingType,
        price: row.price,
        soldAt: row.soldAt ? row.soldAt.toISOString() : null,
        role: "seller" as const,
        counterparty: row.buyer
          ? {
              id: row.buyer.id,
              name: row.buyer.name?.trim() || fallbackName,
            }
          : null,
        ratingScore: row.rating?.score ?? null,
      })),
    ].sort((a, b) => (b.soldAt ?? "").localeCompare(a.soldAt ?? ""));

    return {
      incoming: incomingRows.map(mapOffer),
      sent: sentRows.map(mapOffer),
      completed,
      unavailable: false,
    };
  } catch (error) {
    logger.error("my-trades.read", error);
    return { incoming: [], sent: [], completed: [], unavailable: true };
  }
}

export async function getPendingTradeCount(userId: string): Promise<number> {
  const prisma = getPrisma();
  if (!prisma) return 0;

  try {
    const [pendingIncoming, needsSellerConfirm, needsBuyerConfirm] =
      await Promise.all([
        prisma.offer.count({
          where: { item: { ownerId: userId }, status: "PENDING" },
        }),
        prisma.offer.count({
          where: {
            item: { ownerId: userId },
            status: "ACCEPTED",
            sellerConfirmedAt: null,
          },
        }),
        prisma.offer.count({
          where: {
            senderId: userId,
            status: "ACCEPTED",
            buyerConfirmedAt: null,
          },
        }),
      ]);
    return pendingIncoming + needsSellerConfirm + needsBuyerConfirm;
  } catch (error) {
    logger.error("pending-trades.count", error);
    return 0;
  }
}

export async function getPublicProfile(userId: string) {
  const prisma = getPrisma();
  if (!prisma) return { profile: null, unavailable: true };

  try {
    const profile = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        image: true,
        instagramHandle: true,
        ratingAverage: true,
        ratingCount: true,
        soldCount: true,
        items: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            images: true,
            status: true,
            listingType: true,
            price: true,
          },
        },
      },
    });
    return { profile, unavailable: false };
  } catch (error) {
    logger.error("profile.read", error);
    return { profile: null, unavailable: true };
  }
}
