CREATE TYPE "public"."commission_status" AS ENUM('pending', 'approved', 'paid', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('pending', 'active', 'locked', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."member_type" AS ENUM('driver', 'cooperative', 'collaborator', 'partner');--> statement-breakpoint
CREATE TABLE "commissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"lead_id" uuid,
	"title" text NOT NULL,
	"base_amount" bigint NOT NULL,
	"rate" numeric(5, 2) NOT NULL,
	"amount" bigint NOT NULL,
	"status" "commission_status" DEFAULT 'pending' NOT NULL,
	"note" text,
	"approved_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"payout_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commissions_lead_id_unique" UNIQUE("lead_id")
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"type" "member_type" NOT NULL,
	"status" "member_status" DEFAULT 'pending' NOT NULL,
	"ref_code" text NOT NULL,
	"invited_by_id" uuid,
	"email" text,
	"id_number" text,
	"bank_name" text,
	"bank_account" text,
	"bank_holder" text,
	"note" text,
	"approved_at" timestamp with time zone,
	"approved_by" uuid,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_phone_unique" UNIQUE("phone"),
	CONSTRAINT "members_ref_code_unique" UNIQUE("ref_code")
);
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "referrer_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "service_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "product_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "order_value" bigint;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "commission_rate" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "site_services" ADD COLUMN "commission_rate" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commissions" ADD CONSTRAINT "commissions_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commissions_member_idx" ON "commissions" USING btree ("member_id","created_at");--> statement-breakpoint
CREATE INDEX "commissions_status_idx" ON "commissions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "members_status_idx" ON "members" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_referrer_id_members_id_fk" FOREIGN KEY ("referrer_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_service_id_site_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."site_services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_referrer_idx" ON "leads" USING btree ("referrer_id","created_at");