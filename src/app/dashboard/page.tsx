"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Car,
  Check,
  Copy,
  LayoutDashboard,
  Loader2,
  Plus,
  Users,
} from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { FleetTab } from "@/components/dashboard/FleetTab";
import { isAdminEmail, isEntitledStatus } from "@/lib/admin";
import { AgencyRecord, DEFAULT_ONBOARDING_FLEET, isSupabaseConfigured, supabase } from "@/lib/supabase";
import { VehicleRow, fetchAgencyVehicles } from "@/lib/vehicles-db";

type Tab = "overview" | "fleet" | "planning" | "clients";

const TABS: { id: Tab; label: string; icon: typeof Car }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "fleet", label: "Flotte", icon: Car },
  { id: "planning", label: "Planning", icon: CalendarDays },
  { id: "clients", label: "Clients", icon: Users },
];

const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;

function NextStep({ title, text, href }: { title: string; text: string; href?: string }) {
  return (
    <div>
      <h1 className="mb-6 text-[22px] font-normal text-white">{title}</h1>
      <div className="rounded-2xl border border-dashed border-white/15 px-6 py-20 text-center">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">Prochaine étape</p>
        <p className="mx-auto mt-3 max-w-sm text-[14px] text-white/75">{text}</p>
        {href && (
          <Link href={href} className="mt-5 inline-block text-[12px] text-white/60 underline hover:text-white">
            Ouvrir l&apos;ancien planning
          </Link>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [agency, setAgency] = useState<AgencyRecord | null>(null);
  const [vehicles, setVehicles] = useState<VehicleRow[]>([]);
  const [monthRevenue, setMonthRevenue] = useState(0);
  const [heldDeposits, setHeldDeposits] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activating, setActivating] = useState(false);
  const [banner, setBanner] = useState(false);

  const load = useCallback(async () => {
    {
      const p = new URLSearchParams(window.location.search);
      if (p.get("payment") === "success" && p.get("session_id")) setActivating(true);
    }
    if (!isSupabaseConfigured) {
      router.replace("/login");
      return;
    }
    const { data: sess } = await supabase.auth.getSession();
    const user = sess.session?.user;
    if (!user) {
      router.replace("/login");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (params.get("payment") === "success" && sessionId) {
      setActivating(true);
      try {
        const res = await fetch("/api/stripe/verify-session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sess.session?.access_token ?? ""}`,
          },
          body: JSON.stringify({ session_id: sessionId }),
        });
        const out = await res.json().catch(() => ({}));
        if (out?.active) setBanner(true);
      } catch {
        // le webhook prendra le relais
      }
      window.history.replaceState(null, "", "/dashboard");
      setActivating(false);
    }

    let ag: AgencyRecord | null = null;
    let serverAdmin = false;
    let serverAllowed = false;

    try {
      const accessRes = await fetch("/api/dashboard/access", {
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${sess.session?.access_token ?? ""}`,
        },
      });
      if (accessRes.ok) {
        const accessJson = await accessRes.json().catch(() => null);
        if (accessJson) {
          serverAdmin = Boolean(accessJson.isAdmin);
          serverAllowed = Boolean(accessJson.allowed);
          if (accessJson.agency) {
            ag = accessJson.agency as AgencyRecord;
          }
        }
      }
    } catch {
      // Fallback vers la requête Supabase directe ci-dessous
    }

    if (!ag) {
      const { data: rows, error: agError } = await supabase
        .from("agencies")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (agError) {
        console.warn("Erreur lecture agencies:", agError.message);
      }
      ag = (rows?.[0] as AgencyRecord | undefined) ?? null;
    }

    const isAdmin = isAdminEmail(user.email) || serverAdmin;
    const subStatus = ag?.subscription_status;

    if (!isAdmin) {
      if (!ag) {
        router.replace("/onboarding");
        return;
      }
      if (!serverAllowed && !isEntitledStatus(subStatus)) {
        router.replace("/onboarding?step=3");
        return;
      }
    }

    const agencyRow: AgencyRecord = ag
      ? isAdmin
        ? {
            ...ag,
            is_unlocked: true,
            subscription_status: "active",
            subscription_plan: "max",
          }
        : ag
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
    setAgency(agencyRow);

    const { data: list, error } = await fetchAgencyVehicles(agencyRow.id);
    if (error) {
      setLoadError(
        "Table « vehicles » introuvable ou inaccessible : exécutez supabase/dashboard_schema.sql dans Supabase."
      );
    }
    setVehicles(list);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10);
    const { data: bk } = await supabase
      .from("bookings")
      .select("total_price,deposit_amount,deposit_status,status,start_date")
      .eq("agency_id", agencyRow.id)
      .not("start_date", "is", null);
    if (Array.isArray(bk)) {
      let rev = 0;
      let held = 0;
      for (const b of bk as {
        total_price: number | null;
        deposit_amount: number | null;
        deposit_status: string;
        status: string;
        start_date: string;
      }[]) {
        if (b.status === "cancelled") continue;
        if (b.start_date >= monthStart && b.start_date < nextMonth) rev += Number(b.total_price) || 0;
        if (b.deposit_status === "held") held += Number(b.deposit_amount) || 0;
      }
      setMonthRevenue(rev);
      setHeldDeposits(held);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(
    () => ({
      rented: vehicles.filter((v) => v.status === "rented").length,
      available: vehicles.filter((v) => v.status === "available").length,
    }),
    [vehicles]
  );

  const showroomUrl =
    typeof window !== "undefined" && agency ? `${window.location.origin}/showroom/${agency.slug}` : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(showroomUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard indisponible
    }
  };

  const addVehicle = () => {
    setTab("fleet");
    setDrawerOpen(true);
  };

  if (activating) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-[#050608]">
        <Loader2 className="h-6 w-6 animate-spin text-white/60" />
        <p className="text-[14px] text-white/70">Activation de votre espace FleetStudio...</p>
      </div>
    );
  }

  if (loading || !agency) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#050608]">
        <Loader2 className="h-5 w-5 animate-spin text-white/50" />
      </div>
    );
  }

  const kpis = [
    { label: "Revenus du mois", value: eur(monthRevenue) },
    { label: "Véhicules loués", value: String(stats.rented) },
    { label: "Véhicules disponibles", value: String(stats.available) },
    { label: "Cautions en cours", value: eur(heldDeposits) },
  ];

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#050608] text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[84px] flex-col items-center border-r border-white/10 py-6 md:flex">
        <Link href="/" aria-label="Accueil">
          <FleetLogo className="[&>span]:hidden [&>div]:hidden" />
        </Link>
        <nav className="mt-10 flex flex-col gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              title={label}
              aria-label={label}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                tab === id ? "bg-white text-[#050608]" : "text-white/55 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </button>
          ))}
        </nav>
      </aside>

      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/10 bg-[#050608]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
              tab === id ? "text-white" : "text-white/45 hover:text-white/75"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{label.replace("Vue d'ensemble", "Accueil")}</span>
          </button>
        ))}
      </nav>

      <main className="px-4 pb-24 pt-6 md:pl-[124px] md:pr-10 md:pb-12 md:pt-8">
        <div className="mx-auto max-w-6xl">
          {banner && (
            <p className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-200">
              <Check className="h-3.5 w-3.5" /> Abonnement activé — ajoutez votre premier véhicule
            </p>
          )}
          {loadError && (
            <p className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-200">
              {loadError}
            </p>
          )}

          {tab === "overview" && (
            <div>
              <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">Agence</p>
                  <h1 className="truncate text-[22px] font-normal sm:text-[24px]">{agency.name}</h1>
                </div>
                <button
                  type="button"
                  onClick={addVehicle}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#050608] transition-all hover:bg-white/90 active:scale-[0.98] sm:h-10 sm:w-auto sm:text-[12px]"
                >
                  <Plus className="h-4 w-4" /> Ajouter un véhicule
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {kpis.map((k) => (
                  <div key={k.label} className="rounded-2xl border border-white/10 bg-[#07090C] p-4 sm:p-5">
                    <p className="text-[10px] uppercase leading-snug tracking-[0.12em] text-[#8A8A8E] sm:text-[11px] sm:tracking-[0.14em]">{k.label}</p>
                    <p className="mt-2.5 text-[22px] font-normal tabular-nums sm:mt-3 sm:text-[26px]">{k.value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#07090C] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0 w-full sm:flex-1">
                  <p className="text-[13px] font-medium text-white sm:font-normal">Votre showroom public</p>
                  <p className="mt-1 truncate text-[12px] text-[#8A8A8E] sm:mt-0.5">{showroomUrl}</p>
                </div>
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
                  <Link
                    href={`/showroom/${agency.slug}`}
                    target="_blank"
                    className="inline-flex h-11 items-center justify-center rounded-full border border-white/15 px-4 text-[13px] text-white/85 hover:border-white/40 sm:h-9 sm:text-[12px]"
                  >
                    Ouvrir
                  </Link>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#050608] hover:bg-white/90 sm:h-9 sm:text-[12px]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{copied ? "Copié" : "Copier le lien"}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === "fleet" && (
            <FleetTab
              agencyId={agency.id}
              vehicles={vehicles}
              setVehicles={setVehicles}
              drawerOpen={drawerOpen}
              setDrawerOpen={setDrawerOpen}
            />
          )}

          {tab === "planning" && (
            <NextStep
              title="Planning"
              text="Le calendrier des locations arrive bientôt."
              href="/dashboard/legacy-planning"
            />
          )}
          {tab === "clients" && (
            <NextStep title="Clients" text="Votre carnet de clients arrive bientôt." />
          )}
        </div>
      </main>
    </div>
  );
}
