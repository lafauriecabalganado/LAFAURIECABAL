import Link from "next/link";
import clsx from "clsx";
import { Banknote, FileText, FlaskConical, MessageCircle, Snowflake, Stethoscope, Truck, UserRound, type LucideIcon } from "lucide-react";
import { TaskCheck } from "@/components/admin/task-check";
import { Chips, Empty, PageHeader } from "@/components/admin/ui";
import { agendaKinds, isAgendaKind, type AgendaItem, type AgendaKind } from "@/lib/agenda";
import { addDays, daysBetween } from "@/lib/bi/dates";
import { formatDate } from "@/lib/format";
import { intlPhone } from "@/lib/ranchers";
import { agenda } from "@/server/agenda";
import { hasRole, requireUser } from "@/server/session";

export const metadata = { title: "Agenda" };
const icons: Record<AgendaKind, LucideIcon> = { cliente: UserRound, cotizacion: FileText, cobro: Banknote, entrega: Truck, sanidad: Stethoscope, laboratorio: FlaskConical, termo: Snowflake };

/** «Mañana», «Hace 3 días» o la fecha si está lejos. */
function when(date: string, today: string) {
  const d = daysBetween(today, date);
  if (d === 0) return "Hoy";
  if (d === 1) return "Mañana";
  if (d === -1) return "Ayer";
  return d < 0 ? `Hace ${-d} días` : d <= 7 ? `En ${d} días` : formatDate(date);
}

export default async function Agenda({ searchParams }: PageProps<"/admin/agenda">) {
  const user = await requireUser();
  const { tipo } = await searchParams;
  const kind = isAgendaKind(tipo) ? tipo : undefined;
  const { today, items: all } = await agenda();
  const items = kind ? all.filter((i) => i.kind === kind) : all;
  const week = addDays(today, 7);
  const groups = ([
    ["Atrasado", items.filter((i) => i.date < today)],
    ["Hoy", items.filter((i) => i.date === today)],
    ["Próximos 7 días", items.filter((i) => i.date > today && i.date <= week)],
    ["Más adelante", items.filter((i) => i.date > week)],
  ] as [string, AgendaItem[]][]).filter(([, l]) => l.length);
  const due = all.filter((i) => i.date <= today).length;
  const canEdit = hasRole(user, "vendedor");
  const used = (Object.keys(agendaKinds) as AgendaKind[]).filter((k) => k === kind || all.some((i) => i.kind === k));
  return (
    <>
      <PageHeader title="Agenda" subtitle={due ? `${due} ${due === 1 ? "pendiente" : "pendientes"} para hoy o atrasados` : "Al día: nada para hoy"} />
      {used.length > 1 && <Chips label="Filtrar agenda" items={[{ label: `Todo (${all.length})`, href: "/admin/agenda", on: !kind }, ...used.map((k) => ({ label: `${agendaKinds[k]} (${all.filter((i) => i.kind === k).length})`, href: `/admin/agenda?tipo=${k}`, on: kind === k }))]} />}
      {!groups.length ? (
        <Empty title="Nada en la agenda" text="Se llena sola con lo que tenga fecha: seguimientos a clientes, cotizaciones por vencer, cobros, entregas, vacunas, trabajos de laboratorio y recargas de nitrógeno." />
      ) : (
        <div className="space-y-7">
          {groups.map(([title, list]) => (
            <section key={title} aria-label={title}>
              <h2 className={clsx("mb-2 flex items-baseline gap-2 px-1 text-sm font-semibold", title === "Atrasado" && "text-bad")}>{title} <span className="text-xs font-normal text-mist tabular-nums">{list.length}</span></h2>
              <ul className="card divide-y divide-line overflow-hidden">
                {list.map((i) => {
                  const Icon = icons[i.kind];
                  const phone = canEdit ? intlPhone(i.phone ?? undefined) : null;
                  return (
                    <li key={i.key} className="flex items-center gap-1 pr-2 pl-4 transition-colors hover:bg-white/[0.02] md:pl-5">
                      <Link href={i.href} className="flex min-h-16 min-w-0 flex-1 items-center gap-3.5 py-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.05] text-gold"><Icon className="h-5 w-5" strokeWidth={1.7} /><span className="sr-only">{agendaKinds[i.kind]}</span></span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm font-medium break-words">{i.title}</span>
                          <span className="mt-0.5 block text-xs text-mist"><span className={i.date < today ? "text-bad" : i.date === today ? "text-gold" : undefined}>{when(i.date, today)}</span>{i.detail && ` · ${i.detail}`}</span>
                        </span>
                      </Link>
                      {phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" aria-label={`Escribir por WhatsApp: ${i.title}`} title="WhatsApp" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-mist hover:text-ok"><MessageCircle className="h-5 w-5" strokeWidth={1.7} /></a>}
                      {i.done && canEdit && <TaskCheck id={i.done.id} of={i.done.of} name={i.title} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
