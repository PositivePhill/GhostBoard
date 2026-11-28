-- AlterTable: additive only. Existing rows are not on hold.
ALTER TABLE "messages" ADD COLUMN "legal_hold" BOOLEAN NOT NULL DEFAULT false;
