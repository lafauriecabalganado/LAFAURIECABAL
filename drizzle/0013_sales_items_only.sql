ALTER TABLE "sales" DROP CONSTRAINT "sales_animal_id_animals_id_fk";
--> statement-breakpoint
DROP INDEX "sales_animal_idx";--> statement-breakpoint
ALTER TABLE "sales" DROP COLUMN "animal_id";--> statement-breakpoint
ALTER TABLE "sales" DROP COLUMN "quantity";--> statement-breakpoint
ALTER TABLE "sales" DROP COLUMN "price_cop";--> statement-breakpoint
ALTER TABLE "sale_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sale_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sale_documents" ENABLE ROW LEVEL SECURITY;
