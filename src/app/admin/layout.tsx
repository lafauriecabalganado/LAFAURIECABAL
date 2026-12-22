import { asc, count, eq } from "drizzle-orm";
import { AdminNav } from "@/components/admin/nav";
import { DeviceHubProvider, type HubDevice } from "@/components/devices/hub";
import { openAccess } from "@/lib/open-access";
import { db, t } from "@/db";
import { requireUser } from "@/server/session";

export const metadata = { title: { default: "CRM", template: "%s · CRM" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  const [[{ n }], devices] = await Promise.all([
    db.select({ n: count() }).from(t.inquiries).where(eq(t.inquiries.status, "nueva")),
    db
      .select({ id: t.devices.id, name: t.devices.name, kind: t.devices.kind, transport: t.devices.transport, profile: t.devices.profile, config: t.devices.config })
      .from(t.devices)
      .where(eq(t.devices.active, true))
      .orderBy(asc(t.devices.createdAt)),
  ]);
  return (
    <DeviceHubProvider devices={devices as HubDevice[]}>
    <div className="min-h-dvh bg-ink">
      <AdminNav user={user} newInquiries={Number(n)} openAccess={openAccess} />
      <main className="px-4 pt-[calc(var(--safe-top)+4.75rem)] pb-[calc(var(--tabbar-h)+var(--safe-bottom)+1.5rem)] md:px-8 lg:ml-64 lg:pt-10 lg:pb-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
    </DeviceHubProvider>
  );
}
