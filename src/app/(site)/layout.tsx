import { Suspense } from "react";
import { Header } from "@/components/site/header";
import { TabBar } from "@/components/site/tab-bar";
import { Footer } from "@/components/site/footer";
import { CookieConsent } from "@/components/site/cookie-consent";
import { Analytics } from "@/components/site/analytics";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { getCurrentUser } from "@/server/session";
import { getSiteContent } from "@/server/site-content";
import { Announcement } from "@/components/site/announcement";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [user, content] = await Promise.all([getCurrentUser(), getSiteContent()]);
  const member = user ? { name: user.name } : null;
  return (
    <>
      <SmoothScroll />
      <Header member={member} />
      <Announcement a={content.announcement} />
      <main id="contenido" className="min-h-dvh">{children}</main>
      <Footer content={content} />
      <TabBar member={member} />
      <CookieConsent />
      <InstallPrompt />
      <Suspense>
        <Analytics />
      </Suspense>
    </>
  );
}
