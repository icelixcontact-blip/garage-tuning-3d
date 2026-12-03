"use client";

import Link from "next/link";
import { CheckCircle2, Wrench } from "lucide-react";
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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-5">
      <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-[#27272A] bg-[#121215]/90 p-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-black italic uppercase tracking-wider text-[#F4F4F5]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0EA5E9]">
              <Wrench className="h-3 w-3 text-[#09090B]" aria-hidden="true" />
            </span>
            Atelier 3D
          </Link>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0EA5E9]">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Compatible
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Modèles disponibles">
          {CARS.map((car) => {
            const active = car.slug === selectedCar.slug;
            return (
              <button
                key={car.slug}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCar(car)}
                className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-left transition-colors duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                  active
                    ? "border-[#0EA5E9] bg-[#0EA5E9]/15 text-[#F4F4F5] shadow-[0_0_15px_rgba(14,165,233,0.2)]"
                    : "border-[#27272A] bg-[#09090B]/70 text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                <span className="block text-[11px] font-bold uppercase tracking-tight">
                  {car.name}
                </span>
                <span className="block text-[10px] text-[#A1A1AA]">{car.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#27272A] bg-[#121215]/90 px-4 py-3 backdrop-blur-md">
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#A1A1AA]">
            Budget estimé •{" "}
            <span className="italic text-[#0EA5E9]">
              {modifiedCount} pièce{modifiedCount > 1 ? "s" : ""}
            </span>
          </p>
          <p className="text-xl font-black italic tabular-nums tracking-tight text-[#F4F4F5] sm:text-2xl">
            {formatEuro(totalBudget)}
          </p>
        </div>
        {isPro && (
          <span className="rounded bg-[#0EA5E9]/15 px-2 py-0.5 text-[10px] font-black italic uppercase text-[#0EA5E9]">
            PRO
          </span>
        )}
      </div>
    </header>
  );
}