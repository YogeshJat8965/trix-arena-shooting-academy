ALTER TABLE "bookings" ADD COLUMN "utr" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "utr_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_utr_unique" UNIQUE("utr");