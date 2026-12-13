export const ADMIN_FALLBACK_EMAIL = "icelix.contact@gmail.com";

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;

  const candidates = [
    normalizeEmail(process.env.NEXT_PUBLIC_ADMIN_EMAIL),
    normalizeEmail(process.env.ADMIN_EMAIL),
    ADMIN_FALLBACK_EMAIL,
  ].filter(Boolean);

  return candidates.includes(normalized);
}

export function isEntitledStatus(status: string | null | undefined): boolean {
  const normalized = (status ?? "").trim().toLowerCase();
  return normalized === "active" || normalized === "trialing";
}
