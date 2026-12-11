import {
  ContactMethod,
  ItemCategory,
  ItemCondition,
  ListingType,
  OfferType,
} from "@prisma/client";
import { z } from "zod";

export const MAX_PRICE_TRY = 1_000_000;
const ID_PATTERN = /^[a-z0-9]{8,40}$/i;
const MAX_CATALOG_SEARCH_LENGTH = 100;
const MAX_CATALOG_PAGE_NUMBER = 500;

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
}

export const catalogQuerySchema = z.object({
  kategori: z.preprocess(emptyToUndefined, z.nativeEnum(ItemCategory).optional()),
  durum: z.preprocess(emptyToUndefined, z.nativeEnum(ItemCondition).optional()),
  tur: z.preprocess(emptyToUndefined, z.nativeEnum(ListingType).optional()),
  q: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(MAX_CATALOG_SEARCH_LENGTH).optional(),
  ),
  sayfa: z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === "") return 1;
      const numeric = Number(value);
      return Number.isFinite(numeric) ? numeric : value;
    },
    z.number().int().min(1).max(MAX_CATALOG_PAGE_NUMBER),
  ),
});

function parseOptionalPrice(value: unknown): number | null | typeof value {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? numeric : value;
  }
  return value;
}

const optionalPriceSchema = z.preprocess(
  parseOptionalPrice,
  z
    .number({ invalid_type_error: "Geçerli bir fiyat gir." })
    .int("Fiyat tam sayı olmalı.")
    .min(1, "Fiyat en az 1 ₺ olmalı.")
    .max(MAX_PRICE_TRY, "Fiyat çok yüksek.")
    .nullable(),
);

export const insertItemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Başlık en az 3 karakter olmalı.")
      .max(80, "Başlık en fazla 80 karakter olabilir."),
    description: z
      .string()
      .trim()
      .min(10, "Açıklama en az 10 karakter olmalı.")
      .max(2000, "Açıklama en fazla 2000 karakter olabilir."),
    category: z.nativeEnum(ItemCategory, { invalid_type_error: "Kategori seç." }),
    condition: z.nativeEnum(ItemCondition, { invalid_type_error: "Durum seç." }),
    listingType: z.nativeEnum(ListingType, { invalid_type_error: "İlan türü seç." }),
    price: optionalPriceSchema,
  })
  .superRefine((value, context) => {
    if (value.listingType === ListingType.SALE && value.price === null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["price"],
        message: "Satış ilanları için fiyat girmen gerekir.",
      });
    }
  })
  .transform((value) => ({
    ...value,
    price: value.listingType === ListingType.TRADE ? null : value.price,
  }));

export const offerSchema = z
  .object({
    itemId: z.string().regex(ID_PATTERN, "Geçersiz ilan."),
    offerType: z.nativeEnum(OfferType, { invalid_type_error: "Teklif türü seç." }),
    message: z
      .string()
      .trim()
      .min(2, "Teklif notu en az 2 karakter olmalı.")
      .max(1000, "Teklif notu en fazla 1000 karakter olabilir."),
    offeredPrice: optionalPriceSchema,
    offeredItemId: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().regex(ID_PATTERN, "Geçersiz takas ürünü.").nullable(),
    ),
  })
  .superRefine((value, context) => {
    if (value.offerType === OfferType.PURCHASE && value.offeredPrice === null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["offeredPrice"],
        message: "Satın alma teklifi için fiyat gir.",
      });
    }
  })
  .transform((value) => ({
    ...value,
    offeredPrice: value.offerType === OfferType.PURCHASE ? value.offeredPrice : null,
    offeredItemId: value.offerType === OfferType.TRADE ? value.offeredItemId : null,
  }));

export const commentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(2, "Yorum en az 2 karakter olmalı.")
    .max(1000, "Yorum en fazla 1000 karakter olabilir."),
});

export const profileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Adın en az 2 karakter olmalı.")
      .max(80, "Adın en fazla 80 karakter olabilir."),
    instagramHandle: z
      .string()
      .trim()
      .transform((value) => value.replace(/^@+/, "").toLowerCase())
      .refine(
        (value) => value === "" || /^[a-z0-9._]{1,30}$/.test(value),
        "Instagram kullanıcı adı geçersiz.",
      ),
    preferredContact: z.nativeEnum(ContactMethod, {
      invalid_type_error: "İletişim yöntemini seç.",
    }),
  })
  .superRefine((value, context) => {
    if (value.preferredContact === ContactMethod.INSTAGRAM && !value.instagramHandle) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["instagramHandle"],
        message: "Instagram’ı tercih ettiğinde kullanıcı adı gerekli.",
      });
    }
  });

export function validationMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Bilgiler geçersiz.";
}
