"use client";

import { Lock, ShoppingBag } from "lucide-react";
import {
  BuildSelection,
  CAMERA_PRESETS,
  CATALOG,
  CameraZone,
} from "@/data/catalog";

interface PartsDockProps {
  activeZone: CameraZone;
  onSelectZone: (zone: CameraZone) => void;
  selection: BuildSelection;
  onSelectPart: (zone: CameraZone, partId: string) => void;
  onOpenPaywall: () => void;
  isPro: boolean;
}

const ZONES: CameraZone[] = ["paint", "wheels", "diffuser", "exhaust"];

export function PartsDock({
  activeZone,
  onSelectZone,
  selection,
  onSelectPart,
  onOpenPaywall,
  isPro,
}: PartsDockProps) {
  const options = CATALOG[activeZone];

  return (
    <aside className="fixed inset-x-0 bottom-0 z-20 flex flex-col gap-3 border-t border-[#27272A] bg-[#18181B]/95 p-3 backdrop-blur sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[420px] sm:rounded-2xl sm:border sm:p-4">
      <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#09090B] p-1">
        {ZONES.map((zone) => {
          const active = zone === activeZone;
          return (
            <button
              key={zone}
              type="button"
              onClick={() => onSelectZone(zone)}
              className={`rounded-md px-2 py-2 text-xs font-medium transition-colors ${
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

      <div className="flex gap-2 overflow-x-auto pb-1">
        {options.map((part) => {
          const selected = selection[activeZone] === part.id;
          return (
            <button
              key={part.id}
              type="button"
              onClick={() => onSelectPart(activeZone, part.id)}
              className={`flex min-w-[132px] flex-col items-start gap-1.5 rounded-lg border p-2.5 text-left transition-colors ${
                selected
                  ? "border-[#EF4444] bg-[#09090B]"
                  : "border-[#27272A] bg-[#09090B]/60 hover:border-[#A1A1AA]/40"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className="h-4 w-4 rounded-full border border-[#27272A]"
                  style={{ backgroundColor: part.colorHex ?? "#27272A" }}
                />
                {selected && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                )}
              </div>
              <span className="text-xs font-medium text-[#FAFAFA] line-clamp-2">
                {part.label}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onOpenPaywall}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EF4444] py-3 text-sm font-semibold text-[#FAFAFA] transition-colors hover:bg-[#DC2626]"
      >
        {isPro ? <ShoppingBag className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        Voir les pièces et où les acheter
      </button>
    </aside>
  );
}
