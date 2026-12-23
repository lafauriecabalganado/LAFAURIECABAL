import Image from "next/image";
import { sitePhotos, type SitePhotoKey } from "@/lib/site-photos";

/** Foto de ambiente en la parte superior de una página, fundida con el fondo oscuro. */
export function PageBackdrop({ photo, className = "h-[70vh]" }: { photo: SitePhotoKey; className?: string }) {
  const p = sitePhotos[photo];
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden animate-[lfc-fade-in_1.6s_ease_both] ${className}`}>
      <Image src={p.src} alt="" fill priority sizes="100vw" className="object-cover opacity-45" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/70 to-ink" />
      <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_30%,transparent,rgba(7,7,7,0.75))]" />
    </div>
  );
}
