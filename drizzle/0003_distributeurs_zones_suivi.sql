ALTER TABLE "users" ADD COLUMN "partner_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pro_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "variant_images" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "zones" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "wallets" ADD COLUMN "earned_cents" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TABLE "week_closes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"week_start" date NOT NULL,
	"cents" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "week_closes_uq" ON "week_closes" USING btree ("user_id","week_start");--> statement-breakpoint
UPDATE "users" SET "partner_at" = "created_at", "pro_at" = CASE WHEN "member_until" IS NOT NULL THEN "created_at" ELSE NULL END WHERE "mode" = 'business';
