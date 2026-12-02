UPDATE "bookings" SET "status" = 'confirmed' WHERE "status" = 'pending';--> statement-breakpoint
UPDATE "bookings" SET "status" = 'cancelled' WHERE "status" = 'rejected';--> statement-breakpoint
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_utr_unique";--> statement-breakpoint
ALTER TABLE "bookings" DROP COLUMN "utr";--> statement-breakpoint
ALTER TABLE "bookings" DROP COLUMN "utr_at";
