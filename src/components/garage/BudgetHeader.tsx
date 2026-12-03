"use client";

import Link from "next/link";
import { CARS, CarModelConfig, formatEuro } from "@/data/catalog";

interface BudgetHeaderProps {
  selectedCar: CarModelConfig;
  onSelectCar: (car: CarModelConfig) => void;
  totalBudget: number;
  modifiedCount: number;
  isPro: boolean;
}

export function BudgetHeader({
  selectedCar,
  onSelectCar,
  totalBudget,
  modifiedCount,
  isPro,
}: BudgetHeaderProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 p-3 sm:p-5">
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#18181B]/90 px-3 py-2 backdrop-blur">
        <Link href="/" className="text-xs font-bold uppercase tracking-wider text-[#EF4444]">
          Atelier 3D
        </Link>
        <span className="text-[#27272A]">|</span>
        <select
          aria-label="Modèle de voiture"
          value={selectedCar.slug}
          onChange={(e) => {
            const found = CARS.find((c) => c.slug === e.target.value);
            if (found) onSelectCar(found);
          }}
          className="bg-transparent text-xs font-medium text-[#FAFAFA] outline-none sm:text-sm"
        >
          {CARS.map((car) => (
            <option key={car.slug} value={car.slug} className="bg-[#18181B]">
              {car.name}
            </option>
          ))}
        </select>
      </div>

      <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#27272A] bg-[#18181B]/90 px-4 py-2 backdrop-blur">
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            Budget estimé • {modifiedCount} pièce{modifiedCount > 1 ? "s" : ""}
          </p>
          <p className="text-base font-bold tabular-nums text-[#FAFAFA] sm:text-lg">
            {formatEuro(totalBudget)}
          </p>
        </div>
        {isPro && (
          <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 text-[11px] font-semibold text-[#22C55E]">
            PRO
          </span>
        )}
      </div>
    </header>
  );
}
