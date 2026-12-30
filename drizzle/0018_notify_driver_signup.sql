ALTER TABLE "notify_groups" ALTER COLUMN "events" SET DEFAULT '{"handoff","reminder","web_lead","driver_signup"}';--> statement-breakpoint
-- Nhóm đang nhận "Đăng ký tư vấn trên website" trước đây cũng nhận tin tài xế đăng ký: giữ nguyên như vậy.
UPDATE "notify_groups" SET "events" = array_append("events", 'driver_signup') WHERE 'web_lead' = ANY("events") AND NOT ('driver_signup' = ANY("events"));
