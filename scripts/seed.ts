/**
 * Datos iniciales: administrador, razas y un catálogo de ejemplo.
 * Uso: npm run db:seed   (con el servidor de desarrollo detenido si usa PGlite)
 */
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import * as t from "../src/db/schema";

const db = createDb();

const breeds = [
  { name: "Brahman Blanco", origin: "EE. UU. · base cebú (Bos indicus)", aptitude: "carne", accent: "#d9d2c3",
    summary: "Rusticidad, longevidad y eficiencia en trópico bajo. La raza cebuina más numerosa de Colombia.",
    description: "Desarrollada en Estados Unidos a partir de razas cebuinas de la India. Tolera calor, humedad y parásitos; madre excepcional y base de cruces comerciales." },
  { name: "Brahman Rojo", origin: "EE. UU. · base cebú (Bos indicus)", aptitude: "carne", accent: "#a24b2a",
    summary: "Precocidad, musculatura y fertilidad con la adaptación tropical del cebú.",
    description: "Variedad roja del Brahman, valorada por su habilidad materna, docilidad y excelente conversión en pastoreo." },
  { name: "Gyr", origin: "India · Gujarat", aptitude: "leche", accent: "#8a5a3b",
    summary: "La gran lechera cebuina: producción en trópico con mínima suplementación.",
    description: "Base genética de la lechería tropical. Su cruce con Holstein da origen al Girolando." },
  { name: "Guzerá", origin: "India · Gujarat", aptitude: "doble_proposito", accent: "#7d7f86",
    summary: "Doble propósito, fuerza y rendimiento en condiciones exigentes.",
    description: "Raza de gran tamaño, pelaje gris y cuernos en lira. Excelente para cruces de doble propósito." },
  { name: "Nelore", origin: "India · Ongole / Brasil", aptitude: "carne", accent: "#bfb8aa",
    summary: "Eficiencia de carne en pastoreo; la base del hato brasileño.",
    description: "Animal ágil, de bajo mantenimiento y alta fertilidad, con canales de excelente rendimiento." },
  { name: "Girolando", origin: "Brasil · Gyr × Holstein", aptitude: "leche", accent: "#3e4a3d",
    summary: "Volumen de leche Holstein con rusticidad Gyr.",
    description: "Sintético lechero ideal para lechería tropical intensiva y semintensiva." },
  { name: "Romosinuano", origin: "Colombia · criollo del Sinú", aptitude: "carne", accent: "#9c4a2f",
    summary: "Criollo colombiano sin cuernos: fertilidad, docilidad y adaptación.",
    description: "Raza criolla colombiana del valle del Sinú, mocha y de pelaje rojo, con gran valor en cruzamientos." },
  { name: "Blanco Orejinegro (BON)", origin: "Colombia · criollo andino", aptitude: "doble_proposito", accent: "#e8e2d4",
    summary: "Patrimonio criollo: resistencia a enfermedades y longevidad.",
    description: "Criollo colombiano de piel pigmentada y pelaje blanco con orejas negras, reconocido por su tolerancia a ectoparásitos." },
] as const;

const animals = [
  { name: "Imperio LC", breed: "Brahman Blanco", sex: "macho", category: "toro", productType: "ejemplar", birthDate: "2022-03-14", weightKg: 890, priceCop: 48000000, featured: true,
    sireName: "JDH Sir Liberty Manso", damName: "LC Aurora 112", color: "Blanco perla", location: "Montería, Córdoba",
    dep: { pesoNacer: 0.8, pesoDestete: 18.2, peso18m: 31.5, circunferenciaEscrotal: 1.4, leche: 4.1, precision: 0.72 },
    description: "Toro de gran desarrollo, aplomos correctos y excelente carácter. Probado en monta natural con crías de alto peso al destete." },
  { name: "Duquesa 207", breed: "Brahman Rojo", sex: "hembra", category: "donadora", productType: "ejemplar", birthDate: "2019-08-02", weightKg: 610, priceCop: 65000000, featured: true,
    sireName: "Mr. V8 Red", damName: "LC Duquesa 98", color: "Rojo cereza", location: "Puerto Boyacá, Boyacá",
    dep: { pesoNacer: -0.3, pesoDestete: 14.9, peso18m: 22.4, leche: 6.8, precision: 0.81 },
    description: "Donadora élite con más de 40 embriones viables. Ubre de inserción alta y fertilidad sobresaliente." },
  { name: "Embriones Duquesa × Imperio", breed: "Brahman Rojo", sex: "hembra", category: "ternera", productType: "embrion", units: 12, priceCop: 3800000, featured: true,
    sireName: "Imperio LC", damName: "Duquesa 207", location: "Laboratorio aliado · Medellín",
    dep: { pesoDestete: 16.5, leche: 5.4 }, description: "Embriones congelados de grado 1, sexados hembra. Precio por unidad." },
  { name: "Pajillas Sultán", breed: "Gyr", sex: "macho", category: "toro", productType: "pajilla", units: 300, priceCop: 120000,
    sireName: "Radar dos Poções", damName: "LC Sultana 44", location: "Centro de colecta",
    dep: { leche: 412, precision: 0.88 }, description: "Semen convencional de toro Gyr lechero probado. Precio por pajilla." },
  { name: "Sultana 61", breed: "Gyr", sex: "hembra", category: "vaca", productType: "ejemplar", birthDate: "2020-05-21", weightKg: 480, priceCop: 32000000,
    sireName: "Sultão FIV", damName: "LC Sultana 12", color: "Chita", location: "Cereté, Córdoba",
    dep: { leche: 380 }, description: "Vaca en segunda lactancia, 14 L/día en pastoreo. Temperamento manso." },
  { name: "Atlas 88", breed: "Guzerá", sex: "macho", category: "toro", productType: "ejemplar", birthDate: "2021-11-09", weightKg: 940, priceCop: 39000000,
    sireName: "Ipanema da Mata", damName: "LC Gaia 30", color: "Gris oscuro", location: "Ayapel, Córdoba",
    dep: { pesoDestete: 12.1, peso18m: 20.8, circunferenciaEscrotal: 1.1 }, description: "Reproductor de gran caja y cuernos en lira. Ideal para doble propósito." },
  { name: "Novillas Nelore lote A", breed: "Nelore", sex: "hembra", category: "novilla", productType: "ejemplar", birthDate: "2024-01-10", weightKg: 330, priceCop: 9500000, units: 15,
    location: "Puerto López, Meta", description: "Lote homogéneo de 15 novillas de vientre, listas para servicio. Precio por animal." },
  { name: "Preñez Girolando 3/4", breed: "Girolando", sex: "hembra", category: "novilla", productType: "prenez", priceCop: 14500000,
    sireName: "Fábrica Girolando", damName: "Receptora F1", location: "San Pedro de los Milagros, Antioquia",
    description: "Receptora con preñez confirmada de 5 meses, cría Girolando 3/4." },
  { name: "Cacique", breed: "Romosinuano", sex: "macho", category: "toro", productType: "ejemplar", birthDate: "2021-06-30", weightKg: 760, priceCop: 26000000,
    location: "Cereté, Córdoba", color: "Rojo", dep: { pesoDestete: 9.8 }, description: "Toro criollo mocho, excelente para cruces terminales con cebú." },
  { name: "Orejas Negras 15", breed: "Blanco Orejinegro (BON)", sex: "hembra", category: "vaca", productType: "ejemplar", birthDate: "2018-09-12", weightKg: 450, status: "reservado",
    location: "Santa Rosa de Cabal, Risaralda", description: "Vaca criolla de conservación, gran longevidad productiva." },
] as const;

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@lafauriecabal.co";
  const password = process.env.SEED_ADMIN_PASSWORD;
  // Basta con que exista algún administrador: si le cambian el correo, no se crea otro.
  const existing = await db.query.user.findFirst({ where: eq(t.user.role, "admin") });
  if (!existing) {
    if (!password || password.length < 12) {
      throw new Error("Defina SEED_ADMIN_PASSWORD (mín. 12 caracteres) en .env.local o en las variables de Vercel antes de sembrar.");
    }
    const id = randomUUID();
    await db.insert(t.user).values({ id, name: process.env.SEED_ADMIN_NAME ?? "Administrador", email, emailVerified: true, role: "admin" });
    await db.insert(t.account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(password) });
    console.log(`✓ Administrador creado: ${email}`);
  } else console.log("• Ya hay un administrador");

  // Este script corre en cada publicación: si ya hay datos, lo que se borró en el CRM debe seguir borrado.
  const used = (await db.query.breeds.findFirst()) || (await db.query.animals.findFirst()) || (await db.query.auditLogs.findFirst());
  if (used) {
    console.log("• Ya hay datos: no se siembra el catálogo de ejemplo");
    process.exit(0);
  }

  const breedIds: Record<string, string> = {};
  for (const [i, b] of breeds.entries()) {
    const slug = b.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const imageUrl = existsSync(`./public/images/razas/${slug}.jpg`) ? `/images/razas/${slug}.jpg` : null;
    const [row] = await db.insert(t.breeds).values({ ...b, slug, imageUrl, sortOrder: i, featured: i < 6 }).returning();
    breedIds[b.name] = row.id;
  }
  console.log(`✓ ${breeds.length} razas`);

  const anyAnimal = await db.query.animals.findFirst();
  if (!anyAnimal) {
    let n = 100;
    for (const a of animals) {
      const { breed, ...rest } = a;
      const slug = `${a.name}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      await db.insert(t.animals).values({
        ...rest,
        dep: "dep" in rest ? { ...rest.dep } : {},
        slug,
        breedId: breedIds[breed],
        registration: a.productType === "ejemplar" ? `LC-${2026}-${n++}` : null,
        weightKg: "weightKg" in rest ? String(rest.weightKg) : null,
      } as typeof t.animals.$inferInsert);
    }
    console.log(`✓ ${animals.length} bovinos / productos de ejemplo`);

    const [c] = await db.insert(t.clients).values({
      type: "empresa", fullName: "Hacienda El Ejemplo S.A.S.", docType: "NIT", docNumber: "900000000-1",
      email: "compras@ejemplo.co", phone: "+57 310 000 0000", city: "Montería", department: "Córdoba",
      farmName: "Hacienda El Ejemplo", status: "prospecto", source: "feria", interests: ["Brahman Rojo", "Embriones"],
      dataConsent: true, dataConsentAt: new Date(), notes: "Cliente de ejemplo creado por el sembrado. Puede eliminarlo.",
    }).returning();
    await db.insert(t.interactions).values({ clientId: c.id, type: "visita", summary: "Visitó el stand en la feria; interesado en donadoras Brahman Rojo." });
  }
  console.log("✓ Sembrado completo");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
