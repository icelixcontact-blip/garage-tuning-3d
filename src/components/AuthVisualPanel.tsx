"use client";

import React from "react";
import Image from "next/image";
import { CalendarCheck, Gauge, ShieldCheck, Tag } from "lucide-react";

export function StudioAuthBackdrop() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: [
            "radial-gradient(ellipse 58% 46% at 50% 18%, rgba(235, 245, 255, 0.36) 0%, rgba(185, 212, 248, 0.15) 46%, transparent 76%)",
            "radial-gradient(ellipse 56% 14% at 50% 63.5%, rgba(225, 238, 255, 0.24) 0%, rgba(155, 180, 215, 0.10) 44%, transparent 78%)",
            "radial-gradient(ellipse 66% 52% at 50% 36%, rgba(225, 236, 250, 0.25) 0%, rgba(72, 84, 102, 0.20) 38%, rgba(8, 10, 14, 0.94) 68%, #020305 100%)",
            "linear-gradient(to bottom, #07090d 0%, #0d1118 46%, #030406 62.6%, #000000 100%)",
          ].join(", "),
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[62.6%] z-0 h-[37.4%]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(215,230,250,0.14) 0%, rgba(120,140,170,0.05) 14%, rgba(2,3,5,0.88) 54%, #000000 100%)",
        }}
      />
    </>
  );
}

export function AuthVisualPanel() {
  const maskStyle: React.CSSProperties = {
    maskImage:
      "radial-gradient(ellipse 70% 64% at 50% 50%, #000000 44%, rgba(0, 0, 0, 0.75) 68%, rgba(0, 0, 0, 0.2) 86%, transparent 98%)",
    WebkitMaskImage:
      "radial-gradient(ellipse 70% 64% at 50% 50%, #000000 44%, rgba(0, 0, 0, 0.75) 68%, rgba(0, 0, 0, 0.2) 86%, transparent 98%)",
  };

  return (
    <div className="relative z-10 hidden min-h-dvh bg-transparent lg:flex">
      <div className="relative h-full w-full overflow-hidden bg-transparent">
        <Image
          src="/images/auth-porsche-navy.jpg"
          alt="Porsche 911 Turbo S — FleetStudio Showroom"
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          style={maskStyle}
          className="object-cover object-center select-none"
        />

        {/* Discrets anneaux d'orbite derrière les badges pour l'effet gravitation */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[74%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[54%] w-[64%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.04]"
        />

        {/* 1. Haut gauche — Dispo */}
        <div className="animate-float-orbit-1 pointer-events-none absolute left-[6%] top-[12%] z-10 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B0E14]/70 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-300">
            <CalendarCheck className="h-4 w-4 stroke-[1.8]" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A3A3A3]">
              DISPO
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#F5F5F5]">
              Immédiate
            </p>
          </div>
        </div>

        {/* 2. Haut droite — Tarif */}
        <div className="animate-float-orbit-2 pointer-events-none absolute right-[6%] top-[14%] z-10 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B0E14]/70 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#F5F5F5]">
            <Tag className="h-4 w-4 stroke-[1.8]" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A3A3A3]">
              TARIF
            </p>
            <p className="mt-0.5 text-[13px] font-medium tabular-nums text-[#F5F5F5]">
              490 € / jour
            </p>
          </div>
        </div>

        {/* 3. Bas gauche — Kilométrage */}
        <div className="animate-float-orbit-3 pointer-events-none absolute bottom-[13%] left-[6%] z-10 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B0E14]/70 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#F5F5F5]">
            <Gauge className="h-4 w-4 stroke-[1.8]" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A3A3A3]">
              KILOMÉTRAGE
            </p>
            <p className="mt-0.5 text-[13px] font-medium tabular-nums text-[#F5F5F5]">
              250 km / jour
            </p>
          </div>
        </div>

        {/* 4. Bas droite — Caution */}
        <div className="animate-float-orbit-4 pointer-events-none absolute bottom-[11%] right-[6%] z-10 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B0E14]/70 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-[#F5F5F5]">
            <ShieldCheck className="h-4 w-4 stroke-[1.8]" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A3A3A3]">
              CAUTION
            </p>
            <p className="mt-0.5 text-[13px] font-medium tabular-nums text-[#F5F5F5]">
              3 500 €
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
