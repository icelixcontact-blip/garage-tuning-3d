"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-5">
      <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border border-[#27272A] bg-[#18181B]/95 px-3.5 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="text-xs font-black italic uppercase tracking-wider text-[#EF4444]"
          >
            Atelier 3D
          </Link>
          <span className="text-[#27272A]">/</span>
          <select
            aria-label="Modèle de voiture"
            value={selectedCar.slug}
            onChange={(e) => {
              const found = CARS.find((c) => c.slug === e.target.value);
              if (found) onSelectCar(found);
            }}
            className="bg-transparent text-xs font-bold uppercase tracking-wide text-[#FAFAFA] outline-none sm:text-sm"
          >
            {CARS.map((car) => (
              <option key={car.slug} value={car.slug} className="bg-[#18181B]">
                {car.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
          <CheckCircle2 className="h-3 w-3 text-[#22C55E]" />
          <span>Compatible {selectedCar.name}</span>
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#27272A] bg-[#18181B]/95 px-4 py-2.5 backdrop-blur">
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA]">
            Budget estimé •{" "}
            <span className="italic text-[#FAFAFA]">
              {modifiedCount} pièce{modifiedCount > 1 ? "s" : ""}
            </span>
          </p>
          <p className="text-xl font-black italic tabular-nums tracking-tight text-[#FAFAFA] sm:text-2xl">
            {formatEuro(totalBudget)}
          </p>
        </div>
        {isPro && (
          <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-black italic uppercase text-[#22C55E]">
            PRO
          </span>
        )}
      </div>
    </header>
  );
}