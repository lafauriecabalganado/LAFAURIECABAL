import Image from "next/image";
import { Legal } from "@/components/site/legal";
import { breedPhotoCredits } from "@/lib/photo-credits";
import { sitePhotos, type SitePhoto } from "@/lib/site-photos";

export const metadata = { title: "Créditos de fotografías" };

const rows = [
  ...Object.values<SitePhoto>(sitePhotos).flatMap(({ credit, src, alt }) => (credit ? [{ ...credit, src, alt }] : [])),
  ...Object.entries(breedPhotoCredits).map(([slug, c]) => ({ ...c, src: `/images/razas/${slug}.jpg`, alt: `Raza ${slug.replace(/-/g, " ")}` })),
];

export default function Creditos() {
  return (
    <Legal title="Créditos de fotografías" updated="24 de diciembre de 2026">
      <p>
        Las fotografías de la finca y de nuestro ganado son propias. Las de esta lista son de referencia: provienen de Wikimedia Commons,
        publicadas por sus autores con licencias libres, y se muestran con su atribución. No corresponden a ejemplares de nuestro hato.
      </p>
      <ul className="not-prose mt-8 grid gap-3 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.src} className="card flex gap-4 overflow-hidden p-3">
            <span className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl">
              <Image src={r.src} alt={r.alt} fill sizes="112px" className="object-cover" />
            </span>
            <span className="min-w-0 text-xs leading-relaxed text-mist">
              <span className="block text-sm text-ivory first-letter:uppercase">{r.alt}</span>
              {r.author} ·{" "}
              {r.licenseUrl ? (
                <a href={r.licenseUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">{r.license}</a>
              ) : (
                r.license
              )}{" "}
              ·{" "}
              <a href={r.source} target="_blank" rel="noopener noreferrer" className="hover:text-ivory hover:underline">Fuente</a>
            </span>
          </li>
        ))}
      </ul>
    </Legal>
  );
}
