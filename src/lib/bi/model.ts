/**
 * Análisis del tablero: recibe los datos tal como están y devuelve indicadores listos para pintar.
 * No consulta la base ni sabe de pantallas, así sirve igual para los datos reales y los de ejemplo.
 */
import type { ExpenseCategory } from "../expenses";
import * as st from "../stats";
import { addDays, addMonths, daysBetween, lastMonths, monthOf } from "./dates";

export type SaleRow = {
  id: string; date: string; status: "cotizada" | "reservada" | "pagada" | "entregada" | "cancelada";
  clientId: string; client: string; animal: string;
  /** Valor de la venta sin IVA ni flete. */
  total: number;
  /** Lo que falta por recibir, ya sin retenciones. */
  balance: number;
  /** Costo de lo vendido; nulo si a algún producto le falta. */
  cost: number | null;
  /** Comisión de la venta (cero si no tiene). */
  commission: number;
  lines: { animalId: string; breed: string; total: number; cost: number | null }[];
};
export type ExpenseRow = { date: string; category: ExpenseCategory; amount: number };
export type AnimalRow = { id: string; name: string; breed: string; type: "ejemplar" | "embrion" | "pajilla" | "prenez"; status: "disponible" | "reservado" | "vendido" | "no_disponible"; price: number | null; cost: number | null; units: number | null; listed: string };
export type ClientRow = { id: string; name: string; status: string; source: string; place: string | null; created: string; lastContact: string | null; followUp: string | null };
export type Business = { today: string; sales: SaleRow[]; expenses: ExpenseRow[]; animals: AnimalRow[]; clients: ClientRow[] };

export const closed = (s: SaleRow) => s.status === "pagada" || s.status === "entregada";
export const total = (s: SaleRow) => s.total;
const costOf = (s: SaleRow) => st.sum(s.lines.map((l) => l.cost ?? 0));
const inside = (d: string, from: string, to: string) => d >= from && d <= to;

/* ───────────── Contabilidad ───────────── */

export function statement(b: Business, from: string, to: string) {
  const sales = b.sales.filter((s) => closed(s) && inside(s.date, from, to));
  const expenses = b.expenses.filter((e) => inside(e.date, from, to));
  const revenue = st.sum(sales.map(total));
  const cost = st.sum(sales.map((s) => costOf(s)));
  const commissions = st.sum(sales.map((s) => s.commission));
  const byCategory = new Map<ExpenseCategory, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  const spent = st.sum(expenses.map((e) => e.amount));
  const gross = revenue - cost;
  return {
    count: sales.length, revenue, cost, gross, commissions, spent, profit: gross - commissions - spent,
    ticket: sales.length ? revenue / sales.length : 0,
    byCategory: [...byCategory].map(([category, amount]) => ({ category, amount })).sort((x, y) => y.amount - x.amount),
    withoutCost: sales.filter((s) => s.cost == null),
  };
}
export type Statement = ReturnType<typeof statement>;

/** Ingresos y egresos (costo de lo vendido, comisiones y gastos) de cada uno de los últimos n meses. */
export const monthly = (b: Business, n: number) =>
  lastMonths(b.today, n).map((month) => {
    const s = statement(b, `${month}-01`, `${month}-31`);
    return { month, income: s.revenue, outgo: s.cost + s.commissions + s.spent };
  });

/** Saldos de ventas reservadas, pagadas en parte o entregadas a crédito, según su antigüedad. */
export function receivables(b: Business) {
  const rows = b.sales.filter((s) => (s.status === "reservada" || closed(s)) && s.balance > 0).map((s) => ({ ...s, days: Math.max(0, daysBetween(s.date, b.today)) }));
  const bands = [["0 a 30 días", 0, 30], ["31 a 60 días", 31, 60], ["61 a 90 días", 61, 90], ["Más de 90 días", 91, Infinity]] as const;
  return {
    total: st.sum(rows.map((r) => r.balance)),
    overdue: rows.filter((r) => r.days > 30).sort((x, y) => y.days - x.days),
    bands: bands.map(([label, lo, hi]) => ({ label, value: st.sum(rows.filter((r) => r.days >= lo && r.days <= hi).map((r) => r.balance)) })),
  };
}

export function inventory(b: Business) {
  const stock = b.animals.filter((a) => a.status === "disponible" || a.status === "reservado");
  const units = (a: AnimalRow) => (a.type === "pajilla" || a.type === "embrion" ? (a.units ?? 1) : 1);
  return {
    count: stock.length,
    available: stock.filter((a) => a.status === "disponible").length,
    value: st.sum(stock.map((a) => (a.price ?? 0) * units(a))),
    cost: st.sum(stock.map((a) => (a.cost ?? 0) * units(a))),
    withoutPrice: stock.filter((a) => a.price == null).length,
    withoutCost: stock.filter((a) => a.cost == null).length,
  };
}

/** Cuánto hay que vender al mes para cubrir los gastos, con el margen de los últimos 12 meses. */
export function breakEven(b: Business) {
  const from = addDays(addMonths(b.today, -12), 1);
  const s = statement(b, from, b.today);
  // Meses completos con gastos registrados, contados desde el primero.
  const full = lastMonths(b.today, 13).slice(0, -1).map((m) => st.sum(b.expenses.filter((e) => monthOf(e.date) === m).map((e) => e.amount)));
  const start = full.findIndex((v) => v > 0);
  const fixed = start < 0 ? 0 : st.mean(full.slice(start));
  const known = s.count - s.withoutCost.length;
  const ratio = s.revenue ? (s.gross - s.commissions) / s.revenue : 0;
  if (!fixed || known < 3 || s.withoutCost.length || ratio <= 0) return null;
  const sold = lastMonths(b.today, 13).slice(0, -1).slice(start).map((m) => statement(b, `${m}-01`, `${m}-31`).revenue);
  return { fixed, ratio, needed: fixed / ratio, average: st.mean(sold) };
}

export function byBreed(b: Business, from: string, to: string) {
  const m = new Map<string, { breed: string; count: number; revenue: number; cost: number; missing: number }>();
  for (const s of b.sales.filter((x) => closed(x) && inside(x.date, from, to))) {
    for (const [breed, lines] of Map.groupBy(s.lines, (l) => l.breed)) {
      const r = m.get(breed) ?? { breed, count: 0, revenue: 0, cost: 0, missing: 0 };
      const revenue = st.sum(lines.map((l) => l.total));
      r.count++;
      r.revenue += revenue;
      r.cost += st.sum(lines.map((l) => l.cost ?? 0)) + (s.total ? s.commission * (revenue / s.total) : 0);
      if (lines.some((l) => l.cost == null)) r.missing++;
      m.set(breed, r);
    }
  }
  return [...m.values()].sort((x, y) => y.revenue - x.revenue);
}

/* ───────────── Proyección, negocios abiertos y tiempo de venta ───────────── */

export const FORECAST_MIN = 6;
export function salesForecast(b: Business) {
  const done = b.sales.filter((s) => closed(s) && s.date <= b.today);
  const months = lastMonths(b.today, 25);
  const series = months.map((m) => st.sum(done.filter((s) => monthOf(s.date) === m).map(total)));
  const first = series.findIndex((v) => v > 0);
  // El mes en curso no entra al modelo: está incompleto y parecería una caída.
  const full = first < 0 ? [] : series.slice(first, -1);
  const active = full.filter((v) => v > 0).length;
  if (full.length < FORECAST_MIN || active < 4) return { ready: false as const, months: full.length, active };
  const f = st.forecast(full, 3);
  const now = series.at(-1)!;
  const points = f.points.map((p, i) => ({
    month: monthOf(addMonths(`${monthOf(b.today)}-01`, i)),
    // Lo ya vendido este mes es un piso.
    ...(i ? p : { value: Math.max(p.value, now), lo: Math.max(p.lo, now), hi: Math.max(p.hi, now) }),
  }));
  return { ready: true as const, model: f.model, error: st.mean(full) ? f.mae / st.mean(full) : 0, used: full.length, points };
}

export function pipeline(b: Business) {
  const open = b.sales.filter((s) => s.status === "cotizada" || s.status === "reservada");
  const won = b.sales.filter(closed).length;
  const lost = b.sales.filter((s) => s.status === "cancelada").length;
  const { totals, ...m } = st.simulatePipeline(open.map(total), won, lost);
  const top = Math.max(1, ...totals);
  const bins = Array<number>(14).fill(0);
  for (const t of totals) bins[Math.min(13, Math.floor((t / top) * 14))]++;
  return {
    ...m, count: open.length, value: st.sum(open.map(total)),
    bins: bins.map((n, i) => ({ from: (i * top) / 14, to: ((i + 1) * top) / 14, share: n / totals.length })),
    stale: open.filter((s) => s.status === "cotizada" && daysBetween(s.date, b.today) > 14).sort((x, y) => (x.date < y.date ? -1 : 1)),
  };
}

export const SURVIVAL_MIN = 5;
export function timeToSell(b: Business) {
  const soldOn = new Map<string, string>();
  for (const s of b.sales) if (closed(s)) for (const l of s.lines) if (s.date < (soldOn.get(l.animalId) ?? "9")) soldOn.set(l.animalId, s.date);
  const items: { t: number; event: boolean }[] = [];
  for (const a of b.animals) {
    if (a.type !== "ejemplar" && a.type !== "prenez") continue;
    const sold = soldOn.get(a.id);
    if (a.status === "vendido" && !sold) continue; // no se sabe cuándo se vendió
    if (a.status === "no_disponible" && !sold) continue;
    const t = daysBetween(a.listed, sold ?? b.today);
    if (t >= 0) items.push({ t, event: !!sold }); // vendido antes de registrarlo: no sirve para medir
  }
  const events = items.filter((x) => x.event).length;
  return { ready: events >= SURVIVAL_MIN, events, n: items.length, ...st.kaplanMeier(items) };
}

/* ───────────── Clientes ───────────── */

export const SEGMENTS = {
  estrella: { label: "Estrella", help: "Compran seguido, gastan más y lo hicieron hace poco" },
  leal: { label: "Leales", help: "Buen historial de compra; mantenga el contacto" },
  riesgo: { label: "En riesgo", help: "Eran buenos compradores y dejaron de comprar" },
  nuevo: { label: "Nuevos", help: "Una sola compra y reciente; busque la segunda" },
  ocasional: { label: "Ocasionales", help: "Compras pequeñas o espaciadas" },
  dormido: { label: "Dormidos", help: "Poco historial y hace mucho no compran" },
} as const;
export type Segment = keyof typeof SEGMENTS;
export const RFM_MIN = 5;
export const REPURCHASE_MIN = { clients: 8, repeat: 3 };

export function clientAnalysis(b: Business) {
  const info = new Map(b.clients.map((c) => [c.id, c]));
  const buys = new Map<string, SaleRow[]>();
  for (const s of b.sales) if (closed(s) && s.date <= b.today) buys.set(s.clientId, [...(buys.get(s.clientId) ?? []), s]);
  const base = [...buys].map(([id, sales]) => {
    const dates = [...new Set(sales.map((s) => s.date))].sort();
    return { id, name: sales[0].client, place: info.get(id)?.place ?? null, purchases: dates.length, value: st.sum(sales.map(total)), first: dates[0], last: dates.at(-1)!, days: daysBetween(dates.at(-1)!, b.today) };
  });
  const scored = base.length >= RFM_MIN;
  const R = st.score5(base.map((c) => -c.days));
  const F = st.score5(base.map((c) => c.purchases));
  const M = st.score5(base.map((c) => c.value));
  const segment = (i: number): Segment => {
    const fm = (F[i] + M[i]) / 2;
    if (R[i] >= 4 && fm >= 4) return "estrella";
    if (R[i] <= 2) return fm >= 3.5 ? "riesgo" : "dormido";
    if (base[i].purchases === 1 && R[i] >= 4) return "nuevo";
    return fm >= 3 ? "leal" : "ocasional";
  };

  const repeat = base.filter((c) => c.purchases > 1).length;
  const canPredict = base.length >= REPURCHASE_MIN.clients && repeat >= REPURCHASE_MIN.repeat;
  const hist = base.map((c) => ({ x: c.purchases - 1, years: daysBetween(c.first, b.today) / 365.25 }));
  const model = canPredict ? st.repurchase(hist) : null;
  const all = st.sum(base.map((c) => c.value));
  const ticket = all / Math.max(1, st.sum(base.map((c) => c.purchases)));
  const buyers = base
    .map((c, i) => {
      const p = model?.predict(hist[i]);
      // Compra típica del cliente, acercada al promedio general cuando tiene pocas compras.
      const own = (c.value + 2 * ticket) / (c.purchases + 2);
      return { ...c, segment: scored ? segment(i) : null, prob: p?.prob ?? null, next: p ? p.rate * own : null };
    })
    .sort((x, y) => (y.next ?? 0) - (x.next ?? 0) || y.value - x.value);

  const segments = (Object.keys(SEGMENTS) as Segment[]).map((key) => {
    const m = buyers.filter((c) => c.segment === key);
    return { key, count: m.length, value: st.sum(m.map((c) => c.value)) };
  });
  const sources = [...new Set(b.clients.map((c) => c.source))]
    .map((source) => {
      const list = b.clients.filter((c) => c.source === source);
      const won = list.filter((c) => buys.has(c.id));
      return { source, clients: list.length, buyers: won.length, value: st.sum(won.flatMap((c) => buys.get(c.id)!.map(total))), ...st.wilson(won.length, list.length) };
    })
    .sort((x, y) => y.value - x.value || y.clients - x.clients);

  return {
    total: b.clients.length, buyers, repeat, segments, scored, canPredict, sources, ticket, value: all,
    conversion: st.wilson(b.clients.filter((c) => buys.has(c.id)).length, b.clients.length),
    concentration: st.concentration(base.map((c) => c.value)),
    expected: canPredict ? st.sum(buyers.map((c) => c.next ?? 0)) : null,
    followUps: b.clients.filter((c) => c.followUp && c.followUp <= b.today).sort((x, y) => (x.followUp! < y.followUp! ? -1 : 1)),
  };
}
export type ClientAnalysis = ReturnType<typeof clientAnalysis>;

/* ───────────── Comportamiento en la web ───────────── */

/** Sesiones agrupadas por lo que hizo el visitante. */
export type SessionGroup = { animals: number; breed: boolean; pages: number; returning: boolean; mobile: boolean; contacted: boolean; n: number };
export type WebTotals = { visitors: number; sessions: number; engaged: number; contacted: number; inquiries: number };
export type Web = {
  groups: SessionGroup[]; moves: { from: string; to: string; n: number }[];
  /** Interés (vistas), inventario y ventas por raza. */
  breeds: { breed: string; views: number }[];
};
export const MARKOV_MIN = 30;
export const LIFT_MIN = 40;

const TRAITS: { label: string; test: (g: SessionGroup) => boolean }[] = [
  { label: "Ver dos o más bovinos", test: (g) => g.animals >= 2 },
  { label: "Abrir la página de una raza", test: (g) => g.breed },
  { label: "Recorrer cuatro o más páginas", test: (g) => g.pages >= 4 },
  { label: "Volver al sitio otro día", test: (g) => g.returning },
  { label: "Entrar desde el celular", test: (g) => g.mobile },
];

export function webAnalysis(w: Web, b: Business) {
  const n = (f: (g: SessionGroup) => boolean) => st.sum(w.groups.filter(f).map((g) => g.n));
  const sessions = n(() => true);
  const contacted = n((g) => g.contacted);

  const raw = TRAITS.filter((t) => w.groups.some(t.test)).map((t) => {
    const n1 = n(t.test);
    const a = n((g) => t.test(g) && g.contacted);
    const n2 = sessions - n1;
    const c = contacted - a;
    return { label: t.label, n1, n2, with: st.wilson(a, n1), without: st.wilson(c, n2), p: n1 && n2 ? st.fisher(a, n1, c, n2) : 1 };
  });
  const adj = st.holm(raw.map((r) => r.p));
  const lifts = raw.map((r, i) => ({ ...r, p: adj[i], sure: adj[i] < 0.05, up: r.with.p > r.without.p })).sort((x, y) => x.p - y.p);

  const states = [...new Set(w.moves.map((m) => m.from))];
  const visits = (s: string) => st.sum(w.moves.filter((m) => m.from === s).map((m) => m.n));
  const probs = st.absorbing(states, w.moves, "consulta");
  const paths = states
    .map((state, i) => {
      const v = visits(state);
      const next = w.moves.filter((m) => m.from === state).sort((x, y) => y.n - x.n)[0];
      const exits = st.sum(w.moves.filter((m) => m.from === state && m.to === "salida").map((m) => m.n));
      return { state, visits: v, prob: probs[i], exit: v ? exits / v : 0, next: next?.to ?? null };
    })
    .filter((p) => p.visits >= 5)
    .sort((x, y) => y.prob - x.prob);

  const profiles = [
    { label: "Interesados", help: "intentaron consultar", value: contacted },
    { label: "Comparan", help: "vieron dos o más bovinos", value: n((g) => !g.contacted && g.animals >= 2) },
    { label: "Exploran", help: "recorrieron más de una página", value: n((g) => !g.contacted && g.animals < 2 && g.pages >= 2) },
    { label: "De paso", help: "vieron una sola página", value: n((g) => !g.contacted && g.animals < 2 && g.pages < 2) },
  ];

  // Lo que la gente busca frente a lo que hay para vender.
  const stock = b.animals.filter((a) => a.status === "disponible");
  const views = st.sum(w.breeds.map((x) => x.views));
  const demand = [...new Set([...w.breeds.map((x) => x.breed), ...stock.map((a) => a.breed)])]
    .map((breed) => {
      const v = w.breeds.find((x) => x.breed === breed)?.views ?? 0;
      const s = stock.filter((a) => a.breed === breed).length;
      return { breed, views: v, interest: views ? v / views : 0, stock: s, supply: stock.length ? s / stock.length : 0 };
    })
    .sort((x, y) => y.interest - x.interest || y.supply - x.supply);

  return { sessions, contacted, rate: st.wilson(contacted, sessions), lifts, paths, profiles, demand, views };
}
export type WebAnalysis = ReturnType<typeof webAnalysis>;

/* ───────────── Tareas del día ───────────── */

export type Task = { id: string; title: string; why: string; href: string; cta: string; weight: number };
const names = (v: string[]) => (v.length <= 2 ? v.join(" y ") : `${v[0]}, ${v[1]} y ${v.length - 2} más`);
const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

export function tasks(b: Business, x: { inquiries: { n: number; days: number }; dueCommissions: number; sampleContact: boolean; admin: boolean; money: (v: number) => string }): Task[] {
  const out: Task[] = [];
  const c = clientAnalysis(b);
  const p = pipeline(b);
  const r = receivables(b);
  const add = (weight: number, id: string, title: string, why: string, href: string, cta: string) => out.push({ id, title, why, href, cta, weight });
  if (x.sampleContact && x.admin) add(100, "contacto", "Ponga su WhatsApp real en la página", "Hoy aparece un número de ejemplo: quien le escriba por ahí no le llega.", "/admin/configuracion?ver=sitio", "Cambiar número");
  if (x.inquiries.n) add(90, "consultas", `Responda ${plural(x.inquiries.n, "consulta nueva", "consultas nuevas")}`, x.inquiries.days ? `La más antigua espera hace ${plural(x.inquiries.days, "día", "días")}.` : "Llegaron hoy.", "/admin/consultas", "Ver consultas");
  if (c.followUps.length) add(80, "seguimientos", `Llame a ${names(c.followUps.map((f) => f.name))}`, `${plural(c.followUps.length, "seguimiento programado", "seguimientos programados")} para hoy o antes.`, c.followUps.length === 1 ? `/admin/clientes/${c.followUps[0].id}` : "/admin/clientes", "Ver clientes");
  if (r.overdue.length) add(75, "cartera", `Cobre ${x.money(st.sum(r.overdue.map((o) => o.balance)))}`, `${plural(r.overdue.length, "venta lleva", "ventas llevan")} más de 30 días con saldo: ${names(r.overdue.map((s) => s.client))}.`, "/admin/ventas?ver=saldo", "Ver saldos");
  if (p.stale.length) add(60, "cotizaciones", `Retome ${plural(p.stale.length, "cotización", "cotizaciones")} por ${x.money(st.sum(p.stale.map(total)))}`, `Llevan más de 14 días sin respuesta: ${names(p.stale.map((s) => s.client))}.`, "/admin/ventas?estado=cotizada", "Ver cotizaciones");
  const risk = c.buyers.filter((k) => k.segment === "riesgo").sort((k, l) => l.value - k.value);
  if (risk.length) add(50, "riesgo", `Recupere a ${names(risk.map((k) => k.name))}`, "Eran buenos compradores y dejaron de comprar.", risk.length === 1 ? `/admin/clientes/${risk[0].id}` : "/admin?ver=clientes", "Ver clientes");
  if (x.dueCommissions && x.admin) add(45, "comisiones", `Pague ${x.money(x.dueCommissions)} en comisiones`, "Son de ventas ya cerradas.", "/admin/comisionistas", "Ver comisiones");
  const missing = statement(b, "0000-01-01", b.today).withoutCost;
  if (missing.length && x.admin) add(40, "costos", `Anote el costo de ${plural(missing.length, "venta", "ventas")}`, "Sin ese dato la utilidad sale más alta de lo que es.", "/admin/gastos#costos", "Anotar costos");
  return out.sort((k, l) => l.weight - k.weight);
}
