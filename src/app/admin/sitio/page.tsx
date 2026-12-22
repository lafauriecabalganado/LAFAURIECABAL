import Link from "next/link";
import { eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { SiteForm } from "@/components/admin/site-form";
import { db, t } from "@/db";
import { formatDateTime } from "@/lib/format";
import { getSiteContent } from "@/server/site-content";
import { requireUser } from "@/server/session";

export const metadata = { title: "Sitio web" };

export default async function Sitio() {
  await requireUser("admin");
  const [content, row] = await Promise.all([
    getSiteContent(),
    db.query.siteSettings.findFirst({ where: eq(t.siteSettings.key, "site"), columns: { updatedAt: true } }),
  ]);
  return (
    <>
      <PageHeader
        title="Sitio web"
        subtitle="Edite lo que se publica: portada, aviso, cifras, contacto y redes."
        action={<Link href="/" target="_blank" className="btn btn-ghost btn-sm"><ExternalLink className="h-4 w-4" /> Ver sitio</Link>}
      />
      <SiteForm content={content} updatedAt={row ? formatDateTime(row.updatedAt) : undefined} />
    </>
  );
}
