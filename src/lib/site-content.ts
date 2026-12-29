/**
 * Contenido del sitio público que el equipo edita desde CRM → Configuración → Sitio web.
 * Si no hay nada guardado, se usan estos valores por defecto.
 */
import { z } from "zod";
import { brand } from "./brand";

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);
const httpsUrl = z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Use un enlace https://" })]);
const link = z.union([z.literal(""), z.string().regex(/^\/[\w\-/?=&%.]*$/, "Ruta interna, p. ej. /catalogo"), httpsUrl]);

export const statSources = { manual: "Cifra manual", breeds: "Automática: razas publicadas", available: "Automática: bovinos disponibles" } as const;

export const siteContentSchema = z.object({
  hero: z.object({
    eyebrow: text(80),
    line1: text(40).min(1, "Requerido"),
    line2: text(40),
    subtitle: text(300),
  }),
  announcement: z.object({ active: z.boolean(), text: text(140), href: link }),
  manifesto: text(600).min(1, "Requerido"),
  stats: z
    .array(
      z.object({
        value: z.coerce.number().int().min(0).max(1_000_000_000),
        suffix: text(4),
        label: text(40).min(1, "Requerido"),
        source: z.enum(["manual", "breeds", "available"]),
      }),
    )
    .length(4),
  band: z.tuple([text(80), text(80)]),
  cta: z.object({ title: text(80).min(1, "Requerido"), highlight: text(80) }),
  contact: z.object({
    whatsapp: z.string().trim().regex(/^\d{8,15}$/, "Solo números con indicativo, p. ej. 573001234567"),
    phone: text(30),
    email: z.email("Correo no válido"),
    address: text(160),
    hours: text(120),
  }),
  /** Número de registro ICA. Vacío: no se muestra el número. */
  ica: text(60),
  countries: z.preprocess((v) => (typeof v === "string" ? v.split(/[\n,]/).map((s) => s.trim()).filter(Boolean) : v), z.array(text(40)).max(40)),
  team: z.preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      try { return JSON.parse(v || "[]"); } catch { return v; }
    },
    z.array(z.object({ name: text(80).min(1, "Falta el nombre"), role: text(80), photo: z.union([z.literal(""), z.string().max(500).regex(/^(\/uploads\/|https:\/\/)/)]) })).max(16),
  ),
  social: z.object({ instagram: httpsUrl, facebook: httpsUrl, youtube: httpsUrl, tiktok: httpsUrl }),
});

export type SiteContent = z.infer<typeof siteContentSchema>;

export const defaultSiteContent: SiteContent = {
  hero: {
    eyebrow: `${brand.name} · ${brand.line}`,
    line1: "Herencia",
    line2: "que se mide.",
    subtitle: `${brand.tagline}. Ejemplares registrados, embriones, pajillas y preñeces con pedigrí, DEP y trazabilidad de origen.`,
  },
  announcement: { active: false, text: "", href: "" },
  manifesto:
    "La genética no se improvisa. Se elige con datos, se demuestra en el potrero y se hereda por generaciones. Por eso cada animal que ofrecemos llega con su historia completa: pedigrí, evaluación y trazabilidad.",
  stats: [
    { value: 30, suffix: "+", label: "Años de selección", source: "manual" },
    { value: 0, suffix: "", label: "Razas en programa", source: "breeds" },
    { value: 1200, suffix: "+", label: "Ejemplares registrados", source: "manual" },
    { value: 98, suffix: "%", label: "Clientes que repiten", source: "manual" },
  ],
  band: ["Brahman · Gyr · Guzerá · Nelore", "genética con trayectoria"],
  cta: { title: "Hablemos de la genética", highlight: "de su próximo hato." },
  contact: { whatsapp: brand.whatsapp, phone: brand.phone, email: brand.email, address: "", hours: "Lunes a sábado · 7:00 a. m. – 5:00 p. m." },
  ica: "",
  countries: [],
  team: [],
  social: { instagram: "", facebook: "", youtube: "", tiktok: "" },
};

/** Combina lo guardado con los valores por defecto; si algo no es válido, cae al defecto. */
export function mergeSiteContent(stored: unknown): SiteContent {
  const d = defaultSiteContent;
  const v = (stored && typeof stored === "object" ? stored : {}) as Partial<Record<keyof SiteContent, unknown>>;
  const obj = <K extends keyof SiteContent>(k: K) => ({ ...(d[k] as object), ...((v[k] as object) ?? {}) }) as SiteContent[K];
  const candidate = {
    hero: obj("hero"),
    announcement: obj("announcement"),
    manifesto: (v.manifesto as string) ?? d.manifesto,
    stats: Array.isArray(v.stats) && v.stats.length === 4 ? v.stats : d.stats,
    band: Array.isArray(v.band) && v.band.length === 2 ? v.band : d.band,
    cta: obj("cta"),
    contact: obj("contact"),
    ica: typeof v.ica === "string" ? v.ica : d.ica,
    countries: v.countries ?? d.countries,
    team: v.team ?? d.team,
    social: obj("social"),
  };
  const r = siteContentSchema.safeParse(candidate);
  return r.success ? r.data : d;
}

export const whatsappLink = (c: SiteContent, message?: string) =>
  `https://wa.me/${c.contact.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
