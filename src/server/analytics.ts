import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { RANGES, type MetricValues, type RangeKey } from "@/lib/analytics-ranges";

const BOGOTA_OFFSET = 5 * 3_600_000; // Colombia es UTC-5 todo el año

/** Filas de SQL crudo: postgres.js devuelve un arreglo y PGlite un objeto con `rows`. */
export async function rows<T>(q: SQL): Promise<T[]> {
  const r = (await db.execute(q)) as unknown;
  return (Array.isArray(r) ? r : (r as { rows: T[] }).rows) as T[];
}

// Las fechas van como texto ISO: postgres.js no serializa Date en SQL crudo.
export const ts = (ms: number) => sql`${new Date(ms).toISOString()}::timestamptz`;

export function windowOf(range: RangeKey) {
  const { step, points, unit } = RANGES[range];
  const now = Date.now();
  const floor = unit === "hour" ? 3_600_000 : 86_400_000;
  const current = Math.floor((now - BOGOTA_OFFSET) / floor) * floor + BOGOTA_OFFSET;
  // El rango termina en la hora o el día en curso.
  const start = current + floor - step * points;
  const span = step * points;
  // El período anterior se corta a la misma altura para no comparar un día a medias con uno completo.
  return { now, start, prevStart: start - span, prevEnd: now - span, step, points, unit };
}

/** Una fila por sesión. Sin vistas de página no hay sesión (p. ej. un cierre tardío de pestaña). */
export const sessionsCte = (from: number, to: number) => sql`
  s as (
    select session_id,
      min(visitor_id) as visitor_id,
      min(created_at) as started,
      count(*) filter (where type = 'page_view')::int as views,
      extract(epoch from max(created_at) - min(created_at))::float8 as secs,
      bool_or(type = 'cta_click') as contacted,
      bool_or(type = 'animal_view') as saw_animal,
      (count(distinct entity_id) filter (where type = 'animal_view'))::int as animals,
      bool_or(type = 'breed_view') as saw_breed,
      bool_or(type in ('animal_view', 'breed_view') or path like '/catalogo%' or path like '/razas%') as browsed,
      bool_or(standalone) as pwa,
      min(device) as device,
      (array_agg(utm_source order by created_at) filter (where utm_source is not null))[1] as utm_source,
      (array_agg(utm_campaign order by created_at) filter (where utm_campaign is not null))[1] as utm_campaign,
      (array_agg(referrer order by created_at) filter (where referrer is not null))[1] as referrer
    from analytics_events
    where created_at >= ${ts(from)} and created_at < ${ts(to)}
    group by session_id
    having count(*) filter (where type = 'page_view') > 0
  )`;

export const engaged = sql`(secs >= 10 or views >= 2 or contacted)`;
const metricCols = sql`
  count(distinct visitor_id)::int as visitors,
  count(*)::int as sessions,
  coalesce(sum(views), 0)::int as views,
  coalesce(avg(case when ${engaged} then 1.0 else 0 end), 0)::float8 as engagement,
  coalesce(avg(secs), 0)::float8 as duration`;

type SessionMetrics = Omit<MetricValues, "inquiries">;
const zero: MetricValues = { visitors: 0, sessions: 0, views: 0, engagement: 0, duration: 0, inquiries: 0 };

async function period(from: number, to: number, step: number, points: number) {
  const idx = (col: SQL) => sql`floor(extract(epoch from ${col} - ${ts(from)}) / ${step / 1000}::float8)::int`;
  const [buckets, totals, inq] = await Promise.all([
    rows<SessionMetrics & { i: number }>(sql`with ${sessionsCte(from, to)} select ${idx(sql`started`)} as i, ${metricCols} from s group by 1`),
    rows<SessionMetrics>(sql`with ${sessionsCte(from, to)} select ${metricCols} from s`),
    rows<{ i: number; n: number }>(sql`select ${idx(sql`created_at`)} as i, count(*)::int as n from inquiries where created_at >= ${ts(from)} and created_at < ${ts(to)} group by 1`),
  ]);
  const series: MetricValues[] = Array.from({ length: points }, () => ({ ...zero }));
  for (const { i, ...m } of buckets) if (series[i]) Object.assign(series[i], m);
  for (const { i, n } of inq) if (series[i]) series[i].inquiries = n;
  return { series, totals: { ...zero, ...totals[0], inquiries: inq.reduce((a, r) => a + r.n, 0) } };
}

/* ───────────── Origen del tráfico ───────────── */

const CHANNELS: [RegExp, string, string][] = [
  [/(^|\.)google\./, "Google", "Buscadores"],
  [/(^|\.)bing\./, "Bing", "Buscadores"],
  [/(^|\.)(duckduckgo|yahoo|ecosia|yandex)\./, "Otros buscadores", "Buscadores"],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^whatsapp$/, "WhatsApp", "Mensajería"],
  [/(^|\.)(t\.me|telegram\.org)$|^telegram$/, "Telegram", "Mensajería"],
  [/(^|\.)instagram\.com$|^(instagram|ig)$/, "Instagram", "Redes sociales"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^(facebook|fb)$/, "Facebook", "Redes sociales"],
  [/(^|\.)tiktok\.com$|^tiktok$/, "TikTok", "Redes sociales"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, "YouTube", "Redes sociales"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$|^(twitter|x)$/, "X (Twitter)", "Redes sociales"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^linkedin$/, "LinkedIn", "Redes sociales"],
  [/^(google|bing)$/, "Buscadores", "Buscadores"],
];

function classify(utm: string | null, referrer: string | null, pwa: boolean): { source: string; channel: string } {
  if (utm === "pwa" || (pwa && !utm && !referrer)) return { source: "App instalada", channel: "App instalada" };
  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, "") : "";
  } catch {}
  const key = (utm ?? host).toLowerCase();
  if (!key) return { source: "Directo", channel: "Directo" };
  for (const [re, source, channel] of CHANNELS) if (re.test(key)) return { source, channel };
  return { source: utm ?? host, channel: utm ? "Campañas" : "Otros sitios" };
}

export type Row = { label: string; value: number; href?: string };
const ranked = (m: Map<string, number>, limit = 8): Row[] => {
  const all = [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  if (all.length <= limit) return all;
  return [...all.slice(0, limit - 1), { label: "Otros", value: all.slice(limit - 1).reduce((s, r) => s + r.value, 0) }];
};

/** Informe completo del panel de analítica. */
export async function analyticsReport(range: RangeKey) {
  const w = windowOf(range);
  const inRange = sql`created_at >= ${ts(w.start)} and created_at < ${ts(w.now)}`;
  const evRange = sql`e.created_at >= ${ts(w.start)} and e.created_at < ${ts(w.now)}`;
  const cur = sessionsCte(w.start, w.now);

  const [current, previous, extra, origins, devices, heat, animals, breeds, pages, live] = await Promise.all([
    period(w.start, w.now, w.step, w.points),
    period(w.prevStart, w.prevEnd, w.step, w.points),
    rows<{ browsed: number; animal: number; contacted: number; pwa: number; returning: number; installs: number; any_ever: boolean }>(sql`
      with ${cur}
      select
        count(*) filter (where browsed)::int as browsed,
        count(*) filter (where saw_animal)::int as animal,
        count(*) filter (where saw_animal and contacted)::int as contacted,
        count(*) filter (where pwa)::int as pwa,
        (count(distinct visitor_id) filter (where exists (
          select 1 from analytics_events p where p.visitor_id = s.visitor_id and p.created_at < ${ts(w.start)})))::int as returning,
        (select count(*) from analytics_events where type = 'install' and ${inRange})::int as installs,
        exists (select 1 from analytics_events) as any_ever
      from s`),
    rows<{ utm_source: string | null; utm_campaign: string | null; host: string | null; pwa: boolean; n: number }>(sql`
      with ${cur}
      select utm_source, utm_campaign, substring(referrer from '^[a-z]+://[^/]+') as host, pwa, count(*)::int as n from s group by 1, 2, 3, 4`),
    rows<{ device: string | null; n: number }>(sql`with ${cur} select device, count(*)::int as n from s group by 1`),
    rows<{ dow: number; slot: number; n: number }>(sql`
      with ${cur}
      select extract(isodow from started at time zone 'America/Bogota')::int as dow,
        floor(extract(hour from started at time zone 'America/Bogota') / 2)::int as slot, count(*)::int as n
      from s group by 1, 2`),
    rows<{ id: string; name: string; slug: string; status: string; breed: string | null; views: number; visitors: number; inquiries: number }>(sql`
      with v as (
        select entity_id, count(*)::int as views, count(distinct visitor_id)::int as visitors
        from analytics_events where type = 'animal_view' and ${inRange} group by 1
      ), q as (select animal_id, count(*)::int as n from inquiries where animal_id is not null and ${inRange} group by 1)
      select a.id, a.name, a.slug, a.status::text as status, b.name as breed,
        coalesce(v.views, 0)::int as views, coalesce(v.visitors, 0)::int as visitors, coalesce(q.n, 0)::int as inquiries
      from animals a
      left join v on v.entity_id = a.id::text
      left join q on q.animal_id = a.id
      left join breeds b on b.id = a.breed_id
      where v.views is not null or q.n is not null
      order by views desc, inquiries desc, a.name limit 10`),
    rows<{ name: string; slug: string; n: number }>(sql`
      select b.name, b.slug, count(*)::int as n from analytics_events e join breeds b on b.id::text = e.entity_id
      where e.type = 'breed_view' and ${evRange} group by b.id, b.name, b.slug order by n desc limit 8`),
    rows<{ path: string; n: number }>(sql`
      select path, count(*)::int as n from analytics_events where type = 'page_view' and ${inRange} group by 1 order by n desc limit 8`),
    rows<{ n: number }>(sql`select count(distinct visitor_id)::int as n from analytics_events where created_at >= ${ts(w.now - 5 * 60_000)}`),
  ]);

  const channels = new Map<string, number>();
  const sources = new Map<string, number>();
  const campaigns = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  for (const o of origins) {
    const c = classify(o.utm_source, o.host, o.pwa);
    add(channels, c.channel, o.n);
    add(sources, c.source, o.n);
    if (o.utm_campaign) add(campaigns, o.utm_campaign, o.n);
  }

  // Todas las celdas del mapa de calor, incluidas las que están en cero.
  const heatmap = Array.from({ length: 7 }, () => Array<number>(12).fill(0));
  for (const h of heat) heatmap[h.dow - 1][h.slot] = h.n;

  const x = extra[0];
  const deviceCount = (d: string) => devices.find((r) => r.device === d)?.n ?? 0;
  const sessions = current.totals.sessions;
  const known = deviceCount("mobile") + deviceCount("desktop") + deviceCount("tablet");
  return {
    range,
    unit: w.unit,
    /** Inicio de cada punto y del punto equivalente en el período anterior. */
    starts: Array.from({ length: w.points }, (_, i) => w.start + i * w.step),
    prevStarts: Array.from({ length: w.points }, (_, i) => w.prevStart + i * w.step),
    hasData: x.any_ever || current.totals.inquiries > 0 || previous.totals.inquiries > 0,
    live: live[0].n,
    current,
    previous,
    funnel: [
      { label: "Entraron al sitio", value: sessions },
      { label: "Vieron el catálogo o las razas", value: x.browsed },
      { label: "Abrieron la ficha de un bovino", value: x.animal },
      { label: "Enviaron una consulta", value: x.contacted },
    ],
    channels: ranked(channels),
    sources: ranked(sources),
    campaigns: ranked(campaigns),
    devices: [
      { label: "Celular", value: deviceCount("mobile") },
      { label: "Computador", value: deviceCount("desktop") },
      { label: "Tableta", value: deviceCount("tablet") + sessions - known },
    ],
    audience: [
      { label: "Nuevos", value: current.totals.visitors - x.returning },
      { label: "Que regresan", value: x.returning },
    ],
    pwaSessions: x.pwa,
    installs: x.installs,
    heatmap,
    animals,
    breeds: breeds.map((b) => ({ label: b.name, value: b.n, href: `/razas/${b.slug}` })),
    pages: pages.map((p) => ({ label: p.path === "/" ? "Inicio" : p.path, value: p.n, href: p.path })),
  };
}
export type AnalyticsReport = Awaited<ReturnType<typeof analyticsReport>>;
