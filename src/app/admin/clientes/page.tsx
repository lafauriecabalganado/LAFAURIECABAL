import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { deleteClientAction } from "@/app/admin/actions";
import { RowActions } from "@/components/admin/crud";
import { Pager } from "@/components/admin/pager";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { formatCop, labels } from "@/lib/format";
import { listClients } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: PageProps<"/admin/clientes">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : undefined;
  const status = typeof sp.estado === "string" && ["prospecto", "activo", "inactivo"].includes(sp.estado) ? sp.estado : undefined;
  const r = await listClients({ q, status, page: Number(sp.pagina) || 1 });

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={`${r.total} en el CRM`}
        action={hasRole(user, "vendedor") && <Link href="/admin/clientes/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo</Link>}
      />
      <form className="mb-5 grid grid-cols-[1fr_auto] gap-2 md:grid-cols-[1fr_200px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" />
          <input name="q" defaultValue={q} placeholder="Nombre, documento, finca, ciudad…" className="field !pl-11" />
        </label>
        <select name="estado" defaultValue={status ?? ""} className="field hidden md:block">
          <option value="">Todos</option>
          {Object.entries(labels.clientStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn btn-ghost">Buscar</button>
      </form>
      {!r.items.length ? (
        <Empty title="Sin clientes" text="Cree un cliente o convierta una consulta web." />
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {r.items.map((c) => (
            <article key={c.id} className="card p-4 transition-colors hover:border-gold/25">
            <Link href={`/admin/clientes/${c.id}`} className="flex items-center gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold/10 font-semibold text-gold">
                {c.fullName.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.fullName}</span>
                <span className="block truncate text-xs text-mist">{[c.farmName, c.city, c.department].filter(Boolean).join(" · ") || c.email || "—"}</span>
              </span>
              <span className="text-right">
                <Badge value={c.status} label={labels.clientStatus[c.status]} />
                <span className="mt-1 block text-xs text-mist tabular-nums">{c.purchases ? formatCop(c.totalSpent) : "Sin compras"}</span>
              </span>
            </Link>
            <RowActions
              className="mt-4"
              name={c.fullName}
              view={`/admin/clientes/${c.id}`}
              edit={hasRole(user, "vendedor") ? `/admin/clientes/${c.id}/editar` : undefined}
              remove={hasRole(user, "admin") ? { action: deleteClientAction, id: c.id, detail: "Se borran sus datos y todo su seguimiento. No se puede deshacer. Si tiene ventas no se puede borrar: márquelo como inactivo." } : undefined}
            />
            </article>
          ))}
        </div>
      )}
      <Pager path="/admin/clientes" params={{ q, estado: status }} page={r.page} limit={r.limit} total={r.total} />
    </>
  );
}
