import { brand } from "@/lib/brand";

export const metadata = { title: "Sin conexión" };

export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="eyebrow">{brand.name}</p>
        <h1 className="font-display mt-4 text-4xl">Sin conexión</h1>
        <p className="mt-3 text-mist">Revise su conexión a internet. Las páginas que ya visitó siguen disponibles.</p>
        {/* Recarga completa a propósito: sin conexión no hay navegación del lado del cliente. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn btn-gold mt-8">Reintentar</a>
      </div>
    </main>
  );
}
