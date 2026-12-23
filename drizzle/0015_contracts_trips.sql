CREATE TYPE "public"."contract_cycle" AS ENUM('once', 'monthly');--> statement-breakpoint
CREATE TYPE "public"."contract_status" AS ENUM('pending', 'active', 'ended', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."trip_status" AS ENUM('assigned', 'accepted', 'declined', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "contract_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_id" uuid NOT NULL,
	"label" text NOT NULL,
	"due_date" date NOT NULL,
	"amount" bigint NOT NULL,
	"paid_at" timestamp with time zone,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"member_id" uuid NOT NULL,
	"title" text NOT NULL,
	"service_id" uuid,
	"product_id" uuid,
	"vehicle" text,
	"start_date" date NOT NULL,
	"end_date" date,
	"amount" bigint DEFAULT 0 NOT NULL,
	"cycle" "contract_cycle" DEFAULT 'monthly' NOT NULL,
	"deposit" bigint DEFAULT 0 NOT NULL,
	"status" "contract_status" DEFAULT 'active' NOT NULL,
	"note" text,
	"internal_note" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"member_id" uuid,
	"pickup" text NOT NULL,
	"dropoff" text NOT NULL,
	"pickup_at" timestamp with time zone NOT NULL,
	"passenger_name" text,
	"passenger_phone" text,
	"passengers" integer,
	"vehicle_type" text,
	"price" bigint DEFAULT 0 NOT NULL,
	"fee_rate" numeric(5, 2) DEFAULT 0 NOT NULL,
	"fee" bigint DEFAULT 0 NOT NULL,
	"status" "trip_status" DEFAULT 'assigned' NOT NULL,
	"note" text,
	"internal_note" text,
	"decline_reason" text,
	"accepted_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trips_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "contract_payments" ADD CONSTRAINT "contract_payments_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_service_id_site_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."site_services"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contract_payments_contract_idx" ON "contract_payments" USING btree ("contract_id","due_date");--> statement-breakpoint
CREATE INDEX "contract_payments_due_idx" ON "contract_payments" USING btree ("due_date");--> statement-breakpoint
CREATE INDEX "contracts_member_idx" ON "contracts" USING btree ("member_id","status");--> statement-breakpoint
CREATE INDEX "contracts_status_idx" ON "contracts" USING btree ("status","end_date");--> statement-breakpoint
CREATE INDEX "trips_member_idx" ON "trips" USING btree ("member_id","pickup_at");--> statement-breakpoint
CREATE INDEX "trips_status_idx" ON "trips" USING btree ("status","pickup_at");