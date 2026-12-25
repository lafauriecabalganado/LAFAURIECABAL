import { PageBackdrop } from "@/components/media/page-backdrop";
import Link from "next/link";
import clsx from "clsx";
import { Search, SlidersHorizontal } from "lucide-react";
import { AnimalCard } from "@/components/site/animal-card";
import { labels } from "@/lib/format";
import { listAnimals, listBreeds } from "@/server/services";

export const metadata = {
  title: "Catálogo genético",
  description: "Toros, donadoras, novillas, embriones, pajillas y preñeces con pedigrí y DEP.",
};

const tipos = ["ejemplar", "embrion", "pajilla", "prenez"] as const;
const pick = <T extends string>(v: unknown, opts: readonly T[]) => (opts.includes(v as T) ? (v as T) : undefined);

export default async function Catalogo({ searchParams }: PageProps<"/catalogo">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const tipo = pick(s("tipo"), tipos);
  const sexo = pick(s("sexo"), ["macho", "hembra"] as const);
  const orden = pick(s("orden"), ["recientes", "precio_asc", "precio_desc", "nombre"] as const);
  const raza = s("raza")?.slice(0, 80);
  const q = s("q")?.slice(0, 100);
  const page = Math.max(1, Math.min(500, Number(s("pagina")) || 1));

  const [breeds, result] = await Promise.all([
    listBreeds(),
    listAnimals({ publishedOnly: true, productType: tipo, sex: sexo, breed: raza, q, sort: orden, page, limit: 18 }),
  ]);

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { tipo, sexo, raza, q, orden, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const str = p.toString();
    return `/catalogo${str ? `?${str}` : ""}`;
  };

  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="catalogo" />
      <section className="mx-auto max-w-7xl px-5 md:px-8">
        <p className="eyebrow animate-fade-up">Catálogo</p>
        <h1 className="font-display mt-3 text-5xl leading-none animate-fade-up md:text-7xl">Genética disponible</h1>
        <p className="mt-4 max-w-xl text-mist animate-fade-up">
          {result.total} {result.total === 1 ? "resultado" : "resultados"} · Precios en pesos colombianos (COP), IVA no incluido.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/donadoras" className="btn btn-ghost btn-sm">Encontrar una donadora</Link>
          <Link href="/razas" className="btn btn-ghost btn-sm">Conocer las razas</Link>
        </div>

        {/* Tipos (chips deslizables en móvil) */}
        <div className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
          {[undefined, ...tipos].map((t) => (
            <Link
              key={t ?? "todos"}
              href={href({ tipo: t, pagina: undefined })}
              scroll={false}
              className={clsx(
                "chip !px-4 !py-2 !text-[0.8rem] transition-colors",
                tipo === t ? "!border-gold/50 !bg-gold !text-ink" : "hover:!text-ivory",
              )}
            >
              {t ? labels.productType[t] : "Todo"}
            </Link>
          ))}
        </div>

        {/* Filtros (formulario GET: funciona sin JavaScript) */}
        <form action="/catalogo" className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-[1fr_200px_160px_200px_auto]">
          {tipo && <input type="hidden" name="tipo" value={tipo} />}
          <label className="relative col-span-2 md:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" />
            <input name="q" defaultValue={q} placeholder="Buscar por nombre, registro, padre…" className="field !pl-11" aria-label="Buscar" />
          </label>
          <select name="raza" defaultValue={raza ?? ""} className="field" aria-label="Raza">
            <option value="">Todas las razas</option>
            {breeds.map((b) => (
              <option key={b.id} value={b.slug}>{b.name}</option>
            ))}
          </select>
          <select name="sexo" defaultValue={sexo ?? ""} className="field" aria-label="Sexo">
            <option value="">Macho y hembra</option>
            <option value="macho">Macho</option>
            <option value="hembra">Hembra</option>
          </select>
          <select name="orden" defaultValue={orden ?? ""} className="field col-span-1" aria-label="Orden">
            <option value="">Destacados</option>
            <option value="precio_asc">Precio: menor a mayor</option>
            <option value="precio_desc">Precio: mayor a menor</option>
            <option value="nombre">Nombre</option>
          </select>
          <button className="btn btn-ghost col-span-1">
            <SlidersHorizontal className="h-4 w-4" /> Filtrar
          </button>
        </form>

        {result.items.length ? (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((a, i) => (
              <AnimalCard key={a.id} a={a} priority={i < 3} />
            ))}
          </div>
        ) : (
          <div className="card mt-10 p-12 text-center">
            <p className="font-display text-2xl">Sin resultados</p>
            <p className="mt-2 text-mist">Ajuste los filtros o escríbanos: tenemos genética que aún no publicamos.</p>
            <Link href="/contacto" className="btn btn-gold mt-6">Consultar disponibilidad</Link>
          </div>
        )}

        {result.pages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Paginación">
            {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={href({ pagina: n > 1 ? String(n) : undefined })}
                className={clsx("grid h-10 w-10 place-items-center rounded-full text-sm", n === page ? "bg-gold text-ink" : "bg-white/5 text-mist")}
              >
                {n}
              </Link>
            ))}
          </nav>
        )}
      </section>
      <div className="h-20" />
    </div>
  );
}
