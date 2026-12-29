"use client";
import { useActionState, useEffect, useState } from "react";
import { Check, Eye, Megaphone, MessageCircle, Sparkles, BarChart3, Type, Share2, Users } from "lucide-react";
import { saveSiteContentAction, type FormState } from "@/app/admin/actions";
import { statSources, type SiteContent } from "@/lib/site-content";
import { Field } from "./ui";
import { Submit } from "./submit";
import { TeamEditor } from "./team-editor";

function Block({ icon: Icon, title, hint, children }: { icon: typeof Eye; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-gold/25 to-gold/5 text-gold ring-1 ring-gold/20">
          <Icon className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <div>
          <h2 className="font-medium">{title}</h2>
          {hint && <p className="text-xs text-mist">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function SiteForm({ content, updatedAt }: { content: SiteContent; updatedAt?: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveSiteContentAction, {});
  const [hero, setHero] = useState(content.hero);
  const [ann, setAnn] = useState(content.announcement);
  const [saved, setSaved] = useState(false);
  const e = (k: string) => state.fields?.[k];

  useEffect(() => {
    if (!state.ok) return;
    const on = setTimeout(() => setSaved(true), 0);
    const off = setTimeout(() => setSaved(false), 3500);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [state]);

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
      <div className="space-y-4">
        <Block icon={Type} title="Portada" hint="Lo primero que ve el visitante al abrir la web o la app.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Texto superior" name="hero.eyebrow" error={e("hero.eyebrow")} className="md:col-span-2">
              <input id="hero.eyebrow" name="hero.eyebrow" value={hero.eyebrow} onChange={(ev) => setHero({ ...hero, eyebrow: ev.target.value })} className="field" />
            </Field>
            <Field label="Título — línea 1" name="hero.line1" error={e("hero.line1")}>
              <input id="hero.line1" name="hero.line1" value={hero.line1} onChange={(ev) => setHero({ ...hero, line1: ev.target.value })} className="field" />
            </Field>
            <Field label="Título — línea 2 (dorada)" name="hero.line2" error={e("hero.line2")}>
              <input id="hero.line2" name="hero.line2" value={hero.line2} onChange={(ev) => setHero({ ...hero, line2: ev.target.value })} className="field" />
            </Field>
            <Field label="Descripción" name="hero.subtitle" error={e("hero.subtitle")} className="md:col-span-2">
              <textarea id="hero.subtitle" name="hero.subtitle" value={hero.subtitle} onChange={(ev) => setHero({ ...hero, subtitle: ev.target.value })} className="field !min-h-24" />
            </Field>
          </div>
        </Block>

        <Block icon={Megaphone} title="Aviso destacado" hint="Una cápsula flotante para anunciar subastas, ferias, lotes nuevos o promociones.">
          <label className="mb-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white/[0.03] p-4">
            <span className="text-sm">Mostrar aviso en la web</span>
            <input type="checkbox" name="announcement.active" checked={ann.active} onChange={(ev) => setAnn({ ...ann, active: ev.target.checked })} className="peer sr-only" />
            <span className="relative h-7 w-12 rounded-full bg-white/10 transition-colors peer-checked:bg-gold after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-ivory after:shadow after:transition-transform after:duration-300 peer-checked:after:translate-x-5" />
          </label>
          <div className="grid gap-4 md:grid-cols-[1fr_220px]">
            <Field label="Mensaje" name="announcement.text" error={e("announcement.text")}>
              <input id="announcement.text" name="announcement.text" value={ann.text} onChange={(ev) => setAnn({ ...ann, text: ev.target.value })} placeholder="Subasta virtual · 15 de marzo · 40 lotes Brahman" className="field" />
            </Field>
            <Field label="Enlace (opcional)" name="announcement.href" error={e("announcement.href")}>
              <input id="announcement.href" name="announcement.href" value={ann.href} onChange={(ev) => setAnn({ ...ann, href: ev.target.value })} placeholder="/catalogo?tipo=embrion" className="field" />
            </Field>
          </div>
        </Block>

        <Block icon={Sparkles} title="Manifiesto" hint="Texto que se ilumina palabra por palabra al hacer scroll.">
          <Field label="Texto" name="manifesto" error={e("manifesto")}>
            <textarea id="manifesto" name="manifesto" defaultValue={content.manifesto} className="field !min-h-28" />
          </Field>
        </Block>

        <Block icon={BarChart3} title="Cifras del inicio" hint="Se animan contando al aparecer. Pueden ser manuales o calcularse solas.">
          <div className="grid gap-3 md:grid-cols-2">
            {content.stats.map((s, i) => (
              <div key={i} className="rounded-2xl border border-line p-4">
                <div className="grid grid-cols-[1fr_70px] gap-2">
                  <input name={`stats.${i}.value`} defaultValue={s.value} inputMode="numeric" className="field" aria-label={`Cifra ${i + 1}`} />
                  <input name={`stats.${i}.suffix`} defaultValue={s.suffix} placeholder="+ %" className="field text-center" aria-label={`Sufijo ${i + 1}`} />
                </div>
                <input name={`stats.${i}.label`} defaultValue={s.label} className="field mt-2" aria-label={`Etiqueta ${i + 1}`} />
                <select name={`stats.${i}.source`} defaultValue={s.source} className="field mt-2 text-sm" aria-label={`Origen ${i + 1}`}>
                  {Object.entries(statSources).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {(e(`stats.${i}.value`) || e(`stats.${i}.label`)) && <p className="mt-1 text-xs text-bad">{e(`stats.${i}.value`) ?? e(`stats.${i}.label`)}</p>}
              </div>
            ))}
          </div>
        </Block>

        <Block icon={Type} title="Banda en movimiento y cierre" hint="Frases gigantes que se deslizan, y el llamado final a la acción.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Banda — línea 1" name="band.0"><input id="band.0" name="band.0" defaultValue={content.band[0]} className="field" /></Field>
            <Field label="Banda — línea 2 (cursiva dorada)" name="band.1"><input id="band.1" name="band.1" defaultValue={content.band[1]} className="field" /></Field>
            <Field label="Cierre — título" name="cta.title" error={e("cta.title")}><input id="cta.title" name="cta.title" defaultValue={content.cta.title} className="field" /></Field>
            <Field label="Cierre — resaltado" name="cta.highlight"><input id="cta.highlight" name="cta.highlight" defaultValue={content.cta.highlight} className="field" /></Field>
          </div>
        </Block>

        <Block icon={MessageCircle} title="Contacto" hint="Se usa en la página de contacto, el pie de página y los botones de WhatsApp.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="WhatsApp (con indicativo, solo números)" name="contact.whatsapp" error={e("contact.whatsapp")}>
              <input id="contact.whatsapp" name="contact.whatsapp" defaultValue={content.contact.whatsapp} inputMode="numeric" className="field" />
            </Field>
            <Field label="Teléfono visible" name="contact.phone" error={e("contact.phone")}>
              <input id="contact.phone" name="contact.phone" defaultValue={content.contact.phone} className="field" />
            </Field>
            <Field label="Correo" name="contact.email" error={e("contact.email")}>
              <input id="contact.email" name="contact.email" type="email" defaultValue={content.contact.email} className="field" />
            </Field>
            <Field label="Horario" name="contact.hours"><input id="contact.hours" name="contact.hours" defaultValue={content.contact.hours} className="field" /></Field>
            <Field label="Dirección / hacienda" name="contact.address" className="md:col-span-2"><input id="contact.address" name="contact.address" defaultValue={content.contact.address} className="field" /></Field>
          </div>
        </Block>

        <Block icon={Users} title="Servicios: respaldo y equipo" hint="Se muestra en la página de Servicios. Lo que deje vacío no aparece.">
          <div className="grid gap-4">
            <Field label="Número de registro o certificación ICA" name="ica" error={e("ica")}><input id="ica" name="ica" defaultValue={content.ica} className="field" /></Field>
            <Field label="Países a los que han llegado (separados por coma)" name="countries" error={e("countries")}><input id="countries" name="countries" defaultValue={content.countries.join(", ")} placeholder="Panamá, Ecuador, México" className="field" /></Field>
            <div><p className="label">Equipo</p><TeamEditor team={content.team} errors={state.fields} /></div>
          </div>
        </Block>

        <Block icon={Share2} title="Redes sociales" hint="Deje vacío lo que no use. Se muestran en el pie de página.">
          <div className="grid gap-4 md:grid-cols-2">
            {(["instagram", "facebook", "youtube", "tiktok"] as const).map((k) => (
              <Field key={k} label={k[0].toUpperCase() + k.slice(1)} name={`social.${k}`} error={e(`social.${k}`)}>
                <input id={`social.${k}`} name={`social.${k}`} defaultValue={content.social[k]} placeholder={`https://${k}.com/…`} className="field" />
              </Field>
            ))}
          </div>
        </Block>
      </div>

      {/* Vista previa en vivo + guardar */}
      <aside className="space-y-4 lg:sticky lg:top-10">
        <div className="card overflow-hidden">
          <p className="flex items-center gap-2 border-b border-line px-5 py-3 text-xs text-mist"><Eye className="h-3.5 w-3.5" /> Vista previa en vivo</p>
          <div className="relative aspect-[9/12] overflow-hidden bg-[radial-gradient(80%_60%_at_70%_20%,rgba(200,161,90,0.22),transparent),linear-gradient(180deg,#14120e,#070707)] p-6">
            {ann.active && ann.text && (
              <span className="glass absolute top-4 left-1/2 flex max-w-[90%] -translate-x-1/2 items-center gap-2 truncate rounded-full border border-gold/30 px-3 py-1.5 text-[0.65rem] text-gold-soft">
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-gold" /> {ann.text}
              </span>
            )}
            <div className="absolute inset-x-6 bottom-6">
              <p className="eyebrow !text-[0.55rem]">{hero.eyebrow}</p>
              <p className="font-display mt-2 text-5xl leading-[0.92] font-light break-words">{hero.line1 || "—"}</p>
              <p className="font-display text-gold-gradient -mt-[0.1em] -mb-[0.14em] pb-[0.22em] text-5xl leading-[0.92] font-light break-words italic">{hero.line2}</p>
              <p className="mt-3 line-clamp-3 text-xs text-mist">{hero.subtitle}</p>
              <div className="mt-4 flex gap-2">
                <span className="rounded-full bg-gold px-3 py-1.5 text-[0.65rem] font-semibold text-ink">Ver catálogo</span>
                <span className="rounded-full border border-line px-3 py-1.5 text-[0.65rem]">Conocer las razas</span>
              </div>
            </div>
          </div>
        </div>
        {state.error && <p className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{state.error}</p>}
        <Submit className="btn-gold w-full">
          {saved ? <><Check className="h-4 w-4" /> Publicado</> : "Publicar cambios"}
        </Submit>
        <p className="text-center text-xs text-dim">
          Los cambios se ven de inmediato en la web y en la app instalada.{updatedAt ? ` Última publicación: ${updatedAt}.` : ""}
        </p>
      </aside>
    </form>
  );
}
