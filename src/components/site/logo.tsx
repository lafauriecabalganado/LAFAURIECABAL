import Image from "next/image";
import clsx from "clsx";
import silueta from "../../../public/images/marca/silueta.png";
import { brand } from "@/lib/brand";

/** Silueta del toro con las iniciales LC, sin letras debajo. */
export function LogoMark({ className = "h-9 w-10" }: { className?: string }) {
  return <Image src={silueta} alt="" sizes="96px" className={clsx("object-contain", className)} />;
}

/** `compact`: solo la silueta (encabezado y CRM). Sin él, va acompañada del nombre. */
export function Logo({ compact = false }: { compact?: boolean }) {
  if (compact) return <LogoMark className="h-10 w-[46px] md:h-11 md:w-[50px]" />;
  return (
    <span className="flex items-center gap-3">
      <LogoMark className="h-11 w-[50px]" />
      <span className="leading-none">
        <span className="block text-[0.82rem] font-semibold tracking-[0.22em]">{brand.name}</span>
        <span className="mt-1 block text-[0.6rem] tracking-[0.32em] text-gold uppercase">{brand.line}</span>
      </span>
    </span>
  );
}
