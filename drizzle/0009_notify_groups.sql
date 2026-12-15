CREATE TABLE "notify_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"channel_id" uuid NOT NULL,
	"chat_id" text NOT NULL,
	"thread_id" text DEFAULT '' NOT NULL,
	"title" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"events" text[] DEFAULT '{"handoff","reminder","web_lead"}' NOT NULL,
	"intents" text[] DEFAULT '{}' NOT NULL,
	"channel_types" text[] DEFAULT '{}' NOT NULL,
	"hide_phone" boolean DEFAULT false NOT NULL,
	"last_sent_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notify_groups" ADD CONSTRAINT "notify_groups_channel_id_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."channels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notify_groups_chat_uq" ON "notify_groups" USING btree ("channel_id","chat_id","thread_id");--> statement-breakpoint
-- Giống 0004: bật RLS (không policy) để Data API công khai của Supabase không đọc được bảng mới.
ALTER TABLE "notify_groups" ENABLE ROW LEVEL SECURITY;
