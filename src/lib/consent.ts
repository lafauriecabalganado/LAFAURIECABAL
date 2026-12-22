/** Consentimiento de cookies (compartido cliente/servidor). */
export const CONSENT_COOKIE = "lfc_consent";
export const CONSENT_VERSION = 1;

export type Consent = { v: number; necessary: true; analytics: boolean; marketing: boolean; at: string };

export function parseConsent(raw?: string | null): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw)) as Consent;
    return c.v === CONSENT_VERSION ? c : null;
  } catch {
    return null;
  }
}
