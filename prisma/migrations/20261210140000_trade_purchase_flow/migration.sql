-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('TRADE', 'SALE', 'BOTH');

-- CreateEnum
CREATE TYPE "OfferType" AS ENUM ('TRADE', 'PURCHASE');

-- AlterEnum
ALTER TYPE "ItemStatus" ADD VALUE 'RESERVED' BEFORE 'SOLD';

-- AlterEnum
ALTER TYPE "OfferStatus" ADD VALUE 'COMPLETED';

-- AlterTable
ALTER TABLE "Item" ADD COLUMN "listingType" "ListingType" NOT NULL DEFAULT 'TRADE';
ALTER TABLE "Item" ADD COLUMN "price" INTEGER;

-- AlterTable
ALTER TABLE "Offer" ADD COLUMN "offerType" "OfferType" NOT NULL DEFAULT 'TRADE';
ALTER TABLE "Offer" ADD COLUMN "offeredPrice" INTEGER;
ALTER TABLE "Offer" ADD COLUMN "offeredItemId" TEXT;
ALTER TABLE "Offer" ADD COLUMN "acceptedAt" TIMESTAMP(3);
ALTER TABLE "Offer" ADD COLUMN "sellerConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Offer" ADD COLUMN "buyerConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Offer" ADD COLUMN "completedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Item_listingType_idx" ON "Item"("listingType");
CREATE INDEX "Item_buyerId_idx" ON "Item"("buyerId");
CREATE INDEX "Offer_itemId_status_idx" ON "Offer"("itemId", "status");
CREATE INDEX "Offer_senderId_status_idx" ON "Offer"("senderId", "status");
CREATE INDEX "Offer_offeredItemId_idx" ON "Offer"("offeredItemId");

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_offeredItemId_fkey" FOREIGN KEY ("offeredItemId") REFERENCES "Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;
