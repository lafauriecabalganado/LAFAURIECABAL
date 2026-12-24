/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleAlert, CircleCheck, Pencil } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { SheetActions } from "@/components/admin/sheet-actions";
import { brand, siteUrl } from "@/lib/brand";
import { labels } from "@/lib/format";
import { evalRows, evalTraits, missingRegistryData, pedigreeOf, registryFlags, type EvalKey, type EvalRow, type PedigreeNode } from "@/lib/registry";
import { getAnimal } from "@/server/services";
import { requireUser } from "@/server/session";

export const metadata = { title: "Ficha de registro" };

const day = (d?: string | null) => (d ? d.split("-").reverse().join("/") : "");
const line = (n: { name?: string; number?: string; registration?: string }) => [n.name, n.number, n.registration].filter(Boolean).join(" · ");

function Branch({ node, depth = 0 }: { node: PedigreeNode; depth?: number }) {
  const size = ["text-[13px] font-bold", "text-[11.5px] font-medium", "text-[10.5px]"][depth];
  return (
    <div className="flex items-center">
      <div className={`shrink-0 py-1 pr-3 ${["w-[230px]", "w-[210px]", "w-[210px]"][depth]}`}>
        {depth === 0 && <p className="text-[9px] font-semibold tracking-widest text-[#8d6b2f] uppercase">{node.role}</p>}
        <p className={size}>{node.name || "—"}</p>
        <p className="font-mono text-[9.5px] text-neutral-600">{[node.number, node.registration].filter(Boolean).join("  ·  ")}</p>
      </div>
      {node.parents.length > 0 && (
        <div className="border-l border-neutral-400 pl-3">{node.parents.map((p) => <Branch key={p.role} node={p} depth={depth + 1} />)}</div>
      )}
    </div>
  );
}

/** Ficha imprimible con los datos del registro. Es un documento propio: no imita el certificado oficial. */
export default async function RegistrySheet({ params }: PageProps<"/admin/bovinos/[id]/ficha">) {
  await requireUser("vendedor");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const a = await getAnimal(id);
  if (!a) notFound();
  const r = a.asocebu;
  const missing = missingRegistryData(a);
  const facts: [string, string | null | undefined][] = [
    ["Registro A.C.C.G.C.", [a.registration, r.code].filter(Boolean).join(" · ")],
    ["Número", [r.number, r.numberPlace].filter(Boolean).join(" · ")],
    ["Raza", a.breed.name],
    ["Color", a.color],
    ["Nació", day(a.birthDate)],
    ["Fecha de registro", day(r.registeredOn)],
    ["Tipo de animal", r.animalType],
    ["Hijos", r.offspring],
  ];
  const labs = [
    r.genotyped && ["Genotipificado", [r.genotypeLab, day(r.genotypedOn)].filter(Boolean).join(" · ")],
    r.genomic && ["Genómica", [r.genomicLab, day(r.genomicOn)].filter(Boolean).join(" · ")],
  ].filter((x): x is string[] => Boolean(x && x[1]));
  const message = [
    `*${a.name}* · ${labels.category[a.category]} ${a.breed.name}`,
    a.registration && `Registro: ${a.registration}`,
    r.number && `Número: ${r.number}`,
    a.birthDate && `Nació: ${day(a.birthDate)}`,
    a.color && `Color: ${a.color}`,
    a.sireName && `Padre: ${line({ name: a.sireName, number: r.sireNumber, registration: a.sireRegistration ?? undefined })}`,
    a.damName && `Madre: ${line({ name: a.damName, number: r.damNumber, registration: a.damRegistration ?? undefined })}`,
    a.published && `${siteUrl}/catalogo/${a.slug}`,
  ].filter(Boolean).join("\n");

  return (
    <>
      <PageHeader
        title="Ficha de registro"
        subtitle={a.name}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/bovinos/${a.id}`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar datos</Link>
            <SheetActions message={message} fileName={[a.registration, a.name].filter(Boolean).join(" ")} />
          </div>
        }
      />
      <p className={`mb-5 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm ${missing.length ? "bg-warn/10 text-warn" : "bg-ok/10 text-ok"}`}>
        {missing.length ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />}
        {missing.length ? `Falta completar: ${missing.join(", ")}.` : "La ficha tiene todos los datos del certificado."}
      </p>

      <div className="overflow-x-auto rounded-2xl print:overflow-visible">
        <article className="print-sheet w-[760px] bg-white p-9 text-neutral-900 lg:mx-auto">
          <header className="flex items-start justify-between gap-6 border-b-2 border-[#c8a15a] pb-5">
            <div className="flex items-center gap-4">
              <img src="/images/marca/silueta.png" alt="" className="h-[70px]" />
              <div>
                <p className="text-[10px] font-semibold tracking-[0.25em] text-[#8d6b2f] uppercase">{brand.name} · Ficha de registro</p>
                <h2 className="font-display mt-1 text-[28px] leading-none">{a.name}</h2>
                <p className="mt-1.5 text-xs text-neutral-600">{labels.category[a.category]} · {labels.sex[a.sex]} · {a.breed.name}</p>
              </div>
            </div>
            {(r.brandImage || r.brandPlace) && (
              <div className="w-24 shrink-0 text-center text-[10px] text-neutral-600">
                <p className="font-semibold text-[#8d6b2f]">Marca</p>
                {r.brandImage && <img src={r.brandImage} alt="Marca" className="mx-auto my-1 h-14 object-contain" />}
                {r.brandPlace}
              </div>
            )}
          </header>

          <dl className="mt-5 grid grid-cols-4 gap-x-5 gap-y-3 text-[12px]">
            {facts.map(([k, v]) => (
              <div key={k}><dt className="text-[9.5px] font-semibold text-[#8d6b2f]">{k}</dt><dd>{v || "—"}</dd></div>
            ))}
            <div className="col-span-2"><dt className="text-[9.5px] font-semibold text-[#8d6b2f]">Criador</dt><dd>{r.breeder || "—"}</dd></div>
            <div className="col-span-2"><dt className="text-[9.5px] font-semibold text-[#8d6b2f]">Propietario</dt><dd>{r.owner || "—"}</dd></div>
          </dl>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 rounded-lg bg-neutral-100 px-3 py-2 text-[11px]">
            {(Object.keys(registryFlags) as (keyof typeof registryFlags)[]).map((k) => <span key={k}>{registryFlags[k]}: <b>{r[k] ? "Sí" : "No"}</b></span>)}
            {labs.map(([k, v]) => <span key={k}>{k}: <b>{v}</b></span>)}
          </p>

          <h3 className="mt-6 mb-2 text-[11px] font-bold tracking-widest text-[#8d6b2f] uppercase">Genealogía</h3>
          <div className="space-y-3">{pedigreeOf(a).map((n) => <Branch key={n.role} node={n} />)}</div>

          <h3 className="mt-6 mb-2 text-[11px] font-bold tracking-widest text-[#8d6b2f] uppercase">Evaluación genética</h3>
          <table className="w-full border-collapse text-center text-[10.5px] [&_td]:border [&_td]:border-neutral-300 [&_td]:p-1.5 [&_th]:border [&_th]:border-neutral-300 [&_th]:p-1.5">
            <thead className="bg-neutral-100"><tr><th />{Object.values(evalTraits).map((l) => <th key={l}>{l}</th>)}<th>I.G.T.</th></tr></thead>
            <tbody>
              {(Object.keys(evalRows) as EvalRow[]).map((f, i) => (
                <tr key={f}>
                  <th className="text-left">{evalRows[f]}</th>
                  {(Object.keys(evalTraits) as EvalKey[]).map((k) => <td key={k}>{r.evaluation?.[k]?.[f] ?? ""}</td>)}
                  {i === 0 && <td rowSpan={4}>{r.igt}</td>}
                </tr>
              ))}
            </tbody>
          </table>

          {(r.shows?.length ?? 0) > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-[11px] font-bold tracking-widest text-[#8d6b2f] uppercase">Ferias y exposiciones</h3>
              <table className="w-full border-collapse text-left text-[10.5px] [&_td]:border [&_td]:border-neutral-300 [&_td]:p-1.5 [&_th]:border [&_th]:border-neutral-300 [&_th]:p-1.5">
                <thead className="bg-neutral-100"><tr>{["Fecha", "Feria", "Ciudad", "Competencia", "Puesto"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{r.shows!.map((s, i) => <tr key={i}><td>{day(s.date)}</td><td>{s.name}</td><td>{s.city}</td><td>{s.competition}</td><td>{s.place}</td></tr>)}</tbody>
              </table>
            </>
          )}
          <p className="mt-6 border-t border-neutral-300 pt-3 text-[9.5px] text-neutral-500">
            Documento informativo elaborado por {brand.name}. No reemplaza el certificado de registro expedido por la asociación.
          </p>
        </article>
      </div>
    </>
  );
}
