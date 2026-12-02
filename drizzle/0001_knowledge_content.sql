ALTER TABLE "knowledge_documents" ADD COLUMN "content" text;--> statement-breakpoint
ALTER TABLE "knowledge_documents" ADD COLUMN "char_count" integer DEFAULT 0 NOT NULL;