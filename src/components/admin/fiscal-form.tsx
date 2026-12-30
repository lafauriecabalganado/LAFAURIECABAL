"use client";
import { useActionState, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { saveFiscalAction, type FormState } from "@/app/admin/actions";
import type { Fiscal } from "@/lib/fiscal";
import { labels } from "@/lib/format";
import { ivaKinds, type IvaKind, type ProductType } from "@/lib/tax";
import { keepValues, Submit } from "./submit";
import { Field, Section } from "./ui";

const pct = (bps: number) => String(bps / 100).replace(".", ",");

export function FiscalForm({ value, year }: { value: Fiscal; year: number }) {
  const [state, action] = useActionState<FormState, FormData>(saveFiscalAction, {});
  const [saved, setSaved] = useState(false);
  const { seller: s, rules: r } = value;
  const e = (k: string) => state.fields?.[k];
  useEffect(() => {
    if (!state.ok) return;
    const on = setTimeout(() => setSaved(true), 0);
    const off = setTimeout(() => setSaved(false), 3500);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [state]);

  const text = (k: Exclude<keyof typeof s, "invoicing">, label: string, className?: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} name={`seller.${k}`} error={e(`seller.${k}`)} className={className}><input id={`seller.${k}`} name={`seller.${k}`} defaultValue={String(s[k])} className="field" {...extra} /></Field>
  );
  const rule = (k: string, label: string, v: string | number) => (
    <Field label={label} name={`rules.${k}`} error={e(`rules.${k}`)}><input id={`rules.${k}`} name={`rules.${k}`} defaultValue={String(v).replace(".", ",")} inputMode="decimal" className="field tabular-nums" required /></Field>
  );
  const years = [...new Set([...Object.keys(r.uvt), String(year), String(year + 1)])].sort();

  return (
    <form action={action} onReset={keepValues} className="space-y-4">
      <Section title="Quién vende">
        <p className="-mt-2 mb-5 text-xs text-mist">Sale en cotizaciones, contratos y actas. No aparece en la página pública.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {text("legalName", "Nombre o razón social", "md:col-span-2")}
          <Field label="Tipo de documento" name="seller.docType"><select id="seller.docType" name="seller.docType" defaultValue={s.docType} className="field"><option>NIT</option><option>CC</option><option>CE</option></select></Field>
          {text("docNumber", "Número")}
          <Field label="Régimen de renta" name="seller.regime"><select id="seller.regime" name="seller.regime" defaultValue={s.regime} className="field"><option value="ordinario">Ordinario</option><option value="simple">Régimen Simple (SIMPLE)</option></select></Field>
          <Field label="¿Debe facturar electrónicamente?" name="seller.invoicing"><select id="seller.invoicing" name="seller.invoicing" defaultValue={s.invoicing ? "si" : "no"} className="field"><option value="si">Sí</option><option value="no">No, o por confirmar</option></select></Field>
          {text("address", "Dirección", "md:col-span-2")}
          {text("municipality", "Municipio")}{text("department", "Departamento")}
          {text("phone", "Teléfono")}{text("email", "Correo")}
        </div>
      </Section>
      <Section title="Predio y firma">
        <div className="grid gap-4 md:grid-cols-2">
          {text("farm", "Predio de origen")}{text("rspp", "Registro sanitario del predio (ICA)")}
          {text("brand", "Marca o hierro")}{text("quoteDays", "Días que vale una cotización", undefined, { inputMode: "numeric" })}
          {text("signer", "Quién firma")}{text("signerDoc", "Documento de quien firma")}
          <Field label="Dónde le pagan" name="seller.payTo" error={e("seller.payTo")} className="md:col-span-2"><textarea id="seller.payTo" name="seller.payTo" defaultValue={s.payTo} className="field !min-h-20" placeholder="Banco, tipo de cuenta, número y titular" /></Field>
          <Field label="Condiciones de venta" name="seller.terms" error={e("seller.terms")} className="md:col-span-2"><textarea id="seller.terms" name="seller.terms" defaultValue={s.terms} className="field !min-h-24" placeholder="Garantías, transporte, devoluciones…" /></Field>
        </div>
      </Section>
      <Section title="IVA">
        <p className="-mt-2 mb-5 text-xs leading-relaxed text-mist">Se propone en cada venta nueva y allí se puede cambiar. Los animales vivos son exentos (<Law href="https://estatuto.co/477">art. 477</Law>), el semen bovino está excluido (<Law href="https://estatuto.co/424">art. 424</Law>) y los embriones pagan la tarifa general (<Law href="https://cijuf.org.co/normatividad/oficio/2022/oficio-580903705.html">Oficio DIAN 580 de 2022</Law>). Confirme con su contador cómo tratar las preñeces.</p>
        <div className="grid gap-4 md:grid-cols-2">{(Object.keys(r.iva) as ProductType[]).map((k) => <IvaRule key={k} k={k} value={r.iva[k]} error={e(`rules.iva.${k}.pct`)} />)}</div>
      </Section>
      <Section title="Retenciones y UVT">
        <p className="-mt-2 mb-5 text-xs leading-relaxed text-mist">Las bases salen de la UVT del año de la venta. Si usted no declara renta, la retención por compras generales suele ser 3,5 %. Revise estos valores cada enero con su contador.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {rule("reteAgroPct", "Animales: retención (%)", pct(r.reteAgroBps))}{rule("reteAgroUvt", "Animales: base mínima (UVT)", r.reteAgroUvt)}
          {rule("reteComprasPct", "Semen y embriones: retención (%)", pct(r.reteComprasBps))}{rule("reteComprasUvt", "Semen y embriones: base mínima (UVT)", r.reteComprasUvt)}
          {rule("reteIvaPct", "ReteIVA (% del IVA)", pct(r.reteIvaBps))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 md:grid-cols-4">
          {years.map((y) => <Field key={y} label={`UVT ${y}`} name={`rules.uvt.${y}`} error={e(`rules.uvt.${y}`)}><input id={`rules.uvt.${y}`} name={`rules.uvt.${y}`} defaultValue={r.uvt[y]?.toLocaleString("es-CO") ?? ""} inputMode="numeric" className="field tabular-nums" placeholder="Pendiente" /></Field>)}
        </div>
      </Section>
      {state.error && <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
      <div className="flex items-center justify-end gap-4">{saved && <p role="status" className="flex items-center gap-1.5 text-sm text-ok"><Check className="h-4 w-4" /> Guardado</p>}<Submit>Guardar cambios</Submit></div>
    </form>
  );
}

const Law = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">{children}</a>;

function IvaRule({ k, value, error }: { k: ProductType; value: { kind: IvaKind; bps: number }; error?: string }) {
  const [kind, setKind] = useState(value.kind);
  return (
    <Field label={labels.productType[k]} name={`rules.iva.${k}.kind`} error={error}>
      <div className="flex gap-2">
        <select id={`rules.iva.${k}.kind`} name={`rules.iva.${k}.kind`} value={kind} onChange={(e) => setKind(e.target.value as IvaKind)} className="field">{Object.entries(ivaKinds).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        {kind === "gravado" ? <input name={`rules.iva.${k}.pct`} defaultValue={pct(value.bps || 1900)} aria-label={`Tarifa de IVA de ${labels.productType[k]}, en %`} inputMode="decimal" className="field !w-24 shrink-0 tabular-nums" required /> : <input type="hidden" name={`rules.iva.${k}.pct`} value="0" />}
      </div>
    </Field>
  );
}
