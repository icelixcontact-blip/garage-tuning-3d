"use client";

import React from "react";
import { FleetLogo } from "./FleetLogo";
import { COPY, Locale } from "@/lib/i18n";

interface LandingNavbarProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onScrollToTop: () => void;
  onScrollToDemo: () => void;
}

export function LandingNavbar({
  locale,
  onChangeLocale,
  onScrollToTop,
  onScrollToDemo,
}: LandingNavbarProps) {
  const t = COPY[locale];

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        <button
          type="button"
          onClick={onScrollToTop}
          aria-label="FleetStudio"
          className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40"
        >
          <FleetLogo />
        </button>

        <div className="flex items-center gap-4 sm:gap-6">
          <div
            role="group"
            aria-label="Language"
            className="flex items-center gap-1.5 text-[12px] tracking-[0.14em]"
          >
            <button
              type="button"
              onClick={() => onChangeLocale("fr")}
              className={`px-1.5 py-1 transition-colors duration-150 ${
                locale === "fr"
                  ? "font-medium text-[#F5F5F5]"
                  : "font-normal text-[#A3A3A3] hover:text-[#F5F5F5]"
              }`}
            >
              FR
            </button>
            <span className="text-[#262626]" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onChangeLocale("en")}
              className={`px-1.5 py-1 transition-colors duration-150 ${
                locale === "en"
                  ? "font-medium text-[#F5F5F5]"
                  : "font-normal text-[#A3A3A3] hover:text-[#F5F5F5]"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={onScrollToDemo}
            className="h-9 rounded-[6px] border border-[#262626] bg-[#121212] px-3.5 text-[13px] font-medium text-[#F5F5F5] transition-colors duration-150 hover:border-[#404040] hover:bg-[#1A1A1A] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:px-4"
          >
            {t.landing.navDemoCta}
          </button>
        </div>
      </div>
    </header>
  );
}

interface LandingHeroProps {
  locale: Locale;
  onScrollToDemo: () => void;
}

export function LandingHero({ locale, onScrollToDemo }: LandingHeroProps) {
  const t = COPY[locale];

  return (
    <section className="mx-auto flex max-w-4xl flex-col items-center px-6 pb-20 pt-36 text-center sm:px-10 sm:pb-28 sm:pt-44">
      <h1 className="max-w-3xl text-[34px] font-medium leading-[1.08] tracking-[-0.03em] text-[#F5F5F5] sm:text-[50px] md:text-[58px]">
        {t.landing.heroTitle}
      </h1>

      <p className="mt-6 max-w-xl text-[16px] font-normal leading-[1.6] text-[#A3A3A3] sm:text-[18px]">
        {t.landing.heroSubtitle}
      </p>

      <div className="mt-10">
        <button
          type="button"
          onClick={onScrollToDemo}
          className="h-11 rounded-[8px] bg-[#F5F5F5] px-7 text-[14px] font-medium text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5]/60"
        >
          {t.landing.heroCta}
        </button>
      </div>
    </section>
  );
}

interface LandingActionSectionProps {
  locale: Locale;
  sending: boolean;
  onCreateShowroom: () => void;
}

export function LandingActionSection({
  locale,
  sending,
  onCreateShowroom,
}: LandingActionSectionProps) {
  const t = COPY[locale];

  return (
    <section className="mx-auto max-w-5xl px-6 py-24 sm:px-10 sm:py-32">
      <div className="text-center">
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-[#F5F5F5] sm:text-[34px]">
          {t.landing.stepsTitle}
        </h2>
      </div>

      <ol className="mt-12 grid grid-cols-1 divide-y divide-[#262626] rounded-[8px] border border-[#262626] bg-[#121212] md:grid-cols-3 md:divide-x md:divide-y-0">
        {t.landing.steps.map((step, index) => (
          <li key={index} className="flex flex-col gap-3 p-7 sm:p-8">
            <span className="text-[12px] font-medium tabular-nums tracking-[0.14em] text-[#A3A3A3]">
              0{index + 1}
            </span>
            <p className="text-[15px] leading-[1.55] text-[#F5F5F5]">{step}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex justify-center">
        <button
          type="button"
          disabled={sending}
          onClick={onCreateShowroom}
          className="h-11 rounded-[8px] bg-[#F5F5F5] px-7 text-[14px] font-medium text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5]/60"
        >
          {sending ? t.sending : t.landing.ctaCreateShowroom}
        </button>
      </div>
    </section>
  );
}

interface LandingFooterProps {
  locale: Locale;
  onOpenLegal: (kind: "rgpd" | "cgu") => void;
}

export function LandingFooter({ locale, onOpenLegal }: LandingFooterProps) {
  const t = COPY[locale];

  return (
    <footer className="border-t border-[#262626]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-[13px] text-[#A3A3A3] sm:px-10">
        <span>{t.landing.footerCopyright}</span>
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onOpenLegal("rgpd")}
            className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
          >
            {t.landing.rgpd}
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal("cgu")}
            className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
          >
            {t.landing.cgu}
          </button>
        </div>
      </div>
    </footer>
  );
}