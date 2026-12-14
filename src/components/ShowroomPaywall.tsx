"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Lock, X } from "lucide-react";
import { slugifyAgencyName } from "@/lib/supabase";

export type PaywallPlanKey =
  | "starter_monthly"
  | "starter_yearly"
  | "max_monthly"
  | "max_yearly";

const CLIENT_PRICE_IDS: Record<PaywallPlanKey, string> = {
  starter_monthly:
    process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_MONTHLY || "",
  starter_yearly:
    process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_YEARLY || "",
  max_monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_MAX_MONTHLY || "",
  max_yearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_MAX_YEARLY || "",
};

const STARTER_FEATURES = [
  "Showroom 3D interactif",
  "Jusqu'à 5 véhicules",
  "Réservations WhatsApp",
  "Vous gérez seul",
];

const MAX_FEATURES = [
  "Véhicules illimités",
  "100% clé en main",
  "Logo & branding sur mesure",
  "Support prioritaire WhatsApp",
];

interface ShowroomPaywallProps {
  open: boolean;
  onClose: () => void;
  agencyName?: string;
  whatsappPhone?: string;
  userId?: string;
  email?: string;
}

export function ShowroomPaywall({
  open,
  onClose,
  agencyName = "",
  whatsappPhone = "",
  userId = "",
  email = "",
}: ShowroomPaywallProps) {
  const [selectedColumn, setSelectedColumn] = useState<
    "starter_monthly" | "annual" | "max_monthly"
  >("annual");
  const [annualTab, setAnnualTab] = useState<"max_yearly" | "starter_yearly">(
    "max_yearly"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const EXIT_FLAG = "fleetstudio_exit_offer_seen";

  // Exit-intent (desktop) : souris qui quitte par le haut, une fois par session
  useEffect(() => {
    if (!open || confirmClose) return;
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    const onMouseOut = (e: MouseEvent) => {
      if (e.relatedTarget || e.clientY > 0) return;
      try {
        if (sessionStorage.getItem(EXIT_FLAG)) return;
        sessionStorage.setItem(EXIT_FLAG, "1");
      } catch {
        /* sessionStorage indisponible */
      }
      setConfirmClose(true);
    };
    document.addEventListener("mouseout", onMouseOut);
    return () => document.removeEventListener("mouseout", onMouseOut);
  }, [open, confirmClose]);

  if (!open) return null;

  const displayAgencyName = agencyName.trim() || "votre agence";
  const slugPreview = slugifyAgencyName(displayAgencyName);

  const activePlan: PaywallPlanKey =
    selectedColumn === "annual" ? annualTab : selectedColumn;

  const exitPlan =
    annualTab === "max_yearly"
      ? {
          label: "MAX · Annuel",
          oldPrice: "948 €",
          newPrice: "805,80 €",
          features: MAX_FEATURES,
        }
      : {
          label: "STARTER · Annuel",
          oldPrice: "396 €",
          newPrice: "336,60 €",
          features: STARTER_FEATURES,
        };

  const handleCheckout = async (applyExitDiscount = false) => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const checkoutPlan: PaywallPlanKey = applyExitDiscount
        ? annualTab
        : activePlan;
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: checkoutPlan,
          priceId: CLIENT_PRICE_IDS[checkoutPlan] || undefined,
          agencyName: displayAgencyName,
          whatsappPhone,
          userId,
          email,
          uiMode: "hosted",
          ...(applyExitDiscount ? { applyExitDiscount: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data?.error || "Impossible d'initialiser le paiement Stripe."
        );
        return;
      }
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setError("Lien de paiement Stripe indisponible.");
    } catch {
      setError("Erreur réseau lors de l'initialisation Stripe.");
    } finally {
      setLoading(false);
    }
  };

  const handleCloseAttempt = () => {
    if (!confirmClose) {
      setConfirmClose(true);
      return;
    }
    setConfirmClose(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Le showroom 3D de ${displayAgencyName} est prêt`}
      className="pointer-events-auto fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto overscroll-contain bg-[#050507]/65 p-3 backdrop-blur-[5px] sm:items-center sm:p-5"
    >
      {confirmClose ? (
        /* Pop-up de dernière chance -15 % */
        <div className="relative my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-400/25 bg-[#0B0B0E] px-4 pb-6 pt-8 text-center text-[#F5F5F5] shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:px-10 sm:pb-8 sm:pt-11">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent shadow-[0_0_18px_rgba(251,191,36,0.5)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 64% 40% at 50% 0%, rgba(251,191,36,0.12) 0%, rgba(16,185,129,0.05) 48%, transparent 76%)",
            }}
          />
          <div className="relative">
            <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300">
              OFFRE UNIQUE · DERNIÈRE CHANCE
            </span>
            <h2 className="mt-4 text-[22px] font-medium leading-tight tracking-[-0.02em] text-white sm:text-[34px]">
              {displayAgencyName}, profitez de{" "}
              <span className="font-semibold text-amber-300">-15 %</span> avant
              de partir
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-[14px] leading-relaxed text-[#A3A3A3]">
              Vos véhicules, couleurs, tarifs kilométriques et disponibilités
              sont prêts à être publiés.
            </p>

            <div className="mt-7 rounded-xl border border-emerald-400/35 bg-[#101215] p-5 text-left shadow-[0_0_28px_rgba(16,185,129,0.12),inset_0_1px_0_rgba(251,191,36,0.2)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A3A3A3]">
                  {exitPlan.label}
                </p>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-400/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-300">
                  -15 % appliqués automatiquement
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[18px] tabular-nums text-[#71717A] line-through">
                  {exitPlan.oldPrice}
                </span>
                <span className="text-[32px] font-semibold tabular-nums leading-none text-white sm:text-[38px]">
                  {exitPlan.newPrice}
                </span>
                <span className="text-[13px] text-[#A3A3A3]">/an</span>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-2 border-t border-white/10 pt-4 text-[12.5px] text-[#E4E4E7] sm:grid-cols-2">
                {exitPlan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => handleCheckout(true)}
              className="mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-emerald-400 px-7 text-[14px] font-semibold tracking-[0.02em] text-[#04140D] shadow-[0_0_24px_rgba(52,211,153,0.28)] transition-[transform,background-color,box-shadow] duration-150 hover:bg-emerald-300 hover:shadow-[0_0_38px_rgba(52,211,153,0.52)] active:scale-[0.98] disabled:opacity-50"
            >
              <span>
                {loading
                  ? "Redirection vers Stripe..."
                  : `Débloquer le showroom de ${displayAgencyName} (-15 %)`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmClose(false);
                onClose();
              }}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center px-3 text-[12.5px] text-[#71717A] underline-offset-4 transition-colors hover:text-[#A3A3A3] hover:underline"
            >
              Non merci, fermer et perdre ma configuration
            </button>
          </div>
        </div>
      ) : (
        <div className="relative my-auto w-full max-w-4xl rounded-2xl border border-[#262626] bg-[#0B0B0E]/95 p-4 text-[#F5F5F5] shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:p-6">
          {/* Bouton fermer × */}
          <button
            type="button"
            onClick={handleCloseAttempt}
            aria-label="Fermer"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#262626] bg-[#141418] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF] sm:right-3.5 sm:top-3.5 sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" />
          </button>

          {/* En-tête personnalisé + lien public verrouillé/flouté */}
          <div className="pr-10 text-center sm:pr-8">
            <div className="mb-2.5 inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-full border border-[#262630] bg-[#121218] px-3 py-1 text-[11px] text-[#A3A3A3]">
              <Lock className="h-3 w-3 shrink-0 text-white/75" />
              <span>Lien public verrouillé :</span>
              <span className="max-w-[190px] truncate select-none font-mono text-white/80 blur-[3px] sm:max-w-none">
                getfleetstudio.com/showroom/{slugPreview}
              </span>
            </div>

            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#FFFFFF] sm:text-[26px]">
              Le showroom 3D de {displayAgencyName} est prêt
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-[13px] leading-relaxed text-[#A3A3A3]">
              Débloquez la publication pour partager le configurateur 3D de{" "}
              {displayAgencyName} dans votre bio Instagram et sur WhatsApp.
            </p>
          </div>

          {/* 3 colonnes — mobile : carte Annuel Recommandé en 1er */}
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3 md:items-stretch">
            {/* GAUCHE — STARTER · Mensuel (mobile 2e) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedColumn("starter_monthly")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedColumn("starter_monthly");
                }
              }}
              className={`order-2 flex cursor-pointer flex-col rounded-xl border p-4 transition-all md:order-1 ${
                selectedColumn === "starter_monthly"
                  ? "border-white/75 bg-[#15151A] shadow-[0_0_24px_rgba(255,255,255,0.12)]"
                  : "border-[#262626] bg-[#111115]/90 hover:border-[#3D3D45]"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A3A3A3]">
                STARTER · Mensuel
              </p>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-[28px] font-semibold tabular-nums leading-none text-white">
                  39 €
                </span>
                <span className="text-[12px] text-[#A3A3A3]">/mois</span>
              </div>
              <p className="mt-1 text-[11.5px] text-[#8A8A94]">
                Sans engagement
              </p>

              <ul className="mt-3.5 flex flex-1 flex-col gap-2 border-t border-[#222228] pt-3.5 text-[12.5px] text-[#D4D4D8]">
                {STARTER_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/75" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* CENTRE — OFFRE RECOMMANDÉE (défaut, bordure lumineuse, mobile 1er) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedColumn("annual")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedColumn("annual");
                }
              }}
              className={`order-1 relative flex cursor-pointer flex-col rounded-xl border p-4 transition-all md:order-2 ${
                selectedColumn === "annual"
                  ? "border-white/95 bg-[#16161C] ring-1 ring-white/50 shadow-[0_0_36px_rgba(255,255,255,0.2)]"
                  : "border-white/35 bg-[#121217] hover:border-white/60"
              }`}
            >
              <div className="mb-2.5 flex justify-center">
                <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#050507]">
                  ★ RECOMMANDÉ · ANNUEL
                </span>
              </div>

              {/* 2 onglets internes : Max -20% (défaut) / Starter -15% */}
              <div
                className="grid grid-cols-2 gap-1 rounded-lg border border-[#2A2A32] bg-[#0B0B0E] p-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAnnualTab("max_yearly");
                    setSelectedColumn("annual");
                  }}
                  className={`min-h-[44px] rounded-md py-1.5 text-[12px] font-semibold transition-colors sm:min-h-0 sm:py-1 sm:text-[11.5px] ${
                    annualTab === "max_yearly"
                      ? "bg-[#FFFFFF] text-[#050507]"
                      : "text-[#A3A3A3] hover:text-white"
                  }`}
                >
                  Max -20%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnnualTab("starter_yearly");
                    setSelectedColumn("annual");
                  }}
                  className={`min-h-[44px] rounded-md py-1.5 text-[12px] font-semibold transition-colors sm:min-h-0 sm:py-1 sm:text-[11.5px] ${
                    annualTab === "starter_yearly"
                      ? "bg-[#FFFFFF] text-[#050507]"
                      : "text-[#A3A3A3] hover:text-white"
                  }`}
                >
                  Starter -15%
                </button>
              </div>

              {annualTab === "max_yearly" ? (
                <>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-[28px] font-semibold tabular-nums leading-none text-white">
                      948 €
                    </span>
                    <span className="text-[12px] text-[#A3A3A3]">/an</span>
                  </div>
                  <p className="mt-1 text-[11.5px] font-medium text-[#E5E5E5]">
                    Soit 79 €/mois ·{" "}
                    <span className="text-emerald-400">Économisez 240 €</span>
                  </p>
                  <ul className="mt-3.5 flex flex-1 flex-col gap-2 border-t border-[#26262E] pt-3.5 text-[12.5px] text-[#F5F5F5]">
                    {MAX_FEATURES.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-[28px] font-semibold tabular-nums leading-none text-white">
                      396 €
                    </span>
                    <span className="text-[12px] text-[#A3A3A3]">/an</span>
                  </div>
                  <p className="mt-1 text-[11.5px] font-medium text-[#E5E5E5]">
                    Soit 33 €/mois ·{" "}
                    <span className="text-emerald-400">Économisez 72 €</span>
                  </p>
                  <ul className="mt-3.5 flex flex-1 flex-col gap-2 border-t border-[#26262E] pt-3.5 text-[12.5px] text-[#F5F5F5]">
                    {STARTER_FEATURES.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            {/* DROITE — MAX · Mensuel (mobile 3e) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setSelectedColumn("max_monthly")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedColumn("max_monthly");
                }
              }}
              className={`order-3 flex cursor-pointer flex-col rounded-xl border p-4 transition-all md:order-3 ${
                selectedColumn === "max_monthly"
                  ? "border-white/75 bg-[#15151A] shadow-[0_0_24px_rgba(255,255,255,0.12)]"
                  : "border-[#262626] bg-[#111115]/90 hover:border-[#3D3D45]"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A3A3A3]">
                MAX · Mensuel
              </p>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-[28px] font-semibold tabular-nums leading-none text-white">
                  99 €
                </span>
                <span className="text-[12px] text-[#A3A3A3]">/mois</span>
              </div>
              <p className="mt-1 text-[11.5px] text-[#8A8A94]">
                Sans engagement
              </p>

              <ul className="mt-3.5 flex flex-1 flex-col gap-2 border-t border-[#222228] pt-3.5 text-[12.5px] text-[#D4D4D8]">
                {MAX_FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/75" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Erreur éventuelle */}
          {error && (
            <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-[12px] text-red-300">
              {error}
            </p>
          )}

          {/* 1 seul bouton principal */}
          <div className="mt-5 flex flex-col items-center">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleCheckout()}
              className="inline-flex min-h-[48px] w-full max-w-md items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-5 py-3 text-center text-[13px] font-semibold tracking-[0.03em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-50 sm:h-11 sm:min-h-0 sm:px-7 sm:py-0 sm:tracking-[0.04em]"
            >
              <span>
                {loading
                  ? "Redirection vers Stripe..."
                  : `Débloquer le showroom de ${displayAgencyName}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
