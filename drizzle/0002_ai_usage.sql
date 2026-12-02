CREATE TYPE "public"."ai_usage_kind" AS ENUM('reply', 'analyze', 'vision');--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bot_id" uuid,
	"conversation_id" uuid,
	"kind" "ai_usage_kind" NOT NULL,
	"is_test" boolean DEFAULT false NOT NULL,
	"model" text NOT NULL,
	"tokens_in" integer DEFAULT 0 NOT NULL,
	"tokens_out" integer DEFAULT 0 NOT NULL,
	"cost_usd" numeric(12, 6),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_created_idx" ON "ai_usage" USING btree ("created_at");--> statement-breakpoint
-- Chuyển chi phí các câu trả lời đã có (lưu trong messages) sang bảng thống kê mới.
INSERT INTO "ai_usage" ("bot_id", "conversation_id", "kind", "is_test", "model", "tokens_in", "tokens_out", "cost_usd", "created_at")
SELECT c."bot_id", m."conversation_id", 'reply', c."is_test", m."model", coalesce(m."tokens_in", 0), coalesce(m."tokens_out", 0), m."cost_usd", m."created_at"
FROM "messages" m JOIN "conversations" c ON c."id" = m."conversation_id"
WHERE m."model" IS NOT NULL;
