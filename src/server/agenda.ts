import "server-only";
/** Agenda: todo lo que tiene fecha en el CRM, en una sola consulta. No guarda nada propio. */
import { sql } from "drizzle-orm";
import type { AgendaItem, AgendaKind } from "@/lib/agenda";
import { addDays } from "@/lib/bi/dates";
import { formatCop, todayBogota } from "@/lib/format";
import { eventKinds, type EventKind } from "@/lib/herd";
import { jobNumber, jobShort, type JobKind } from "@/lib/lab";
import { saleNumber } from "@/lib/sale-docs";
import { rows } from "./analytics";

type Row = { src: AgendaKind | "chequeo" | "parto"; id: string; date: string; who: string | null; what: string | null; ref: string; n: number; phone: string | null };

/** Lo vencido hace mucho deja de ser un pendiente: las cotizaciones y los partos salen a los 30 días. */
const source = (today: string) => sql`
  select 'cliente' as src, i.id::text as id, i.next_follow_up::text as date, c.full_name as who, coalesce(nullif(i.next_step, ''), i.summary) as what, c.id::text as ref, 1 as n, c.phone as phone
    from interactions i join clients c on c.id = i.client_id where i.next_follow_up is not null and i.follow_up_done_at is null
  union all
  select 'cotizacion', s.id::text, s.valid_until::text, c.full_name, s.total_cop::text, s.id::text, s.number, c.phone
    from sales s join clients c on c.id = s.client_id where s.status = 'cotizada' and s.valid_until >= ${addDays(today, -30)}
  union all
  select 'cobro', s.id::text, s.due_date::text, c.full_name, b.balance::text, s.id::text, s.number, c.phone
    from sales s join clients c on c.id = s.client_id
    cross join lateral (select s.total_cop - s.withheld_cop - coalesce((select sum(p.amount_cop) from sale_payments p where p.sale_id = s.id), 0) as balance) b
    where s.status in ('reservada','pagada','entregada') and s.due_date is not null and b.balance > 0
  union all
  select 'entrega', s.id::text, s.transport->>'date', c.full_name, null, s.id::text, s.number, c.phone
    from sales s join clients c on c.id = s.client_id where s.status in ('reservada','pagada') and s.transport->>'date' ~ '^\\d{4}-\\d{2}-\\d{2}$'
  union all
  select 'sanidad', min(e.id::text), e.next_date::text, min(a.name), e.kind || '|' || coalesce(e.detail, ''), min(a.id::text), count(*)::int, null
    from animal_events e join animals a on a.id = e.animal_id where e.next_date is not null and e.next_done_at is null and a.status <> 'vendido' group by e.next_date, e.kind, e.detail
  union all
  select 'laboratorio', j.id::text, j.date::text, coalesce(j.donor_name, c.full_name), j.kind, j.id::text, j.number, null
    from lab_jobs j left join clients c on c.id = j.client_id where j.status = 'programado'
  union all
  select 'chequeo', x.id::text, x.check_date::text, x.recipient, null, j.id::text, j.number, null
    from lab_transfers x join lab_jobs j on j.id = x.job_id where x.result = 'por_confirmar' and x.check_date is not null and j.status <> 'cancelado'
  union all
  select 'parto', x.id::text, x.due_date::text, x.recipient, null, j.id::text, j.number, null
    from lab_transfers x join lab_jobs j on j.id = x.job_id where x.result = 'prenada' and x.due_date >= ${addDays(today, -30)}
  union all
  select 'termo', k.id::text, k.next_fill::text, k.name, k.location, k.id::text, 1, null from tanks k where k.next_fill is not null`;

function toItem(r: Row): AgendaItem {
  const base = { key: `${r.src}-${r.id}`, date: r.date, phone: r.phone };
  switch (r.src) {
    case "cliente": return { ...base, kind: "cliente", title: r.what ?? "Seguimiento", detail: r.who ?? "", href: `/admin/clientes/${r.ref}`, done: { of: "cliente", id: r.id } };
    case "cotizacion": return { ...base, kind: "cotizacion", title: `Vence la cotización de ${r.who}`, detail: `${saleNumber(r.n)} · ${formatCop(Number(r.what))}`, href: `/admin/ventas/${r.ref}` };
    case "cobro": return { ...base, kind: "cobro", title: `Cobrar ${formatCop(Number(r.what))} a ${r.who}`, detail: saleNumber(r.n), href: `/admin/ventas/${r.ref}` };
    case "entrega": return { ...base, kind: "entrega", title: `Entregar a ${r.who}`, detail: saleNumber(r.n), href: `/admin/ventas/${r.ref}` };
    case "sanidad": {
      const what = r.what ?? "";
      const cut = what.indexOf("|");
      const kind = what.slice(0, cut);
      const detail = what.slice(cut + 1);
      return { ...base, kind: "sanidad", title: `${eventKinds[kind as EventKind] ?? "Sanidad"}${detail ? `: ${detail}` : ""}`, detail: r.n > 1 ? `${r.n} animales` : (r.who ?? ""), href: r.n > 1 ? `/admin/sanidad?tipo=${kind}${detail ? `&q=${encodeURIComponent(detail)}` : ""}` : `/admin/bovinos/${r.ref}#historia`, done: { of: "sanidad", id: r.id } };
    }
    case "laboratorio": return { ...base, kind: "laboratorio", title: `${jobShort[r.what as JobKind] ?? "Trabajo"}${r.who ? ` de ${r.who}` : ""}`, detail: jobNumber(r.n), href: `/admin/laboratorio/${r.ref}` };
    case "chequeo": return { ...base, kind: "laboratorio", title: `Confirmar preñez de ${r.who}`, detail: jobNumber(r.n), href: `/admin/laboratorio/${r.ref}` };
    case "parto": return { ...base, kind: "laboratorio", title: `Parto probable de ${r.who}`, detail: jobNumber(r.n), href: `/admin/laboratorio/${r.ref}` };
    case "termo": return { ...base, kind: "termo", title: `Recargar nitrógeno: ${r.who}`, detail: r.what ?? "", href: "/admin/banco" };
  }
}

export async function agenda() {
  const today = todayBogota();
  const list = await rows<Row>(sql`select * from (${source(today)}) x order by date, src, who limit 500`);
  return { today, items: list.map(toItem) };
}

/** Cuántas líneas hay para hoy o atrasadas: es el número del menú. */
export async function agendaDue() {
  const today = todayBogota();
  const [{ n }] = await rows<{ n: number }>(sql`select count(*)::int as n from (${source(today)}) x where date <= ${today}`);
  return n;
}
