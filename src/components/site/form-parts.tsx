import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { countrySuggestions } from "@/lib/offer";

type Errors = Record<string, string> | undefined;

export function Labeled({ id, label, errors, className, children }: { id: string; label: string; errors?: Errors; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      {children}
      {errors?.[id] && <p className="mt-1 text-xs text-bad">{errors[id]}</p>}
    </div>
  );
}

export function CountryField({ errors, value = "Colombia" }: { errors?: Errors; value?: string }) {
  return (
    <Labeled id="country" label="País" errors={errors}>
      <input id="country" name="country" list="paises" className="field" autoComplete="country-name" defaultValue={value} />
      <datalist id="paises">{countrySuggestions.map((c) => <option key={c} value={c} />)}</datalist>
    </Labeled>
  );
}

/** Autorización de datos, error general, botón y campo trampa anti-bots. */
export function FormEnd({ errors, error, pending, label, consent }: { errors?: Errors; error?: string; pending: boolean; label: string; consent?: boolean }) {
  return (
    <>
      <div className="hidden" aria-hidden>
        <label>No llenar <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className="flex items-start gap-3 text-xs leading-relaxed text-mist">
        <input type="checkbox" name="dataConsent" key={String(consent)} defaultChecked={consent} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]" required />
        <span>
          Autorizo el tratamiento de mis datos personales conforme a la{" "}
          <Link href="/privacidad" className="text-gold underline-offset-4 hover:underline">política de tratamiento de datos</Link>{" "}
          (Ley 1581 de 2012) para ser contactado comercialmente.
        </span>
      </label>
      {errors?.dataConsent && <p className="mt-1 text-xs text-bad">{errors.dataConsent}</p>}
      {error && <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}
      <button className="btn btn-gold w-full" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {pending ? "Enviando…" : label}
      </button>
    </>
  );
}

export function Sent({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="flex flex-col items-center p-10 text-center animate-fade-up">
      <CheckCircle2 className="h-12 w-12 text-gold" strokeWidth={1.3} />
      <p className="font-display mt-4 text-2xl">{title}</p>
      <p className="mt-2 text-sm text-mist">{text}</p>
    </div>
  );
}
