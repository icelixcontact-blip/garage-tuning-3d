"use client";

import type { LandingPaint } from "./paints";

interface ModelBadgeProps {
  paint: LandingPaint;
}

export function ModelBadge({ paint }: ModelBadgeProps) {
  return (
    <div className="pointer-events-none fixed left-5 top-[4.5rem] z-30 sm:left-8 sm:top-20">
      <div className="rounded-2xl border border-white/10 bg-[#0C0C0F]/75 px-3 py-2 backdrop-blur-md">
        <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[#E4E4E7] sm:text-[10px]">
          BMW M4 <span className="text-[#52525B]">•</span> G82
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.16em] text-[#A1A1AA] sm:text-[10px]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: paint.hex, boxShadow: `0 0 8px ${paint.hex}88` }}
          />
          {paint.name}
        </p>
      </div>
    </div>
  );
}
