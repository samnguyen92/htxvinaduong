CREATE TABLE "notify_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"chat_id" text NOT NULL,
	"message_id" integer NOT NULL,
	"html" text NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "telegram_user_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "telegram_name" text;--> statement-breakpoint
ALTER TABLE "notify_messages" ADD CONSTRAINT "notify_messages_group_id_notify_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."notify_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notify_messages" ADD CONSTRAINT "notify_messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notify_messages_conversation_idx" ON "notify_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_telegram_user_id_unique" UNIQUE("telegram_user_id");--> statement-breakpoint
-- Giống 0004: bật RLS (không policy) để Data API công khai của Supabase không đọc được bảng mới.
ALTER TABLE "notify_messages" ENABLE ROW LEVEL SECURITY;
