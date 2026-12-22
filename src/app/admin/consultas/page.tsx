import Link from "next/link";
import { Mail, Phone, UserPlus } from "lucide-react";
import { Badge, Empty, PageHeader } from "@/components/admin/ui";
import { Submit } from "@/components/admin/submit";
import { convertInquiryAction, setInquiryStatusAction } from "@/app/admin/actions";
import { formatDateTime, labels } from "@/lib/format";
import { listInquiries } from "@/server/services";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Consultas web" };

export default async function Consultas({ searchParams }: PageProps<"/admin/consultas">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.estado === "string" && ["nueva", "en_gestion", "convertida", "descartada"].includes(sp.estado) ? sp.estado : undefined;
  const items = await listInquiries(status);
  const canEdit = hasRole(user, "vendedor");
  return (
    <>
      <PageHeader title="Consultas web" subtitle="Solicitudes recibidas desde el sitio y la app." />
      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {[undefined, "nueva", "en_gestion", "convertida", "descartada"].map((s) => (
          <Link key={s ?? "all"} href={s ? `/admin/consultas?estado=${s}` : "/admin/consultas"} className={`chip !px-4 !py-2 ${status === s ? "!bg-gold !text-ink" : ""}`}>
            {s ? labels.inquiryStatus[s as keyof typeof labels.inquiryStatus] : "Todas"}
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
                  <p className="text-xs text-dim">{formatDateTime(q.createdAt)}{q.city ? ` · ${q.city}` : ""}</p>
                </div>
                <Badge value={q.status} label={labels.inquiryStatus[q.status]} />
              </div>
              {q.agent && (
                <Link href={`/admin/comisionistas/${q.agent.id}`} className="mt-2 inline-flex text-xs text-gold hover:underline">Llegó por el link de {q.agent.fullName}</Link>
              )}
              {q.animal && (
                <Link href={`/catalogo/${q.animal.slug}`} target="_blank" className="mt-3 text-xs text-gold">Interesado en: {q.animal.name} ↗</Link>
              )}
              <p className="mt-3 flex-1 text-sm whitespace-pre-line text-mist">{q.message}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <a href={`mailto:${q.email}`} className="chip"><Mail className="h-3 w-3" /> {q.email}</a>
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
            </article>
          ))}
        </div>
      )}
    </>
  );
}
