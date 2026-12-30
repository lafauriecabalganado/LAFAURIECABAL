import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { Badge, PageHeader, Section } from "@/components/admin/ui";
import { DeleteButton, FormDialog } from "@/components/admin/crud";
import { ApiKeyForm, ScopeFields } from "@/components/admin/api-key-form";
import { SiteForm } from "@/components/admin/site-form";
import { FiscalForm } from "@/components/admin/fiscal-form";
import { UserForm } from "@/components/admin/user-form";
import { deleteApiKeyAction, deleteUserAction, revokeApiKeyAction, setUserStatusAction, updateApiKeyAction, updateUserAction } from "@/app/admin/actions";
import { db, t } from "@/db";
import { formatDateTime, labels, todayBogota } from "@/lib/format";
import { requireUser } from "@/server/session";
import { getFiscal } from "@/server/fiscal";
import { getSiteContent } from "@/server/site-content";

export const metadata = { title: "Configuración" };

const tabs = { sitio: "Sitio web", ventas: "Ventas e impuestos", equipo: "Equipo", api: "Llaves de API", auditoria: "Auditoría" };
type Tab = keyof typeof tabs;

export default async function Config({ searchParams }: PageProps<"/admin/configuracion">) {
  const me = await requireUser("admin");
  const { ver } = await searchParams;
  const tab: Tab = typeof ver === "string" && ver in tabs ? (ver as Tab) : "sitio";
  return (
    <>
      <PageHeader
        title="Configuración"
        subtitle="La página, los impuestos, su equipo, las conexiones con otros sistemas y el registro de cambios."
        action={tab === "sitio" && <Link href="/" target="_blank" className="btn btn-ghost btn-sm"><ExternalLink className="h-4 w-4" /> Ver sitio</Link>}
      />
      <nav aria-label="Configuración" className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {Object.entries(tabs).map(([k, label]) => (
          <Link key={k} href={`/admin/configuracion?ver=${k}`} aria-current={tab === k ? "page" : undefined} className={`chip !min-h-11 shrink-0 !px-4 !text-sm ${tab === k ? "!bg-gold !text-ink" : ""}`}>{label}</Link>
        ))}
      </nav>
      {tab === "sitio" ? <Site /> : tab === "ventas" ? <Fiscal /> : <System me={me} tab={tab} />}
    </>
  );
}

async function Site() {
  const [content, row] = await Promise.all([
    getSiteContent(),
    db.query.siteSettings.findFirst({ where: eq(t.siteSettings.key, "site"), columns: { updatedAt: true } }),
  ]);
  return <SiteForm content={content} updatedAt={row ? formatDateTime(row.updatedAt) : undefined} />;
}

async function Fiscal() {
  return <FiscalForm value={await getFiscal()} year={Number(todayBogota().slice(0, 4))} />;
}

async function System({ me, tab }: { me: { id: string }; tab: Exclude<Tab, "sitio" | "ventas"> }) {
  const [keys, users, logs] = await Promise.all([
    db.query.apiKeys.findMany({ orderBy: desc(t.apiKeys.createdAt) }),
    db.query.user.findMany({ orderBy: desc(t.user.createdAt) }),
    db.query.auditLogs.findMany({ orderBy: desc(t.auditLogs.createdAt), limit: 60 }),
  ]);
  const userName = new Map(users.map((u) => [u.id, u.name]));

  return (
      <div className="space-y-4">
        {tab === "equipo" && <Section title="Equipo">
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
                <FormDialog action={updateUserAction} id={u.id} title={`Editar a ${u.name}`} name={u.name}>
                  <label className="block"><span className="label">Nombre</span><input name="name" defaultValue={u.name} className="field" required /></label>
                  <label className="block"><span className="label">Correo para ingresar</span><input name="email" type="email" defaultValue={u.email} className="field" required autoComplete="off" /></label>
                  {u.id !== me.id && (
                    <label className="block"><span className="label">Rol</span>
                      <select name="role" defaultValue={u.role} className="field">{Object.entries(labels.role).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    </label>
                  )}
                  <label className="block"><span className="label">Contraseña nueva (opcional)</span><input name="password" type="password" className="field" placeholder="Déjela vacía para no cambiarla" autoComplete="new-password" /></label>
                  <p className="text-xs leading-relaxed text-mist">Mínimo 12 caracteres, con mayúscula, minúscula y número. Al cambiarla se cierran las sesiones que estén abiertas.</p>
                </FormDialog>
                {u.id !== me.id && <DeleteButton action={deleteUserAction} id={u.id} name={u.name} detail="Ya no podrá ingresar al CRM. Lo que registró se conserva. No se puede deshacer." />}
              </li>
            ))}
          </ul>
          <UserForm />
        </Section>}

        {tab === "api" && <Section title="Llaves de API">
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
                {!k.revokedAt && (
                  <FormDialog action={updateApiKeyAction} id={k.id} title="Editar llave" name={k.name}>
                    <label className="block"><span className="label">Nombre</span><input name="name" defaultValue={k.name} className="field" required /></label>
                    <ScopeFields value={k.scopes} />
                  </FormDialog>
                )}
                <DeleteButton action={deleteApiKeyAction} id={k.id} name={`la llave ${k.name}`} detail="El sistema que la use deja de conectarse de inmediato. No se puede deshacer." />
              </li>
            ))}
          </ul>
        </Section>}

        {tab === "auditoria" && <Section title="Auditoría (últimos 60 eventos)">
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
        </Section>}
      </div>
  );
}
