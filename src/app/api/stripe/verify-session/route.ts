import { NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  stripeGet,
  stripeSecretKey,
  syncAgencyFromSession,
} from "@/lib/stripe-server";

async function handle(request: Request, sessionId: string) {
  const admin = getSupabaseAdmin();
  if (!admin || !stripeSecretKey()) {
    return NextResponse.json({ active: false, error: "Serveur non configuré." }, { status: 500 });
  }

  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return NextResponse.json({ active: false, error: "Non authentifié." }, { status: 401 });
  }
  const { data: userData, error: authError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (authError || !user) {
    return NextResponse.json({ active: false, error: "Session invalide." }, { status: 401 });
  }
  if (!sessionId.startsWith("cs_")) {
    return NextResponse.json({ active: false, error: "session_id invalide." }, { status: 400 });
  }

  try {
    const session = await stripeGet(
      `checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=subscription`
    );
    const owner = session.metadata?.user_id || session.client_reference_id;
    if (owner !== user.id) {
      return NextResponse.json({ active: false, error: "Session non autorisée." }, { status: 403 });
    }
    const paid =
      session.status === "complete" &&
      (session.payment_status === "paid" || session.payment_status === "no_payment_required");
    if (!paid) {
      return NextResponse.json({ active: false });
    }
    const { status, plan } = await syncAgencyFromSession(admin, session, user.id);
    return NextResponse.json({
      active: status === "active" || status === "trialing",
      status,
      plan,
    });
  } catch (e) {
    return NextResponse.json(
      { active: false, error: e instanceof Error ? e.message : "Erreur de vérification." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  return handle(request, String(body?.session_id || body?.sessionId || ""));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return handle(request, url.searchParams.get("session_id") || "");
}
