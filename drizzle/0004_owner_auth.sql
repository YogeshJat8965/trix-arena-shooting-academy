CREATE TABLE IF NOT EXISTS "owner_auth" (
	"id" text PRIMARY KEY NOT NULL,
	"password_hash" text,
	"version" integer DEFAULT 0 NOT NULL,
	"reset_sent_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "owner_auth" DROP COLUMN IF EXISTS "failed_attempts";--> statement-breakpoint
ALTER TABLE "owner_auth" DROP COLUMN IF EXISTS "locked_until";
