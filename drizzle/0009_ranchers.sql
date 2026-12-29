CREATE TABLE "ranchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"doc_number" text,
	"full_name" text NOT NULL,
	"phone" text,
	"email" text,
	"department" text NOT NULL,
	"municipality" text NOT NULL,
	"vereda" text,
	"animals" integer DEFAULT 0 NOT NULL,
	"farms" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"places" text[] DEFAULT '{}'::text[] NOT NULL,
	"search" text NOT NULL,
	"status" text DEFAULT 'sin_contactar' NOT NULL,
	"notes" text,
	"source" text,
	"client_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ranchers_doc_number_unique" UNIQUE("doc_number")
);
--> statement-breakpoint
ALTER TABLE "ranchers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ranchers" ADD CONSTRAINT "ranchers_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ranchers_animals_idx" ON "ranchers" USING btree ("animals" DESC NULLS FIRST,"id");--> statement-breakpoint
CREATE INDEX "ranchers_places_idx" ON "ranchers" USING gin ("places");--> statement-breakpoint
CREATE INDEX "ranchers_search_idx" ON "ranchers" USING gin (to_tsvector('simple', "search"));--> statement-breakpoint
CREATE INDEX "ranchers_status_idx" ON "ranchers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ranchers_client_idx" ON "ranchers" USING btree ("client_id");