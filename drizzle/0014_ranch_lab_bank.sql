CREATE TABLE "animal_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"animal_id" uuid NOT NULL,
	"date" date NOT NULL,
	"kind" text NOT NULL,
	"detail" text,
	"weight_kg" numeric(7, 1),
	"result" text,
	"next_date" date,
	"next_done_at" timestamp with time zone,
	"withdrawal_until" date,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "animal_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lab_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" serial NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'programado' NOT NULL,
	"date" date NOT NULL,
	"client_id" uuid,
	"donor_id" uuid,
	"donor_name" text,
	"sire_id" uuid,
	"sire_name" text,
	"oocytes" integer,
	"viable" integer,
	"embryos" integer,
	"frozen" integer,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_jobs_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "lab_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lab_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"date" date NOT NULL,
	"recipient" text NOT NULL,
	"check_date" date,
	"result" text DEFAULT 'por_confirmar' NOT NULL,
	"due_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lab_transfers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lot_moves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"date" date NOT NULL,
	"reason" text NOT NULL,
	"delta" integer NOT NULL,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lot_moves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tank_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"canister" text,
	"cane" text,
	"units" integer DEFAULT 0 NOT NULL,
	"animal_id" uuid,
	"client_id" uuid,
	"job_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tanks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"last_fill" date,
	"next_fill" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tanks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "animal_events" ADD CONSTRAINT "animal_events_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animal_events" ADD CONSTRAINT "animal_events_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_jobs" ADD CONSTRAINT "lab_jobs_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_jobs" ADD CONSTRAINT "lab_jobs_donor_id_animals_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."animals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_jobs" ADD CONSTRAINT "lab_jobs_sire_id_animals_id_fk" FOREIGN KEY ("sire_id") REFERENCES "public"."animals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_jobs" ADD CONSTRAINT "lab_jobs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_transfers" ADD CONSTRAINT "lab_transfers_job_id_lab_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."lab_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot_moves" ADD CONSTRAINT "lot_moves_lot_id_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot_moves" ADD CONSTRAINT "lot_moves_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_tank_id_tanks_id_fk" FOREIGN KEY ("tank_id") REFERENCES "public"."tanks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_job_id_lab_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."lab_jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "animal_events_animal_idx" ON "animal_events" USING btree ("animal_id","date");--> statement-breakpoint
CREATE INDEX "animal_events_date_idx" ON "animal_events" USING btree ("date");--> statement-breakpoint
CREATE INDEX "animal_events_next_idx" ON "animal_events" USING btree ("next_date");--> statement-breakpoint
CREATE INDEX "lab_jobs_date_idx" ON "lab_jobs" USING btree ("date");--> statement-breakpoint
CREATE INDEX "lab_jobs_donor_idx" ON "lab_jobs" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "lab_jobs_client_idx" ON "lab_jobs" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "lab_transfers_job_idx" ON "lab_transfers" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "lot_moves_lot_idx" ON "lot_moves" USING btree ("lot_id");--> statement-breakpoint
CREATE INDEX "lots_tank_idx" ON "lots" USING btree ("tank_id");--> statement-breakpoint
CREATE INDEX "lots_animal_idx" ON "lots" USING btree ("animal_id");