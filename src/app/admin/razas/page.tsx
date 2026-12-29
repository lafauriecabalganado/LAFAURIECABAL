import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { deleteBreedAction } from "@/app/admin/actions";
import { BreedRecords } from "@/components/admin/breed-delete";
import { RowActions } from "@/components/admin/crud";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { breedRecords, listBreeds } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Razas" };

export default async function AdminRazas() {
  const user = await requireUser();
  const isAdmin = hasRole(user, "admin");
  const [breeds, records] = await Promise.all([listBreeds(), isAdmin ? breedRecords() : null]);
  return (
    <>
      <PageHeader title="Razas" subtitle={`${breeds.length} razas en el programa`} action={isAdmin && <Link href="/admin/razas/nueva" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nueva</Link>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {breeds.map((b) => (
          <article key={b.id} className="card group relative flex flex-col overflow-hidden transition-colors hover:border-gold/30">
            <div className="relative h-36" style={{ background: `linear-gradient(160deg, ${b.accent}55, #0b0b0a)` }}>
              {b.imageUrl && <Image src={b.imageUrl} alt="" fill sizes="33vw" className="object-cover opacity-80" />}
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h2 className="font-display text-xl"><Link href={isAdmin ? `/admin/razas/${b.id}` : `/razas/${b.slug}`} className="hover:text-gold">{b.name}</Link></h2>
              <p className="text-xs text-mist">{labels.aptitude[b.aptitude]} · {b.total} {b.total === 1 ? "registro" : "registros"} · {b.available} {b.available === 1 ? "disponible" : "disponibles"}</p>
              <RowActions
                className="mt-auto pt-4"
                name={b.name}
                view={`/razas/${b.slug}`}
                external
                edit={isAdmin ? `/admin/razas/${b.id}` : undefined}
                remove={isAdmin ? { action: deleteBreedAction, id: b.id, detail: "Desaparece de la página y del catálogo. No se puede deshacer.", children: records?.get(b.id) && <BreedRecords records={records.get(b.id)!} others={breeds.filter((x) => x.id !== b.id).map(({ id, name }) => ({ id, name }))} /> } : undefined}
              />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
