ALTER TABLE "bookings" ADD COLUMN "total" integer;--> statement-breakpoint
UPDATE "bookings" SET "total" = "amount" WHERE "total" IS NULL;--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "total" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "balance_collected_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "balance_method" text;
