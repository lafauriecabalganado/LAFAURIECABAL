import { PageBackdrop } from "@/components/media/page-backdrop";
import { DonorForm } from "@/components/site/donor-form";
import { listBreeds } from "@/server/services";

export const metadata = { title: "Ofrecer mi donadora", description: "Ofrezca su donadora para venta o para producir embriones." };

const next = [
  ["Nos cuenta de ella", "Llene el formulario. Toma unos dos minutos."],
  ["La revisamos", "Miramos genealogía, registro y producción, y le pedimos fotos."],
  ["Acordamos el camino", "Venta o embriones. Nada se publica sin hablar con usted."],
];

export default async function OfrecerDonadora() {
  const breeds = await listBreeds();
  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="seleccion" />
      <section className="mx-auto grid max-w-7xl gap-12 px-5 md:px-8 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow animate-fade-up">Fincas aliadas</p>
          <h1 className="font-display mt-3 text-5xl leading-[0.95] animate-fade-up md:text-7xl">Su mejor vaca <span className="text-gold-gradient italic">merece más crías.</span></h1>
          <ol className="mt-10 space-y-6">
            {next.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="font-display grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/40 text-gold">{i + 1}</span>
                <span><span className="block font-medium">{t}</span><span className="mt-1 block text-sm text-mist">{d}</span></span>
              </li>
            ))}
          </ol>
        </div>
        <div className="card p-6 md:p-10"><DonorForm breeds={breeds.map((b) => ({ id: b.id, name: b.name }))} /></div>
      </section>
      <div className="h-24" />
    </div>
  );
}
