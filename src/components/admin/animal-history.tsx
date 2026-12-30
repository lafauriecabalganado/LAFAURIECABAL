import Link from "next/link";
import { FlaskConical, Plus } from "lucide-react";
import { formatDate, formatNumber, todayBogota } from "@/lib/format";
import { dailyGain } from "@/lib/herd";
import { jobShort, jobStatuses } from "@/lib/lab";
import { animalEvents } from "@/server/herd";
import { animalJobs } from "@/server/lab";
import { EventRow } from "./event-row";
import { Badge } from "./ui";

/** Hoja de vida en la ficha del animal: pesajes con su ganancia diaria, sanidad y trabajos de laboratorio. */
export async function AnimalHistory({ animalId }: { animalId: string }) {
  const [events, jobs] = await Promise.all([animalEvents(animalId), animalJobs(animalId)]);
  const weights = events.filter((e) => e.kind === "peso" && e.weightKg).map((e) => ({ id: e.id, date: e.date, kg: Number(e.weightKg) }));
  const gain = new Map(weights.slice(0, -1).map((w, i) => [w.id, dailyGain(weights[i + 1], w)]));
  const today = todayBogota();
  return (
    <section id="historia" className="mt-6 scroll-mt-24 space-y-4">
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl">Hoja de vida</h2><Link href={`/admin/sanidad/nuevo?animal=${animalId}`} className="btn btn-gold btn-sm"><Plus className="h-4 w-4" /> Anotar</Link></div>
        {!events.length ? <p className="mt-3 text-sm text-mist">Sin vacunas, pesajes ni exámenes anotados.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {events.map((e) => { const g = gain.get(e.id); return <EventRow key={e.id} event={e} today={today} canEdit extra={g == null ? undefined : `${g >= 0 ? "Ganó" : "Perdió"} ${formatNumber(Math.abs(g))} g por día`} />; })}
          </ul>
        )}
      </div>
      {jobs.length > 0 && (
        <div className="card p-5 md:p-6">
          <h2 className="flex items-center gap-2 font-semibold"><FlaskConical className="h-4 w-4 text-gold" /> En el laboratorio</h2>
          <ul className="mt-2 divide-y divide-line">
            {jobs.map(({ job: j, transfers, pregnant }) => (
              <li key={j.id}><Link href={`/admin/laboratorio/${j.id}`} className="flex min-h-14 items-center justify-between gap-4 py-2.5 text-sm hover:text-gold"><span className="min-w-0"><span className="block truncate">{jobShort[j.kind]} · {[j.donorName, j.sireName].filter(Boolean).join(" × ")}</span><span className="text-xs text-mist">{formatDate(j.date)}{j.embryos != null && ` · ${j.embryos} embriones`}{transfers > 0 && ` · ${pregnant} de ${transfers} preñadas`}</span></span><Badge value={j.status} label={jobStatuses[j.status]} /></Link></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
