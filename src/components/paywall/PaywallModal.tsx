"use client";

import { useState } from "react";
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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
            <span>{car.name}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-[#22C55E]">
              <ShieldCheck className="h-3.5 w-3.5" /> Compatibilité vérifiée
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-black italic uppercase tracking-tight text-[#FAFAFA]">
            Budget estimé : {formatEuro(totalBudget)}
          </h2>
          {!isPro && (
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Évite les erreurs de compatibilité et gagne du temps : débloque les références exactes, liens d&apos;achat et la sauvegarde.
            </p>
          )}
        </div>

        <div className="relative mt-4 rounded-xl border border-[#27272A] bg-[#09090B] p-3.5">
          <div className={isPro ? "space-y-2.5" : "select-none space-y-2.5 blur-sm"}>
            {parts.map((part) => (
              <div
                key={part.id}
                className="flex items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <p className="font-bold text-[#FAFAFA]">
                    {CAMERA_PRESETS[part.zone].label} —{" "}
                    {isPro ? `${part.proDetails.brand} ${part.proDetails.exactName}` : `${part.style} (${part.material})`}
                  </p>
                  <p className="text-[#A1A1AA]">
                    {isPro
                      ? `Réf : ${part.proDetails.ref} • ${part.size}`
                      : `${part.finish} • ${part.size}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black italic tabular-nums text-[#FAFAFA]">
                    {isPro ? formatEuro(part.price) : "••• €"}
                  </span>
                  {isPro && (
                    <a
                      href={part.proDetails.buyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-[#EF4444] px-2.5 py-1 text-xs font-bold uppercase text-[#FAFAFA]"
                    >
                      Acheter <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!isPro && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-[#09090B]/60 p-4 text-center">
              <Lock className="h-6 w-6 text-[#EF4444]" />
              <p className="text-sm font-bold text-[#FAFAFA]">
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
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] py-3 text-xs font-bold uppercase tracking-wider text-[#FAFAFA] hover:border-[#22C55E] disabled:opacity-70"
          >
            <BookmarkCheck className="h-4 w-4 text-[#22C55E]" />
            {buildSaved ? "Prépa sauvegardée dans ton compte" : "Sauvegarder cette prépa"}
          </button>
        ) : (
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
                <span className="absolute -top-2.5 right-3 rounded bg-[#EF4444] px-2 py-0.5 text-[10px] font-black italic uppercase text-[#FAFAFA]">
                  Recommandé
                </span>
                <p className="text-lg font-black italic text-[#FAFAFA]">59 € / an</p>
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
                <p className="text-lg font-black italic text-[#FAFAFA]">12,90 € / mois</p>
                <p className="text-xs text-[#A1A1AA]">Sans engagement</p>
              </button>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleUnlock}
              className="w-full rounded-xl bg-[#EF4444] py-3.5 text-sm font-black italic uppercase tracking-wider text-[#FAFAFA] hover:bg-[#DC2626] disabled:opacity-50"
            >
              {loading ? "Redirection..." : "Débloquer ma prépa et les liens"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}