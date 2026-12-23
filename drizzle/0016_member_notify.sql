ALTER TABLE "members" ADD COLUMN "notify_channel_id" uuid;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "notify_chat_id" text;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "notify_name" text;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "notify_linked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_notify_channel_id_channels_id_fk" FOREIGN KEY ("notify_channel_id") REFERENCES "public"."channels"("id") ON DELETE set null ON UPDATE no action;