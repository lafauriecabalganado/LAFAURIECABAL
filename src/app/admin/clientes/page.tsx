import Link from "next/link";
import clsx from "clsx";
import { CalendarCheck2, Columns3, List, Plus, Search } from "lucide-react";
import { deleteClientAction } from "@/app/admin/actions";
import { TaskList } from "@/components/admin/activity";
import { ClientBoard } from "@/components/admin/client-board";
import { RowActions } from "@/components/admin/crud";
import { Pager } from "@/components/admin/pager";
import { Badge, Empty, PageHeader, Section } from "@/components/admin/ui";
import { clientStageKeys } from "@/lib/client-stages";
import { formatCop, labels, todayBogota } from "@/lib/format";
import { clientBoard, countDueTasks, listClients, listTasks } from "@/server/services";
import { quoteOptions } from "@/server/quotes";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: PageProps<"/admin/clientes">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : undefined;
  const view = sp.vista === "lista" || sp.vista === "tareas" ? sp.vista : "tablero";
  const asList = view === "lista";
  const today = todayBogota();
  const status = clientStageKeys.find((k) => k === sp.estado);
  const views = [["tablero", "Tablero", Columns3], ["lista", "Lista", List], ["tareas", "Tareas", CalendarCheck2]] as const;
  const viewHref = (v: string) => `/admin/clientes?${new URLSearchParams({ ...(v !== "tablero" && { vista: v }), ...(q && { q }) })}`;
  const [due, board, r, tasks, options] = await Promise.all([
    countDueTasks(today),
    view === "tablero" ? clientBoard(q) : null,
    asList ? listClients({ q, status, page: Number(sp.pagina) || 1 }) : null,
    view === "tareas" ? listTasks(q) : null,
    view === "tablero" && hasRole(user, "vendedor") ? quoteOptions() : null,
  ]);
  const total = r ? r.total : board ? Object.values(board.totals).reduce((a, n) => a + n, 0) : 0;
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`;
  const groups = tasks && ([
    ["Atrasadas", tasks.filter((x) => x.nextFollowUp! < today)],
    ["Para hoy", tasks.filter((x) => x.nextFollowUp === today)],
    ["Próximas", tasks.filter((x) => x.nextFollowUp! > today)],
  ] as const).filter(([, list]) => list.length);

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={tasks ? plural(tasks.length, "tarea pendiente", "tareas pendientes") : q || status ? plural(total, "resultado", "resultados") : `${total} en el CRM`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Vista" className="flex rounded-full border border-line p-1">
              {views.map(([v, label, Icon]) => {
                const on = view === v;
                return <Link key={v} href={viewHref(v)} aria-current={on ? "page" : undefined} className={clsx("flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs transition-colors", on ? "bg-white/10 text-ivory" : "text-mist hover:text-ivory")}><Icon className="h-4 w-4" strokeWidth={1.7} /> {label}{v === "tareas" && due > 0 && <span title="Atrasadas o para hoy" className="rounded-full bg-warn/20 px-1.5 text-[11px] font-semibold text-warn tabular-nums">{due}</span>}</Link>;
              })}
            </nav>
            {hasRole(user, "vendedor") && <Link href="/admin/clientes/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo</Link>}
          </div>
        }
      />
      <form className={clsx("mb-5 grid grid-cols-[1fr_auto] gap-2", asList && "md:grid-cols-[1fr_200px_auto]")}>
        {view !== "tablero" && <input type="hidden" name="vista" value={view} />}
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" />
          <input name="q" defaultValue={q} placeholder="Nombre, documento, finca, ciudad…" className="field !pl-11" />
        </label>
        {asList && <select name="estado" aria-label="Etapa" defaultValue={status ?? ""} className="field hidden md:block">
          <option value="">Todos</option>
          {Object.entries(labels.clientStatus).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>}
        <button className="btn btn-ghost">Buscar</button>
      </form>
      {board && <ClientBoard board={board} canMove={hasRole(user, "vendedor")} canDelete={hasRole(user, "admin")} today={today} q={q} options={options} />}
      {groups && (groups.length ? (
        <div className="space-y-4">
          {groups.map(([title, list]) => <Section key={title} title={`${title} (${list.length})`}><TaskList tasks={list} today={today} canEdit={hasRole(user, "vendedor")} /></Section>)}
        </div>
      ) : (
        <Empty title={q ? "Sin tareas con esa búsqueda" : "Nada pendiente"} text="Las tareas salen de lo que anote en «¿Qué sigue?» al mover o abrir un cliente." />
      ))}
      {r && (!r.items.length ? (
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
              remove={hasRole(user, "admin") ? { action: deleteClientAction, id: c.id, detail: "Se borran sus datos de Clientes y todo su seguimiento. Si vino del Directorio, allí se conserva. Si tiene ventas no se puede borrar: páselo a Inactivo." } : undefined}
            />
            </article>
          ))}
        </div>
      ))}
      {r && <Pager path="/admin/clientes" params={{ vista: "lista", q, estado: status }} page={r.page} limit={r.limit} total={r.total} />}
    </>
  );
}
