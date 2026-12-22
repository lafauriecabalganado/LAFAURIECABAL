import clsx from "clsx";
import { openapiSpec } from "@/lib/openapi";
import { siteUrl } from "@/lib/brand";
import { API_SCOPES } from "@/lib/validation";

export const metadata = { title: "API para desarrolladores", description: "Integre el inventario genético y el CRM con sus sistemas." };

const methodTone: Record<string, string> = {
  get: "bg-ok/15 text-ok",
  post: "bg-gold/15 text-gold",
  patch: "bg-warn/15 text-warn",
  delete: "bg-bad/15 text-bad",
};

export default function Developers() {
  const spec = openapiSpec();
  const endpoints = Object.entries(spec.paths).flatMap(([path, ops]) =>
    Object.entries(ops as Record<string, { summary?: string; security?: { bearer: string[] }[] }>)
      .filter(([m]) => ["get", "post", "patch", "delete"].includes(m))
      .map(([m, op]) => ({ path, method: m, summary: op.summary, scope: op.security?.[0]?.bearer[0] })),
  );

  return (
    <div className="pb-tabbar pt-[calc(var(--safe-top)+5.5rem)] md:pt-32">
      <section className="mx-auto max-w-5xl px-5 md:px-8">
        <p className="eyebrow">API v1</p>
        <h1 className="font-display mt-3 text-5xl md:text-7xl">Desarrolladores</h1>
        <p className="mt-5 max-w-2xl text-mist">
          API REST para leer y publicar inventario genético, clientes, ventas y analítica. Especificación OpenAPI 3.1 en{" "}
          <a className="text-gold" href="/api/v1/openapi.json">/api/v1/openapi.json</a> (impórtela en Postman, Insomnia o Swagger).
        </p>

        <h2 className="font-display mt-14 text-3xl">Autenticación</h2>
        <p className="mt-3 text-mist">
          Un administrador crea llaves en el CRM (<span className="text-ivory">Configuración → API</span>) con permisos mínimos.
          La llave se muestra una sola vez y se guarda cifrada con hash SHA-256. Envíela en cada solicitud:
        </p>
        <pre className="card mt-4 overflow-x-auto p-5 font-mono text-xs leading-relaxed text-gold-soft">{`curl ${siteUrl}/api/v1/animals?status=disponible \\
  -H "Authorization: Bearer lfc_XXXXXXXX_..."

curl -X POST ${siteUrl}/api/v1/animals \\
  -H "Authorization: Bearer lfc_XXXXXXXX_..." \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Imperio II","breedId":"<uuid>","sex":"macho","category":"toro","priceCop":45000000}'`}</pre>
        <div className="mt-4 flex flex-wrap gap-2">
          {API_SCOPES.map((s) => <span key={s} className="chip font-mono">{s}</span>)}
        </div>
        <ul className="mt-6 space-y-2 text-sm text-mist">
          <li>• Límite: 300 solicitudes por minuto por llave (cabeceras <code className="text-ivory">RateLimit-*</code>).</li>
          <li>• Errores en formato <code className="text-ivory">application/problem+json</code> (RFC 9457).</li>
          <li>• Toda escritura queda registrada en la auditoría con la llave que la hizo.</li>
          <li>• Catálogo público sin llave: <code className="text-ivory">GET /api/public/catalog</code> (60 req/min por IP).</li>
        </ul>

        <h2 className="font-display mt-14 text-3xl">Endpoints</h2>
        <div className="card mt-5 divide-y divide-line overflow-hidden">
          {endpoints.map((e) => (
            <div key={e.method + e.path} className="flex flex-col gap-2 p-4 md:flex-row md:items-center md:gap-4">
              <span className={clsx("chip w-16 justify-center !border-0 font-mono uppercase", methodTone[e.method])}>{e.method}</span>
              <code className="font-mono text-sm text-ivory">/api{e.path}</code>
              <span className="text-sm text-mist md:ml-auto md:text-right">{e.summary}</span>
              {e.scope && <span className="chip font-mono !text-[0.65rem]">{e.scope}</span>}
            </div>
          ))}
        </div>
      </section>
      <div className="h-24" />
    </div>
  );
}
