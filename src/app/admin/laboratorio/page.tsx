import Link from "next/link";
import { ChevronRight, Plus, Search } from "lucide-react";
import { Pager } from "@/components/admin/pager";
import { Badge, Chips, Empty, PageHeader, Stat } from "@/components/admin/ui";
import { formatDate, formatNumber } from "@/lib/format";
import { jobNumber, jobShort, jobStatuses, type JobStatus } from "@/lib/lab";
import { labSummary, listJobs } from "@/server/lab";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Laboratorio" };
const pct = (n: number | null) => (n == null ? "—" : `${n} %`);

export default async function Laboratorio({ searchParams }: PageProps<"/admin/laboratorio">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) || undefined : undefined;
  const status = typeof sp.estado === "string" && Object.hasOwn(jobStatuses, sp.estado) ? (sp.estado as JobStatus) : undefined;
  const [r, s] = await Promise.all([listJobs({ q, status, page: Number(sp.pagina) || 1 }), labSummary()]);
  const canEdit = hasRole(user, "vendedor");
  const href = (estado?: string) => { const p = new URLSearchParams({ ...(q && { q }), ...(estado && { estado }) }).toString(); return `/admin/laboratorio${p ? `?${p}` : ""}`; };
  return (
    <>
      <PageHeader title="Laboratorio" subtitle="Aspiraciones, embriones, transferencias y congelación." action={canEdit && s.total > 0 && <Link href="/admin/laboratorio/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo trabajo</Link>} />
      {!s.total ? (
        <Empty title="Registre su primer trabajo" text="Desde la aspiración de la donadora hasta la preñez de la receptora, para ustedes o para un cliente. El CRM calcula el rendimiento de cada donadora." action={canEdit && <Link href="/admin/laboratorio/nuevo" className="btn btn-gold">Nuevo trabajo</Link>} />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Trabajos abiertos" value={s.open} hint="Programados o en proceso" />
            <Stat label="Ovocitos por aspiración" value={s.perOpu == null ? "—" : formatNumber(Math.round(s.perOpu * 10) / 10)} hint={s.opus === 1 ? "de 1 aspiración" : `de ${s.opus} aspiraciones`} />
            <Stat label="Llegan a embrión" value={pct(s.embryoRate)} hint="de los ovocitos viables" />
            <Stat label="Preñez" value={pct(s.pregnancyRate)} hint={`de ${s.known} confirmadas${s.waiting ? `, ${s.waiting} por confirmar` : ""}`} />
          </div>
          <form action="/admin/laboratorio" className="mb-4 flex gap-2">
            {status && <input type="hidden" name="estado" value={status} />}
            <label className="relative min-w-0 flex-1"><span className="sr-only">Buscar</span><Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" /><input name="q" type="search" defaultValue={q} placeholder="Donadora, toro, cliente o número" className="field !pl-11" /></label>
            <button className="btn btn-ghost">Buscar</button>
          </form>
          <Chips label="Filtrar por estado" items={[{ label: "Todos", href: href(), on: !status }, ...(Object.keys(jobStatuses) as JobStatus[]).map((k) => ({ label: jobStatuses[k], href: href(k), on: status === k }))]} />
          {!r.items.length ? <Empty title="Nada por aquí" text="Ningún trabajo coincide con estos filtros." /> : (
            <ul className="space-y-2">
              {r.items.map(({ job: j, client, transfers, pregnant }) => (
                <li key={j.id}>
                  <Link href={`/admin/laboratorio/${j.id}`} className="card group flex items-center gap-4 p-4 transition-colors hover:border-gold/25">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><span className="min-w-0 font-medium break-words">{[j.donorName, j.sireName].filter(Boolean).join(" × ") || jobShort[j.kind]}</span><Badge value={j.status} label={jobStatuses[j.status]} /></p>
                      <p className="mt-1 text-xs text-mist">{jobShort[j.kind]} · {formatDate(j.date)} · {client ?? "Para nosotros"}</p>
                    </div>
                    <div className="shrink-0 text-right text-sm tabular-nums">
                      {j.kind === "pive" && j.embryos != null ? <><p className="font-semibold">{j.embryos} {j.embryos === 1 ? "embrión" : "embriones"}</p>{j.oocytes != null && <p className="text-xs text-mist">de {j.oocytes} ovocitos</p>}</> : transfers > 0 ? <><p className="font-semibold">{pregnant} de {transfers}</p><p className="text-xs text-mist">preñadas</p></> : j.frozen != null ? <p className="font-semibold">{j.frozen} congelados</p> : <p className="text-xs text-mist">{jobNumber(j.number)}</p>}
                    </div>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-dim transition-colors group-hover:text-gold md:block" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pager path="/admin/laboratorio" params={{ q, estado: status }} page={r.page} limit={r.limit} total={r.total} />
        </>
      )}
    </>
  );
}
