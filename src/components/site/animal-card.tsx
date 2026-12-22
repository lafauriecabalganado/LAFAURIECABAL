import Link from "next/link";
import clsx from "clsx";
import { Play } from "lucide-react";
import { AnimalVisual } from "./animal-visual";
import { ageFrom, formatCop, labels } from "@/lib/format";
import type { AnimalWithBreed } from "@/server/services";

const statusTone: Record<string, string> = {
  disponible: "bg-ok/15 text-ok",
  reservado: "bg-warn/15 text-warn",
  vendido: "bg-white/10 text-mist",
  no_disponible: "bg-white/10 text-dim",
};

export function AnimalCard({ a, priority = false }: { a: AnimalWithBreed; priority?: boolean }) {
  const perUnit = a.productType === "pajilla" || a.productType === "embrion";
  return (
    <Link
      href={`/catalogo/${a.slug}`}
      className="group card block overflow-hidden transition-all duration-700 ease-[var(--ease-apple)] hover:-translate-y-1 hover:border-gold/30 hover:shadow-[0_30px_80px_-40px_rgba(200,161,90,0.45)] active:scale-[0.985]"
      data-reveal
    >
      <div className="relative">
      <AnimalVisual
        photo={a.photos[0]}
        name={a.name}
        registration={a.registration}
        accent={a.breed.accent}
        productType={a.productType}
        breedPhoto={a.breed.imageUrl}
        className="aspect-[4/3.4]"
        priority={priority}
      />
      {a.videos?.length > 0 && (
        <span className="glass absolute top-3 right-3 flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[0.65rem] font-medium">
          <Play className="h-3 w-3" fill="currentColor" /> Video
        </span>
      )}
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-gold">{a.breed.name}</span>
          <span className={clsx("chip !border-0", statusTone[a.status])}>{labels.status[a.status]}</span>
        </div>
        <h3 className="font-display mt-2 text-xl leading-tight">{a.name}</h3>
        <p className="mt-1.5 text-sm text-mist">
          {[labels.category[a.category], labels.sex[a.sex], ageFrom(a.birthDate), a.weightKg ? `${Number(a.weightKg)} kg` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="mt-4 flex items-end justify-between border-t border-line pt-4">
          <span>
            <span className="block text-[0.65rem] tracking-widest text-dim uppercase">{perUnit ? "Por unidad" : "Precio"}</span>
            <span className="text-lg font-semibold">{formatCop(a.priceCop)}</span>
          </span>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-gold transition-all duration-500 group-hover:bg-gold group-hover:text-ink">
            →
          </span>
        </div>
      </div>
    </Link>
  );
}
