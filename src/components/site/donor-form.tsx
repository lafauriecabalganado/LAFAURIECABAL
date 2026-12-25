"use client";
import { useActionState, useState } from "react";
import { submitDonor, type InquiryState } from "@/app/(site)/actions";
import { donorPurposes, goals } from "@/lib/offer";
import { track } from "./analytics";
import { CountryField, FormEnd, Labeled, Sent } from "./form-parts";

export function DonorForm({ breeds }: { breeds: { id: string; name: string }[] }) {
  const [breed, setBreed] = useState("");
  const [state, action, pending] = useActionState<InquiryState & { prev?: Record<string, string> }, FormData>(async (s, fd) => {
    const r = await submitDonor(s, fd);
    return r.ok ? r : { ...r, prev: Object.fromEntries([...fd].filter((e): e is [string, string] => typeof e[1] === "string")) };
  }, {});
  const errors = state.fields;
  const v = (k: string) => state.prev?.[k] ?? "";

  if (state.ok) return <Sent title="Recibimos su donadora" text="La revisamos y le escribimos para pedirle fotos y acordar el siguiente paso." />;

  return (
    <form action={action} onSubmit={() => track("cta_click", "ofrecer-donadora")} className="space-y-8" noValidate>
      <fieldset>
        <legend className="eyebrow mb-4">La donadora</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labeled id="animalName" label="Nombre o número" errors={errors} className="sm:col-span-2"><input id="animalName" name="animalName" defaultValue={v("animalName")} className="field" required /></Labeled>
          <Labeled id="breedId" label="Raza" errors={errors}>
            <select id="breedId" name="breedId" key={v("breedId")} defaultValue={v("breedId")} onChange={(e) => setBreed(e.target.value)} className="field" required>
              <option value="" disabled>Elija la raza</option>
              {breeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              <option value="otra">Otra raza</option>
            </select>
          </Labeled>
          {breed === "otra" && <Labeled id="otherBreed" label="¿Cuál raza?" errors={errors}><input id="otherBreed" name="otherBreed" defaultValue={v("otherBreed")} className="field" /></Labeled>}
          <Labeled id="goal" label="Producción" errors={errors}>
            <select id="goal" name="goal" key={v("goal")} defaultValue={v("goal")} className="field" required>
              <option value="" disabled>Leche, carne o doble propósito</option>
              {Object.entries(goals).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
            </select>
          </Labeled>
          <Labeled id="registration" label="N.º de registro (si tiene)" errors={errors}><input id="registration" name="registration" defaultValue={v("registration")} className="field font-mono" /></Labeled>
          <Labeled id="birthDate" label="Fecha de nacimiento" errors={errors}><input id="birthDate" name="birthDate" type="date" defaultValue={v("birthDate")} className="field" /></Labeled>
          <Labeled id="purpose" label="¿Qué le gustaría hacer con ella?" errors={errors} className="sm:col-span-2">
            <select id="purpose" name="purpose" key={v("purpose")} defaultValue={v("purpose")} className="field" required>
              <option value="" disabled>Elija una opción</option>
              {Object.entries(donorPurposes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Labeled>
          <Labeled id="message" label="Cuéntenos más (opcional)" errors={errors} className="sm:col-span-2"><textarea id="message" name="message" defaultValue={v("message")} className="field" placeholder="Padres, producción, crías, premios…" /></Labeled>
        </div>
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-4">Sus datos</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labeled id="name" label="Nombre completo" errors={errors}><input id="name" name="name" defaultValue={v("name")} className="field" autoComplete="name" required /></Labeled>
          <Labeled id="company" label="Finca" errors={errors}><input id="company" name="company" defaultValue={v("company")} className="field" autoComplete="organization" /></Labeled>
          <Labeled id="phone" label="Celular / WhatsApp" errors={errors}><input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={v("phone")} className="field" autoComplete="tel" required /></Labeled>
          <Labeled id="email" label="Correo" errors={errors}><input id="email" name="email" type="email" inputMode="email" defaultValue={v("email")} className="field" autoComplete="email" required /></Labeled>
          <CountryField errors={errors} value={state.prev?.country} />
          <Labeled id="city" label="Municipio" errors={errors}><input id="city" name="city" defaultValue={v("city")} className="field" autoComplete="address-level2" /></Labeled>
        </div>
      </fieldset>
      <div className="space-y-4"><FormEnd consent={state.prev?.dataConsent === "on"} errors={errors} error={state.error} pending={pending} label="Enviar mi donadora" /></div>
    </form>
  );
}
