"use client";

import { useState } from "react";
import { ExternalLink, Lock, X } from "lucide-react";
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
}

export function PaywallModal({
  open,
  isPro,
  car,
  selection,
  totalBudget,
  onRequestClose,
  onCheckout,
}: PaywallModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<"yearly" | "monthly">("yearly");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const parts = getSelectedParts(selection).filter((p) => p.price > 0);

  async function handleUnlock() {
    setLoading(true);
    await onCheckout(selectedPlan);
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="relative w-full max-w-lg rounded-t-2xl border border-[#27272A] bg-[#18181B] p-5 sm:rounded-2xl sm:p-6">
        <button
          type="button"
          aria-label="Fermer"
          onClick={onRequestClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#09090B] hover:text-[#FAFAFA]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-8">
          <p className="text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
            {car.name}
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#FAFAFA]">
            Budget estimé : {formatEuro(totalBudget)}
          </h2>
        </div>

        <div className="relative mt-4 rounded-xl border border-[#27272A] bg-[#09090B] p-3">
          <div className={isPro ? "space-y-2.5" : "select-none space-y-2.5 blur-sm"}>
            {parts.map((part) => (
              <div
                key={part.id}
                className="flex items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <p className="font-medium text-[#FAFAFA]">
                    {CAMERA_PRESETS[part.zone].label} — {isPro ? part.brand : "Marque vérifiée"}
                  </p>
                  <p className="text-[#A1A1AA]">
                    {part.label} {isPro && part.ref ? `(${part.ref})` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums text-[#FAFAFA]">
                    {formatEuro(part.price)}
                  </span>
                  {isPro && part.buyUrl && (
                    <a
                      href={part.buyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-[#EF4444] px-2.5 py-1 text-xs font-semibold text-[#FAFAFA]"
                    >
                      Acheter <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!isPro && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-[#09090B]/55 p-4 text-center">
              <Lock className="h-6 w-6 text-[#EF4444]" />
              <p className="text-sm font-semibold text-[#FAFAFA]">
                Marques, références exactes et liens d&apos;achat verrouillés
              </p>
            </div>
          )}
        </div>

        {!isPro && (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedPlan("yearly")}
                className={`relative rounded-xl border p-3.5 text-left transition-colors ${
                  selectedPlan === "yearly"
                    ? "border-[#EF4444] bg-[#09090B]"
                    : "border-[#27272A] bg-[#09090B]/50"
                }`}
              >
                <span className="absolute -top-2.5 right-3 rounded bg-[#EF4444] px-2 py-0.5 text-[10px] font-bold uppercase text-[#FAFAFA]">
                  Recommandé
                </span>
                <p className="text-lg font-bold text-[#FAFAFA]">59 € / an</p>
                <p className="text-xs text-[#A1A1AA]">Soit ~4,90 € / mois</p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan("monthly")}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  selectedPlan === "monthly"
                    ? "border-[#EF4444] bg-[#09090B]"
                    : "border-[#27272A] bg-[#09090B]/50"
                }`}
              >
                <p className="text-lg font-bold text-[#FAFAFA]">12,90 € / mois</p>
                <p className="text-xs text-[#A1A1AA]">Sans engagement</p>
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleUnlock}
              className="w-full rounded-xl bg-[#EF4444] py-3.5 text-sm font-semibold text-[#FAFAFA] hover:bg-[#DC2626] disabled:opacity-50"
            >
              {loading ? "Redirection..." : "Débloquer ma prépa et les liens"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
