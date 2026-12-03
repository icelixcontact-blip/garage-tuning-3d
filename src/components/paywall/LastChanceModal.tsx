"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";

interface LastChanceModalProps {
  open: boolean;
  onDismissCompletely: () => void;
  onAcceptPromo: () => Promise<void>;
}

export function LastChanceModal({
  open,
  onDismissCompletely,
  onAcceptPromo,
}: LastChanceModalProps) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleAccept() {
    setLoading(true);
    await onAcceptPromo();
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#18181B] p-6">
        <div className="flex items-center gap-2 text-[#EF4444]">
          <AlertTriangle className="h-5 w-5" />
          <span className="text-xs font-black italic uppercase tracking-wider">
            Dernière chance
          </span>
        </div>

        <h3 className="mt-3 text-xl font-black italic uppercase tracking-tight text-[#FAFAFA]">
          Ta prépa et tes pièces sélectionnées vont être supprimées
        </h3>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Profite de <strong className="text-[#FAFAFA]">-30 % sur le 1er mois</strong>{" "}
          (soit <strong className="text-[#FAFAFA]">9,03 €</strong> au lieu de 12,90 €) pour
          débloquer tes références compatibles, les liens d&apos;achat et sauvegarder ta prépa.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={handleAccept}
            className="w-full rounded-xl bg-[#EF4444] py-3.5 text-sm font-black italic uppercase tracking-wider text-[#FAFAFA] hover:bg-[#DC2626] disabled:opacity-50"
          >
            {loading ? "Redirection..." : "Débloquer ma prépa et les liens (-30 %)"}
          </button>
          <button
            type="button"
            onClick={onDismissCompletely}
            className="w-full py-2 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
          >
            Fermer et perdre ma prépa
          </button>
        </div>
      </div>
    </div>
  );
}