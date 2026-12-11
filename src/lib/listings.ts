import type {
  ContactMethod,
  ItemCategory,
  ItemCondition,
  ItemStatus,
  ListingType,
  OfferStatus,
  OfferType,
} from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import {
  isContactMethod,
  isItemCategory,
  isItemCondition,
  isListingType,
} from "@/lib/labels";
import { logger } from "@/lib/logger";
import { toPublicOwner, type PublicOwner } from "@/lib/trade";

export const pageSize = 20;
const commentLimit = 50;
const fallbackName = "Öğrenci";

const ownerSelect = {
  id: true,
  name: true,
  image: true,
  instagramHandle: true,
  preferredContact: true,
  ratingAverage: true,
  ratingCount: true,
  soldCount: true,
} as const;

const catalogOwnerSelect = {
  id: true,
  name: true,
  ratingAverage: true,
  ratingCount: true,
} as const;

const listingOrder = [
  { status: "asc" as const },
  { owner: { soldCount: "desc" as const } },
  { owner: { ratingAverage: "desc" as const } },
  { createdAt: "desc" as const },
];

export type ListingComment = {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  authorName: string;
};

export type ListingOwner = PublicOwner;

export type CatalogOwner = {
  id: string;
  name: string;
  ratingAverage: number;
  ratingCount: number;
};

export type CatalogListing = {
  id: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  listingType: ListingType;
  price: number | null;
  status: ItemStatus;
  images: string[];
  createdAt: string;
  owner: CatalogOwner;
};

export type CatalogQuery = {
  listings: CatalogListing[];
  total: number;
  page: number;
  pageCount: number;
  unavailable: boolean;
};

export type Listing = {
  id: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  listingType: ListingType;
  price: number | null;
  status: ItemStatus;
  buyerId: string | null;
  soldAt: string | null;
  ratingScore: number | null;
  images: string[];
  createdAt: string;
  commentCount: number;
  owner: ListingOwner;
  comments: ListingComment[];
};

export type ListingOffer = {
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
  sender: {
    id: string;
    name: string;
    image: string | null;
    instagramHandle: string | null;
    ratingAverage: number;
    ratingCount: number;
  };
  offeredItem: {
    id: string;
    title: string;
    image: string | null;
    status: ItemStatus;
  } | null;
};

export type ViewerActiveItem = {
  id: string;
  title: string;
  image: string | null;
  condition: ItemCondition;
};

export type ListingTradeContext = {
  offers: ListingOffer[];
  viewerActiveItems: ViewerActiveItem[];
  buyerSummary: {
    id: string;
    name: string;
    instagramHandle: string | null;
  } | null;
};

export type ListingFilters = {
  category?: string;
  condition?: string;
  listingType?: string;
  contact?: string;
  query?: string;
  page?: number;
};

export type ListingQuery = {
  listings: Listing[];
  total: number;
  page: number;
  pageCount: number;
  unavailable: boolean;
};

type OwnerRow = {
  id: string;
  name: string | null;
  image: string | null;
  instagramHandle: string | null;
  preferredContact: ContactMethod;
  ratingAverage: number;
  ratingCount: number;
  soldCount: number;
};

type CommentRow = {
  id: string;
  body: string;
  createdAt: Date;
  authorId: string;
  author: { id: string; name: string | null };
};

type ItemRow = {
  id: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  listingType: ListingType;
  price: number | null;
  status: ItemStatus;
  buyerId: string | null;
  soldAt: Date | null;
  images: string[];
  createdAt: Date;
  owner: OwnerRow;
  comments?: CommentRow[];
  rating?: { score: number } | null;
  _count?: { comments: number };
};

function toListing(item: ItemRow): Listing {
  const comments = (item.comments ?? []).map((comment) => ({
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    authorId: comment.authorId,
    authorName: comment.author.name?.trim() || fallbackName,
  }));

  return {
    id: item.id,
    title: item.title,
    description: item.description,
    category: item.category,
    condition: item.condition,
    listingType: item.listingType,
    price: item.price,
    status: item.status,
    buyerId: item.buyerId,
    soldAt: item.soldAt ? item.soldAt.toISOString() : null,
    ratingScore: item.rating?.score ?? null,
    images: item.images,
    createdAt: item.createdAt.toISOString(),
    commentCount: item._count?.comments ?? comments.length,
    owner: toPublicOwner(
      {
        ...item.owner,
        name: item.owner.name?.trim() || fallbackName,
      },
      fallbackName,
    ),
    comments,
  };
}

function normalizedFilters(filters: ListingFilters) {
  const category =
    filters.category && isItemCategory(filters.category)
      ? filters.category
      : undefined;
  const condition =
    filters.condition && isItemCondition(filters.condition)
      ? filters.condition
      : undefined;
  const listingType =
    filters.listingType && isListingType(filters.listingType)
      ? filters.listingType
      : undefined;
  const contact =
    filters.contact && isContactMethod(filters.contact)
      ? filters.contact
      : undefined;
  const query = filters.query?.trim() || undefined;
  const page = Number.isFinite(filters.page)
    ? Math.max(1, Math.floor(filters.page ?? 1))
    : 1;
  return { category, condition, listingType, contact, query, page };
}

function whereFor(filters: ReturnType<typeof normalizedFilters>) {
  return {
    category: filters.category,
    condition: filters.condition,
    listingType: filters.listingType,
    owner: filters.contact ? { preferredContact: filters.contact } : undefined,
    OR: filters.query
      ? [
          { title: { contains: filters.query, mode: "insensitive" as const } },
          { description: { contains: filters.query, mode: "insensitive" as const } },
        ]
      : undefined,
  };
}

const emptyQuery = (page: number, unavailable: boolean): ListingQuery => ({
  listings: [],
  total: 0,
  page,
  pageCount: 1,
  unavailable,
});

const emptyCatalogQuery = (page: number, unavailable: boolean): CatalogQuery => ({
  listings: [],
  total: 0,
  page,
  pageCount: 1,
  unavailable,
});

export async function getCatalogListings(
  filters: ListingFilters = {},
): Promise<CatalogQuery> {
  const normalized = normalizedFilters(filters);
  const prisma = getPrisma();
  if (!prisma) return emptyCatalogQuery(normalized.page, true);

  try {
    const where = whereFor(normalized);
    const [total, items] = await prisma.$transaction([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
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
          owner: { select: catalogOwnerSelect },
        },
        orderBy: listingOrder,
        skip: (normalized.page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    return {
      listings: items.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        condition: item.condition,
        listingType: item.listingType,
        price: item.price,
        status: item.status,
        images: item.images,
        createdAt: item.createdAt.toISOString(),
        owner: {
          id: item.owner.id,
          name: item.owner.name?.trim() || fallbackName,
          ratingAverage: item.owner.ratingAverage,
          ratingCount: item.owner.ratingCount,
        },
      })),
      total,
      page: normalized.page,
      pageCount,
      unavailable: false,
    };
  } catch (error) {
    logger.error("listings.catalog.read", error);
    return emptyCatalogQuery(normalized.page, true);
  }
}

export async function getListings(filters: ListingFilters = {}): Promise<ListingQuery> {
  const normalized = normalizedFilters(filters);
  const prisma = getPrisma();
  if (!prisma) return emptyQuery(normalized.page, true);

  try {
    const where = whereFor(normalized);
    const [total, items] = await prisma.$transaction([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          condition: true,
          listingType: true,
          price: true,
          status: true,
          buyerId: true,
          soldAt: true,
          images: true,
          createdAt: true,
          owner: { select: ownerSelect },
          _count: { select: { comments: true } },
        },
        orderBy: listingOrder,
        skip: (normalized.page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    return {
      listings: items.map((item) => toListing(item)),
      total,
      page: normalized.page,
      pageCount,
      unavailable: false,
    };
  } catch (error) {
    logger.error("listings.read", error);
    return emptyQuery(normalized.page, true);
  }
}

const recentCount = 3;

export async function getRecentListings(): Promise<Listing[]> {
  const prisma = getPrisma();
  if (!prisma) return [];

  try {
    const items = await prisma.item.findMany({
      orderBy: { createdAt: "desc" },
      take: recentCount,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        condition: true,
        listingType: true,
        price: true,
        status: true,
        buyerId: true,
        soldAt: true,
        images: true,
        createdAt: true,
        owner: { select: ownerSelect },
      },
    });
    return items.map((item) => toListing(item));
  } catch (error) {
    logger.error("listings.recent", error);
    return [];
  }
}

export async function getListing(id: string): Promise<{
  listing: Listing | null;
  unavailable: boolean;
}> {
  const prisma = getPrisma();
  if (!prisma) return { listing: null, unavailable: true };

  try {
    const item = await prisma.item.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        condition: true,
        listingType: true,
        price: true,
        status: true,
        buyerId: true,
        soldAt: true,
        images: true,
        createdAt: true,
        owner: { select: ownerSelect },
        rating: { select: { score: true } },
        comments: {
          take: commentLimit,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            body: true,
            createdAt: true,
            authorId: true,
            author: { select: { id: true, name: true } },
          },
        },
        _count: { select: { comments: true } },
      },
    });
    return { listing: item ? toListing(item) : null, unavailable: false };
  } catch (error) {
    logger.error("listing.read", error);
    return { listing: null, unavailable: true };
  }
}

export async function getListingTradeContext(
  listing: Pick<Listing, "id" | "owner" | "buyerId" | "status">,
  viewerId: string | null,
): Promise<ListingTradeContext> {
  const empty: ListingTradeContext = {
    offers: [],
    viewerActiveItems: [],
    buyerSummary: null,
  };
  if (!viewerId) return empty;
  const prisma = getPrisma();
  if (!prisma) return empty;

  const isOwner = viewerId === listing.owner.id;
  const isParticipant = isOwner || (listing.buyerId !== null && viewerId === listing.buyerId);

  try {
    const [offerRows, activeItems, buyerRow] = await Promise.all([
      prisma.offer.findMany({
        where: isOwner
          ? { itemId: listing.id }
          : { itemId: listing.id, senderId: viewerId },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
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
          sender: {
            select: {
              id: true,
              name: true,
              image: true,
              instagramHandle: true,
              ratingAverage: true,
              ratingCount: true,
            },
          },
          offeredItem: {
            select: {
              id: true,
              title: true,
              images: true,
              status: true,
            },
          },
        },
      }),
      !isOwner && listing.status === "ACTIVE"
        ? prisma.item.findMany({
            where: { ownerId: viewerId, status: "ACTIVE", id: { not: listing.id } },
            orderBy: { createdAt: "desc" },
            take: 30,
            select: {
              id: true,
              title: true,
              images: true,
              condition: true,
            },
          })
        : Promise.resolve([]),
      isParticipant && listing.buyerId
        ? prisma.user.findUnique({
            where: { id: listing.buyerId },
            select: { id: true, name: true, instagramHandle: true },
          })
        : Promise.resolve(null),
    ]);

    return {
      offers: offerRows.map((row) => ({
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
        sender: {
          id: row.sender.id,
          name: row.sender.name?.trim() || fallbackName,
          image: row.sender.image,
          instagramHandle: row.sender.instagramHandle,
          ratingAverage: row.sender.ratingAverage,
          ratingCount: row.sender.ratingCount,
        },
        offeredItem: row.offeredItem
          ? {
              id: row.offeredItem.id,
              title: row.offeredItem.title,
              image: row.offeredItem.images[0] ?? null,
              status: row.offeredItem.status,
            }
          : null,
      })),
      viewerActiveItems: activeItems.map((item) => ({
        id: item.id,
        title: item.title,
        image: item.images[0] ?? null,
        condition: item.condition,
      })),
      buyerSummary: buyerRow
        ? {
            id: buyerRow.id,
            name: buyerRow.name?.trim() || fallbackName,
            instagramHandle: buyerRow.instagramHandle,
          }
        : null,
    };
  } catch (error) {
    logger.error("listing.offers.read", error);
    return empty;
  }
}

export type SearchHit = {
  id: string;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  image: string | null;
};

export async function searchListings(query: string, limit: number) {
  const take = Math.min(5, Math.max(1, limit));
  const trimmed = query.trim();
  const prisma = getPrisma();
  if (!prisma || !trimmed) return { hits: [] as SearchHit[], total: 0 };

  const where = {
    OR: [
      { title: { contains: trimmed, mode: "insensitive" as const } },
      { description: { contains: trimmed, mode: "insensitive" as const } },
    ],
  };
  const [total, rows] = await prisma.$transaction([
    prisma.item.count({ where }),
    prisma.item.findMany({
      where,
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        condition: true,
        images: true,
      },
      orderBy: listingOrder,
      take,
    }),
  ]);
  return {
    total,
    hits: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      condition: row.condition,
      image: row.images[0] ?? null,
    })),
  };
}
