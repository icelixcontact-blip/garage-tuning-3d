"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onDismissCompletely();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onDismissCompletely]);

  if (!open) return null;

  async function handleAccept() {
    setLoading(true);
    await onAcceptPromo();
    setLoading(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="last-chance-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#27272A] bg-[#121215] p-6 shadow-2xl">
        <div className="flex items-center gap-2 text-[#0EA5E9]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-black italic uppercase tracking-wider">
            Dernière chance
          </span>
        </div>

        <h3
          id="last-chance-title"
          className="mt-3 text-xl font-black italic uppercase tracking-tight text-[#F4F4F5]"
        >
          Ta prépa et tes pièces sélectionnées vont être supprimées
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
          Profite de <strong className="text-[#F4F4F5]">-30 % sur le 1er mois</strong>{" "}
          (soit <strong className="text-[#F4F4F5]">9,03 €</strong> au lieu de 12,90 €) pour
          débloquer tes références compatibles, les liens d&apos;achat et sauvegarder ta prépa.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            autoFocus
            disabled={loading}
            onClick={handleAccept}
            className="min-h-[48px] w-full rounded-xl bg-[#0EA5E9] py-3.5 text-sm font-black italic uppercase tracking-wider text-[#09090B] shadow-[0_0_24px_rgba(14,165,233,0.28)] transition-colors hover:bg-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5] disabled:opacity-50"
          >
            {loading ? "Redirection..." : "Débloquer ma prépa et les liens (-30 %)"}
          </button>
          <button
            type="button"
            onClick={onDismissCompletely}
            className="min-h-[44px] w-full rounded-xl py-2.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:bg-[#09090B] hover:text-[#F4F4F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            Fermer et perdre ma prépa
          </button>
        </div>
      </div>
    </div>
  );
}