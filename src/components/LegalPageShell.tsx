import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FleetLogo } from "./FleetLogo";

interface LegalPageShellProps {
  badge: string;
  title: string;
  updatedAt: string;
  otherHref: string;
  otherLabel: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  badge,
  title,
  updatedAt,
  otherHref,
  otherLabel,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#0A0A0A] text-[#F5F5F5]">
      <header className="border-b border-[#262626] bg-[#050608]/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-10">
          <Link
            href="/"
            className="transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:underline"
          >
            <FleetLogo />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] border border-[#262626] bg-[#121212] px-3.5 py-2 text-[13px] font-medium text-[#F5F5F5] transition-colors duration-150 hover:border-[#404040] hover:bg-[#1A1A1A] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:min-h-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-10 sm:py-16">
        <div className="border-b border-[#262626] pb-8">
          <span className="inline-block rounded-full border border-[#262626] bg-[#121212] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-[#A3A3A3]">
            {badge}
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-[#F5F5F5] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-[13px] text-[#A3A3A3]">
            Dernière mise à jour : {updatedAt}
          </p>
        </div>

        <div className="mt-10 space-y-8 text-[15px] leading-[1.75] text-[#D4D4D8]">
          {children}
        </div>
      </main>

      <footer className="border-t border-[#262626] bg-[#050608]/60">
        <div className="mx-auto flex max-w-4xl flex-col items-start justify-between gap-4 px-4 py-8 text-[13px] text-[#A3A3A3] sm:flex-row sm:items-center sm:px-10">
          <span>© {new Date().getFullYear()} FleetStudio. Tous droits réservés.</span>
          <div className="flex items-center gap-6">
            <Link
              href={otherHref}
              className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
            >
              {otherLabel}
            </Link>
            <Link
              href="/"
              className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
            >
              Accueil
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}