import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { headers } from "next/headers";
import { brand, siteUrl } from "@/lib/brand";
import { PwaRegister } from "@/components/pwa/pwa-register";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz", "SOFT"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${brand.name} · ${brand.tagline}`, template: `%s · ${brand.name}` },
  description: brand.description,
  applicationName: brand.name,
  keywords: ["genética bovina", "Brahman", "Gyr", "Guzerá", "Nelore", "embriones", "pajillas", "toros", "donadoras", "Colombia"],
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: brand.name,
    title: `${brand.name} · ${brand.tagline}`,
    description: brand.description,
  },
  appleWebApp: { capable: true, title: "Lafaurie Cabal", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#070707",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="es-CO" className={`${inter.variable} ${fraunces.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Marca el documento para animaciones y evita parpadeos; se retira si la animación no arranca. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(d){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add('js-motion');setTimeout(function(){if(!d.classList.contains('motion-ready'))d.classList.remove('js-motion')},2500)})(document.documentElement)`,
          }}
        />
      </head>
      <body className="bg-ink text-ivory">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
