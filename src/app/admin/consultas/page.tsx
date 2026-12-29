import Link from "next/link";
import { Beef, Mail, Phone, Plus, UserPlus } from "lucide-react";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { Submit } from "@/components/admin/submit";
import { RowActions } from "@/components/admin/crud";
import { convertInquiryAction, deleteInquiryAction, setInquiryStatusAction } from "@/app/admin/actions";
import { formatDate, formatDateTime, labels } from "@/lib/format";
import { donorPurposes, goals, inquiryKinds, serviceOptions } from "@/lib/offer";
import { listInquiries } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Consultas web" };

export default async function Consultas({ searchParams }: PageProps<"/admin/consultas">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.estado === "string" && ["nueva", "en_gestion", "convertida", "descartada"].includes(sp.estado) ? sp.estado : undefined;
  const kind = typeof sp.tipo === "string" && sp.tipo in inquiryKinds ? sp.tipo : undefined;
  const items = await listInquiries(status, kind);
  const href = (p: { estado?: string; tipo?: string }) => {
    const q = new URLSearchParams(Object.entries({ estado: status, tipo: kind, ...p }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/admin/consultas${q.size ? `?${q}` : ""}`;
  };
  const canEdit = hasRole(user, "vendedor");
  return (
    <>
      <PageHeader title="Consultas web" subtitle="Lo que llega desde la página y lo que usted anote." action={canEdit && <Link href="/admin/consultas/nueva" className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Nueva consulta</Link>} />
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {[undefined, "nueva", "en_gestion", "convertida", "descartada"].map((s) => (
          <Link key={s ?? "all"} href={href({ estado: s })} className={`chip !px-4 !py-2 ${status === s ? "!bg-gold !text-ink" : ""}`}>
            {s ? labels.inquiryStatus[s as keyof typeof labels.inquiryStatus] : "Todas"}
          </Link>
        ))}
      </div>
      <div className="mb-5 flex gap-2">
        {[undefined, ...Object.keys(inquiryKinds)].map((k) => (
          <Link key={k ?? "todo"} href={href({ tipo: k })} className={`chip ${kind === k ? "!border-gold/50 !text-gold" : ""}`}>
            {k === "donadora" ? "Donadoras ofrecidas" : k ? "Contacto" : "Todo"}
          </Link>
        ))}
      </div>
      {!items.length ? (
        <Empty title="Bandeja vacía" text="Aquí llegarán las solicitudes del formulario de contacto y de cada ficha." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((q) => (
            <article key={q.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{q.name}</p>
                  <p className="text-xs text-dim">{formatDateTime(q.createdAt)}{[q.company, q.city, q.country].filter(Boolean).map((x) => ` · ${x}`).join("")}</p>
                </div>
                <Badge value={q.status} label={labels.inquiryStatus[q.status]} />
              </div>
              {q.agent && (
                <Link href={`/admin/comisionistas/${q.agent.id}`} className="mt-2 inline-flex text-xs text-gold hover:underline">Llegó por el link de {q.agent.fullName}</Link>
              )}
              {q.animal && (
                <Link href={`/catalogo/${q.animal.slug}`} target="_blank" className="mt-3 text-xs text-gold">Interesado en: {q.animal.name} ↗</Link>
              )}
              {q.service && serviceOptions[q.service] && <p className="mt-3 text-xs font-medium text-gold">Servicio: {serviceOptions[q.service]}</p>}
              {q.details && (
                <div className="mt-3 rounded-2xl bg-white/[0.04] p-4 text-sm">
                  <p className="text-xs text-gold">{inquiryKinds.donadora}</p>
                  <p className="mt-1 font-medium">{q.details.animalName} · {q.details.breedName}</p>
                  <p className="mt-1 text-xs text-mist">
                    {[goals[q.details.goal]?.label, q.details.registration && `Registro ${q.details.registration}`, q.details.birthDate && `Nació ${formatDate(q.details.birthDate)}`].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-1 text-xs text-mist">{donorPurposes[q.details.purpose]}</p>
                  {canEdit && <Link href={`/admin/bovinos/nuevo?consulta=${q.id}`} className="btn btn-ghost btn-sm mt-3"><Beef className="h-4 w-4" /> Registrar bovino</Link>}
                </div>
              )}
              <p className="mt-3 flex-1 text-sm whitespace-pre-line text-mist">{q.message}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                {q.email && <a href={`mailto:${q.email}`} className="chip"><Mail className="h-3 w-3" /> {q.email}</a>}
                {q.phone && <a href={`tel:${q.phone}`} className="chip"><Phone className="h-3 w-3" /> {q.phone}</a>}
              </div>
              {canEdit && q.status !== "convertida" && (
                <div className="mt-4 flex gap-2 border-t border-line pt-4">
                  <form action={convertInquiryAction} className="flex-1">
                    <input type="hidden" name="id" value={q.id} />
                    <Submit className="btn-gold btn-sm w-full"><UserPlus className="h-4 w-4" /> Pasar a cliente</Submit>
                  </form>
                  {q.status === "nueva" && (
                    <form action={setInquiryStatusAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="status" value="en_gestion" />
                      <button className="btn btn-ghost btn-sm">En gestión</button>
                    </form>
                  )}
                  {q.status !== "descartada" && (
                    <form action={setInquiryStatusAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="status" value="descartada" />
                      <button className="btn btn-ghost btn-sm">Descartar</button>
                    </form>
                  )}
                </div>
              )}
              {q.clientId && <Link href={`/admin/clientes/${q.clientId}`} className="mt-3 text-xs text-gold">Ver cliente →</Link>}
              <RowActions
                className="mt-4 border-t border-line pt-4"
                name={`la consulta de ${q.name}`}
                edit={canEdit ? `/admin/consultas/${q.id}` : undefined}
                remove={hasRole(user, "admin") ? { action: deleteInquiryAction, id: q.id, detail: "Se borra la consulta. Si ya la pasó a cliente, el cliente se conserva." } : undefined}
              />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
