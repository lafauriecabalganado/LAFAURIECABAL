/**
 * Modelos estadísticos del tablero. Funciones puras, sin dependencias, probadas en tests/stats.test.ts.
 */

export const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
export const mean = (v: number[]) => (v.length ? sum(v) / v.length : 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function quantile(values: number[], q: number) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
}

/** Logaritmo de la función gamma (Lanczos). */
export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const z = x - 1;
  const t = z + 7.5;
  let a = g[0];
  for (let i = 1; i < 9; i++) a += g[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Generador con semilla: la misma información da siempre el mismo resultado en pantalla. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** Muestra Gamma(k, 1) con k ≥ 1 (Marsaglia y Tsang). */
function gammaSample(k: number, r: () => number) {
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = normal(r);
    const v = (1 + c * x) ** 3;
    if (v > 0 && Math.log(1 - r()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

/** Intervalo de Wilson al 95 % para una proporción. Sirve con muestras pequeñas. */
export function wilson(k: number, n: number, z = 1.96) {
  if (!n) return { p: 0, lo: 0, hi: 1 };
  const p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z / den) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { p, lo: Math.max(0, mid - half), hi: Math.min(1, mid + half) };
}

/** Prueba exacta de Fisher (dos colas): ¿a/n1 y c/n2 difieren más de lo que daría el azar? */
export function fisher(a: number, n1: number, c: number, n2: number) {
  const k = a + c;
  const choose = (n: number, x: number) => lgamma(n + 1) - lgamma(x + 1) - lgamma(n - x + 1);
  const all = choose(n1 + n2, k);
  const p = (x: number) => Math.exp(choose(n1, x) + choose(n2, k - x) - all);
  const ref = p(a) * (1 + 1e-7);
  let total = 0;
  for (let x = Math.max(0, k - n2); x <= Math.min(n1, k); x++) {
    const q = p(x);
    if (q <= ref) total += q;
  }
  return Math.min(1, total);
}

/** Corrección de Holm: evita falsos hallazgos al hacer varias pruebas a la vez. */
export function holm(ps: number[]) {
  const order = ps.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]);
  const out = Array<number>(ps.length);
  let max = 0;
  order.forEach(([p, i], j) => (out[i] = max = Math.max(max, Math.min(1, p * (ps.length - j)))));
  return out;
}

/** Kaplan-Meier. `event: false` = todavía no se ha vendido (dato censurado). */
export function kaplanMeier(items: { t: number; event: boolean }[]) {
  const curve = [{ t: 0, s: 1 }];
  let s = 1;
  for (const t of [...new Set(items.filter((x) => x.event).map((x) => x.t))].sort((a, b) => a - b)) {
    const risk = items.filter((x) => x.t >= t).length;
    s *= 1 - items.filter((x) => x.event && x.t === t).length / risk;
    curve.push({ t, s });
  }
  return {
    curve,
    median: curve.find((c) => c.s <= 0.5)?.t ?? null,
    end: Math.max(0, ...items.map((x) => x.t)),
    at: (t: number) => curve.findLast((c) => c.t <= t)!.s,
  };
}

/**
 * Pronóstico por suavizado exponencial. Compara tres modelos (promedio, nivel y nivel con tendencia
 * amortiguada) y se queda con el de menor AIC corregido, que castiga la complejidad innecesaria.
 * Devuelve intervalos del 80 %.
 */
export function forecast(y: number[], h: number) {
  const n = y.length;
  const PHI = 0.9;
  type Fit = { name: "promedio" | "nivel" | "tendencia"; k: number; err: number[]; point: (j: number) => number; spread: (j: number) => number };
  const smooth = (alpha: number, beta: number): Fit => {
    let level = y[0];
    let trend = 0;
    const err: number[] = [];
    for (let i = 1; i < n; i++) {
      const base = level + PHI * trend;
      const e = y[i] - base;
      err.push(e);
      level = base + alpha * e;
      trend = PHI * trend + alpha * beta * e;
    }
    const damp = (j: number) => (PHI * (1 - PHI ** j)) / (1 - PHI);
    return {
      name: beta ? "tendencia" : "nivel",
      k: beta ? 3 : 2,
      err,
      point: (j) => level + damp(j) * trend,
      spread: (j) => 1 + sum(Array.from({ length: j - 1 }, (_, i) => (alpha * (1 + beta * damp(i + 1))) ** 2)),
    };
  };
  const m = mean(y);
  const fits: Fit[] = [{ name: "promedio", k: 1, err: y.slice(1).map((v, i) => v - mean(y.slice(0, i + 1))), point: () => m, spread: () => 1 + 1 / n }];
  for (let a = 1; a <= 10; a++) for (const b of [0, 0.1, 0.2, 0.4]) fits.push(smooth(a / 10, b));

  const sse = (f: Fit) => Math.max(1e-9, sum(f.err.map((e) => e * e)));
  const N = n - 1;
  const score = (f: Fit) => N * Math.log(sse(f) / N) + 2 * f.k + (2 * f.k * (f.k + 1)) / Math.max(1, N - f.k - 1);
  const best = fits.reduce((a, b) => (score(b) < score(a) ? b : a));
  const sd = Math.sqrt(sse(best) / Math.max(1, N - best.k + 1));
  return {
    model: best.name,
    mae: mean(best.err.map(Math.abs)),
    points: Array.from({ length: h }, (_, i) => {
      const v = Math.max(0, best.point(i + 1));
      const w = 1.2816 * sd * Math.sqrt(best.spread(i + 1));
      return { value: v, lo: Math.max(0, v - w), hi: v + w };
    }),
  };
}

/**
 * Monte Carlo de los negocios abiertos. La probabilidad de cierre sale del historial propio con un modelo
 * Beta-Binomial: con poca historia parte de 50 % y se va ajustando con cada venta cerrada o cancelada.
 */
export function simulatePipeline(values: number[], won: number, lost: number, runs = 4000) {
  const r = rng(7919 + values.length * 31 + won * 17 + lost);
  const totals = Array.from({ length: runs }, () => {
    const a = gammaSample(1 + won, r);
    const p = a / (a + gammaSample(1 + lost, r));
    return values.reduce((s, v) => s + (r() < p ? v : 0), 0);
  });
  const p = (1 + won) / (2 + won + lost);
  return { p, history: won + lost, expected: sum(values) * p, p10: quantile(totals, 0.1), p50: quantile(totals, 0.5), p90: quantile(totals, 0.9), totals };
}

/**
 * Recompra: cada cliente compra a su propio ritmo (Poisson) y los ritmos varían entre clientes (Gamma).
 * Los parámetros se estiman por máxima verosimilitud; cada cliente combina su historia con la del grupo.
 */
export function repurchase(items: { x: number; years: number }[]) {
  let best = { ll: -Infinity, a: 1, b: 1 };
  for (let i = 0; i <= 40; i++) {
    const a = 0.1 * 10 ** (i / 16); // 0,1 a 31
    for (let j = 0; j <= 60; j++) {
      const b = a / (0.02 * 10 ** (j / 20)); // ritmo medio de 0,02 a 20 compras por año
      let ll = 0;
      for (const { x, years } of items) ll += lgamma(a + x) - lgamma(a) - a * Math.log(1 + years / b) - x * Math.log(b + years);
      if (ll > best.ll) best = { ll, a, b };
    }
  }
  const { a, b } = best;
  return { rate: a / b, predict: ({ x, years }: { x: number; years: number }) => ({ rate: (a + x) / (b + years), prob: 1 - (1 + 1 / (b + years)) ** -(a + x) }) };
}

/** Puntaje de 1 a 5 según la posición en el grupo; los empates comparten puntaje. */
export function score5(values: number[]) {
  const n = values.length;
  return values.map((v) => {
    const below = values.filter((x) => x < v).length;
    const equal = values.filter((x) => x === v).length;
    return clamp(Math.ceil(((below + (equal + 1) / 2) / (n + 1)) * 5), 1, 5);
  });
}

/** Parte del total que aportan los más grandes, y cuántos bastan para llegar al 80 %. */
export function concentration(values: number[]) {
  const s = [...values].sort((a, b) => b - a);
  const total = sum(s);
  let acc = 0;
  let n80 = 0;
  while (n80 < s.length && acc < total * 0.8 - 1e-9) acc += s[n80++];
  return { top: total ? s[0] / total : 0, n80 };
}

/**
 * Cadena de Markov absorbente: probabilidad de terminar en `goal` desde cada estado,
 * resolviendo (I − Q)·x = r por eliminación de Gauss.
 */
export function absorbing(states: string[], moves: { from: string; to: string; n: number }[], goal: string) {
  const k = states.length;
  const m = states.map((from, i) => {
    const out = moves.filter((v) => v.from === from);
    const total = sum(out.map((v) => v.n)) || 1;
    const pr = (to: string) => sum(out.filter((v) => v.to === to).map((v) => v.n)) / total;
    return [...states.map((to, j) => (i === j ? 1 : 0) - pr(to)), pr(goal)];
  });
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) continue;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let j = c; j <= k; j++) m[r][j] -= f * m[c][j];
    }
  }
  return states.map((_, i) => (Math.abs(m[i][i]) < 1e-12 ? 0 : clamp(m[i][k] / m[i][i], 0, 1)));
}
