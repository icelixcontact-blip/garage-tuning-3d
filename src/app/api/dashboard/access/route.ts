import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/stripe-server";
import { isAdminEmail, isEntitledStatus } from "@/lib/admin";
import { AgencyRecord, DEFAULT_ONBOARDING_FLEET } from "@/lib/supabase";

const cleanEnv = (v: string | undefined) =>
  (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

function createRequestSupabase(token: string) {
  const url = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const anon = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anon) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export async function GET(request: Request) {
  const token = (request.headers.get("authorization") || "")
    .replace(/^Bearer\s+/i, "")
    .trim();

  if (!token) {
    return NextResponse.json(
      { allowed: false, error: "Non authentifié." },
      { status: 401 }
    );
  }

  const admin = getSupabaseAdmin();
  const client = admin ?? createRequestSupabase(token);
  if (!client) {
    return NextResponse.json(
      { allowed: false, error: "Supabase non configuré." },
      { status: 500 }
    );
  }

  const { data: userData, error: authError } = await client.auth.getUser(token);
  const user = userData?.user;
  if (authError || !user) {
    return NextResponse.json(
      { allowed: false, error: "Session invalide." },
      { status: 401 }
    );
  }

  const isAdmin = isAdminEmail(user.email);

  const { data: rows, error: agencyError } = await client
    .from("agencies")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1);

  if (agencyError) {
    return NextResponse.json(
      {
        allowed: isAdmin,
        isAdmin,
        plan: isAdmin ? "max" : null,
        hasAgency: false,
        agency: null,
        error: agencyError.message,
      },
      { status: isAdmin ? 200 : 500 }
    );
  }

  let agency = (rows?.[0] as AgencyRecord | undefined) ?? null;

  if (isAdmin) {
    if (!agency && admin) {
      const { data: created } = await admin
        .from("agencies")
        .insert({
          user_id: user.id,
          name: "FleetStudio Admin",
          slug: `fleetstudio-admin-${user.id.slice(0, 6)}`,
          whatsapp_phone: "",
          fleet: DEFAULT_ONBOARDING_FLEET,
          is_unlocked: true,
          subscription_status: "active",
          subscription_plan: "max",
        })
        .select("*")
        .maybeSingle();

      if (created) {
        agency = created as AgencyRecord;
      }
    }

    const adminAgency: AgencyRecord = agency
      ? {
          ...agency,
          is_unlocked: true,
          subscription_status: "active",
          subscription_plan: "max",
        }
      : {
          id: "00000000-0000-0000-0000-000000000001",
          user_id: user.id,
          name: "FleetStudio Admin",
          slug: `fleetstudio-admin-${user.id.slice(0, 6)}`,
          whatsapp_phone: "",
          logo_url: null,
          fleet: DEFAULT_ONBOARDING_FLEET,
          is_unlocked: true,
          subscription_status: "active",
          subscription_plan: "max",
        };

    return NextResponse.json({
      allowed: true,
      isAdmin: true,
      plan: "max",
      hasAgency: true,
      agency: adminAgency,
    });
  }

  const entitled = Boolean(agency) && isEntitledStatus(agency?.subscription_status);

  return NextResponse.json({
    allowed: entitled,
    isAdmin: false,
    plan: agency?.subscription_plan ?? null,
    hasAgency: Boolean(agency),
    agency,
  });
}
