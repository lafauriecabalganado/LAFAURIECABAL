"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

type Payload = Record<string, unknown> & { type: string; path: string };

function send(p: Payload, beacon = false) {
  const body = JSON.stringify({ ...p, standalone: matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true });
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    return;
  }
  fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true, credentials: "same-origin" }).catch(() => {});
}

/** Expuesto para que las fichas registren vistas de bovinos / razas y clics de CTA. */
export function track(type: "animal_view" | "breed_view" | "cta_click" | "install", entityId?: string) {
  send({ type, path: location.pathname, entityId });
}

/**
 * Analítica propia. El servidor descarta todo si no hay consentimiento analítico,
 * por lo que este componente puede montarse siempre.
 */
export function Analytics() {
  const pathname = usePathname();
  const search = useSearchParams();
  const start = useRef(0);
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (last.current === pathname) return;
    if (last.current) send({ type: "page_leave", path: last.current, durationMs: Date.now() - start.current });
    last.current = pathname;
    start.current = Date.now();
    send({
      type: "page_view",
      path: pathname,
      referrer: document.referrer || null,
      utmSource: search.get("utm_source") ?? (search.get("source") === "pwa" ? "pwa" : null),
      utmMedium: search.get("utm_medium"),
      utmCampaign: search.get("utm_campaign"),
    });
  }, [pathname, search]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" && last.current)
        send({ type: "page_leave", path: last.current, durationMs: Date.now() - start.current }, true);
    };
    const onConsent = () => last.current && send({ type: "page_view", path: last.current });
    const onInstalled = () => track("install");
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("lfc:consent", onConsent);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("lfc:consent", onConsent);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}

export function TrackView({ type, id }: { type: "animal_view" | "breed_view"; id: string }) {
  useEffect(() => {
    track(type, id);
  }, [type, id]);
  return null;
}
