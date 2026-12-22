/** Identidad de marca. Cambie aquí nombre, lema y datos de contacto. */
export const brand = {
  name: "LAFAURIE CABAL",
  short: "Lafaurie Cabal",
  line: "Genética Bovina",
  tagline: "Genética con trayectoria",
  claim: "Herencia que se mide.",
  description:
    "Genética bovina de élite: ejemplares registrados, embriones, pajillas y preñeces con pedigrí, DEP y trazabilidad.",
  email: "contacto@lafauriecabal.co",
  phone: "+57 300 000 0000",
  whatsapp: "573000000000",
  city: "Colombia",
  colors: { bg: "#070707", gold: "#c8a15a", ivory: "#f3eee3" },
} as const;

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
