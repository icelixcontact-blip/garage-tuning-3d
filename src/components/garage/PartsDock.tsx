"use client";

import { Lock, ShoppingBag } from "lucide-react";
import {
  BuildSelection,
  CAMERA_PRESETS,
  CATALOG,
  CameraZone,
  CarModelConfig,
} from "@/data/catalog";

interface PartsDockProps {
  selectedCar: CarModelConfig;
  activeZone: CameraZone;
  onSelectZone: (zone: CameraZone) => void;
  selection: BuildSelection;
  onSelectPart: (zone: CameraZone, partId: string) => void;
  onOpenPaywall: () => void;
  isPro: boolean;
}

const ZONES: CameraZone[] = ["paint", "wheels", "diffuser", "exhaust"];

export function PartsDock({
  selectedCar,
  activeZone,
  onSelectZone,
  selection,
  onSelectPart,
  onOpenPaywall,
  isPro,
}: PartsDockProps) {
  const options = CATALOG[activeZone].filter((opt) =>
    opt.compatibleModels.includes(selectedCar.slug)
  );

  return (
    <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:bottom-5 sm:p-0">
      <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border border-[#27272A] bg-[#18181B]/95 p-3 shadow-2xl backdrop-blur sm:p-3.5">
        <div
          role="tablist"
          aria-label="Catégories de pièces"
          className="grid grid-cols-4 gap-2 rounded-xl bg-[#09090B] p-1.5"
        >
          {ZONES.map((zone) => {
            const active = zone === activeZone;
            return (
              <button
                key={zone}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => onSelectZone(zone)}
                className={`min-h-[44px] rounded-lg px-2 py-2 text-[11px] font-bold italic uppercase tracking-wide transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] sm:text-xs ${
                  active
                    ? "bg-[#EF4444] text-[#FAFAFA]"
                    : "text-[#D4D4D8] hover:bg-[#18181B] hover:text-[#FAFAFA]"
                }`}
              >
                {CAMERA_PRESETS[zone].label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {options.map((part) => {
            const selected = selection[activeZone] === part.id;
            return (
              <button
                key={part.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectPart(activeZone, part.id)}
                className={`flex min-h-[72px] min-w-[152px] shrink-0 flex-col items-start justify-between gap-1.5 rounded-xl border p-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] ${
                  selected
                    ? "border-[#EF4444] bg-[#09090B]"
                    : "border-[#27272A] bg-[#09090B]/70 hover:border-[#A1A1AA]/60"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#27272A]"
                      style={{ backgroundColor: part.colorHex }}
                    />
                    <span className="text-xs font-bold uppercase tracking-tight text-[#FAFAFA]">
                      {part.style}
                    </span>
                  </div>
                  {selected && (
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#EF4444]" />
                  )}
                </div>
                <p className="text-xs text-[#D4D4D8]">
                  {part.material} • {part.finish}
                </p>
                <span className="rounded bg-[#18181B] px-2 py-0.5 text-[11px] font-semibold text-[#A1A1AA]">
                  {part.size}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenPaywall}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#EF4444] px-4 py-3 text-xs font-black italic uppercase tracking-wider text-[#FAFAFA] transition-all duration-200 hover:bg-[#DC2626] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA] sm:text-sm"
        >
          {isPro ? (
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" aria-hidden="true" />
          )}
          Voir les pièces et où les acheter
        </button>
      </div>
    </aside>
  );
}