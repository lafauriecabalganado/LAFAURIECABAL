import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${brand.name} · ${brand.line}`,
    short_name: "Lafaurie Cabal",
    description: brand.description,
    lang: "es-CO",
    dir: "ltr",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "portrait",
    background_color: "#070707",
    theme_color: "#070707",
    categories: ["business", "shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Catálogo", url: "/catalogo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Razas", url: "/razas", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Contacto", url: "/contacto", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "CRM", url: "/admin", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
