import Link from "next/link";
import { MessageCircle, Phone, Plus } from "lucide-react";
import { deleteRancherAction } from "@/app/admin/actions";
import { RowActions } from "@/components/admin/crud";
import { Pager } from "@/components/admin/pager";
import { RancherFilters } from "@/components/admin/rancher-filters";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { directoryDepartments, herdSizes, intlPhone, rancherStatus, type RancherStatus } from "@/lib/ranchers";
import { listRanchers, municipalitiesOf } from "@/server/ranchers";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Directorio" };
const chip = "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white/[0.03] px-3 text-xs font-medium text-mist transition-colors hover:bg-white/[0.07] hover:text-gold md:min-h-9";
const n = (v: number) => v.toLocaleString("es-CO");

export default async function Directorio({ searchParams }: PageProps<"/admin/directorio">) {
  const user = await requireUser("vendedor");
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string).slice(0, 100) : undefined);
  const q = str("q");
  const departamento = directoryDepartments.find((d) => d === sp.departamento);
  const municipalities = departamento ? await municipalitiesOf(departamento) : [];
  const municipio = municipalities.find((m) => m === sp.municipio);
  const animales = Object.keys(herdSizes).find((k) => k === sp.animales);
  const estado = Object.keys(rancherStatus).find((k) => k === sp.estado) as RancherStatus | undefined;
  const r = await listRanchers({ q, department: departamento, municipality: municipio, min: Number(animales) || undefined, status: estado, page: Number(sp.pagina) || 1 });
  const params = { q, departamento, municipio, animales, estado };

  return (
    <>
      <PageHeader
        title="Directorio ganadero"
        subtitle={`${n(r.total)} ${r.total === 1 ? "ganadero" : "ganaderos"}, del hato más grande al más pequeño`}
        action={<Link href="/admin/directorio/nuevo" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nuevo</Link>}
      />
      <RancherFilters key={JSON.stringify(params)} value={params} municipalities={municipalities} />
      {!r.items.length ? (
        <Empty title="Sin resultados" text="Pruebe con menos filtros o con otra parte del nombre." />
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {r.items.map((c) => {
            // Con filtro de lugar se muestra la finca que está ahí, no la principal.
            const f = c.farms.find((x) => x.department === departamento && (!municipio || x.municipality === municipio)) ?? c.farms[0] ?? c;
            return (
            <article key={c.id} className="card p-4 transition-colors hover:border-gold/25">
              <Link href={`/admin/directorio/${c.id}`} className="flex items-start gap-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.fullName}</span>
                  <span className="block truncate text-xs text-mist">{[f.municipality, f.department, f.vereda].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1.5 block"><Badge value={c.clientId ? "convertida" : c.status} label={c.clientId ? "Ya es cliente" : rancherStatus[c.status]} /></span>
                </span>
                <span className="text-right"><span className="font-display block text-2xl text-gold tabular-nums">{n(c.animals)}</span><span className="block text-xs text-mist">{c.farms.length > 1 ? `animales en ${c.farms.length} fincas` : "animales"}</span></span>
              </Link>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {c.phone && c.status !== "no_contactar" && (
                  <>
                    <a href={`https://wa.me/${intlPhone(c.phone)}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${c.fullName}`} className={chip}><MessageCircle className="h-4 w-4" strokeWidth={1.7} /> WhatsApp</a>
                    <a href={`tel:+${intlPhone(c.phone)}`} aria-label={`Llamar a ${c.fullName}`} className={`${chip} md:hidden`}><Phone className="h-4 w-4" strokeWidth={1.7} /> Llamar</a>
                  </>
                )}
                <RowActions
                  compact
                  className="ml-auto"
                  name={c.fullName}
                  edit={`/admin/directorio/${c.id}/editar`}
                  remove={hasRole(user, "admin") ? { action: deleteRancherAction, id: c.id, detail: "Se borra del directorio y no se puede deshacer. Si ya es cliente, el cliente se conserva." } : undefined}
                />
              </div>
            </article>
            );
          })}
        </div>
      )}
      <Pager path="/admin/directorio" params={params} page={r.page} limit={r.limit} total={r.total} />
    </>
  );
}
