import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, Check } from "lucide-react";
import { SalePaper } from "@/components/admin/sale-paper";
import { SheetActions } from "@/components/admin/sheet-actions";
import { Empty, PageHeader } from "@/components/admin/ui";
import { brand } from "@/lib/brand";
import { quotesMessage } from "@/lib/quotes";
import { intlPhone } from "@/lib/ranchers";
import { itemsLabel, saleNumber } from "@/lib/sale-docs";
import { getFiscal } from "@/server/fiscal";
import { clientQuotes } from "@/server/sales";
import { getClient } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Cotizaciones" };

/** Las cotizaciones de un cliente juntas, en un solo PDF o mensaje. */
export default async function ClientQuotes({ params, searchParams }: PageProps<"/admin/clientes/[id]/cotizaciones">) {
  await requireUser("vendedor");
  const [{ id }, { ver }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [client, all, { seller }] = await Promise.all([getClient(id), clientQuotes(id), getFiscal()]);
  if (!client) notFound();
  const asked = typeof ver === "string" ? ver.split(",") : null;
  const on = all.filter((q) => (asked ? asked.includes(q.id) : !q.expired));
  const toggle = (qid: string) => `?ver=${all.filter((q) => (q.id === qid ? !on.includes(q) : on.includes(q))).map((q) => q.id).join(",")}`;
  const title = on.length === 1 ? "Cotización" : "Cotizaciones";
  return (
    <>
      <PageHeader
        title={title} subtitle={client.fullName}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/clientes/${id}`} className="btn btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /> Cliente</Link>
            {on.length > 0 && <SheetActions phone={intlPhone(client.phone)} message={quotesMessage(on, seller.legalName || brand.name)} fileName={`${title} ${on.map((q) => saleNumber(q.number)).join(" ")} ${client.fullName}`} />}
          </div>
        }
      />
      {all.length > 1 && (
        <nav aria-label="Elegir cotizaciones" className="mb-5">
          <p className="mb-2.5 text-xs text-mist">Toque las que quiere enviar.</p>
          <div className="flex flex-wrap gap-2">
            {all.map((q) => {
              const yes = on.includes(q);
              return <Link key={q.id} href={toggle(q.id)} replace scroll={false} aria-current={yes ? "true" : undefined} className={clsx("chip !min-h-11 !px-4 md:!min-h-9", yes && "!bg-gold !text-ink")}>{yes && <Check className="h-3.5 w-3.5" />} {saleNumber(q.number)} · {itemsLabel(q.items)}{q.expired && " (vencida)"}</Link>;
            })}
          </div>
        </nav>
      )}
      {on.length ? (
        <div className="overflow-x-auto rounded-2xl print:overflow-visible">
          <div className="print-sheet w-[760px] space-y-5 lg:mx-auto">{on.map((q, i) => <SalePaper key={q.id} sale={q} seller={seller} type="cotizacion" option={on.length > 1 ? `Opción ${i + 1} de ${on.length}` : undefined} />)}</div>
        </div>
      ) : <Empty title={all.length ? "Elija al menos una" : "Sin cotizaciones abiertas"} text={all.length ? "Toque arriba las cotizaciones que quiere ver." : "Prepárelas con el botón Cotizar de la ficha del cliente."} />}
    </>
  );
}
