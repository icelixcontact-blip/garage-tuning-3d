"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Wrench } from "lucide-react";
import {
  BuildSelection,
  CARS,
  CameraZone,
  CarModelConfig,
  DEFAULT_SELECTION,
  getSelectedParts,
} from "@/data/catalog";
import { createClient } from "@/lib/supabase/client";
import { BudgetHeader } from "@/components/garage/BudgetHeader";
import { PartsDock } from "@/components/garage/PartsDock";
import { PaywallModal } from "@/components/paywall/PaywallModal";
import { LastChanceModal } from "@/components/paywall/LastChanceModal";

const GarageCanvas = dynamic(
  () => import("@/components/garage/GarageCanvas").then((m) => m.GarageCanvas),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-[#09090B]" />,
  }
);

interface GarageExperienceProps {
  initialMode: "showcase" | "configure";
}

export function GarageExperience({ initialMode }: GarageExperienceProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"showcase" | "configure">(initialMode);
  const [selectedCar, setSelectedCar] = useState<CarModelConfig>(CARS[0]);
  const [activeZone, setActiveZone] = useState<CameraZone>("paint");
  const [selection, setSelection] = useState<BuildSelection>(DEFAULT_SELECTION);
  const [isPro, setIsPro] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [lastChanceOpen, setLastChanceOpen] = useState(false);
  const [buildSaved, setBuildSaved] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("is_pro")
        .eq("id", user.id)
        .single();
      if (data?.is_pro) setIsPro(true);
    });
  }, []);

  const { totalBudget, modifiedCount } = useMemo(() => {
    const parts = getSelectedParts(selection);
    const total = parts.reduce((sum, p) => sum + p.price, 0);
    const count = parts.filter((p) => p.price > 0).length;
    return { totalBudget: total, modifiedCount: count };
  }, [selection]);

  function handleSelectPart(zone: CameraZone, partId: string) {
    setBuildSaved(false);
    setSelection((prev) => ({ ...prev, [zone]: partId }));
  }

  function handleEnterGarage() {
    setMode("configure");
    if (typeof window !== "undefined" && window.location.pathname !== "/garage") {
      window.history.pushState(null, "", "/garage");
    }
  }

  async function startCheckout(plan: "yearly" | "monthly" | "monthly_promo_30") {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan }),
    });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
  }

  async function saveBuild() {
    const res = await fetch("/api/builds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        carSlug: selectedCar.slug,
        selection,
        totalBudget,
      }),
    });
    if (res.ok) setBuildSaved(true);
  }

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#09090B]">
      <GarageCanvas
        mode={mode}
        modelPath={selectedCar.modelPath}
        selection={selection}
        activeZone={activeZone}
      />

      {mode === "showcase" ? (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 sm:px-10">
            <div className="pointer-events-auto flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded bg-[#EF4444]">
                <Wrench className="h-4 w-4 text-[#FAFAFA]" />
              </span>
              <span className="text-sm font-black italic uppercase tracking-wider text-[#FAFAFA]">
                ATELIER 3D
              </span>
            </div>
            <Link
              href="/login"
              className="pointer-events-auto text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] transition-colors hover:text-[#FAFAFA]"
            >
              Connexion
            </Link>
          </header>

          <section className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/55 to-transparent px-6 pb-8 pt-20 sm:px-10 sm:pb-12">
            <div className="pointer-events-auto max-w-xl">
              <h1 className="text-3xl font-black italic leading-[1.05] tracking-tight uppercase text-[#FAFAFA] sm:text-5xl">
                PRÉPARE TA CAISSE EN 3D.
              </h1>
              <p className="mt-3 text-sm text-[#A1A1AA] sm:text-base">
                Peinture, jantes, diffuseur et échappement en temps réel. Chiffrage instantané.
              </p>
              <button
                type="button"
                onClick={handleEnterGarage}
                className="mt-5 inline-flex items-center gap-2.5 rounded-lg bg-[#EF4444] px-6 py-3.5 text-xs font-black italic uppercase tracking-wider text-[#FAFAFA] transition-transform active:scale-[0.98] hover:bg-[#DC2626] sm:text-sm"
              >
                ENTRER DANS LE GARAGE
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          <BudgetHeader
            selectedCar={selectedCar}
            onSelectCar={(car) => {
              setBuildSaved(false);
              setSelectedCar(car);
            }}
            totalBudget={totalBudget}
            modifiedCount={modifiedCount}
            isPro={isPro}
          />

          <PartsDock
            selectedCar={selectedCar}
            activeZone={activeZone}
            onSelectZone={setActiveZone}
            selection={selection}
            onSelectPart={handleSelectPart}
            onOpenPaywall={() => setPaywallOpen(true)}
            isPro={isPro}
          />

          <PaywallModal
            open={paywallOpen}
            isPro={isPro}
            car={selectedCar}
            selection={selection}
            totalBudget={totalBudget}
            onRequestClose={() => {
              setPaywallOpen(false);
              if (!isPro) setLastChanceOpen(true);
            }}
            onCheckout={(plan) => startCheckout(plan)}
            onSaveBuild={saveBuild}
            buildSaved={buildSaved}
          />

          <LastChanceModal
            open={lastChanceOpen}
            onDismissCompletely={() => setLastChanceOpen(false)}
            onAcceptPromo={() => startCheckout("monthly_promo_30")}
          />
        </>
      )}
    </main>
  );
}