ALTER TYPE "public"."interaction_type" ADD VALUE 'tarea';--> statement-breakpoint
ALTER TABLE "interactions" ADD COLUMN "next_step" text;--> statement-breakpoint
ALTER TABLE "interactions" ADD COLUMN "follow_up_done_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "interactions" ADD COLUMN "from_stage" "client_status";--> statement-breakpoint
ALTER TABLE "interactions" ADD COLUMN "to_stage" "client_status";--> statement-breakpoint
UPDATE "interactions" i SET "follow_up_done_at" = now() WHERE i."next_follow_up" IS NOT NULL AND EXISTS (SELECT 1 FROM "interactions" j WHERE j."client_id" = i."client_id" AND j."created_at" > i."created_at");
