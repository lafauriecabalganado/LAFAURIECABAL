/** Barras de visitas por día (últimos 30 días), sin librerías. */
export function ClickChart({ data }: { data: { day: string; n: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((s, d) => s + d.n, 0);
  return (
    <div>
      <div className="flex h-28 items-end gap-[3px]" role="img" aria-label={`${total} visitas en 30 días`}>
        {data.map((d) => (
          <div key={d.day} className="group relative flex-1" style={{ height: "100%" }}>
            <div
              className="absolute bottom-0 w-full rounded-t-[3px] bg-gradient-to-t from-gold/50 to-gold transition-opacity group-hover:opacity-80"
              style={{ height: `${d.n ? Math.max(6, (d.n / max) * 100) : 2}%`, opacity: d.n ? 1 : 0.18 }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-black/90 px-1.5 py-0.5 text-[0.6rem] group-hover:block">
              {d.day.slice(5).split("-").reverse().join("/")}: {d.n}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.6rem] text-dim">
        <span>hace 30 días</span>
        <span>hoy</span>
      </div>
    </div>
  );
}
