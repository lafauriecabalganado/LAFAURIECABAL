/**
 * Carga el reporte de vacunación (CSV) al directorio ganadero: solo la Costa y los Santanderes.
 *   npx tsx [--env-file=…] scripts/directorio.ts <archivo.csv> [--revisar]
 * Una fila por ganadero (documento), con todas sus fincas. Se puede repetir: no toca a quien ya está.
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { directoryDepartments, placesOf, searchText, type Farm } from "../src/lib/ranchers";

const minor = new Set(["de", "del", "la", "las", "los", "el", "y", "e"]);
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const title = (s: string) => clean(s).toLowerCase().split(" ").map((w, i) => (i && minor.has(w) ? w : w.replace(/(^|[(\-/.])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()))).join(" ");
const departments = new Map(directoryDepartments.map((d) => [d.toUpperCase(), d]));
const isCompany = (doc: string) => /^[89]\d{8,9}$/.test(doc);
const value = (s: string) => { const v = clean(s); return v && v !== "NULL" ? v : null; };

/** El reporte no trae comillas: cada fila es una línea separada por comas. */
function parse(line: string) {
  let c = line.split(",").map(clean);
  // Nombres con una coma por dentro: todo queda corrido un puesto y sobra una columna. (Sin mirar la columna de
  // más se colarían municipios como Córdoba, Nariño o Bolívar, Cauca.)
  if (c[9] && c[3] !== "BOGOTÁ" && departments.has(c[4])) c = [c[0], `${c[1]} ${c[2]}`, ...c.slice(3)];
  const department = departments.get(c[3]);
  if (!department || !/^\d+$/.test(c[0])) return null;
  const phone = c[6].replace(/\D/g, "");
  const email = c[7].toLowerCase();
  const vereda = value(c[5]);
  return {
    doc: c[0],
    name: isCompany(c[0]) ? clean(c[1]) : title(c[1]),
    phone: /^3\d{9}$/.test(phone) && !/^(\d)\1+$/.test(phone) ? phone : null,
    email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email) ? email : null,
    farm: { department, municipality: title(c[4]), vereda: vereda && title(vereda), animals: Number(c[8]) || 0 } satisfies Farm,
  };
}

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error("Falta el archivo CSV.");
  const people = new Map<string, { name: string; phone: string | null; email: string | null; farms: Farm[] }>();
  let rows = 0, used = 0;
  const seen = new Set<string>();
  for await (const line of createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity })) {
    rows++;
    const r = parse(line);
    if (!r) continue;
    used++;
    const p = people.get(r.doc) ?? { name: r.name, phone: null, email: null, farms: [] };
    people.set(r.doc, p);
    p.phone ??= r.phone;
    p.email ??= r.email;
    if (seen.has(line)) continue; // misma fila repetida
    seen.add(line);
    p.farms.push(r.farm);
  }
  const records = [...people].map(([doc, p]) => {
    const farms = p.farms.sort((a, b) => b.animals - a.animals);
    return {
      doc_number: doc, full_name: p.name, phone: p.phone, email: p.email, department: farms[0].department, municipality: farms[0].municipality, vereda: farms[0].vereda,
      animals: farms.reduce((n, f) => n + f.animals, 0), farms, places: placesOf(farms), search: searchText({ fullName: p.name, docNumber: doc, phone: p.phone }),
    };
  });
  console.log(`${rows} líneas · ${used} de la Costa y los Santanderes · ${records.length} ganaderos · ${records.filter((r) => r.phone).length} con celular · ${records.filter((r) => r.email).length} con correo`);
  if (flag === "--revisar") return;

  const db = createDb();
  const size = 2000;
  const batches = Array.from({ length: Math.ceil(records.length / size) }, (_, i) => records.slice(i * size, (i + 1) * size));
  let next = 0, done = 0;
  const work = async () => {
    for (let b = batches[next++]; b; b = batches[next++]) {
      await db.execute(sql`
        insert into ranchers (doc_number, full_name, phone, email, department, municipality, vereda, animals, farms, places, search, source)
        select doc_number, full_name, phone, email, department, municipality, vereda, animals, farms, array(select jsonb_array_elements_text(places)), search, 'Reporte de vacunación 1-2026'
        from jsonb_to_recordset(${JSON.stringify(b)}::text::jsonb) as x(doc_number text, full_name text, phone text, email text, department text, municipality text, vereda text, animals int, farms jsonb, places jsonb, search text)
        on conflict (doc_number) do nothing`);
      done += b.length;
      if (done % 40_000 < size) console.log(`${done} de ${records.length}`);
    }
  };
  await Promise.all([work(), work(), work()]);
  await db.execute(sql`analyze ranchers`);
  const r = (await db.execute(sql`select department, count(*)::int as n from ranchers group by 1 order by 2 desc`)) as unknown as { rows?: unknown[] };
  console.table(r.rows ?? r);
}
main().then(() => process.exit(0), (e) => { console.error(e?.cause?.message ?? e?.message ?? e); process.exit(1); });
