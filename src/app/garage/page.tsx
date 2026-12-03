"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#09090B] text-xs font-bold italic uppercase tracking-widest text-[#A1A1AA]">
        Chargement du garage 3D...
      </div>
    ),
  }
);

export default function GaragePage() {
  const router = useRouter();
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

      <GarageCanvas
        modelPath={selectedCar.modelPath}
        selection={selection}
        activeZone={activeZone}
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
    </main>
  );
}