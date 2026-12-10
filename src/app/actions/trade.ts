"use server";

import type { ActionResult } from "@/lib/action-state";
import { currentStudent } from "@/lib/current-student";
import { getServerDictionary } from "@/lib/i18n/server";
import { logger } from "@/lib/logger";
import { getPrisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateLocalized } from "@/lib/revalidate-localized";
import {
  applyRating,
  canCancelOffer,
  canConfirmHandover,
  canCreateOffer,
  canRate,
  canRespondOffer,
  resolveHandoverConfirmation,
} from "@/lib/trade";
import { offerSchema, validationMessage } from "@/lib/validations";
import { z } from "zod";

const ID_PATTERN = /^[a-z0-9]{8,40}$/i;
const scoreSchema = z.coerce.number().int().min(1).max(5);
const decisionSchema = z.enum(["accept", "reject"]);

function formId(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string" || !ID_PATTERN.test(value)) return null;
  return value;
}

class TradeActionError extends Error {
  code: "ITEM_UNAVAILABLE" | "OFFERED_ITEM_UNAVAILABLE" | "OFFER_UNAVAILABLE" | "FORBIDDEN";

  constructor(
    code: "ITEM_UNAVAILABLE" | "OFFERED_ITEM_UNAVAILABLE" | "OFFER_UNAVAILABLE" | "FORBIDDEN",
  ) {
    super(code);
    this.code = code;
  }
}

async function refreshSeller(sellerId: string) {
  const prisma = getPrisma();
  if (!prisma) return;
  const aggregate = await prisma.rating.aggregate({
    where: { sellerId },
    _avg: { score: true },
    _count: true,
  });
  await prisma.user.update({
    where: { id: sellerId },
    data: {
      ratingAverage: aggregate._avg.score ?? 0,
      ratingCount: aggregate._count,
    },
  });
}

export async function createOffer(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getServerDictionary();
  const student = await currentStudent();
  if (!student) return { success: false, message: t.errors.signIn };

  const prisma = getPrisma();
  if (!prisma) return { success: false, message: t.errors.database };
  if (!rateLimit(`offer:${student.id}`, 20, 10 * 60 * 1000)) {
    return { success: false, message: t.errors.rateLimited };
  }

  const parsed = offerSchema.safeParse({
    itemId: formData.get("itemId"),
    offerType: formData.get("offerType"),
    message: formData.get("message"),
    offeredPrice: formData.get("offeredPrice"),
    offeredItemId: formData.get("offeredItemId"),
  });
  if (!parsed.success) {
    return { success: false, message: validationMessage(parsed.error) };
  }

  const { itemId, offerType, message, offeredPrice, offeredItemId } = parsed.data;

  try {
    const [item, existingOffer] = await Promise.all([
      prisma.item.findUnique({
        where: { id: itemId },
        select: { id: true, ownerId: true, status: true, listingType: true },
      }),
      prisma.offer.findFirst({
        where: {
          itemId,
          senderId: student.id,
          status: { in: ["PENDING", "ACCEPTED"] },
        },
        select: { id: true },
      }),
    ]);

    if (!item) return { success: false, message: t.errors.notFound };
    if (existingOffer) return { success: false, message: t.errors.offerAlreadyActive };

    const allowed = canCreateOffer({
      actorId: student.id,
      ownerId: item.ownerId,
      itemStatus: item.status,
      listingType: item.listingType,
      offerType,
      hasActiveOfferFromActor: false,
    });
    if (!allowed) return { success: false, message: t.errors.offerNotAllowed };

    if (offeredItemId) {
      if (offeredItemId === item.id) {
        return { success: false, message: t.errors.invalid };
      }
      const offeredItem = await prisma.item.findUnique({
        where: { id: offeredItemId },
        select: { id: true, ownerId: true, status: true },
      });
      if (
        !offeredItem ||
        offeredItem.ownerId !== student.id ||
        offeredItem.status !== "ACTIVE"
      ) {
        return { success: false, message: t.errors.offeredItemUnavailable };
      }
    }

    await prisma.offer.create({
      data: {
        itemId: item.id,
        senderId: student.id,
        offerType,
        message,
        offeredPrice,
        offeredItemId,
      },
    });

    revalidateLocalized([`/ilan/${item.id}`, "/takaslarim", "/ilanlarim"]);
    return { success: true, message: t.errors.offerCreated };
  } catch (error) {
    logger.error("offer.create", error);
    return { success: false, message: t.errors.unavailable };
  }
}

export async function respondOffer(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getServerDictionary();
  const student = await currentStudent();
  if (!student) return { success: false, message: t.errors.signIn };

  const prisma = getPrisma();
  if (!prisma) return { success: false, message: t.errors.database };
  if (!rateLimit(`offer-respond:${student.id}`, 30, 10 * 60 * 1000)) {
    return { success: false, message: t.errors.rateLimited };
  }

  const offerId = formId(formData, "offerId");
  const decisionParsed = decisionSchema.safeParse(formData.get("decision"));
  if (!offerId || !decisionParsed.success) {
    return { success: false, message: t.errors.invalid };
  }
  const decision = decisionParsed.data;

  try {
    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      select: {
        id: true,
        status: true,
        senderId: true,
        itemId: true,
        offeredItemId: true,
        item: { select: { id: true, ownerId: true, status: true } },
      },
    });
    if (!offer) return { success: false, message: t.errors.notFound };

    const allowed = canRespondOffer({
      actorId: student.id,
      ownerId: offer.item.ownerId,
      itemStatus: offer.item.status,
      offerStatus: offer.status,
      decision,
    });
    if (!allowed) return { success: false, message: t.errors.forbidden };

    if (decision === "reject") {
      const updated = await prisma.offer.updateMany({
        where: { id: offer.id, status: "PENDING" },
        data: { status: "REJECTED" },
      });
      if (updated.count !== 1) return { success: false, message: t.errors.unavailable };

      revalidateLocalized([`/ilan/${offer.itemId}`, "/takaslarim", "/ilanlarim"]);
      return { success: true, message: t.errors.offerRejected };
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const reservedTarget = await tx.item.updateMany({
        where: { id: offer.itemId, ownerId: student.id, status: "ACTIVE" },
        data: { status: "RESERVED", buyerId: offer.senderId },
      });
      if (reservedTarget.count !== 1) {
        throw new TradeActionError("ITEM_UNAVAILABLE");
      }

      if (offer.offeredItemId) {
        const reservedOffered = await tx.item.updateMany({
          where: {
            id: offer.offeredItemId,
            ownerId: offer.senderId,
            status: "ACTIVE",
          },
          data: { status: "RESERVED", buyerId: student.id },
        });
        if (reservedOffered.count !== 1) {
          throw new TradeActionError("OFFERED_ITEM_UNAVAILABLE");
        }
      }

      const accepted = await tx.offer.updateMany({
        where: { id: offer.id, status: "PENDING" },
        data: { status: "ACCEPTED", acceptedAt: now },
      });
      if (accepted.count !== 1) {
        throw new TradeActionError("OFFER_UNAVAILABLE");
      }
    });

    const paths = ["/", `/ilan/${offer.itemId}`, "/takaslarim", "/ilanlarim"];
    if (offer.offeredItemId) paths.push(`/ilan/${offer.offeredItemId}`);
    revalidateLocalized(paths);
    return { success: true, message: t.errors.offerAccepted };
  } catch (error) {
    if (error instanceof TradeActionError) {
      if (error.code === "OFFERED_ITEM_UNAVAILABLE") {
        return { success: false, message: t.errors.offeredItemUnavailable };
      }
      return { success: false, message: t.errors.unavailable };
    }
    logger.error("offer.respond", error);
    return { success: false, message: t.errors.unavailable };
  }
}

export async function cancelOffer(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getServerDictionary();
  const student = await currentStudent();
  if (!student) return { success: false, message: t.errors.signIn };

  const prisma = getPrisma();
  if (!prisma) return { success: false, message: t.errors.database };
  if (!rateLimit(`offer-cancel:${student.id}`, 30, 10 * 60 * 1000)) {
    return { success: false, message: t.errors.rateLimited };
  }

  const offerId = formId(formData, "offerId");
  if (!offerId) return { success: false, message: t.errors.invalid };

  try {
    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      select: {
        id: true,
        status: true,
        senderId: true,
        itemId: true,
        offeredItemId: true,
        item: { select: { ownerId: true } },
      },
    });
    if (!offer) return { success: false, message: t.errors.notFound };

    const allowed = canCancelOffer({
      actorId: student.id,
      ownerId: offer.item.ownerId,
      senderId: offer.senderId,
      offerStatus: offer.status,
    });
    if (!allowed) return { success: false, message: t.errors.forbidden };

    if (offer.status === "PENDING") {
      const cancelled = await prisma.offer.updateMany({
        where: { id: offer.id, status: "PENDING", senderId: student.id },
        data: { status: "CANCELLED" },
      });
      if (cancelled.count !== 1) return { success: false, message: t.errors.unavailable };
    } else {
      await prisma.$transaction(async (tx) => {
        const cancelled = await tx.offer.updateMany({
          where: { id: offer.id, status: "ACCEPTED" },
          data: { status: "CANCELLED" },
        });
        if (cancelled.count !== 1) {
          throw new TradeActionError("OFFER_UNAVAILABLE");
        }
        await tx.item.updateMany({
          where: { id: offer.itemId, status: "RESERVED" },
          data: { status: "ACTIVE", buyerId: null },
        });
        if (offer.offeredItemId) {
          await tx.item.updateMany({
            where: { id: offer.offeredItemId, status: "RESERVED" },
            data: { status: "ACTIVE", buyerId: null },
          });
        }
      });
    }

    const paths = ["/", `/ilan/${offer.itemId}`, "/takaslarim", "/ilanlarim"];
    if (offer.offeredItemId) paths.push(`/ilan/${offer.offeredItemId}`);
    revalidateLocalized(paths);
    return { success: true, message: t.errors.offerCancelled };
  } catch (error) {
    if (error instanceof TradeActionError) {
      return { success: false, message: t.errors.unavailable };
    }
    logger.error("offer.cancel", error);
    return { success: false, message: t.errors.unavailable };
  }
}

export async function confirmHandover(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getServerDictionary();
  const student = await currentStudent();
  if (!student) return { success: false, message: t.errors.signIn };

  const prisma = getPrisma();
  if (!prisma) return { success: false, message: t.errors.database };
  if (!rateLimit(`handover:${student.id}`, 20, 10 * 60 * 1000)) {
    return { success: false, message: t.errors.rateLimited };
  }

  const offerId = formId(formData, "offerId");
  if (!offerId) return { success: false, message: t.errors.invalid };

  try {
    const now = new Date();
    const outcome = await prisma.$transaction(async (tx) => {
      const offer = await tx.offer.findUnique({
        where: { id: offerId },
        select: {
          id: true,
          status: true,
          senderId: true,
          itemId: true,
          offeredItemId: true,
          sellerConfirmedAt: true,
          buyerConfirmedAt: true,
          item: { select: { id: true, ownerId: true, status: true } },
        },
      });
      if (!offer) throw new TradeActionError("OFFER_UNAVAILABLE");

      const allowed = canConfirmHandover({
        actorId: student.id,
        ownerId: offer.item.ownerId,
        senderId: offer.senderId,
        itemStatus: offer.item.status,
        offerStatus: offer.status,
        sellerConfirmed: Boolean(offer.sellerConfirmedAt),
        buyerConfirmed: Boolean(offer.buyerConfirmedAt),
      });
      if (!allowed) throw new TradeActionError("FORBIDDEN");

      const resolution = resolveHandoverConfirmation({
        actorId: student.id,
        ownerId: offer.item.ownerId,
        senderId: offer.senderId,
        sellerConfirmed: Boolean(offer.sellerConfirmedAt),
        buyerConfirmed: Boolean(offer.buyerConfirmedAt),
      });

      const sellerAt =
        offer.sellerConfirmedAt ?? (resolution.nextSellerConfirmed ? now : null);
      const buyerAt =
        offer.buyerConfirmedAt ?? (resolution.nextBuyerConfirmed ? now : null);

      if (!resolution.isCompleted) {
        const updated = await tx.offer.updateMany({
          where: { id: offer.id, status: "ACCEPTED" },
          data: {
            sellerConfirmedAt: sellerAt,
            buyerConfirmedAt: buyerAt,
          },
        });
        if (updated.count !== 1) throw new TradeActionError("OFFER_UNAVAILABLE");
        return {
          completed: false,
          itemId: offer.itemId,
          offeredItemId: offer.offeredItemId,
          ownerId: offer.item.ownerId,
          senderId: offer.senderId,
        };
      }

      const finalized = await tx.offer.updateMany({
        where: { id: offer.id, status: "ACCEPTED" },
        data: {
          status: "COMPLETED",
          sellerConfirmedAt: sellerAt,
          buyerConfirmedAt: buyerAt,
          completedAt: now,
        },
      });
      if (finalized.count !== 1) throw new TradeActionError("OFFER_UNAVAILABLE");

      await tx.item.update({
        where: { id: offer.itemId },
        data: { status: "SOLD", buyerId: offer.senderId, soldAt: now },
      });
      await tx.user.update({
        where: { id: offer.item.ownerId },
        data: { soldCount: { increment: 1 } },
      });
      await tx.offer.updateMany({
        where: { itemId: offer.itemId, status: "PENDING", id: { not: offer.id } },
        data: { status: "REJECTED" },
      });

      if (offer.offeredItemId) {
        const swapped = await tx.item.updateMany({
          where: { id: offer.offeredItemId, status: "RESERVED" },
          data: { status: "SOLD", buyerId: offer.item.ownerId, soldAt: now },
        });
        if (swapped.count === 1) {
          await tx.user.update({
            where: { id: offer.senderId },
            data: { soldCount: { increment: 1 } },
          });
          await tx.offer.updateMany({
            where: { itemId: offer.offeredItemId, status: "PENDING" },
            data: { status: "REJECTED" },
          });
        }
      }

      return {
        completed: true,
        itemId: offer.itemId,
        offeredItemId: offer.offeredItemId,
        ownerId: offer.item.ownerId,
        senderId: offer.senderId,
      };
    });

    const paths = [
      "/",
      `/ilan/${outcome.itemId}`,
      "/takaslarim",
      "/ilanlarim",
      "/profil",
      `/profil/${outcome.ownerId}`,
      `/profil/${outcome.senderId}`,
    ];
    if (outcome.offeredItemId) paths.push(`/ilan/${outcome.offeredItemId}`);
    revalidateLocalized(paths);

    return {
      success: true,
      message: outcome.completed
        ? t.errors.handoverCompleted
        : t.errors.handoverConfirmedWaiting,
    };
  } catch (error) {
    if (error instanceof TradeActionError) {
      return {
        success: false,
        message:
          error.code === "FORBIDDEN" ? t.errors.forbidden : t.errors.unavailable,
      };
    }
    logger.error("offer.confirmHandover", error);
    return { success: false, message: t.errors.unavailable };
  }
}

export async function rateSeller(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const { t } = await getServerDictionary();
  const student = await currentStudent();
  if (!student) return { success: false, message: t.errors.signIn };

  const prisma = getPrisma();
  if (!prisma) return { success: false, message: t.errors.database };
  if (!rateLimit(`rate:${student.id}`, 10, 60 * 60 * 1000)) {
    return { success: false, message: t.errors.rateLimited };
  }

  const itemId = formId(formData, "itemId");
  const parsed = scoreSchema.safeParse(formData.get("score"));
  if (!itemId || !parsed.success) {
    return { success: false, message: t.errors.invalid };
  }

  try {
    const item = await prisma.item.findUnique({
      where: { id: itemId },
      select: {
        status: true,
        buyerId: true,
        ownerId: true,
        rating: { select: { id: true } },
      },
    });
    if (!item) return { success: false, message: t.errors.notFound };

    const allowed = canRate({
      actorId: student.id,
      buyerId: item.buyerId,
      status: item.status,
      alreadyRated: Boolean(item.rating),
    });
    if (!allowed) return { success: false, message: t.errors.forbidden };

    const seller = await prisma.user.findUnique({
      where: { id: item.ownerId },
      select: { ratingAverage: true, ratingCount: true },
    });
    if (!seller) return { success: false, message: t.errors.notFound };

    const next = applyRating(seller, parsed.data);
    await prisma.$transaction([
      prisma.rating.create({
        data: {
          score: parsed.data,
          itemId,
          sellerId: item.ownerId,
          raterId: student.id,
        },
      }),
      prisma.user.update({
        where: { id: item.ownerId },
        data: next,
      }),
    ]);
    revalidateLocalized([
      "/",
      `/ilan/${itemId}`,
      `/profil/${item.ownerId}`,
      "/profil",
      "/takaslarim",
    ]);
    return { success: true, message: t.errors.rated };
  } catch (error) {
    logger.error("listing.rate", error);
    return { success: false, message: t.errors.unavailable };
  }
}

export async function recomputeSellerScore(sellerId: string) {
  await refreshSeller(sellerId);
}
