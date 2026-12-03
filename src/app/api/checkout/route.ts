import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { plan } = (await request.json()) as {
      plan: "yearly" | "monthly" | "monthly_promo_30";
    };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
    }

    const priceId =
      plan === "yearly"
        ? process.env.STRIPE_PRICE_YEARLY
        : process.env.STRIPE_PRICE_MONTHLY;

    if (!priceId) {
      return NextResponse.json({ error: "Prix Stripe non configuré" }, { status: 500 });
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: user.email,
      line_items: [{ price: priceId, quantity: 1 }],
      ...(plan === "monthly_promo_30" && process.env.STRIPE_COUPON_LAST_CHANCE_30
        ? { discounts: [{ coupon: process.env.STRIPE_COUPON_LAST_CHANCE_30 }] }
        : {}),
      metadata: {
        supabase_user_id: user.id,
      },
      success_url: `${siteUrl}/garage?unlocked=1`,
      cancel_url: `${siteUrl}/garage?canceled=1`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[Stripe Checkout]", err);
    return NextResponse.json({ error: "Erreur création session" }, { status: 500 });
  }
}
