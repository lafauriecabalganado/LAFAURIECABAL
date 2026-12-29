import Link from "next/link";

/** Anterior / Siguiente conservando los filtros de la lista. */
export function Pager({ path, params, page, limit, total }: { path: string; params: Record<string, string | undefined>; page: number; limit: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages < 2) return null;
  const href = (n: number) => `${path}?${new URLSearchParams([...Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])), ["pagina", String(n)]])}`;
  return (
    <nav aria-label="Páginas" className="mt-6 flex items-center justify-center gap-4 text-sm text-mist">
      {page > 1 && <Link href={href(page - 1)} className="btn btn-ghost btn-sm">Anterior</Link>}
      <span className="tabular-nums">{page} de {pages}</span>
      {page < pages && <Link href={href(page + 1)} className="btn btn-ghost btn-sm">Siguiente</Link>}
    </nav>
  );
}
