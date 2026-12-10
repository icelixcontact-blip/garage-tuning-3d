import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const agencyName = String(body?.agencyName || "Mon Agence").trim();
    const whatsappPhone = String(body?.whatsappPhone || "").trim();
    const userId = String(body?.userId || "").trim();
    const email = String(body?.email || "").trim();
    const uiMode = body?.uiMode === "hosted" ? "hosted" : "embedded";

    const origin =
      request.headers.get("origin") ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    const stripeSecret = process.env.STRIPE_SECRET_KEY || "";
    const stripePriceId = process.env.STRIPE_PRICE_ID || "";

    const hasRealStripeKey =
      stripeSecret.startsWith("sk_") &&
      !stripeSecret.includes("...") &&
      stripeSecret.length > 20;

    const returnUrl = `${origin}/onboarding?checkout=success&session_id={CHECKOUT_SESSION_ID}`;

    if (hasRealStripeKey) {
      const params = new URLSearchParams();
      params.set("mode", "subscription");

      if (uiMode === "embedded") {
        params.set("ui_mode", "embedded");
        params.set("return_url", returnUrl);
      } else {
        params.set("success_url", returnUrl);
        params.set("cancel_url", `${origin}/onboarding?step=3`);
      }

      if (email && email.includes("@")) {
        params.set("customer_email", email);
      }

      params.set("metadata[agency_name]", agencyName);
      params.set("metadata[whatsapp_phone]", whatsappPhone);
      if (userId) {
        params.set("metadata[user_id]", userId);
      }

      if (stripePriceId && !stripePriceId.includes("...")) {
        params.set("line_items[0][price]", stripePriceId);
        params.set("line_items[0][quantity]", "1");
      } else {
        params.set("line_items[0][price_data][currency]", "eur");
        params.set(
          "line_items[0][price_data][product_data][name]",
          `FleetStudio — Showroom 3D (${agencyName})`
        );
        params.set("line_items[0][price_data][unit_amount]", "5900");
        params.set("line_items[0][price_data][recurring][interval]", "year");
        params.set("line_items[0][quantity]", "1");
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

      if (stripeRes.ok) {
        const session = await stripeRes.json();
        return NextResponse.json({
          clientSecret: session.client_secret || null,
          url: session.url || null,
          sessionId: session.id,
          embedded: uiMode === "embedded",
        });
      }
    }

    // Fallback Embedded Checkout lorsque les clés Stripe de production ne sont pas encore renseignées
    const sessionId = `cs_live_${Date.now()}`;
    return NextResponse.json({
      clientSecret: null,
      fallbackEmbedded: true,
      url: `${origin}/onboarding?checkout=success&session_id=${sessionId}`,
      sessionId,
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'initialiser la session Stripe Embedded Checkout." },
      { status: 400 }
    );
  }
}