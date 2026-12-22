/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import clsx from "clsx";
import { labels } from "@/lib/format";

/**
 * Imagen del bovino. Si aún no hay fotografía, muestra una composición
 * premium (acento de la raza + hélice + registro) en lugar de un vacío.
 */
export function AnimalVisual({
  photo,
  name,
  registration,
  accent = "#c8a15a",
  productType,
  className,
  priority = false,
  breedPhoto,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  photo?: string | null;
  name: string;
  registration?: string | null;
  accent?: string;
  productType?: keyof typeof labels.productType;
  className?: string;
  priority?: boolean;
  /** Foto de referencia de la raza, usada si el animal aún no tiene fotografía propia. */
  breedPhoto?: string | null;
  sizes?: string;
}) {
  if (photo) {
    return (
      <div className={clsx("relative overflow-hidden bg-graphite", className)}>
        <img
          src={photo}
          alt={name}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-[1.2s] ease-[var(--ease-apple)] group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
      </div>
    );
  }
  if (breedPhoto) {
    return (
      <div className={clsx("relative overflow-hidden bg-graphite", className)}>
        <Image
          src={breedPhoto}
          alt={`Imagen de referencia de la raza para ${name}`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-apple)] group-hover:scale-[1.05]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/10" />
        <div className="absolute inset-0 flex flex-col justify-end p-5">
          {productType && <span className="eyebrow !text-[0.6rem]">{labels.productType[productType]}</span>}
          {registration && <span className="mt-1 font-mono text-[0.7rem] tracking-widest text-ivory/80">{registration}</span>}
        </div>
        <span className="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[0.6rem] tracking-wide text-ivory/80 backdrop-blur">
          Imagen de referencia
        </span>
      </div>
    );
  }
  return (
    <div
      className={clsx("grain relative overflow-hidden", className)}
      style={{
        background: `radial-gradient(120% 90% at 80% 0%, ${accent}55 0%, transparent 55%), radial-gradient(90% 70% at 0% 100%, ${accent}26 0%, transparent 60%), linear-gradient(160deg, #1b1a17 0%, #0a0a09 100%)`,
      }}
      role="img"
      aria-label={name}
    >
      <svg viewBox="0 0 200 200" className="absolute -right-10 -bottom-10 h-[85%] opacity-30 transition-transform duration-[1.4s] ease-[var(--ease-apple)] group-hover:rotate-6" aria-hidden>
        {Array.from({ length: 14 }).map((_, i) => {
          const y = 14 + i * 13;
          const x = Math.sin(i * 0.6) * 46;
          return (
            <g key={i}>
              <line x1={100 + x} y1={y} x2={100 - x} y2={y} stroke={accent} strokeOpacity={0.5} strokeWidth={1} />
              <circle cx={100 + x} cy={y} r={3.2} fill={accent} />
              <circle cx={100 - x} cy={y} r={2.4} fill="#f3eee3" fillOpacity={0.7} />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col justify-end p-5">
        {productType && <span className="eyebrow !text-[0.6rem] opacity-80">{labels.productType[productType]}</span>}
        <span className="font-display mt-1 text-3xl leading-none text-ivory/90">{name.split(" ")[0]}</span>
        {registration && <span className="mt-2 font-mono text-[0.7rem] tracking-widest text-mist">{registration}</span>}
      </div>
    </div>
  );
}
