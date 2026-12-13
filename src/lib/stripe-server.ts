import { createClient, SupabaseClient } from "@supabase/supabase-js";

const clean = (v: string | undefined) =>
  (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const key = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !key || url.includes("your-project") || key.startsWith("your-")) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type SubscriptionStatus =
  | "inactive"
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

export function stripeSecretKey(): string {
  return (process.env.STRIPE_SECRET_KEY || "").trim();
}

export async function stripeGet<T = any>(path: string): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${stripeSecretKey()}` },
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error?.message || "Erreur Stripe");
  }
  return json as T;
}

export function mapStripeStatus(status: string | undefined): SubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return "canceled";
    default:
      return "inactive";
  }
}

export function planFromKey(plan: string | undefined | null): "starter" | "max" | null {
  if (!plan) return null;
  if (plan.startsWith("max")) return "max";
  if (plan.startsWith("starter")) return "starter";
  return null;
}

function slugify(s: string): string {
  return (
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "agence"
  );
}

/** Active l'abonnement en base depuis une session Checkout Stripe (expand[]=subscription). */
export async function syncAgencyFromSession(
  admin: SupabaseClient,
  session: any,
  userId: string
): Promise<{ status: SubscriptionStatus; plan: "starter" | "max" | null }> {
  const sub = session.subscription && typeof session.subscription === "object" ? session.subscription : null;
  const subId: string | null = sub?.id || (typeof session.subscription === "string" ? session.subscription : null);
  const customerId: string | null =
    typeof session.customer === "string" ? session.customer : session.customer?.id || null;
  const status: SubscriptionStatus = sub ? mapStripeStatus(sub.status) : "active";
  const finalStatus: SubscriptionStatus = status === "inactive" ? "active" : status;
  const plan = planFromKey(session.metadata?.plan);

  const patch = {
    subscription_status: finalStatus,
    subscription_plan: plan,
    stripe_customer_id: customerId,
    stripe_subscription_id: subId,
    stripe_session_id: session.id,
    is_unlocked: finalStatus === "active" || finalStatus === "trialing",
  };

  const { data: existing } = await admin
    .from("agencies")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    const { error } = await admin.from("agencies").update(patch).eq("user_id", userId);
    if (error) throw new Error(error.message);
  } else {
    const name = String(session.metadata?.agency_name || "Mon Agence").trim() || "Mon Agence";
    const { error } = await admin.from("agencies").insert({
      user_id: userId,
      name,
      slug: `${slugify(name)}-${Date.now().toString(36).slice(-4)}`,
      whatsapp_phone: String(session.metadata?.whatsapp_phone || ""),
      fleet: [],
      ...patch,
    });
    if (error) throw new Error(error.message);
  }
  return { status: finalStatus, plan };
}
