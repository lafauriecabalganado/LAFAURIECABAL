/** Qué hacer con los bovinos de una raza al borrarla. Va dentro de la ventana de confirmación. */
export type BreedRecord = { id: string; name: string; sold: boolean };

export function BreedRecords({ records, others }: { records: BreedRecord[]; others: { id: string; name: string }[] }) {
  const n = records.length;
  const sold = records.filter((r) => r.sold);
  const names = records.slice(0, 5).map((r) => r.name).join(", ") + (n > 5 ? ` y ${n - 5} más` : "");
  const option = "flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-line bg-white/[0.03] p-4 has-checked:border-gold/50 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-60";
  const radio = "mt-0.5 h-5 w-5 shrink-0 accent-[#c8a15a]";
  return (
    <fieldset className="mt-5 space-y-2 text-sm">
      <legend className="mb-3 text-mist">{n === 1 ? "Tiene 1 registro" : `Tiene ${n} registros`}: <span className="text-ivory">{names}</span>. ¿Qué hacemos con {n === 1 ? "él" : "ellos"}?</legend>
      <input type="hidden" name="total" value={n} />
      <label className={option}>
        <input type="radio" name="registros" value="borrar" required disabled={sold.length > 0} className={radio} />
        <span>
          <span className="block font-medium">{n === 1 ? "Borrarlo también" : "Borrarlos también"}</span>
          <span className="mt-0.5 block text-xs text-mist">{sold.length ? `No se puede: ${sold.length === 1 ? `${sold[0].name} tiene ventas` : `${sold.length} tienen ventas`} y se perdería el historial.` : `Se ${n === 1 ? "quita" : "quitan"} de la página y del CRM para siempre.`}</span>
        </span>
      </label>
      {others.length > 0 && (
        <div className={option}>
          <input type="radio" id="registros-pasar" name="registros" value="pasar" required defaultChecked={sold.length > 0} className={radio} />
          <span className="min-w-0 flex-1">
            <label htmlFor="registros-pasar" className="block cursor-pointer font-medium">{n === 1 ? "Pasarlo a otra raza" : "Pasarlos a otra raza"}</label>
            <select name="destino" aria-label="Raza de destino" defaultValue="" className="field mt-3">
              <option value="" disabled>Elija la raza</option>
              {others.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </span>
        </div>
      )}
    </fieldset>
  );
}
