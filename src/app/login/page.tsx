"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { FleetLogo } from "@/components/FleetLogo";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "signin";

  return (
    <div
      className={`${GeistSans.className} relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#020305] text-[#F5F5F5]`}
    >
      {/* Décor de fond studio brillant identique à l'accueil (halos LED + sol noir laqué) */}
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

      {/* Ligne d'horizon brillante du sol miroir laqué */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[62.6%] z-0 h-[37.4%]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(215,230,250,0.14) 0%, rgba(120,140,170,0.05) 14%, rgba(2,3,5,0.88) 54%, #000000 100%)",
        }}
      />

      {/* Néon LED horizontal blanc au plafond (comme dans le studio de l'accueil) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-20 z-10 flex justify-center"
      >
        <div
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, #FFFFFF 5%, #FFFFFF 95%, transparent 100%)",
          }}
          className="h-[2px] w-[min(640px,62vw)] rounded-full shadow-[0_0_8px_1px_rgba(255,255,255,0.45)]"
        />
      </div>

      {/* Navbar minimaliste identique à l'accueil */}
      <header className="relative z-30 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <Link href="/" className="inline-flex items-center gap-2">
            <FleetLogo />
          </Link>
          <Link
            href="/onboarding"
            className="inline-flex h-9 items-center rounded-[6px] border border-[#262626] bg-[#121212] px-3.5 text-[13px] font-medium text-[#F5F5F5] transition-colors duration-150 hover:border-[#404040] hover:bg-[#1A1A1A] sm:px-4"
          >
            Tester pour mon agence
          </Link>
        </div>
      </header>

      <main className="relative z-20 mx-auto my-12 w-full max-w-md px-4">
        <div className="rounded-[8px] border border-[#262626] bg-[#121212]/85 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-md sm:p-8">
          <div className="mb-6 text-center">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#A3A3A3]">
              Espace Agence
            </p>
            <h1 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[24px] font-normal tracking-[-0.01em] text-transparent sm:text-[26px]">
              Accéder à votre showroom
            </h1>
            <p className="mt-1.5 text-[13px] leading-[1.5] text-[#A3A3A3]">
              Connectez-vous ou créez votre compte protégé par Cloudflare Turnstile.
            </p>
          </div>

          <AuthForm
            defaultMode={initialMode}
            onAuthenticated={() => {
              router.push("/dashboard");
            }}
          />
        </div>
      </main>

      <footer className="relative z-20 border-t border-[#262626] bg-[#0A0A0A]/80 py-5 text-center text-[12px] text-[#A3A3A3] backdrop-blur-sm">
        © FleetStudio · Protection anti-bots Cloudflare Turnstile active
      </footer>
    </div>
  );
}