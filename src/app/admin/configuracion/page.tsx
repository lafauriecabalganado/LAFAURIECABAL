import Link from "next/link";
import { desc } from "drizzle-orm";
import { Badge, PageHeader, Section } from "@/components/admin/ui";
import { ApiKeyForm } from "@/components/admin/api-key-form";
import { UserForm } from "@/components/admin/user-form";
import { revokeApiKeyAction, setUserStatusAction } from "@/app/admin/actions";
import { db, t } from "@/db";
import { formatDateTime, labels } from "@/lib/format";
import { requireUser } from "@/server/session";

export const metadata = { title: "Configuración" };

export default async function Config() {
  const me = await requireUser("admin");
  const [keys, users, logs] = await Promise.all([
    db.query.apiKeys.findMany({ orderBy: desc(t.apiKeys.createdAt) }),
    db.query.user.findMany({ orderBy: desc(t.user.createdAt) }),
    db.query.auditLogs.findMany({ orderBy: desc(t.auditLogs.createdAt), limit: 60 }),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));

  return (
    <>
      <PageHeader title="Configuración" subtitle="Equipo, integraciones por API y auditoría." />
      <div className="space-y-4">
        <Section title="Equipo">
          <ul className="mb-6 divide-y divide-line">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{u.name} {u.id === me.id && <span className="text-xs text-dim">(usted)</span>}</span>
                  <span className="block text-xs text-mist">{u.email}</span>
                </span>
                <Badge value={u.active ? "activo" : "inactivo"} label={`${labels.role[u.role]}${u.active ? "" : " · inactivo"}`} />
                {u.id !== me.id && (
                  <form action={setUserStatusAction} className="flex gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="active" value={String(!u.active)} />
                    <button className="btn btn-ghost btn-sm">{u.active ? "Desactivar" : "Reactivar"}</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <UserForm />
        </Section>

        <Section title="Llaves de API">
          <p className="mb-4 text-sm text-mist">
            Permiten a otros sistemas leer o publicar información. <Link href="/desarrolladores" target="_blank" className="text-gold">Ver documentación ↗</Link>
          </p>
          <ApiKeyForm />
          <ul className="mt-6 divide-y divide-line">
            {keys.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{k.name} <code className="ml-1 text-xs text-dim">{k.prefix}…</code></span>
                  <span className="block text-xs text-mist">
                    {k.scopes.join(", ")} · último uso: {formatDateTime(k.lastUsedAt)}
                    {k.expiresAt ? ` · vence: ${formatDateTime(k.expiresAt)}` : ""}
                  </span>
                </span>
                {k.revokedAt ? (
                  <Badge value="cancelada" label="Revocada" />
                ) : (
                  <form action={revokeApiKeyAction}>
                    <input type="hidden" name="id" value={k.id} />
                    <button className="btn btn-danger btn-sm">Revocar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Auditoría (últimos 60 eventos)">
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Fecha</th><th>Actor</th><th>Acción</th><th>Entidad</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="text-xs whitespace-nowrap text-mist">{formatDateTime(l.createdAt)}</td>
                    <td className="text-xs">{l.actorType === "user" ? userName.get(l.actorId ?? "") ?? "Usuario" : l.actorType === "api_key" ? `API ${keys.find((k) => k.id === l.actorId)?.name ?? ""}` : l.actorType === "public" ? "Visitante web" : "Sistema"}</td>
                    <td className="font-mono text-xs text-gold-soft">{l.action}</td>
                    <td className="font-mono text-xs text-dim">{l.entity}{l.entityId ? ` · ${l.entityId.slice(0, 8)}` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </>
  );
}
