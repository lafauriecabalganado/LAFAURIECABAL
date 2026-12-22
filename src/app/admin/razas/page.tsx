import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { labels } from "@/lib/format";
import { listBreeds } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Razas" };

export default async function AdminRazas({ searchParams }: PageProps<"/admin/razas">) {
  const user = await requireUser();
  const error = (await searchParams).error;
  const breeds = await listBreeds();
  const isAdmin = hasRole(user, "admin");
  return (
    <>
      <PageHeader title="Razas" subtitle={`${breeds.length} razas en el programa`} action={isAdmin && <Link href="/admin/razas/nueva" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nueva</Link>} />
      {typeof error === "string" && <p className="mb-4 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {breeds.map((b) => (
          <Link key={b.id} href={isAdmin ? `/admin/razas/${b.id}` : `/razas/${b.slug}`} className="card group overflow-hidden transition-colors hover:border-gold/30">
            <div className="relative h-36" style={{ background: `linear-gradient(160deg, ${b.accent}55, #0b0b0a)` }}>
              {b.imageUrl && <Image src={b.imageUrl} alt="" fill sizes="33vw" className="object-cover opacity-80" />}
            </div>
            <div className="p-4">
              <p className="font-display text-xl">{b.name}</p>
              <p className="text-xs text-mist">{labels.aptitude[b.aptitude]} · {b.total} {b.total === 1 ? "registro" : "registros"} · {b.available} {b.available === 1 ? "disponible" : "disponibles"}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
