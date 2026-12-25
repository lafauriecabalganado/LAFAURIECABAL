ALTER TABLE "inquiries" ADD COLUMN "kind" text DEFAULT 'contacto' NOT NULL;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "country" text;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "company" text;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "service" text;--> statement-breakpoint
ALTER TABLE "inquiries" ADD COLUMN "details" jsonb;