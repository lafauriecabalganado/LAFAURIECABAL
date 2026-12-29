"use client";
import { useRef } from "react";
import { Search } from "lucide-react";
import { directoryDepartments, herdSizes, rancherStatus } from "@/lib/ranchers";

type Value = { q?: string; departamento?: string; municipio?: string; animales?: string; estado?: string };

/** Filtros del directorio. Las listas aplican solas; el texto, con Buscar o Enter. */
export function RancherFilters({ value: v, municipalities }: { value: Value; municipalities: string[] }) {
  const form = useRef<HTMLFormElement>(null);
  const town = useRef<HTMLSelectElement>(null);
  const apply = () => form.current?.requestSubmit();
  return (
    <form ref={form} className="mb-5 space-y-2">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-dim" />
          <input name="q" defaultValue={v.q} placeholder="Nombre, documento o celular" aria-label="Buscar" className="field !pl-11" />
        </label>
        <button className="btn btn-ghost">Buscar</button>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <select name="departamento" aria-label="Departamento" defaultValue={v.departamento ?? ""} className="field" onChange={() => { if (town.current) town.current.value = ""; apply(); }}>
          <option value="">Departamento</option>
          {directoryDepartments.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select ref={town} name="municipio" aria-label="Municipio" defaultValue={v.municipio ?? ""} disabled={!municipalities.length} className="field disabled:opacity-50" onChange={apply}>
          <option value="">Municipio</option>
          {municipalities.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select name="animales" aria-label="Tamaño del hato" defaultValue={v.animales ?? ""} className="field" onChange={apply}>
          <option value="">Tamaño del hato</option>
          {Object.entries(herdSizes).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select name="estado" aria-label="Estado" defaultValue={v.estado ?? ""} className="field" onChange={apply}>
          <option value="">Estado</option>
          {Object.entries(rancherStatus).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </div>
    </form>
  );
}
