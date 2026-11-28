-- AlterTable: additive and optional. Existing rows have no mood.
ALTER TABLE "messages" ADD COLUMN "mood" TEXT;
