/** npx tsx --test tests/stats.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as s from "../src/lib/stats";

const near = (a: number, b: number, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (±${tol})`);

test("lgamma coincide con factoriales", () => {
  near(s.lgamma(6), Math.log(120), 1e-9);
  near(s.lgamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-9);
});
test("Wilson: valores publicados", () => {
  const w = s.wilson(8, 10);
  near(w.lo, 0.4902);
  near(w.hi, 0.9433);
});
test("Fisher: la catadora de té (3/4 y 1/4) da p = 0,4857", () => {
  near(s.fisher(3, 4, 1, 4), 0.4857);
  near(s.fisher(1, 10, 9, 10), 0.0011, 1e-4);
});
test("Holm ajusta en orden", () => {
  const h = s.holm([0.01, 0.04, 0.03]);
  near(h[0], 0.03); near(h[1], 0.06); near(h[2], 0.06);
});
test("Kaplan-Meier: ejemplo clásico 6-MP de Freireich", () => {
  const ev = [6, 6, 6, 7, 10, 13, 16, 22, 23];
  const cens = [6, 9, 10, 11, 17, 19, 20, 25, 32, 32, 34, 35];
  const km = s.kaplanMeier([...ev.map((t) => ({ t, event: true })), ...cens.map((t) => ({ t, event: false }))]);
  near(km.at(6), 0.857); near(km.at(10), 0.753); near(km.at(23), 0.448);
  assert.equal(km.median, 23);
});
test("Pronóstico: serie sin tendencia no inventa tendencia; con tendencia la sigue", () => {
  const r = s.rng(1);
  const flat = Array.from({ length: 24 }, () => 100 + 10 * s.normal(r));
  const f = s.forecast(flat, 3);
  assert.notEqual(f.model, "tendencia");
  near(f.points[0].value, 100, 8);
  const up = Array.from({ length: 24 }, (_, i) => 100 + 10 * i + 2 * s.normal(r));
  const g = s.forecast(up, 3);
  assert.equal(g.model, "tendencia");
  near(g.points[0].value, 340, 15);
  assert.ok(g.points[2].hi - g.points[2].lo >= g.points[0].hi - g.points[0].lo);
});
test("Pronóstico: el intervalo del 80 % cubre cerca del 80 %", () => {
  let hit = 0;
  const runs = 600;
  for (let i = 0; i < runs; i++) {
    const r = s.rng(i + 10);
    const y = Array.from({ length: 19 }, () => 100 + 15 * s.normal(r));
    const p = s.forecast(y.slice(0, 18), 1).points[0];
    if (y[18] >= p.lo && y[18] <= p.hi) hit++;
  }
  near(hit / runs, 0.8, 0.08);
});
test("Monte Carlo: el promedio simulado coincide con el esperado", () => {
  const m = s.simulatePipeline([10, 20, 30, 40], 12, 6, 20000);
  near(m.p, 13 / 20, 1e-9);
  near(s.mean(m.totals), m.expected, 1);
  assert.ok(m.p10 <= m.p50 && m.p50 <= m.p90);
});
test("Recompra: recupera el ritmo con el que se generaron los datos", () => {
  const r = s.rng(3);
  const items = Array.from({ length: 800 }, () => {
    const years = 1 + 3 * r();
    const lambda = -Math.log(1 - r()) * 0.8; // Gamma(1), media 0,8 compras por año
    let x = 0;
    for (let t = -Math.log(1 - r()) / lambda; t < years; t += -Math.log(1 - r()) / lambda) x++;
    return { x, years };
  });
  const m = s.repurchase(items);
  near(m.rate, 0.8, 0.1);
  // Con Gamma(1; 1,25) la probabilidad de comprar en el año siguiente es (1+x)-ésima potencia conocida.
  near(m.predict({ x: 0, years: 2 }).prob, 1 - (1 + 1 / 3.25) ** -1, 0.04);
  assert.ok(m.predict({ x: 4, years: 2 }).prob > m.predict({ x: 0, years: 2 }).prob);
});
test("Puntajes 1 a 5 y empates", () => {
  assert.deepEqual(s.score5([1, 2, 3, 4, 5, 6, 7, 8, 9]), [1, 1, 2, 2, 3, 3, 4, 4, 5]);
  assert.deepEqual(s.score5([7, 7, 7]), [3, 3, 3]);
});
test("Concentración 80/20", () => {
  assert.deepEqual(s.concentration([80, 10, 5, 5]), { top: 0.8, n80: 1 });
  assert.equal(s.concentration([25, 25, 25, 25]).n80, 4);
});
test("Markov absorbente: ruina del jugador", () => {
  const moves = [
    { from: "1", to: "0", n: 1 }, { from: "1", to: "2", n: 1 },
    { from: "2", to: "1", n: 1 }, { from: "2", to: "3", n: 1 },
  ];
  const [a, b] = s.absorbing(["1", "2"], moves, "3");
  near(a, 1 / 3, 1e-9); near(b, 2 / 3, 1e-9);
});
