import { NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  mapStripeStatus,
  planFromKey,
  stripeGet,
  syncAgencyFromSession,
} from "@/lib/stripe-server";

function hex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifySignature(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    })
  );
  const t = parts["t"];
  const sigs = header
    .split(",")
    .filter((p) => p.trim().startsWith("v1="))
    .map((p) => p.trim().slice(3));
  if (!t || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  return sigs.some(
    (s) => s.length === expected.length && s.split("").reduce((a, c, i) => a | (c.charCodeAt(0) ^ expected.charCodeAt(i)), 0) === 0
  );
}

export async function POST(request: Request) {
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  const payload = await request.text();
  const header = request.headers.get("stripe-signature") || "";
  if (!secret || !(await verifySignature(payload, header, secret))) {
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Supabase non configuré." }, { status: 500 });
  }

  const event = JSON.parse(payload);
  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      const userId = s.metadata?.user_id || s.client_reference_id;
      if (userId && s.mode === "subscription") {
        const full = await stripeGet(
          `checkout/sessions/${encodeURIComponent(s.id)}?expand[]=subscription`
        );
        await syncAgencyFromSession(admin, full, userId);
      }
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const sub = event.data.object;
      const status =
        event.type === "customer.subscription.deleted" ? "canceled" : mapStripeStatus(sub.status);
      const patch: Record<string, unknown> = {
        subscription_status: status,
        stripe_subscription_id: sub.id,
        is_unlocked: status === "active" || status === "trialing",
      };
      const plan = planFromKey(sub.metadata?.plan);
      if (plan) patch.subscription_plan = plan;
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
      if (customerId) patch.stripe_customer_id = customerId;

      let { data } = await admin
        .from("agencies")
        .update(patch)
        .eq("stripe_subscription_id", sub.id)
        .select("id");
      if ((!data || data.length === 0) && customerId) {
        ({ data } = await admin.from("agencies").update(patch).eq("stripe_customer_id", customerId).select("id"));
      }
      if ((!data || data.length === 0) && sub.metadata?.user_id) {
        await admin.from("agencies").update(patch).eq("user_id", sub.metadata.user_id);
      }
    }
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Erreur webhook." },
      { status: 500 }
    );
  }
  return NextResponse.json({ received: true });
}
