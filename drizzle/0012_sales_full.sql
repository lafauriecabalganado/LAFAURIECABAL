CREATE TABLE "sale_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'listo' NOT NULL,
	"number" text,
	"code" text,
	"issuer" text,
	"issued_on" date,
	"expires_on" date,
	"url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"animal_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"price_cop" bigint NOT NULL,
	"iva_kind" text DEFAULT 'exento' NOT NULL,
	"iva_bps" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"date" date NOT NULL,
	"amount_cop" bigint NOT NULL,
	"method" text,
	"reference" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "number" serial NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "valid_until" date;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "due_date" date;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "discount_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "freight_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "tax" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "subtotal_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "iva_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "total_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "withheld_cop" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sales" ADD COLUMN "transport" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "sale_documents" ADD CONSTRAINT "sale_documents_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sale_documents_uq" ON "sale_documents" USING btree ("sale_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "sale_items_uq" ON "sale_items" USING btree ("sale_id","animal_id");--> statement-breakpoint
CREATE INDEX "sale_items_animal_idx" ON "sale_items" USING btree ("animal_id");--> statement-breakpoint
CREATE INDEX "sale_payments_sale_idx" ON "sale_payments" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "sales_date_idx" ON "sales" USING btree ("sale_date");--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_number_unique" UNIQUE("number");--> statement-breakpoint
INSERT INTO "sale_items" ("sale_id", "animal_id", "quantity", "price_cop", "iva_kind")
SELECT s."id", s."animal_id", s."quantity", s."price_cop", CASE WHEN a."product_type" = 'pajilla' THEN 'excluido' ELSE 'exento' END FROM "sales" s JOIN "animals" a ON a."id" = s."animal_id";--> statement-breakpoint
UPDATE "sales" SET "subtotal_cop" = "price_cop" * "quantity", "total_cop" = "price_cop" * "quantity";--> statement-breakpoint
INSERT INTO "sale_payments" ("sale_id", "date", "amount_cop", "method")
SELECT "id", "sale_date", "total_cop", "payment_method" FROM "sales" WHERE "status" IN ('pagada', 'entregada') AND "total_cop" > 0;
