"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { FleetLogo } from "./FleetLogo";
import { COPY, Locale } from "@/lib/i18n";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const HeroCanvas3D = dynamic(
  () => import("./HeroCanvas3D").then((m) => m.HeroCanvas3D),
  { ssr: false, loading: () => null }
);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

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
}: LandingNavbarProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setIsAuthenticated(Boolean(data.session?.user));
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setIsAuthenticated(Boolean(session?.user));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      setIsAuthenticated(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className={`${GeistSans.className} fixed inset-x-0 top-0 z-40 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-10">
        <button
          type="button"
          onClick={onScrollToTop}
          aria-label="FleetStudio"
          className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40"
        >
          <FleetLogo />
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-5">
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

          <div className="flex items-center gap-1 sm:gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center whitespace-nowrap rounded-full bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#050507] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:h-9 sm:px-4 sm:text-[13px]"
                >
                  <span className="sm:hidden">{locale === "fr" ? "Espace" : "Dashboard"}</span>
                  <span className="hidden sm:inline">{locale === "fr" ? "Tableau de bord" : "Dashboard"}</span>
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="inline-flex h-11 items-center rounded-full px-2 text-[12px] font-medium text-[#A3A3A3] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 disabled:opacity-50 sm:h-9 sm:px-3.5 sm:text-[13px]"
                >
                  <span className="sm:hidden">{locale === "fr" ? "Quitter" : "Out"}</span>
                  <span className="hidden sm:inline">{locale === "fr" ? "Déconnexion" : "Sign out"}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center rounded-full px-2 text-[12px] font-medium text-[#A3A3A3] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:h-9 sm:px-3.5 sm:text-[13px]"
                >
                  <span className="sm:hidden">{locale === "fr" ? "Connexion" : "Log in"}</span>
                  <span className="hidden sm:inline">{locale === "fr" ? "Se connecter" : "Log in"}</span>
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="inline-flex h-11 items-center whitespace-nowrap rounded-full bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#050507] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:h-9 sm:px-4 sm:text-[13px]"
                >
                  <span className="sm:hidden">{locale === "fr" ? "S'inscrire" : "Sign up"}</span>
                  <span className="hidden sm:inline">{locale === "fr" ? "Créer un compte" : "Create account"}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

interface LandingHeroProps {
  locale: Locale;
  active?: boolean;
  onScrollToDemo: () => void;
  onStartOnboarding: () => void;
  onHeroReady?: () => void;
}

function smoothStepRange(value: number, edge0: number, edge1: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function computeBandOpacity(
  p: number,
  fadeInStart: number,
  fadeInEnd: number,
  fadeOutStart: number,
  fadeOutEnd: number
): number {
  const fadeIn =
    fadeInEnd <= fadeInStart ? 1 : smoothStepRange(p, fadeInStart, fadeInEnd);
  const fadeOut =
    fadeOutEnd <= fadeOutStart
      ? 1
      : 1 - smoothStepRange(p, fadeOutStart, fadeOutEnd);
  return fadeIn * fadeOut;
}

interface HeroOverlayRefs {
  step1Ref: React.RefObject<HTMLDivElement | null>;
  step2Ref: React.RefObject<HTMLDivElement | null>;
  step3Ref: React.RefObject<HTMLDivElement | null>;
  bgWordRef: React.RefObject<HTMLDivElement | null>;
}

function applyHeroOverlays(p: number, refs: HeroOverlayRefs) {
  const op1 = computeBandOpacity(p, 0.0, 0.0, 0.23, 0.34);
  const op2 = computeBandOpacity(p, 0.28, 0.38, 0.57, 0.67);
  const op3 = computeBandOpacity(p, 0.62, 0.73, 1.1, 1.2);

  if (refs.step1Ref.current) {
    refs.step1Ref.current.style.opacity = op1.toFixed(3);
    refs.step1Ref.current.style.transform = `translate3d(0, ${((1 - op1) * -14).toFixed(1)}px, 0)`;
    refs.step1Ref.current.style.pointerEvents = op1 > 0.45 ? "auto" : "none";
  }
  if (refs.bgWordRef.current) {
    refs.bgWordRef.current.style.opacity = op1.toFixed(3);
    refs.bgWordRef.current.style.transform = `translate3d(0, ${((1 - op1) * -10).toFixed(1)}px, 0)`;
  }
  if (refs.step2Ref.current) {
    refs.step2Ref.current.style.opacity = op2.toFixed(3);
    refs.step2Ref.current.style.transform = `translate3d(0, ${((1 - op2) * 14).toFixed(1)}px, 0)`;
    refs.step2Ref.current.style.pointerEvents = op2 > 0.45 ? "auto" : "none";
  }
  if (refs.step3Ref.current) {
    refs.step3Ref.current.style.opacity = op3.toFixed(3);
    refs.step3Ref.current.style.transform = `translate3d(0, ${((1 - op3) * 14).toFixed(1)}px, 0)`;
    refs.step3Ref.current.style.pointerEvents = op3 > 0.45 ? "auto" : "none";
  }
}

const STEP2_BADGES = [
  {
    label: "Chargement instantané",
    posClass:
      "left-[4%] top-[19%] sm:left-[44%] sm:top-[21%] lg:left-[46%] lg:top-[22%]",
  },
  {
    label: "Configurateur 3D interactif",
    posClass:
      "right-[4%] top-[19%] sm:right-[7%] sm:top-[20%] lg:right-[9%] lg:top-[21%]",
  },
  {
    label: "Réservation WhatsApp directe",
    posClass:
      "left-[4%] bottom-[12%] sm:left-[43%] sm:bottom-[17%] lg:left-[45%] lg:bottom-[18%]",
  },
  {
    label: "100 % sur-mesure",
    posClass:
      "right-[4%] bottom-[12%] sm:right-[8%] sm:bottom-[16%] lg:right-[10%] lg:bottom-[17%]",
  },
] as const;

const STEP3_LEFT_CARDS = [
  {
    title: "Showroom HD",
    desc: "Présentation studio haute définition de chaque véhicule de votre flotte.",
  },
  {
    title: "Configurateur 3D",
    desc: "Rotation 360°, teintes carrosserie, durée et kilométrage en temps réel.",
  },
  {
    title: "Devis WhatsApp",
    desc: "Récapitulatif complet envoyé instantanément sur votre numéro d'agence.",
  },
] as const;

const STEP3_RIGHT_CARDS = [
  {
    title: "Mise à jour facile de la flotte",
    desc: "Ajoutez ou modifiez vos modèles et tarifs sans intervention complexe.",
  },
  {
    title: "Mobile-first",
    desc: "Fluidité native sur iPhone et Android, là où réservent vos clients.",
  },
  {
    title: "Image premium",
    desc: "Un univers sombre sur-mesure à la hauteur de vos véhicules de prestige.",
  },
] as const;

export function LandingHero({
  locale,
  active = true,
  onStartOnboarding,
  onHeroReady,
}: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);
  const wakeCanvasRef = useRef<(() => void) | null>(null);

  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const bgWordRef = useRef<HTMLDivElement | null>(null);

  const [heroVisible, setHeroVisible] = useState(true);

  const syncOverlays = useCallback((p: number) => {
    applyHeroOverlays(p, {
      step1Ref,
      step2Ref,
      step3Ref,
      bgWordRef,
    });
  }, []);

  useEffect(() => {
    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const nextP = clamp(-rect.top / scrollable, 0, 1);
      scrollProgressRef.current = nextP;
      wakeCanvasRef.current?.();
      applyHeroOverlays(nextP, {
        step1Ref,
        step2Ref,
        step3Ref,
        bgWordRef,
      });
    };

    updateProgress();
    const rafId = window.requestAnimationFrame(updateProgress);
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setHeroVisible(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Showroom 3D"
      className={`${GeistSans.className} relative h-[300vh] w-full bg-[#050608] select-none`}
    >
      <div className="sticky top-0 h-screen w-full overflow-x-clip overflow-y-hidden bg-[#020305]">
        {/* Décor de fond studio brillant (z-0) : halo studio lumineux derrière la Porsche + sol noir laqué brillant */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: [
              "radial-gradient(ellipse 56% 14% at 64% 63.5%, rgba(225,238,255,0.28) 0%, rgba(155,180,215,0.11) 44%, transparent 78%)",
              "radial-gradient(ellipse 66% 52% at 62% 36%, rgba(225,236,250,0.28) 0%, rgba(72,84,102,0.22) 38%, rgba(8,10,14,0.94) 68%, #020305 100%)",
              "linear-gradient(to bottom, #07090d 0%, #0d1118 46%, #030406 62.6%, #000000 100%)",
            ].join(", "),
          }}
        />

        {/* Ligne d'horizon brillante du sol miroir laqué */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[62.6%] z-0 h-[37.4%]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(215,230,250,0.14) 0%, rgba(120,140,170,0.05) 14%, rgba(2,3,5,0.88) 54%, #000000 100%)",
          }}
        />

        {/* Halos du néon sur le mur du fond + Grand texte FLEETSTUDIO double-contour réactif à la lumière + reflet miroir CSS (z-0) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
        >
          {/* Halo lumineux brillant sur le mur sombre juste derrière et sous la barre LED */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 58% 46% at 64% 24%, rgba(235, 245, 255, 0.44) 0%, rgba(185, 212, 248, 0.18) 46%, transparent 76%)",
            }}
          />

          {/* Second halo très fin et intense collé exactement à la barre LED */}
          <div
            className="pointer-events-none absolute left-[64.2%] top-[12.8%] h-[22px] w-[55%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: "rgba(235, 245, 255, 0.55)",
              filter: "blur(18px)",
            }}
          />
          <div
            className="pointer-events-none absolute left-[64.2%] top-[12.8%] h-[6px] w-[53%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: "rgba(255, 255, 255, 0.65)",
              filter: "blur(5px)",
            }}
          />

          {/* Texte FLEETSTUDIO double-contour posé sur la ligne d'horizon du sol (z-0) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[37.2%] flex justify-center px-4 select-none">
            <div className="relative font-[family-name:var(--font-display)] uppercase text-[13.6vw] leading-none tracking-[0.015em] whitespace-nowrap select-none pointer-events-none">
              {/* Couche externe (double contour style tube néon architectural) */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "5.5px rgba(255, 255, 255, 0.07)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6px rgba(215, 235, 255, 0.13)",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6.5px rgba(220, 238, 255, 0.17)",
                  }}
                >
                  STUDIO
                </span>
              </div>

              {/* Couche interne nette : FLEE discret à gauche, T en transition sous l'extrémité gauche du néon, STUDIO très lumineux sous le néon */}
              <div className="relative">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.26)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.02)",
                    WebkitTextStroke: "2px rgba(255, 255, 255, 0.62)",
                    filter: "drop-shadow(0 0 8px rgba(215, 235, 255, 0.25))",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.04)",
                    WebkitTextStroke: "2.4px rgba(255, 255, 255, 0.84)",
                    filter: "drop-shadow(0 0 12px rgba(220, 238, 255, 0.42))",
                  }}
                >
                  STUDIO
                </span>
              </div>
            </div>
          </div>

          {/* Reflet miroir CSS de FLEETSTUDIO retourné verticalement au sol avec le même double-contour et la même réactivité au néon */}
          <div
            className="pointer-events-none absolute inset-x-0 top-[62.8%] flex justify-center px-4 select-none"
            style={{
              maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.38) 52%, transparent 84%)",
              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.38) 52%, transparent 84%)",
            }}
          >
            <div className="relative font-[family-name:var(--font-display)] uppercase text-[13.6vw] leading-none tracking-[0.015em] whitespace-nowrap select-none pointer-events-none scale-y-[-1] opacity-55">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "5.5px rgba(255, 255, 255, 0.07)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6px rgba(215, 235, 255, 0.13)",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6.5px rgba(220, 238, 255, 0.17)",
                  }}
                >
                  STUDIO
                </span>
              </div>
              <div className="relative">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.26)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.02)",
                    WebkitTextStroke: "2px rgba(255, 255, 255, 0.62)",
                    filter: "drop-shadow(0 0 8px rgba(215, 235, 255, 0.25))",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.04)",
                    WebkitTextStroke: "2.4px rgba(255, 255, 255, 0.84)",
                    filter: "drop-shadow(0 0 12px rgba(220, 238, 255, 0.42))",
                  }}
                >
                  STUDIO
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SCÈNE 3D ULTRA LÉGÈRE CHARGÉE EN ASYNCHRONE (z-10, sans jamais bloquer le 1er affichage) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {active && (
            <HeroCanvas3D
              active={active}
              heroVisible={heroVisible}
              scrollProgressRef={scrollProgressRef}
              wakeCanvasRef={wakeCanvasRef}
              onSyncOverlays={syncOverlays}
              onHeroReady={onHeroReady}
            />
          )}
        </div>

        {/* ÉTAPE 1 (0% -> 33% — Profil, bloc texte à gauche au premier plan z-20 devant FLEET) */}
        <div
          ref={step1Ref}
          style={{ opacity: 1, pointerEvents: "auto" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-between px-4 pb-8 pt-24 sm:px-10 sm:pb-10 sm:pt-28"
        >
          <div className="relative my-auto max-w-[360px] pb-24 sm:max-w-[470px] sm:pb-16">
            {/* Voile sombre : garde titre / sous-titre / CTA lisibles par-dessus le grand FLEETSTUDIO */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-8 -inset-y-10 -z-10"
              style={{
                background:
                  "radial-gradient(ellipse 62% 58% at 42% 48%, rgba(2,3,5,0.72) 0%, rgba(2,3,5,0.42) 52%, transparent 78%)",
              }}
            />
            <h1 className="font-[family-name:var(--font-display)] [filter:drop-shadow(0_2px_16px_rgba(0,0,0,0.85))] pt-[0.04em] text-[42px] font-normal uppercase leading-[0.92] tracking-[0.02em] sm:text-[64px] md:text-[74px]">
              <span className="block text-[#FFFFFF]">SHOWROOM</span>
              <span className="block bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-transparent">
                3D
              </span>
            </h1>
            <p className="mt-4 max-w-sm text-[15px] leading-[1.6] text-[#E4E4E7] [text-shadow:0_1px_14px_rgba(0,0,0,0.9)] sm:text-[17px]">
              Vos véhicules configurables en 3D, réservés sur WhatsApp.
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={onStartOnboarding}
                className="inline-flex h-14 w-full items-center justify-center whitespace-nowrap rounded-full bg-[#FFFFFF] px-6 text-[15px] font-bold tracking-[-0.005em] text-[#050507] shadow-[0_0_34px_rgba(255,255,255,0.38),0_0_90px_rgba(190,215,255,0.22)] transition-[transform,box-shadow] duration-200 hover:shadow-[0_0_44px_rgba(255,255,255,0.5),0_0_110px_rgba(190,215,255,0.3)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:h-16 sm:w-auto sm:px-11 sm:text-[18px]"
              >
                {locale === "fr" ? "Tester pour votre agence →" : "Try it for your agency →"}
              </button>
            </div>
          </div>

          {/* Indicateur discret SCROLL + fin trait vertical centré tout en bas (z-20) */}
          <div className="mx-auto flex flex-col items-center gap-2 text-[#A3A3A3]">
            <span className="text-[11px] font-medium uppercase tracking-[0.28em]">
              SCROLL
            </span>
            <span
              aria-hidden="true"
              className="h-6 w-[1px] bg-gradient-to-b from-[#A3A3A3]/80 to-transparent"
            />
          </div>
        </div>
        {/* ÉTAPE 2 (33% -> 66% — 3/4 avant) */}
        <div
          ref={step2Ref}
          style={{ opacity: 0, pointerEvents: "none" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-end px-4 pb-10 pt-20 sm:flex-row sm:items-center sm:justify-start sm:px-10 sm:pb-0 sm:pt-16"
        >
          <div className="w-full max-w-sm">
            <h2 className="font-[family-name:var(--font-display)] bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pt-[0.06em] text-[34px] font-normal uppercase leading-[0.92] tracking-[0.02em] text-transparent sm:text-[52px] md:text-[60px]">
              PENSÉ POUR CONVERTIR
            </h2>
            <p className="mt-3 text-[14px] leading-[1.55] text-[#A3A3A3] sm:mt-4 sm:text-[16px] sm:leading-[1.6]">
              Une expérience client fluide et immersive qui transforme chaque visite en demande de réservation qualifiée.
            </p>

            {/* Mobile: grille propre 2x2 sans chevauchement */}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:hidden">
              {STEP2_BADGES.map((badge) => (
                <div
                  key={badge.label}
                  className="rounded-xl border border-[#262626] bg-[#121212]/85 px-3 py-2 text-center text-[11.5px] font-normal leading-tight text-[#F5F5F5] backdrop-blur-md"
                >
                  {badge.label}
                </div>
              ))}
            </div>
          </div>

          {/* Desktop: 4 badges sombres épurés autour de la voiture */}
          {STEP2_BADGES.map((badge) => (
            <div
              key={badge.label}
              className={`hidden sm:block absolute ${badge.posClass} rounded-full border border-[#262626] bg-[#121212]/80 px-4 py-2 text-[12px] font-normal tracking-[0.04em] text-[#F5F5F5] backdrop-blur-md sm:text-[13px]`}
            >
              {badge.label}
            </div>
          ))}
        </div>

        {/* ÉTAPE 3 (66% -> 100% — Vue du dessus) */}
        <div
          ref={step3Ref}
          style={{ opacity: 0, pointerEvents: "none" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-between px-4 pb-6 pt-20 sm:px-10 sm:pb-14 sm:pt-28"
        >
          <div className="text-center">
            <h2 className="font-[family-name:var(--font-display)] bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pt-[0.06em] text-[28px] font-normal uppercase leading-[0.92] tracking-[0.02em] text-transparent sm:text-[48px] md:text-[56px]">
              TOUT POUR VOTRE AGENCE
            </h2>
          </div>

          <div className="my-auto grid grid-cols-1 gap-2 pt-3 md:grid-cols-12 md:items-center md:gap-6 md:pt-4">
            {/* Colonne gauche : 3 cartes */}
            <div className="flex flex-col gap-2 sm:gap-3 md:col-span-4">
              {STEP3_LEFT_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[8px] border border-[#262626] bg-[#121212]/85 p-3 backdrop-blur-sm sm:p-5"
                >
                  <h3 className="text-[13px] font-medium tracking-[-0.01em] text-[#FFFFFF] sm:text-[15px] sm:font-normal">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-[12px] leading-[1.4] text-[#A3A3A3] sm:mt-1 sm:text-[13px] sm:leading-[1.5]">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Espace central pour la voiture en vue de dessus */}
            <div className="hidden md:col-span-4 md:block" aria-hidden="true" />

            {/* Colonne droite : 3 cartes */}
            <div className="flex flex-col gap-2 sm:gap-3 md:col-span-4">
              {STEP3_RIGHT_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[8px] border border-[#262626] bg-[#121212]/85 p-3 backdrop-blur-sm sm:p-5"
                >
                  <h3 className="text-[13px] font-medium tracking-[-0.01em] text-[#FFFFFF] sm:text-[15px] sm:font-normal">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-[12px] leading-[1.4] text-[#A3A3A3] sm:mt-1 sm:text-[13px] sm:leading-[1.5]">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export type LegalKind = "rgpd" | "cgu" | "mentions";

const STEPS_COPY = {
  fr: [
    "Choisissez vos véhicules et vos vraies couleurs en 3D.",
    "Réglez vos prix, forfaits km et disponibilités en temps réel.",
    "Publiez votre lien et recevez les réservations sur WhatsApp.",
  ],
  en: [
    "Pick your vehicles and their real colors in 3D.",
    "Set your rates, mileage packages and availability in real time.",
    "Publish your link and receive bookings on WhatsApp.",
  ],
} as const;

const FAQ_COPY = {
  fr: {
    title: "Questions fréquentes",
    items: [
      {
        q: "Est-ce compatible mobile et Instagram ?",
        a: "Oui. Votre showroom est pensé mobile-first : fluide sur iPhone et Android, sans application à installer. Collez simplement votre lien dans votre bio Instagram, vos stories ou vos messages.",
      },
      {
        q: "En combien de temps suis-je en ligne ?",
        a: "En quelques minutes. Vous créez votre compte, choisissez vos véhicules et vos couleurs, réglez vos disponibilités, puis publiez votre lien : aucune compétence technique requise.",
      },
      {
        q: "Comment fonctionnent les réservations WhatsApp ?",
        a: "Votre client choisit le véhicule, la couleur, les dates et le kilométrage. Un récapitulatif complet arrive directement sur le WhatsApp de votre agence : vous échangez avec lui et confirmez la réservation.",
      },
    ],
  },
  en: {
    title: "Frequently asked questions",
    items: [
      {
        q: "Does it work on mobile and Instagram?",
        a: "Yes. Your showroom is mobile-first: smooth on iPhone and Android, with no app to install. Just paste your link in your Instagram bio, stories or messages.",
      },
      {
        q: "How fast can I go live?",
        a: "In a few minutes. Create your account, pick your vehicles and colors, set your availability, then publish your link. No technical skills required.",
      },
      {
        q: "How do WhatsApp bookings work?",
        a: "Your client picks the vehicle, color, dates and mileage. A complete summary lands directly on your agency's WhatsApp so you can chat with them and confirm the booking.",
      },
    ],
  },
} as const;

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
  const steps = STEPS_COPY[locale];
  const faq = FAQ_COPY[locale];

  return (
    <section className={`${GeistSans.className} relative z-10 mx-auto max-w-5xl px-4 py-16 sm:px-10 sm:py-32`}>
      <div className="text-center">
        <h2 className="text-[26px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[34px]">
          {t.landing.stepsTitle}
        </h2>
      </div>

      <ol className="mt-12 grid grid-cols-1 divide-y divide-[#262626] rounded-[8px] border border-[#262626] bg-[#121212]/85 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-md md:grid-cols-3 md:divide-x md:divide-y-0">
        {steps.map((step, index) => (
          <li key={index} className="flex flex-col gap-3 p-5 sm:p-8">
            <span className="text-[12px] font-medium tabular-nums tracking-[0.14em] text-[#A3A3A3]">
              0{index + 1}
            </span>
            <p className="text-[15px] leading-[1.55] text-[#F5F5F5]">{step}</p>
          </li>
        ))}
      </ol>

      <div className="mx-auto mt-16 max-w-3xl">
        <h3 className="text-center text-[20px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[24px]">
          {faq.title}
        </h3>
        <div className="mt-6 divide-y divide-[#262626] rounded-[8px] border border-[#262626] bg-[#121212]/85 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-md">
          {faq.items.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 p-4 text-[15px] text-[#F5F5F5] marker:hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span aria-hidden="true" className="text-[18px] leading-none text-[#A3A3A3] transition-transform duration-200 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="px-5 pb-5 text-[14px] leading-[1.6] text-[#A3A3A3]">{item.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="mt-14 flex justify-center">
        <button
          type="button"
          disabled={sending}
          onClick={onCreateShowroom}
          className="inline-flex h-14 w-full max-w-sm items-center justify-center whitespace-nowrap rounded-full bg-[#FFFFFF] px-6 text-[15px] font-bold text-[#050507] shadow-[0_0_34px_rgba(255,255,255,0.32),0_0_90px_rgba(190,215,255,0.18)] transition-[transform,box-shadow] duration-200 hover:shadow-[0_0_44px_rgba(255,255,255,0.45)] active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:h-16 sm:w-auto sm:max-w-none sm:px-11 sm:text-[18px]"
        >
          {sending ? t.sending : locale === "fr" ? "Tester pour votre agence →" : "Try it for your agency →"}
        </button>
      </div>
    </section>
  );
}

interface LandingFooterProps {
  locale: Locale;
  onOpenLegal: (kind: LegalKind) => void;
  onScrollToDemo: () => void;
}

export const CONTACT_EMAIL = "contact@getfleetstudio.com";

export function LandingFooter({ locale, onOpenLegal, onScrollToDemo }: LandingFooterProps) {
  const t = COPY[locale];
  const fr = locale === "fr";
  const linkCls =
    "text-left transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline";

  return (
    <footer className={`${GeistSans.className} relative z-10 border-t border-[#262626] bg-[#050608]/60 backdrop-blur-sm`}>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 text-[13px] text-[#A3A3A3] sm:grid-cols-3 sm:gap-10 sm:px-10 sm:py-12">
        <div className="flex flex-col gap-3">
          <FleetLogo />
          <p className="max-w-[260px] leading-[1.6]">
            {fr
              ? "Votre flotte en showroom 3D, réservée directement sur WhatsApp."
              : "Your fleet as a 3D showroom, booked directly on WhatsApp."}
          </p>
        </div>

        <nav aria-label="Navigation" className="flex flex-col items-start gap-2.5">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#F5F5F5]">Navigation</span>
          <button type="button" onClick={onScrollToDemo} className={linkCls}>
            {fr ? "Démo" : "Demo"}
          </button>
          <Link href="/login" className={linkCls}>
            {fr ? "Se connecter" : "Log in"}
          </Link>
          <Link href="/login?mode=signup" className={linkCls}>
            {fr ? "Créer un compte" : "Create account"}
          </Link>
        </nav>

        <div className="flex flex-col items-start gap-2.5">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#F5F5F5]">
            {fr ? "Contact & Légal" : "Contact & Legal"}
          </span>
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkCls}>
            {CONTACT_EMAIL}
          </a>
          <button type="button" onClick={() => onOpenLegal("mentions")} className={linkCls}>
            {fr ? "Mentions légales" : "Legal notice"}
          </button>
          <Link href="/confidentialite" className={linkCls}>
            {fr ? "Confidentialité & RGPD" : "Privacy & GDPR"}
          </Link>
          <Link href="/cgu" className={linkCls}>
            {fr ? "CGU" : "Terms"}
          </Link>
        </div>
      </div>
      <div className="border-t border-[#262626] py-5 text-center text-[12px] text-[#A3A3A3]">
        {t.landing.footerCopyright}
      </div>
    </footer>
  );
}
