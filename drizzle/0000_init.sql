CREATE TABLE "bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"status" text NOT NULL,
	"package_id" text NOT NULL,
	"people" integer NOT NULL,
	"amount" integer NOT NULL,
	"date" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"blue_name" text,
	"red_name" text,
	"hold_expires_at" timestamp with time zone NOT NULL,
	"provider" text NOT NULL,
	"order_id" text,
	"payment_id" text,
	"refund_id" text,
	"calendar_event_id" text,
	"customer_emailed_at" timestamp with time zone,
	"owner_emailed_at" timestamp with time zone,
	"effects_lock_until" timestamp with time zone,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_code_unique" UNIQUE("code"),
	CONSTRAINT "bookings_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
CREATE INDEX "bookings_date_status_idx" ON "bookings" USING btree ("date","status");--> statement-breakpoint
CREATE INDEX "bookings_ip_idx" ON "bookings" USING btree ("ip_hash","status");