"use client";

import Link from "next/link";
import { formatEuro } from "@/data/catalog";

interface LandingHeaderProps {
  budget: number;
}

export function LandingHeader({ budget }: LandingHeaderProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30">
      <div className="flex h-14 items-center justify-between gap-4 px-5 sm:h-16 sm:px-8">
        <Link
          href="/"
          className="pointer-events-auto shrink-0 text-[10px] font-semibold uppercase tracking-[0.34em] text-[#FAFAFA] transition-opacity hover:opacity-70 sm:text-[11px]"
        >
          Atelier 3D
        </Link>

        <div className="pointer-events-auto flex shrink-0 items-center gap-4 sm:gap-8">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap sm:gap-2">
            <span className="text-[8px] font-medium uppercase tracking-[0.24em] text-[#71717A] sm:text-[9px]">
              Budget estimé
            </span>
            <span className="text-[10px] font-semibold tabular-nums tracking-[0.1em] text-[#E4E4E7] sm:text-[11px]">
              {formatEuro(budget)}
            </span>
          </div>
          <Link
            href="/login"
            className="whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.28em] text-[#A1A1AA] transition-colors hover:text-[#FAFAFA] sm:text-[10px]"
          >
            Connexion
          </Link>
        </div>
      </div>
    </header>
  );
}
