"use client";

import { useEffect, useState } from "react";
import { BookmarkCheck, ExternalLink, Lock, ShieldCheck, X } from "lucide-react";
import {
  BuildSelection,
  CAMERA_PRESETS,
  CarModelConfig,
  formatEuro,
  getSelectedParts,
} from "@/data/catalog";

interface PaywallModalProps {
  open: boolean;
  isPro: boolean;
  car: CarModelConfig;
  selection: BuildSelection;
  totalBudget: number;
  onRequestClose: () => void;
  onCheckout: (plan: "yearly" | "monthly") => Promise<void>;
  onSaveBuild: () => Promise<void>;
  buildSaved: boolean;
}

export function PaywallModal({
  open,
  isPro,
  car,
  selection,
  totalBudget,
  onRequestClose,
  onCheckout,
  onSaveBuild,
  buildSaved,
}: PaywallModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onRequestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onRequestClose]);

  if (!open) return null;

  const parts = getSelectedParts(selection).filter((p) => p.price > 0);

  async function handleUnlock() {
    setLoading(true);
    await onCheckout(selectedPlan);
    setLoading(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="relative w-full max-w-lg rounded-t-2xl border border-[#27272A] bg-[#121215] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <button
          type="button"
          aria-label="Fermer la fenêtre"
          onClick={onRequestClose}
          className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A1A1AA] transition-colors hover:bg-[#09090B] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="pr-12">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            <span>{car.name}</span>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1 text-[#0EA5E9]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Compatibilité vérifiée
            </span>
          </div>
          <h2
            id="paywall-title"
            className="mt-1 text-2xl font-black italic uppercase tracking-tight text-[#F4F4F5]"
          >
            Budget estimé : {formatEuro(totalBudget)}
          </h2>
          {!isPro && (
            <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
              Évite les erreurs de compatibilité et gagne du temps : débloque les références exactes, liens d&apos;achat et la sauvegarde.
            </p>
          )}
        </div>

        <div className="relative mt-4 rounded-xl border border-[#27272A] bg-[#09090B] p-3.5">
          <div
            aria-hidden={!isPro}
            className={isPro ? "space-y-3" : "select-none space-y-3 blur-sm"}
          >
            {parts.map((part) => (
              <div
                key={part.id}
                className="flex items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <p className="font-bold text-[#F4F4F5]">
                    {CAMERA_PRESETS[part.zone].label} —{" "}
                    {isPro
                      ? `${part.proDetails.brand} ${part.proDetails.exactName}`
                      : `${part.style} (${part.material})`}
                  </p>
                  <p className="text-[#A1A1AA]">
                    {isPro
                      ? `Réf : ${part.proDetails.ref} • ${part.size}`
                      : `${part.finish} • ${part.size}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black italic tabular-nums text-[#F4F4F5]">
                    {isPro ? formatEuro(part.price) : "••• €"}
                  </span>
                  {isPro && (
                    <a
                      href={part.proDetails.buyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-bold uppercase text-[#09090B] hover:bg-[#38BDF8]"
                    >
                      Acheter <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!isPro && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-[#09090B]/65 p-4 text-center">
              <Lock className="h-6 w-6 text-[#0EA5E9]" aria-hidden="true" />
              <p className="text-sm font-bold text-[#F4F4F5]">
                Marques, références compatibles et liens d&apos;achat verrouillés
              </p>
            </div>
          )}
        </div>

        {isPro ? (
          <button
            type="button"
            onClick={onSaveBuild}
            disabled={buildSaved}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] py-3 text-xs font-bold uppercase tracking-wider text-[#F4F4F5] transition-colors hover:border-[#0EA5E9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] disabled:opacity-70"
          >
            <BookmarkCheck className="h-4 w-4 text-[#0EA5E9]" aria-hidden="true" />
            {buildSaved ? "Prépa sauvegardée dans ton compte" : "Sauvegarder cette prépa"}
          </button>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={selectedPlan === "yearly"}
                onClick={() => setSelectedPlan("yearly")}
                className={`relative min-h-[76px] rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                  selectedPlan === "yearly"
                    ? "border-[#0EA5E9] bg-[#09090B] shadow-[0_0_20px_rgba(14,165,233,0.2)]"
                    : "border-[#27272A] bg-[#09090B]/50 hover:border-[#A1A1AA]/50"
                }`}
              >
                <span className="absolute -top-2.5 right-3 rounded bg-[#0EA5E9] px-2 py-0.5 text-[10px] font-black italic uppercase text-[#09090B]">
                  Recommandé
                </span>
                <p className="text-lg font-black italic text-[#F4F4F5]">59 € / an</p>
                <p className="text-xs text-[#A1A1AA]">Soit ~4,90 € / mois</p>
              </button>

              <button
                type="button"
                aria-pressed={selectedPlan === "monthly"}
                onClick={() => setSelectedPlan("monthly")}
                className={`min-h-[76px] rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                  selectedPlan === "monthly"
                    ? "border-[#0EA5E9] bg-[#09090B] shadow-[0_0_20px_rgba(14,165,233,0.2)]"
                    : "border-[#27272A] bg-[#09090B]/50 hover:border-[#A1A1AA]/50"
                }`}
              >
                <p className="text-lg font-black italic text-[#F4F4F5]">12,90 € / mois</p>
                <p className="text-xs text-[#A1A1AA]">Sans engagement</p>
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleUnlock}
              className="min-h-[48px] w-full rounded-xl bg-[#0EA5E9] py-3.5 text-sm font-black italic uppercase tracking-wider text-[#09090B] shadow-[0_0_24px_rgba(14,165,233,0.28)] transition-colors hover:bg-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5] disabled:opacity-50"
            >
              {loading ? "Redirection..." : "Débloquer ma prépa et les liens"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}