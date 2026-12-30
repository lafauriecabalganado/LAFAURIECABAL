import "server-only";
import { sql } from "drizzle-orm";
import type { AnimalRow, Business, ClientRow, ExpenseRow, SaleRow, SessionGroup, Web, WebTotals } from "@/lib/bi/model";
import { addDays, type Range } from "@/lib/bi/dates";
import { todayBogota } from "@/lib/format";
import type { RangeKey } from "@/lib/analytics-ranges";
import { engaged, rows, sessionsCte, ts, windowOf } from "./analytics";

const day = (col: string) => sql.raw(`(${col} at time zone 'America/Bogota')::date::text`);

/** Ventas, gastos, inventario y clientes en filas livianas. Todo el análisis se hace en memoria. */
export async function loadBusiness(): Promise<Business> {
  const [sales, expenses, animals, clients] = await Promise.all([
    rows<SaleRow>(sql`
      select s.id, s.sale_date::text as date, s.status::text as status, s.client_id as "clientId", c.full_name as client, l.label as animal,
        s.subtotal_cop::float8 as total, l.cost::float8 as cost, l.lines, coalesce(m.amount_cop, 0)::float8 as commission,
        (s.total_cop - s.withheld_cop - coalesce((select sum(amount_cop) from sale_payments p where p.sale_id = s.id), 0))::float8 as balance
      from sales s join clients c on c.id = s.client_id
      join lateral (
        select (array_agg(a.name || case when i.quantity > 1 then ' × ' || i.quantity else '' end order by i.position))[1] || case when count(*) > 1 then ' y ' || (count(*) - 1) || ' más' else '' end as label,
          case when bool_and(k.cost_cop is not null) then sum(k.cost_cop * i.quantity) end as cost,
          jsonb_agg(jsonb_build_object('animalId', a.id, 'breed', b.name, 'cost', k.cost_cop * i.quantity,
            'total', case when s.subtotal_cop + s.discount_cop > 0 then round(i.price_cop * i.quantity * s.subtotal_cop::numeric / (s.subtotal_cop + s.discount_cop)) else 0 end) order by i.position) as lines
        from sale_items i join animals a on a.id = i.animal_id join breeds b on b.id = a.breed_id left join animal_costs k on k.animal_id = a.id
        where i.sale_id = s.id) l on l.lines is not null
      left join commissions m on m.sale_id = s.id and m.status <> 'anulada'
      order by s.sale_date`),
    rows<ExpenseRow>(sql`select date::text as date, category, amount_cop::float8 as amount from expenses`),
    rows<AnimalRow>(sql`
      select a.id, a.name, b.name as breed, a.product_type::text as type, a.status::text as status, a.price_cop::float8 as price,
        k.cost_cop::float8 as cost, a.units, ${day("a.created_at")} as listed
      from animals a join breeds b on b.id = a.breed_id left join animal_costs k on k.animal_id = a.id`),
    // Último contacto real (una tarea por hacer no cuenta) y la tarea pendiente más próxima.
    rows<ClientRow>(sql`
      select c.id, c.full_name as name, c.status::text as status, c.source::text as source, coalesce(c.department, c.city) as place,
        ${day("c.created_at")} as created, ${day("i.created_at")} as "lastContact", f.due::text as "followUp"
      from clients c left join lateral (
        select max(created_at) as created_at from interactions where client_id = c.id and type <> 'tarea') i on true
      left join lateral (
        select min(next_follow_up) as due from interactions where client_id = c.id and follow_up_done_at is null) f on true`),
  ]);
  return { today: todayBogota(), sales, expenses, animals, clients };
}

const midnight = (d: string) => Date.parse(`${d}T00:00:00-05:00`);

type Span = [number, number];
const spans = (r: Range): [Span, Span] => [
  [midnight(r.from), midnight(addDays(r.to, 1))],
  [midnight(r.prevFrom), midnight(addDays(r.prevTo, 1))],
];

async function webTotals([a, z]: Span) {
  const [t] = await rows<WebTotals>(sql`
    with ${sessionsCte(a, z)}
    select count(distinct visitor_id)::int as visitors, count(*)::int as sessions,
      (count(*) filter (where ${engaged}))::int as engaged, (count(*) filter (where contacted))::int as contacted,
      (select count(*) from inquiries where created_at >= ${ts(a)} and created_at < ${ts(z)})::int as inquiries
    from s`);
  return t;
}
export async function loadWebTotals(r: Range) {
  const [now, before] = await Promise.all(spans(r).map(webTotals));
  return { now, before };
}

export async function loadWeb(range: RangeKey): Promise<Web> {
  const w = windowOf(range);
  const now: Span = [w.start, w.now];
  const inRange = sql`e.created_at >= ${ts(now[0])} and e.created_at < ${ts(now[1])}`;
  const [groups, moves, breeds] = await Promise.all([
    rows<SessionGroup>(sql`
      with ${sessionsCte(...now)}
      select least(animals, 2) as animals, saw_breed as breed, least(views, 4) as pages,
        exists (select 1 from analytics_events p where p.visitor_id = s.visitor_id and p.created_at < s.started - interval '12 hours') as returning,
        coalesce(device = 'mobile', false) as mobile, contacted, count(*)::int as n
      from s group by 1, 2, 3, 4, 5, 6`),
    rows<{ from: string; to: string; n: number }>(sql`
      with e as (
        select e.session_id, e.created_at, case
          when e.type = 'cta_click' then 'consulta' when p = '/' then 'inicio' when p = '/catalogo' then 'catalogo' when p like '/catalogo/%' then 'ficha'
          when p like '/razas%' then 'razas' when p like '/donadoras%' then 'donadoras' when p = '/servicios' then 'servicios' when p = '/contacto' then 'contacto'
          else 'otras' end as state
        from analytics_events e, lateral (select split_part(split_part(e.path, '?', 1), '#', 1) as p) x
        where e.type in ('page_view', 'cta_click') and ${inRange}
      ), x as (select state, lead(state) over (partition by session_id order by created_at) as nxt from e)
      select state as "from", coalesce(nxt, 'salida') as "to", count(*)::int as n from x where state <> 'consulta' group by 1, 2`),
    rows<{ breed: string; views: number }>(sql`
      select b.name as breed, count(*)::int as views
      from analytics_events e left join animals a on e.type = 'animal_view' and a.id::text = e.entity_id
      join breeds b on (e.type = 'breed_view' and b.id::text = e.entity_id) or b.id = a.breed_id
      where e.type in ('animal_view', 'breed_view') and ${inRange} group by b.name`),
  ]);
  return { groups, moves, breeds };
}
