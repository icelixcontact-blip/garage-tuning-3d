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
    <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-2 sm:bottom-5 sm:p-0">
      <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border border-[#27272A] bg-[#18181B]/95 p-3 backdrop-blur sm:p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-4 gap-1 rounded-lg bg-[#09090B] p-1">
            {ZONES.map((zone) => {
              const active = zone === activeZone;
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() => onSelectZone(zone)}
                  className={`rounded-md px-2 py-1.5 text-[11px] font-bold italic uppercase tracking-wide transition-colors sm:text-xs ${
                    active
                      ? "bg-[#EF4444] text-[#FAFAFA]"
                      : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  {CAMERA_PRESETS[zone].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {options.map((part) => {
            const selected = selection[activeZone] === part.id;
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => onSelectPart(activeZone, part.id)}
                className={`flex min-w-[148px] shrink-0 flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                  selected
                    ? "border-[#EF4444] bg-[#09090B]"
                    : "border-[#27272A] bg-[#09090B]/60 hover:border-[#A1A1AA]/40"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-[#27272A]"
                      style={{ backgroundColor: part.colorHex }}
                    />
                    <span className="text-xs font-bold uppercase tracking-tight text-[#FAFAFA]">
                      {part.style}
                    </span>
                  </div>
                  {selected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                  )}
                </div>
                <p className="text-[11px] text-[#A1A1AA]">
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
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EF4444] py-3 text-xs font-bold italic uppercase tracking-wider text-[#FAFAFA] transition-colors hover:bg-[#DC2626] sm:text-sm"
        >
          {isPro ? <ShoppingBag className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          Voir les pièces et où les acheter
        </button>
      </div>
    </aside>
  );
}