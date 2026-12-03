"use client";

import { LANDING_PAINTS } from "./paints";

interface PaintDockProps {
  activeIndex: number;
  onSelect: (index: number) => void;
}

export function PaintDock({ activeIndex, onSelect }: PaintDockProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 sm:bottom-7">
      <div
        role="group"
        aria-label="Teinte de la carrosserie"
        className="pointer-events-auto flex items-center gap-3 rounded-full border border-white/10 bg-[#0C0C0F]/80 px-4 py-2.5 shadow-[0_18px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:gap-3.5 sm:px-5"
      >
        {LANDING_PAINTS.map((paint, index) => {
          const active = index === activeIndex;
          const ring = paint.id === "black" ? "#A1A1AA" : paint.hex;
          return (
            <button
              key={paint.id}
              type="button"
              onClick={() => onSelect(index)}
              aria-label={paint.name}
              aria-pressed={active}
              title={paint.name}
              className={`relative h-6 w-6 rounded-full transition-transform duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAFAFA] sm:h-7 sm:w-7 ${
                active ? "scale-100" : "scale-90 hover:scale-100"
              }`}
              style={{
                backgroundColor: paint.hex,
                boxShadow: active
                  ? `0 0 0 2px #09090B, 0 0 0 4px ${ring}, 0 0 20px ${ring}66`
                  : "inset 0 0 0 1px rgba(255,255,255,0.16)",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
