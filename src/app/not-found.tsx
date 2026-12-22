import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-gold-gradient text-[8rem] leading-none">404</p>
        <h1 className="font-display mt-2 text-3xl">Esta página no existe</h1>
        <p className="mt-3 text-mist">Puede que el ejemplar ya no esté publicado.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/" className="btn btn-ghost">Inicio</Link>
          <Link href="/catalogo" className="btn btn-gold">Ver catálogo</Link>
        </div>
      </div>
    </main>
  );
}
