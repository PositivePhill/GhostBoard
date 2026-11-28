-- AlterTable: additive only. Existing rows stay visible.
ALTER TABLE "messages" ADD COLUMN "pending" BOOLEAN NOT NULL DEFAULT false;
