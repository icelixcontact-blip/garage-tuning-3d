"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FleetLogo } from "@/components/FleetLogo";
import { AuthForm } from "@/components/AuthForm";

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-[#050608] px-4 py-8 text-white">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2">
          <FleetLogo />
        </Link>
        <Link
          href="/onboarding"
          className="rounded-full border border-white/15 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-white/80 transition-colors hover:border-white/40 hover:text-white"
        >
          Tester pour mon agence
        </Link>
      </header>

      <main className="mx-auto my-12 w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0C10]/95 p-6 shadow-2xl sm:p-8">
        <div className="mb-6 text-center">
          <p className="text-[11px] uppercase tracking-[0.24em] text-white/50">
            Espace Agence
          </p>
          <h1 className="mt-2 text-2xl font-medium tracking-tight text-white">
            Accéder à votre showroom
          </h1>
          <p className="mt-1.5 text-[13px] text-white/60">
            Connectez-vous ou créez votre compte protégé par Cloudflare Turnstile.
          </p>
        </div>

        <AuthForm
          defaultMode="signin"
          onAuthenticated={() => {
            router.push("/dashboard");
          }}
        />
      </main>

      <footer className="text-center text-[11px] text-white/40">
        © FleetStudio · Protection anti-bots Cloudflare Turnstile active
      </footer>
    </div>
  );
}