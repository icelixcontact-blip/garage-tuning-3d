import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/stripe-server";

type PlanKey =
  | "starter_monthly"
  | "starter_yearly"
  | "max_monthly"
  | "max_yearly";

const FALLBACK_AMOUNTS: Record<
  PlanKey,
  { amount: number; interval: "month" | "year"; label: string }
> = {
  starter_monthly: {
    amount: 3900,
    interval: "month",
    label: "FleetStudio Starter (Mensuel)",
  },
  starter_yearly: {
    amount: 39600,
    interval: "year",
    label: "FleetStudio Starter (Annuel -15%)",
  },
  max_monthly: {
    amount: 9900,
    interval: "month",
    label: "FleetStudio Max (Mensuel)",
  },
  max_yearly: {
    amount: 94800,
    interval: "year",
    label: "FleetStudio Max (Annuel -20%)",
  },
};

function resolvePriceId(plan: PlanKey, bodyPriceId: string): string {
  const envMap: Record<PlanKey, string | undefined> = {
    starter_monthly:
      process.env.STRIPE_PRICE_STARTER_MONTHLY ||
      process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_MONTHLY,
    starter_yearly:
      process.env.STRIPE_PRICE_STARTER_YEARLY ||
      process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_YEARLY,
    max_monthly:
      process.env.STRIPE_PRICE_MAX_MONTHLY ||
      process.env.NEXT_PUBLIC_STRIPE_PRICE_MAX_MONTHLY,
    max_yearly:
      process.env.STRIPE_PRICE_MAX_YEARLY ||
      process.env.NEXT_PUBLIC_STRIPE_PRICE_MAX_YEARLY,
  };

  const fromPlan = (envMap[plan] || "").trim();
  if (fromPlan.startsWith("price_") && !fromPlan.includes("...")) {
    return fromPlan;
  }

  if (bodyPriceId.startsWith("price_") && !bodyPriceId.includes("...")) {
    return bodyPriceId;
  }

  const legacy = (process.env.STRIPE_PRICE_ID || "").trim();
  if (legacy.startsWith("price_") && !legacy.includes("...")) {
    return legacy;
  }

  return "";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const agencyName = String(body?.agencyName || "Mon Agence").trim();
    const whatsappPhone = String(body?.whatsappPhone || "").trim();
    const userId = String(body?.userId || "").trim();
    const email = String(body?.email || "").trim();
    const rawPlan = String(body?.plan || "max_yearly").trim();
    const plan: PlanKey =
      rawPlan === "starter_monthly" ||
      rawPlan === "starter_yearly" ||
      rawPlan === "max_monthly" ||
      rawPlan === "max_yearly"
        ? rawPlan
        : "max_yearly";
    const bodyPriceId = String(body?.priceId || "").trim();
    const uiMode = body?.uiMode === "embedded" ? "embedded" : "hosted";

    const origin =
      request.headers.get("origin") ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const stripeSecret = (process.env.STRIPE_SECRET_KEY || "").trim();
    const stripePriceId = resolvePriceId(plan, bodyPriceId);

    const hasRealStripeKey =
      (stripeSecret.startsWith("sk_") || stripeSecret.startsWith("rk_")) &&
      !stripeSecret.includes("...") &&
      stripeSecret.length > 20;

    const returnUrl = `${origin}/dashboard?payment=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${origin}/onboarding?step=3&payment=cancelled`;

    if (hasRealStripeKey) {
      const params = new URLSearchParams();
      params.set("mode", "subscription");

      if (uiMode === "embedded") {
        params.set("ui_mode", "embedded");
        params.set("return_url", returnUrl);
      } else {
        params.set("success_url", returnUrl);
        params.set("cancel_url", cancelUrl);
      }

      if (email && email.includes("@")) {
        params.set("customer_email", email);
      }

      params.set("metadata[agency_name]", agencyName);
      params.set("metadata[whatsapp_phone]", whatsappPhone);
      params.set("metadata[plan]", plan);
      params.set("subscription_data[metadata][plan]", plan);
      if (userId) {
        params.set("client_reference_id", userId);
        params.set("metadata[user_id]", userId);
        params.set("subscription_data[metadata][user_id]", userId);
        const admin = getSupabaseAdmin();
        if (admin) {
          const { data: ag } = await admin
            .from("agencies")
            .select("id")
            .eq("user_id", userId)
            .maybeSingle();
          if (ag?.id) {
            params.set("metadata[agency_id]", String(ag.id));
            params.set("subscription_data[metadata][agency_id]", String(ag.id));
          }
        }
      }

      if (stripePriceId) {
        params.set("line_items[0][price]", stripePriceId);
        params.set("line_items[0][quantity]", "1");
      } else {
        const fb = FALLBACK_AMOUNTS[plan];
        params.set("line_items[0][price_data][currency]", "eur");
        params.set(
          "line_items[0][price_data][product_data][name]",
          `${fb.label} — ${agencyName}`
        );
        params.set("line_items[0][price_data][unit_amount]", String(fb.amount));
        params.set(
          "line_items[0][price_data][recurring][interval]",
          fb.interval
        );
        params.set("line_items[0][quantity]", "1");
      }

      const exitCoupon = (process.env.STRIPE_EXIT_COUPON_ID || "").trim();
      if (body?.applyExitDiscount === true && exitCoupon) {
        params.set("discounts[0][coupon]", exitCoupon);
      }

      const stripeRes = await fetch(
        "https://api.stripe.com/v1/checkout/sessions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );

      const session = await stripeRes.json();
      if (stripeRes.ok) {
        return NextResponse.json({
          clientSecret: session.client_secret || null,
          url: session.url || null,
          sessionId: session.id,
          embedded: uiMode === "embedded",
        });
      }

      return NextResponse.json(
        {
          error:
            session?.error?.message ||
            "Erreur Stripe lors de la création de la session.",
        },
        { status: stripeRes.status }
      );
    }

    // Fallback local si STRIPE_SECRET_KEY n'est pas renseignée
    const sessionId = `cs_live_${Date.now()}`;
    return NextResponse.json({
      clientSecret: null,
      fallbackEmbedded: true,
      url: `${origin}/onboarding?checkout=success&session_id=${sessionId}`,
      sessionId,
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'initialiser la session Stripe Checkout." },
      { status: 400 }
    );
  }
}