import "server-only";
/** Buscador general del CRM. Solo devuelve lo que el rol puede ver. */
import { sql, type SQL } from "drizzle-orm";
import { formatCop, labels } from "@/lib/format";
import { jobNumber, jobShort, lotKinds, type JobKind, type LotKind } from "@/lib/lab";
import { saleNumber } from "@/lib/sale-docs";
import { rows } from "./analytics";
import { listRanchers } from "./ranchers";
import { hasRole, type CurrentUser } from "./session";

export type Hit = { group: string; title: string; detail: string; href: string };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Compara sin tildes ni mayúsculas. */
const has = (col: SQL, q: string) => sql`translate(lower(${col}), 'áéíóúüñ', 'aeiouun') like ${`%${plain(q).replace(/[%_\\]/g, (m) => `\\${m}`)}%`}`;

export async function searchAll(raw: string, user: CurrentUser): Promise<Hit[]> {
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const editor = hasRole(user, "vendedor");
  const digits = q.replace(/\D/g, "");
  const phone = digits.length >= 5 ? sql`or regexp_replace(coalesce(c.phone, ''), '\\D', '', 'g') like ${`%${digits}%`}` : sql``;
  const num = (prefix: string) => new RegExp(`^${prefix}?-?0*(\\d{1,9})$`, "i").exec(q)?.[1];
  const v = num("v"), l = num("l");
  const [animals, clients, sales, jobs, lots, agents, ranchers] = await Promise.all([
    rows<{ id: string; slug: string; name: string; breed: string; type: string; code: string | null }>(sql`select a.id, a.slug, a.name, b.name as breed, a.product_type as type, coalesce(a.registration, a.trace_id) as code from animals a join breeds b on b.id = a.breed_id
      where ${has(sql`a.name`, q)} or ${has(sql`coalesce(a.registration, '')`, q)} or ${has(sql`coalesce(a.trace_id, '')`, q)} ${digits.length >= 6 ? sql`or a.eid like ${`%${digits}%`}` : sql``} order by a.name limit 6`),
    rows<{ id: string; name: string; city: string | null; farm: string | null }>(sql`select c.id, c.full_name as name, c.city, c.farm_name as farm from clients c
      where ${has(sql`c.full_name`, q)} or ${has(sql`coalesce(c.farm_name, '')`, q)} or ${has(sql`coalesce(c.doc_number, '')`, q)} or ${has(sql`coalesce(c.email, '')`, q)} ${phone} order by c.updated_at desc limit 6`),
    rows<{ id: string; number: number; name: string; status: keyof typeof labels.saleStatus; total: number }>(sql`select s.id, s.number, c.full_name as name, s.status, s.total_cop::float8 as total from sales s join clients c on c.id = s.client_id
      where ${has(sql`c.full_name`, q)} ${v ? sql`or s.number = ${Number(v)}` : sql``} order by s.sale_date desc, s.number desc limit 5`),
    rows<{ id: string; number: number; kind: JobKind; donor: string | null; sire: string | null }>(sql`select id, number, kind, donor_name as donor, sire_name as sire from lab_jobs
      where ${has(sql`coalesce(donor_name, '')`, q)} or ${has(sql`coalesce(sire_name, '')`, q)} ${l ? sql`or number = ${Number(l)}` : sql``} order by date desc limit 4`),
    rows<{ id: string; label: string; kind: LotKind; units: number; tank: string }>(sql`select l.id, l.label, l.kind, l.units, k.name as tank from lots l join tanks k on k.id = l.tank_id where ${has(sql`l.label`, q)} order by l.label limit 4`),
    editor ? rows<{ id: string; name: string; code: string }>(sql`select id, full_name as name, code from agents where ${has(sql`full_name`, q)} or ${has(sql`code`, q)} order by full_name limit 4`) : [],
    editor && q.length >= 3 ? listRanchers({ q }).then((r) => r.items.slice(0, 4)) : [],
  ]);
  return [
    ...animals.map((a) => ({ group: "Bovinos y genética", title: a.name, detail: [a.breed, labels.productType[a.type as keyof typeof labels.productType], a.code].filter(Boolean).join(" · "), href: editor ? `/admin/bovinos/${a.id}` : `/catalogo/${a.slug}` })),
    ...clients.map((c) => ({ group: "Clientes", title: c.name, detail: [c.farm, c.city].filter(Boolean).join(" · "), href: `/admin/clientes/${c.id}` })),
    ...sales.map((s) => ({ group: "Ventas y cotizaciones", title: `${saleNumber(s.number)} · ${s.name}`, detail: `${labels.saleStatus[s.status]} · ${formatCop(s.total)}`, href: `/admin/ventas/${s.id}` })),
    ...jobs.map((j) => ({ group: "Laboratorio", title: `${jobNumber(j.number)} · ${jobShort[j.kind]}`, detail: [j.donor, j.sire].filter(Boolean).join(" × "), href: `/admin/laboratorio/${j.id}` })),
    ...lots.map((x) => ({ group: "Banco genético", title: x.label, detail: `${x.units} ${lotKinds[x.kind].toLowerCase()} · ${x.tank}`, href: `/admin/banco/${x.id}` })),
    ...agents.map((a) => ({ group: "Comisionistas", title: a.name, detail: a.code, href: `/admin/comisionistas/${a.id}` })),
    ...ranchers.map((r) => ({ group: "Directorio", title: r.fullName, detail: `${r.municipality}, ${r.department}`, href: `/admin/directorio/${r.id}` })),
  ];
}
