import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { deleteAnimalAction } from "@/app/admin/actions";
import { RowActions } from "@/components/admin/crud";
import { Pager } from "@/components/admin/pager";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { formatCop, labels } from "@/lib/format";
import { listAnimals, listBreeds } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Bovinos" };
const deleteNote = "Si tiene ventas no se borra: se oculta de la página y conserva su historial. Si no tiene, se borra definitivamente.";

export default async function Bovinos({ searchParams }: PageProps<"/admin/bovinos">) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 100) : undefined);
  const status = ["disponible", "reservado", "vendido", "no_disponible"].includes(s("estado") ?? "") ? s("estado") : undefined;
  const [breeds, r] = await Promise.all([
    listBreeds(),
    listAnimals({ q: s("q"), breed: s("raza"), status, page: Number(s("pagina")) || 1, limit: 50 }),
  ]);

  const canEdit = hasRole(user, "vendedor");
  const isAdmin = hasRole(user, "admin");
  return (
    <>
      <PageHeader
        title="Bovinos y genética"
        subtitle={`${r.total} registros`}
        action={canEdit && <Link href="/admin/bovinos/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo</Link>}
      />
      {s("guardado") && <p className="mb-4 rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">Guardado correctamente.</p>}
      <form className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-[1fr_200px_180px_auto]">
        <label className="relative col-span-2 md:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" />
          <input name="q" defaultValue={s("q")} placeholder="Nombre, registro, padre, madre…" className="field !pl-11" />
        </label>
        <select name="raza" defaultValue={s("raza") ?? ""} className="field">
          <option value="">Todas las razas</option>
          {breeds.map((b) => <option key={b.id} value={b.slug}>{b.name}</option>)}
        </select>
        <select name="estado" defaultValue={status ?? ""} className="field">
          <option value="">Todos los estados</option>
          {Object.entries(labels.status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn btn-ghost col-span-2 md:col-span-1">Filtrar</button>
      </form>

      {!r.items.length ? (
        <Empty title="Sin resultados" text="Registre su primer bovino o ajuste los filtros." />
      ) : (
        <>
          {/* Móvil: tarjetas */}
          <ul className="space-y-2 md:hidden">
            {r.items.map((a) => (
              <li key={a.id} className="card p-4">
                <Link href={canEdit ? `/admin/bovinos/${a.id}` : `/catalogo/${a.slug}`} className="flex items-center gap-3">
                  <span className="h-12 w-1.5 rounded-full" style={{ background: a.breed.accent }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{a.name}</span>
                    <span className="block truncate text-xs text-mist">{a.breed.name} · {labels.productType[a.productType]} · {a.registration ?? "s/r"}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-semibold">{formatCop(a.priceCop)}</span>
                    <Badge value={a.status} label={labels.status[a.status]} />
                  </span>
                </Link>
                <RowActions className="mt-4" name={a.name} view={`/catalogo/${a.slug}`} external edit={canEdit ? `/admin/bovinos/${a.id}` : undefined} remove={isAdmin ? { action: deleteAnimalAction, id: a.id, detail: deleteNote } : undefined} />
              </li>
            ))}
          </ul>
          {/* Escritorio: tabla */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="table">
              <thead>
                <tr><th>Nombre</th><th>Raza</th><th>Tipo</th><th>Registro</th><th>Precio</th><th>Estado</th><th>Web</th><th><span className="sr-only">Acciones</span></th></tr>
              </thead>
              <tbody>
                {r.items.map((a) => (
                  <tr key={a.id}>
                    <td><Link href={canEdit ? `/admin/bovinos/${a.id}` : `/catalogo/${a.slug}`} className="font-medium hover:text-gold">{a.name}</Link></td>
                    <td className="text-mist">{a.breed.name}</td>
                    <td className="text-mist">{labels.productType[a.productType]}{a.units != null ? ` · ${a.units} u.` : ""}</td>
                    <td className="font-mono text-xs text-mist">{a.registration ?? "—"}</td>
                    <td className="tabular-nums">{formatCop(a.priceCop)}</td>
                    <td><Badge value={a.status} label={labels.status[a.status]} /></td>
                    <td className="text-xs">{a.published ? <span className="text-ok">●</span> : <span className="text-dim">○</span>}</td>
                    <td><RowActions compact className="!flex-nowrap justify-end" name={a.name} view={`/catalogo/${a.slug}`} external edit={canEdit ? `/admin/bovinos/${a.id}` : undefined} remove={isAdmin ? { action: deleteAnimalAction, id: a.id, detail: deleteNote } : undefined} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager path="/admin/bovinos" params={{ q: s("q"), raza: s("raza"), estado: status }} page={r.page} limit={50} total={r.total} />
        </>
      )}
    </>
  );
}
