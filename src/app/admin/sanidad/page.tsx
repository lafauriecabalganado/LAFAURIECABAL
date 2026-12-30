import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { EventRow } from "@/components/admin/event-row";
import { Pager } from "@/components/admin/pager";
import { Chips, Empty, PageHeader, Stat } from "@/components/admin/ui";
import { todayBogota } from "@/lib/format";
import { eventKinds, isEventKind, type EventKind } from "@/lib/herd";
import { herdSummary, listEvents } from "@/server/herd";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Sanidad y pesajes" };

export default async function Sanidad({ searchParams }: PageProps<"/admin/sanidad">) {
  const user = await requireUser();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 160) : undefined);
  const q = one("q")?.trim() || undefined;
  const kind = isEventKind(sp.tipo) ? sp.tipo : undefined;
  const view = sp.ver === "retiro" || sp.ver === "pendientes" ? sp.ver : undefined;
  const [r, s] = await Promise.all([listEvents({ q, kind, view, page: Number(sp.pagina) || 1 }), herdSummary()]);
  const today = todayBogota();
  const canEdit = hasRole(user, "vendedor");
  const href = (o: { tipo?: string; ver?: string }) => { const p = new URLSearchParams({ ...(q && { q }), ...(o.tipo && { tipo: o.tipo }), ...(o.ver && { ver: o.ver }) }).toString(); return `/admin/sanidad${p ? `?${p}` : ""}`; };
  const saved = Number(one("guardado")) || 0;
  const add = canEdit && <Link href="/admin/sanidad/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Anotar</Link>;
  return (
    <>
      <PageHeader title="Sanidad y pesajes" subtitle="La hoja de vida de cada animal." action={s.total > 0 && add} />
      {saved > 0 && <p role="status" className="mb-4 rounded-xl bg-ok/10 px-4 py-3 text-sm text-ok">{saved === 1 ? "Quedó anotado en 1 animal." : `Quedó anotado en ${saved} animales.`}</p>}
      {!s.total ? (
        <Empty title="Empiece la hoja de vida" text="Anote vacunas, pesajes, tratamientos y exámenes, a un animal o a todo el lote de una vez. Lo que tenga que repetir le aparece en la Agenda." action={canEdit && <Link href="/admin/sanidad/nuevo" className="btn btn-gold">Anotar</Link>} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="col-span-2 md:col-span-1"><Stat label="Anotaciones este mes" value={s.month} /></div>
            <Stat label="Animales en retiro" value={s.withdrawal} hint="No van a sacrificio todavía" href="/admin/sanidad?ver=retiro" />
            <Stat label="Exámenes por resultado" value={s.pending} href="/admin/sanidad?ver=pendientes" />
          </div>
          <form action="/admin/sanidad" className="mb-4 flex gap-2">
            {kind && <input type="hidden" name="tipo" value={kind} />}{view && <input type="hidden" name="ver" value={view} />}
            <label className="relative min-w-0 flex-1"><span className="sr-only">Buscar</span><Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" /><input name="q" type="search" defaultValue={q} placeholder="Animal, vacuna, medicamento…" className="field !pl-11" /></label>
            <button className="btn btn-ghost">Buscar</button>
          </form>
          <Chips label="Filtrar" items={[
            { label: "Todo", href: href({}), on: !kind && !view },
            ...(Object.keys(eventKinds) as EventKind[]).map((k) => ({ label: eventKinds[k], href: href({ tipo: k }), on: kind === k })),
            ...(view ? [{ label: view === "retiro" ? "En retiro" : "Resultado pendiente", href: href({ ver: view }), on: true }] : []),
          ]} />
          {!r.items.length ? <Empty title="Nada por aquí" text="Ninguna anotación coincide con estos filtros." /> : (
            <ul className="card divide-y divide-line px-4 md:px-6">
              {r.items.map(({ event, animal }) => <EventRow key={event.id} event={event} today={today} canEdit={canEdit} extra={animal.registration ?? undefined} title={canEdit ? <Link href={`/admin/bovinos/${animal.id}#historia`} className="hover:text-gold">{animal.name}</Link> : animal.name} />)}
            </ul>
          )}
          <Pager path="/admin/sanidad" params={{ q, tipo: kind, ver: view }} page={r.page} limit={r.limit} total={r.total} />
        </>
      )}
    </>
  );
}
