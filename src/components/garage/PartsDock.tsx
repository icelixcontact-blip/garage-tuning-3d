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

  const gridCols = options.length <= 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4";

  return (
    <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:bottom-5 sm:p-0">
      <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border border-[#27272A] bg-[#121215]/95 p-3 shadow-2xl backdrop-blur-md sm:p-3.5">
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
                className={`min-h-[40px] rounded-lg px-2 py-2 text-[11px] font-bold italic uppercase tracking-wide transition-colors duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] sm:text-xs ${
                  active
                    ? "bg-[#0EA5E9] text-[#09090B] shadow-[0_0_16px_rgba(14,165,233,0.28)]"
                    : "text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#F4F4F5]"
                }`}
              >
                {CAMERA_PRESETS[zone].label}
              </button>
            );
          })}
        </div>

        <div className={`grid ${gridCols} gap-2`}>
          {options.map((part) => {
            const selected = selection[activeZone] === part.id;
            return (
              <button
                key={part.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectPart(activeZone, part.id)}
                className={`flex min-h-[68px] flex-col items-start justify-between gap-1 rounded-xl border p-2.5 text-left transition-colors duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                  selected
                    ? "border-[#0EA5E9] bg-[#09090B] shadow-[0_0_16px_rgba(14,165,233,0.18)]"
                    : "border-[#27272A] bg-[#09090B]/70 hover:border-[#A1A1AA]/50"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 shrink-0 rounded-full border border-[#27272A]"
                      style={{ backgroundColor: part.colorHex }}
                    />
                    <span className="text-[11px] font-bold uppercase tracking-tight text-[#F4F4F5]">
                      {part.style}
                    </span>
                  </div>
                  {selected && (
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0EA5E9]" />
                  )}
                </div>
                <p className="text-[11px] leading-tight text-[#A1A1AA]">
                  {part.material} • {part.finish}
                </p>
                <span className="rounded bg-[#18181B] px-1.5 py-0.5 text-[10px] font-semibold text-[#A1A1AA]">
                  {part.size}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenPaywall}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0EA5E9] px-4 py-3 text-xs font-black italic uppercase tracking-wider text-[#09090B] shadow-[0_0_22px_rgba(14,165,233,0.28)] transition-transform duration-150 hover:bg-[#38BDF8] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F4F5] sm:text-sm"
        >
          {isPro ? (
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" aria-hidden="true" />
          )}
          Débloquer ma prépa et les liens
        </button>
      </div>
    </aside>
  );
}