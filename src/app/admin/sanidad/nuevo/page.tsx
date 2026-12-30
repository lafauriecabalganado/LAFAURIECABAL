import { EventForm } from "@/components/admin/ranch-forms";
import { PageHeader } from "@/components/admin/ui";
import { todayBogota } from "@/lib/format";
import { isEventKind } from "@/lib/herd";
import { herdAnimals } from "@/server/herd";
import { requireUser } from "@/server/session";

export const metadata = { title: "Anotar sanidad o pesaje" };

export default async function NuevaAnotacion({ searchParams }: PageProps<"/admin/sanidad/nuevo">) {
  await requireUser("vendedor");
  const { animal, tipo } = await searchParams;
  const id = typeof animal === "string" && /^[0-9a-f-]{36}$/.test(animal) ? animal : undefined;
  return (
    <>
      <PageHeader title="Anotar" subtitle="Vacunas, pesajes, tratamientos y exámenes, a uno o a varios animales." />
      <EventForm animals={await herdAnimals(id)} today={todayBogota()} animalId={id} start={isEventKind(tipo) ? tipo : undefined} />
    </>
  );
}
