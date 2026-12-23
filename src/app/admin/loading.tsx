export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <span className="sr-only">Cargando…</span>
      <div className="h-9 w-56 rounded-xl bg-white/5" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-28" />)}
      </div>
      <div className="card h-72" />
    </div>
  );
}
