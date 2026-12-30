/**
 * Datos de ejemplo para mostrar cómo se ve el tablero lleno. Se generan en memoria con una semilla fija:
 * nunca se guardan en la base ni se mezclan con los reales.
 */
import type { AnalyticsReport } from "@/server/analytics";
import { RANGES, type RangeKey } from "../analytics-ranges";
import { expenseKeys } from "../expenses";
import { normal, rng } from "../stats";
import { addDays, addMonths, daysBetween } from "./dates";
import type { AnimalRow, Business, ClientRow, ExpenseRow, SaleRow, SessionGroup, Web, WebTotals } from "./model";

const BREEDS = [["Brahman Rojo", 14], ["Brahman Blanco", 12], ["Gyr", 11], ["Nelore", 10], ["Guzerat", 9], ["Romosinuano", 8]] as const;

export function demoBusiness(today: string): Business {
  const r = rng(2026);
  const start = addMonths(today, -24);
  const span = daysBetween(start, today);
  const pick = <T,>(v: readonly T[]) => v[Math.floor(r() * v.length)];
  const id = (p: string, i: number) => `${p}-${i}`;
  const place = ["Antioquia", "Córdoba", "Meta", "Cesar", "Santander"];

  const clients: ClientRow[] = Array.from({ length: 46 }, (_, i) => ({
    id: id("c", i), name: `Cliente de ejemplo ${i + 1}`, status: "activo", source: pick(["web", "web", "feria", "feria", "subasta", "referido", "referido", "redes"]),
    place: pick(place), created: addDays(start, Math.floor(r() * span * 0.9)), lastContact: addDays(today, -Math.floor(r() * 90)), followUp: i === 4 || i === 11 ? addDays(today, -1) : null,
  }));
  const animals: AnimalRow[] = [];
  const sales: SaleRow[] = [];
  const animal = (listed: string, status: AnimalRow["status"]) => {
    const [breed, base] = pick(BREEDS);
    const cost = Math.round(base * (0.8 + 0.4 * r()) * 10) * 100_000;
    const a: AnimalRow = { id: id("a", animals.length), name: `Bovino ${animals.length + 1}`, breed, type: "ejemplar", status, price: Math.round((cost * (1.4 + 0.5 * r())) / 100_000) * 100_000, cost, units: null, listed };
    animals.push(a);
    return a;
  };
  const sell = (c: ClientRow, date: string, status: SaleRow["status"]) => {
    const wait = Math.ceil(-Math.log(1 - r()) * 75) + 5;
    const a = animal(addDays(date, -wait), status === "reservada" ? "reservado" : status === "cotizada" || status === "cancelada" ? "disponible" : "vendido");
    const price = Math.round((a.price! * (0.93 + 0.07 * r())) / 100_000) * 100_000;
    sales.push({ id: id("s", sales.length), date, status, clientId: c.id, client: c.name, animal: a.name, total: price, balance: status === "reservada" ? price : 0, cost: a.cost, lines: [{ animalId: a.id, breed: a.breed, total: price, cost: a.cost }], commission: r() < 0.3 && status !== "cancelada" ? price * 0.03 : 0 });
  };
  clients.forEach((c, i) => {
    if (i % 4 === 3) return;
    const pace = -Math.log(1 - r()) * 1.5 + 0.3;
    for (let d = c.created; d <= today; d = addDays(d, Math.ceil((-Math.log(1 - r()) / pace) * 365) + 6)) sell(c, d, "entregada");
  });
  for (let i = 0; i < 14; i++) sell(pick(clients), addDays(today, -Math.floor(r() * 500) - 10), "cancelada");
  for (let i = 0; i < 7; i++) sell(clients[i * 5 + 3], addDays(today, -[3, 6, 9, 18, 23, 4, 11][i]), "cotizada");
  for (let i = 0; i < 4; i++) sell(clients[i * 7 + 1], addDays(today, -[5, 12, 38, 64][i]), "reservada");
  for (let i = 0; i < 16; i++) animal(addDays(today, -Math.floor(r() * 220)), "disponible");

  const typical = [6.5, 2.2, 1.8, 5.4, 2.6, 1.4, 0.8, 0.5, 0.4];
  const expenses: ExpenseRow[] = [];
  for (let m = 0; m < 24; m++)
    expenseKeys.forEach((category, k) => {
      const date = addDays(addMonths(start, m), 3 + k * 2);
      if (date <= today) expenses.push({ date, category, amount: Math.max(1, Math.round(typical[k] * (1 + 0.18 * normal(r)) * 10)) * 100_000 });
    });
  return { today, sales: sales.sort((a, b) => (a.date < b.date ? -1 : 1)), expenses, animals, clients };
}

const TOTALS = {
  now: { visitors: 1112, sessions: 1480, engaged: 938, contacted: 141, inquiries: 150 },
  before: { visitors: 910, sessions: 1190, engaged: 760, contacted: 88, inquiries: 95 },
};
export const demoTotals = () => TOTALS;

/** Informe de visitas de ejemplo, con la misma forma que el real. */
export function demoReport(range: RangeKey): AnalyticsReport {
  const { step, points, unit } = RANGES[range];
  const r = rng(7);
  const end = Math.floor(Date.now() / step) * step;
  const period = (t: WebTotals, growth: number): AnalyticsReport["current"] => {
    const weight = Array.from({ length: points }, (_, i) => (1 + (growth * i) / points) * (0.7 + 0.6 * r()));
    const all = weight.reduce((x, y) => x + y, 0);
    const part = (v: number, i: number) => Math.round((v * weight[i]) / all);
    const series = weight.map((_, i) => ({ visitors: part(t.visitors * 1.12, i), sessions: part(t.sessions, i), views: part(t.sessions * 2.4, i), engagement: 0.55 + 0.16 * r(), duration: 90 + 70 * r(), inquiries: part(t.inquiries, i) }));
    return { series, totals: { visitors: t.visitors, sessions: t.sessions, views: Math.round(t.sessions * 2.4), engagement: t.engaged / t.sessions, duration: 126, inquiries: t.inquiries } };
  };
  const { now, before } = TOTALS;
  const rows = (v: [string, number][]) => v.map(([label, value]) => ({ label, value }));
  return {
    range, unit, hasData: true, live: 3,
    starts: Array.from({ length: points }, (_, i) => end - (points - 1 - i) * step),
    prevStarts: Array.from({ length: points }, (_, i) => end - (2 * points - 1 - i) * step),
    current: period(now, 0.5), previous: period(before, 0.2),
    funnel: rows([["Entraron al sitio", 1480], ["Vieron el catálogo o las razas", 1050], ["Abrieron la ficha de un bovino", 720], ["Enviaron una consulta", 118]]),
    channels: rows([["Redes sociales", 610], ["Directo", 390], ["Buscadores", 300], ["Mensajería", 180]]),
    sources: rows([["Instagram", 430], ["Directo", 390], ["Google", 300], ["Facebook", 180], ["WhatsApp", 180]]),
    campaigns: rows([["feria-ejemplo", 210], ["remate-ejemplo", 95]]),
    devices: rows([["Celular", 1066], ["Computador", 355], ["Tableta", 59]]),
    audience: rows([["Nuevos", 845], ["Que regresan", 267]]),
    pwaSessions: 164, installs: 38,
    heatmap: Array.from({ length: 7 }, (_, d) => Array.from({ length: 12 }, (_, s) => Math.round([0, 0, 2, 9, 14, 16, 20, 14, 15, 26, 30, 11][s] * (d > 4 ? 1.3 : 1) * (0.7 + 0.6 * r())))),
    animals: ([["Gyr", 188, 0], ["Brahman Rojo", 164, 11], ["Gyr", 131, 14], ["Brahman Blanco", 97, 6], ["Nelore", 58, 3], ["Guzerat", 44, 2]] as const).map(([breed, views, inquiries], i) => ({ id: `d${i}`, slug: "", name: `Bovino de ejemplo ${i + 1}`, status: "disponible", breed, views, visitors: Math.round(views * 0.7), inquiries })),
    breeds: rows([["Gyr", 152], ["Brahman Rojo", 118], ["Brahman Blanco", 71], ["Nelore", 38]]).map((x) => ({ ...x, href: "/razas" })),
    pages: rows([["/catalogo", 995], ["Inicio", 877], ["/razas", 402], ["/contacto", 117], ["/servicios", 90], ["/donadoras", 68]]).map((x) => ({ ...x, href: x.label === "Inicio" ? "/" : x.label })),
  };
}

export function demoWeb(): Web {
  const r = rng(99);
  const next: Record<string, [string, number][]> = {
    inicio: [["catalogo", 0.36], ["razas", 0.14], ["servicios", 0.09], ["donadoras", 0.08], ["contacto", 0.04], ["salida", 0.29]],
    catalogo: [["ficha", 0.56], ["razas", 0.06], ["inicio", 0.05], ["contacto", 0.03], ["salida", 0.3]],
    ficha: [["catalogo", 0.32], ["ficha", 0.16], ["consulta", 0.09], ["contacto", 0.04], ["salida", 0.39]],
    razas: [["catalogo", 0.3], ["ficha", 0.12], ["inicio", 0.08], ["salida", 0.5]],
    servicios: [["contacto", 0.14], ["consulta", 0.06], ["inicio", 0.2], ["salida", 0.6]],
    donadoras: [["ficha", 0.28], ["consulta", 0.05], ["inicio", 0.12], ["salida", 0.55]],
    contacto: [["consulta", 0.36], ["inicio", 0.12], ["salida", 0.52]],
  };
  const moves = new Map<string, number>();
  const groups = new Map<string, SessionGroup>();
  for (let i = 0; i < TOTALS.now.sessions; i++) {
    let state = ["inicio", "inicio", "inicio", "ficha", "catalogo", "razas"][Math.floor(r() * 6)];
    const g: SessionGroup = { animals: 0, breed: false, pages: 0, returning: r() < 0.24, mobile: r() < 0.72, contacted: false, n: 1 };
    while (state !== "salida" && state !== "consulta") {
      g.pages = Math.min(4, g.pages + 1);
      if (state === "ficha") g.animals = Math.min(2, g.animals + 1);
      if (state === "razas") g.breed = true;
      let u = r();
      const to = next[state].find(([, p]) => (u -= p) < 0)?.[0] ?? "salida";
      moves.set(`${state}>${to}`, (moves.get(`${state}>${to}`) ?? 0) + 1);
      state = to;
    }
    g.contacted = state === "consulta";
    const key = JSON.stringify(g);
    const old = groups.get(key);
    if (old) old.n++;
    else groups.set(key, g);
  }
  return {
    groups: [...groups.values()],
    moves: [...moves].map(([k, n]) => ({ from: k.split(">")[0], to: k.split(">")[1], n })),
    breeds: BREEDS.map(([breed], i) => ({ breed, views: [310, 180, 420, 96, 74, 60][i] })),
  };
}
