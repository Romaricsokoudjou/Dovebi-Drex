CREATE TABLE "kyc" (
	"user_id" text PRIMARY KEY NOT NULL,
	"doc_type" text NOT NULL,
	"doc_number" text NOT NULL,
	"expires_on" date NOT NULL,
	"recto_id" text NOT NULL,
	"verso_id" text,
	"status" text DEFAULT 'en_attente' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text
);
--> statement-breakpoint
CREATE TABLE "private_files" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"purpose" text NOT NULL,
	"mime" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"iv" text NOT NULL,
	"tag" text NOT NULL,
	"data" text NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"user_id" text PRIMARY KEY NOT NULL,
	"shop" text NOT NULL,
	"rccm" text NOT NULL,
	"nif" text NOT NULL,
	"country" text NOT NULL,
	"city" text NOT NULL,
	"phone" text NOT NULL,
	"products" text DEFAULT '' NOT NULL,
	"doc_id" text NOT NULL,
	"doc_name" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'en_attente' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "buyer_whatsapp" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "supplier_id" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "commission_pct" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "first_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "whatsapp" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mode" text DEFAULT 'business' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "grade_locked" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "staff_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "pf_owner_idx" ON "private_files" USING btree ("owner_id");--> statement-breakpoint
UPDATE "users" SET "first_name" = split_part("name", ' ', 1), "last_name" = btrim(substr("name", length(split_part("name", ' ', 1)) + 1)) WHERE "first_name" = '';
