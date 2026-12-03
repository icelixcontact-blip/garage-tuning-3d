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
  SHOWCASE_STEPS,
  ShowcaseStep,
  formatEuro,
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
  const [showcaseStep, setShowcaseStep] = useState<ShowcaseStep>(0);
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

  useEffect(() => {
    if (mode !== "showcase") return;
    const timer = window.setInterval(() => {
      setShowcaseStep((prev) => ((prev + 1) % 4) as ShowcaseStep);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [mode]);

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

  const activeShowcase = SHOWCASE_STEPS[showcaseStep];

  return (
    <main
      onWheel={(e) => {
        if (mode !== "showcase") return;
        if (Math.abs(e.deltaY) < 25) return;
        setShowcaseStep((prev) =>
          e.deltaY > 0
            ? (((prev + 1) % 4) as ShowcaseStep)
            : (((prev + 3) % 4) as ShowcaseStep)
        );
      }}
      className="relative h-dvh w-screen overflow-hidden bg-[#09090B]"
    >
      <GarageCanvas
        mode={mode}
        car={selectedCar}
        selection={selection}
        activeZone={activeZone}
        showcaseStep={showcaseStep}
      />

      {mode === "showcase" ? (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between px-5 py-4 sm:px-10 sm:py-6">
            <div className="pointer-events-auto flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0EA5E9] shadow-[0_0_20px_rgba(14,165,233,0.3)]">
                <Wrench className="h-4 w-4 text-[#09090B]" aria-hidden="true" />
              </span>
              <span className="text-sm font-black italic uppercase tracking-wider text-[#F4F4F5]">
                ATELIER 3D
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-3 sm:gap-4">
              <div className="rounded-xl border border-[#27272A] bg-[#121215]/85 px-3.5 py-2 text-right backdrop-blur-md">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA]">
                  BUDGET ESTIMÉ
                </p>
                <p className="text-base font-black italic tabular-nums tracking-tight text-[#F4F4F5] sm:text-xl">
                  {formatEuro(activeShowcase.cumulativeBudget)}
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#27272A] bg-[#121215]/80 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] backdrop-blur-md transition-colors hover:border-[#0EA5E9] hover:text-[#F4F4F5]"
              >
                Connexion
              </Link>
            </div>
          </header>

          {/* Étiquette HUD reliée par une fine ligne bleu électrique #0EA5E9 */}
          <div className="pointer-events-none fixed right-5 top-24 z-20 flex items-center gap-3 sm:right-10 sm:top-28">
            <div className="hidden h-[1px] w-14 bg-[#0EA5E9] shadow-[0_0_10px_#0EA5E9] sm:block" />
            <div className="h-2 w-2 rounded-full bg-[#0EA5E9] shadow-[0_0_12px_#0EA5E9]" />
            <div className="rounded-xl border border-[#0EA5E9]/45 bg-[#121215]/90 px-4 py-2.5 shadow-[0_0_25px_rgba(14,165,233,0.18)] backdrop-blur-md">
              <p className="text-xs font-black italic uppercase tracking-wide text-[#F4F4F5] sm:text-sm">
                {activeShowcase.hudTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                {activeShowcase.hudSub}
              </p>
            </div>
          </div>

          <section className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col justify-between gap-5 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-transparent px-5 pb-6 pt-16 sm:flex-row sm:items-end sm:px-10 sm:pb-10">
            <div className="pointer-events-auto max-w-xl">
              <h1 className="text-3xl font-black italic leading-[1.05] tracking-tight uppercase text-[#F4F4F5] sm:text-5xl">
                PRÉPARE TA CAISSE EN 3D.
              </h1>
              <p className="mt-2.5 text-sm text-[#A1A1AA] sm:text-base">
                Peinture, jantes, aéro carbone et éclairage en temps réel. Chiffrage instantané.
              </p>
              <button
                type="button"
                onClick={handleEnterGarage}
                className="mt-5 inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#0EA5E9] px-6 py-3.5 text-xs font-black italic uppercase tracking-wider text-[#09090B] shadow-[0_0_24px_rgba(14,165,233,0.3)] transition-transform duration-150 active:scale-[0.97] hover:bg-[#38BDF8] sm:text-sm"
              >
                ENTRER DANS LE GARAGE
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Étapes de démonstration 3D"
              className="pointer-events-auto grid grid-cols-2 gap-1.5 rounded-xl border border-[#27272A] bg-[#121215]/90 p-1.5 backdrop-blur-md sm:grid-cols-4"
            >
              {SHOWCASE_STEPS.map((item) => {
                const active = item.step === showcaseStep;
                return (
                  <button
                    key={item.step}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setShowcaseStep(item.step)}
                    className={`min-h-[38px] rounded-lg px-3 py-1.5 text-[11px] font-bold italic uppercase tracking-wide transition-colors duration-200 active:scale-[0.97] ${
                      active
                        ? "bg-[#0EA5E9] text-[#09090B] shadow-[0_0_15px_rgba(14,165,233,0.25)]"
                        : "text-[#A1A1AA] hover:text-[#F4F4F5]"
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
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