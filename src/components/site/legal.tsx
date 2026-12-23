import { PageBackdrop } from "@/components/media/page-backdrop";
export function Legal({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="relative isolate pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <PageBackdrop photo="legal" className="h-[55vh]" />
      <article className="mx-auto max-w-3xl px-5 md:px-8">
        <p className="eyebrow">Legal</p>
        <h1 className="font-display mt-3 text-4xl md:text-6xl">{title}</h1>
        <p className="mt-3 text-sm text-dim">Última actualización: {updated}</p>
        <div className="mt-10 space-y-5 leading-relaxed text-mist [&_h2]:font-display [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:text-ivory [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-ivory">
          {children}
        </div>
      </article>
      <div className="h-24" />
    </div>
  );
}
