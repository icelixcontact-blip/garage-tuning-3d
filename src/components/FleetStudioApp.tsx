"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { FleetLogo } from "./FleetLogo";
import {
  LandingActionSection,
  LandingFooter,
  LandingHero,
  LandingNavbar,
} from "./LandingSections";
import { LegalModal } from "./LegalModal";
import {
  DEFAULT_CAR_INDEX,
  FLEET,
  MAX_RENTAL_DAYS,
  MILEAGE_STEP_KM,
  MIN_MILEAGE_KM,
  MIN_RENTAL_DAYS,
  PAINT_SWATCHES,
  PaintKey,
  SHOWROOM_BG_IMAGE,
  UNLIMITED_MILEAGE_VALUE,
  computeDynamicPrice,
  formatDurationLabel,
  formatMileageLabel,
  formatPrice,
  getPaintLabel,
} from "@/lib/fleet";
import { COPY, Locale } from "@/lib/i18n";

const StudioScene = dynamic(
  () => import("./studio/StudioScene").then((m) => m.StudioScene),
  { ssr: false }
);

const CAROUSEL_TRANSITION =
  "transform 350ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms cubic-bezier(0.22, 1, 0.36, 1), filter 350ms cubic-bezier(0.22, 1, 0.36, 1)";

function getSliderTrackStyle(
  value: number,
  min: number,
  max: number
): React.CSSProperties {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return {
    background: `linear-gradient(to right, rgba(255, 255, 255, 0.85) ${pct}%, rgba(255, 255, 255, 0.18) ${pct}%)`,
  };
}

export function FleetStudioApp() {
  const [locale, setLocale] = useState<Locale>("fr");
  const [view, setView] = useState<"carousel" | "studio">("carousel");
  const [heroReady, setHeroReady] = useState<boolean>(false);
  const [prewarmStudio, setPrewarmStudio] = useState<boolean>(false);
  const [studioReadyVehicleId, setStudioReadyVehicleId] = useState<string | null>(null);
  const [legalModal, setLegalModal] = useState<"rgpd" | "cgu" | null>(null);
  const [sendingOnboardingWa, setSendingOnboardingWa] = useState(false);

  const totalVehicles = FLEET.length;

  // Duplication virtuelle pour < 4 véhicules afin de garantir une boucle fluide 3 voitures sans saut visuel
  const carouselSlots = useMemo(() => {
    if (totalVehicles <= 1) return FLEET;
    if (totalVehicles < 4) return [...FLEET, ...FLEET];
    return FLEET;
  }, [totalVehicles]);

  const slotCount = carouselSlots.length;
  const [virtualIndex, setVirtualIndex] = useState<number>(DEFAULT_CAR_INDEX);
  const prevVirtualIndexRef = useRef<number>(DEFAULT_CAR_INDEX);

  useEffect(() => {
    prevVirtualIndexRef.current = virtualIndex;
  }, [virtualIndex]);

  const activeIndex =
    totalVehicles > 0
      ? ((virtualIndex % totalVehicles) + totalVehicles) % totalVehicles
      : 0;
  const activeCar = FLEET[activeIndex];

  // Configuration Studio 3D
  const [paintId, setPaintId] = useState<PaintKey>(
    activeCar?.defaultPaint ?? "lapiz"
  );
  const [days, setDays] = useState<number>(1);
  const [mileageValue, setMileageValue] = useState<number>(250);
  const [sendingWa, setSendingWa] = useState(false);

  const t = COPY[locale];

  // Verrouille le scroll de la landing page uniquement lorsque le Configurateur 3D ou la modale légale est ouvert
  useEffect(() => {
    if (view === "studio" || legalModal !== null) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [view, legalModal]);

  // Préchargement léger des images HD WebP du showroom (face + biais) dès l'ouverture
  useEffect(() => {
    for (const car of FLEET) {
      const front = new window.Image();
      front.src = car.frontImage;
      const side = new window.Image();
      side.src = car.sideImage;
    }
  }, []);

  // Véhicule synchronisé dans le configurateur préchauffé (différé 500ms sur les flèches pour 0 lag)
  const [studioVehicleIndex, setStudioVehicleIndex] = useState<number>(activeIndex);
  useEffect(() => {
    if (view === "studio") {
      setStudioVehicleIndex(activeIndex);
      return;
    }
    const timer = window.setTimeout(() => {
      setStudioVehicleIndex(activeIndex);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [activeIndex, view]);
  const studioCar = FLEET[studioVehicleIndex] ?? activeCar;

  // Préchargement différé des autres .glb et de StudioScene UNIQUEMENT après chargement de la 911 Hero
  // (évite de saturer la bande passante et le décodeur Draco WASM au chargement initial)
  useEffect(() => {
    if (!heroReady) return;
    let cancelled = false;
    const runPreload = () => {
      if (cancelled) return;
      import("./studio/StudioScene").catch(() => {});
      import("./studio/VehicleModel")
        .then((mod) => {
          if (cancelled) return;
          for (const car of FLEET) {
            mod.preloadVehicleModel(car.modelPath);
          }
          setPrewarmStudio(true);
        })
        .catch(() => {
          if (!cancelled) setPrewarmStudio(true);
        });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(runPreload, { timeout: 2500 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(runPreload, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [heroReady]);

  const stepCarousel = useCallback(
    (delta: number) => {
      if (view !== "carousel" || slotCount <= 1) return;
      setVirtualIndex((prev) => {
        const next = ((prev + delta) % slotCount + slotCount) % slotCount;
        const nextVehicleIdx =
          ((next % totalVehicles) + totalVehicles) % totalVehicles;
        setPaintId(FLEET[nextVehicleIdx].defaultPaint);
        return next;
      });
    },
    [slotCount, totalVehicles, view]
  );

  const handleEnterStudio = useCallback(() => {
    if (view !== "carousel" || !activeCar) return;
    setStudioVehicleIndex(activeIndex);
    setPaintId(activeCar.defaultPaint);
    setPrewarmStudio(true);
    setView("studio");
  }, [view, activeCar, activeIndex]);

  const handleBackToCarousel = useCallback(() => {
    setView("carousel");
  }, []);

  const handleHeroReady = useCallback(() => {
    setHeroReady(true);
  }, []);

  const handleSceneReady = useCallback((vehicleId: string) => {
    setStudioReadyVehicleId(vehicleId);
  }, []);

  const scrollToDemo = useCallback(() => {
    const demoEl = document.getElementById("demo");
    if (demoEl) {
      demoEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Navigation clavier sur le carrousel (et Échap pour fermer le configurateur 3D)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (legalModal !== null) return;

      if (view === "studio") {
        if (e.key === "Escape") {
          handleBackToCarousel();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        tagName === "BUTTON" ||
        tagName === "A"
      ) {
        return;
      }

      if (e.key === "ArrowLeft") stepCarousel(-1);
      if (e.key === "ArrowRight") stepCarousel(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, legalModal, stepCarousel, handleBackToCarousel]);

  async function handleWhatsAppRequest() {
    if (sendingWa || !activeCar) return;
    setSendingWa(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carId: activeCar.id,
          paintId,
          days,
          mileageValue,
          locale,
        }),
      });
      const data = await res.json();
      if (data?.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setSendingWa(false);
    }
  }

  async function handleCreateShowroomRequest() {
    if (sendingOnboardingWa) return;
    setSendingOnboardingWa(true);
    try {
      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "onboarding",
          locale,
        }),
      });
      const data = await res.json();
      if (data?.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setSendingOnboardingWa(false);
    }
  }

  if (!activeCar) return null;

  const totalPrice = computeDynamicPrice(activeCar, days, mileageValue);
  const dayUnitShort = locale === "fr" ? "j" : "d";
  const unlimitedLabel = locale === "fr" ? "Illimité" : "Unlimited";

  const availableSwatches = PAINT_SWATCHES.filter((s) =>
    activeCar.colors.includes(s.id)
  );
  const studioReady = studioReadyVehicleId === activeCar.id;

  const getCircularOffset = (idx: number, baseIdx: number) => {
    if (slotCount <= 1) return 0;
    const raw = (idx - baseIdx + slotCount) % slotCount;
    return raw > Math.floor(slotCount / 2) ? raw - slotCount : raw;
  };
  return (
    <div id="top" className="min-h-dvh bg-[#0A0A0A] text-[#F5F5F5]">
      {/* NAVBAR MINIMALISTE LANDING PAGE (masquée lorsque le Configurateur 3D plein écran est actif) */}
      {view === "carousel" && (
        <LandingNavbar
          locale={locale}
          onChangeLocale={setLocale}
          onScrollToTop={scrollToTop}
          onScrollToDemo={scrollToDemo}
        />
      )}

      <main>
        {/* SECTION 1 : HERO */}
        <LandingHero
          locale={locale}
          active={view === "carousel"}
          onScrollToDemo={scrollToDemo}
          onHeroReady={handleHeroReady}
        />

        {/* SECTION 2 : DÉMO INTERACTIVE (CARROUSEL HD + OUVERTURE CONFIGURATEUR 3D) */}
        <section
          id="demo"
          aria-label={t.chooseVehicle}
          className="relative h-[86svh] min-h-[600px] max-h-[920px] w-full scroll-mt-16 overflow-hidden border-y border-[#262626] bg-[#050507] text-[#FFFFFF] select-none"
        >
          <div className="relative z-20 flex h-full w-full flex-col justify-between bg-[#050507] pb-9 pt-[clamp(152px,25%,212px)]">
            {/* Décor garage fixe plein écran affiché immédiatement */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={SHOWROOM_BG_IMAGE}
              alt=""
              aria-hidden="true"
              draggable={false}
              fetchPriority="high"
              decoding="sync"
              className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
            />

            {/* Léger dégradé sombre en bas pour garder le texte blanc parfaitement lisible */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[30%] bg-gradient-to-t from-[#050507]/95 via-[#050507]/55 to-transparent"
            />

            {/* Titre centré sous la barre néon du décor */}
            <div className="relative z-30 text-center">
              <h2 className="text-[14px] font-light tracking-[0.34em] text-[#FFFFFF]/92 sm:text-[17px]">
                {t.chooseVehicle}
              </h2>
            </div>

            {/* Flèche gauche */}
            {totalVehicles > 1 && (
              <button
                type="button"
                aria-label={t.prevVehicle}
                onClick={() => stepCarousel(-1)}
                className="pointer-events-auto absolute left-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:left-10"
              >
                <ChevronLeft className="h-7 w-7 stroke-[1.35]" />
              </button>
            )}

            {/* Flèche droite */}
            {totalVehicles > 1 && (
              <button
                type="button"
                aria-label={t.nextVehicle}
                onClick={() => stepCarousel(1)}
                className="pointer-events-auto absolute right-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:right-10"
              >
                <ChevronRight className="h-7 w-7 stroke-[1.35]" />
              </button>
            )}

            {/* Carrousel 3 emplacements : Centre (vue de face 100%) + Droite (vue biais 82%) + Gauche (vue biais miroir 82%) */}
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
              <div className="relative flex h-full w-full items-center justify-center translate-y-[6%]">
                {carouselSlots.map((car, slotIdx) => {
                  const offset = getCircularOffset(slotIdx, virtualIndex);
                  const prevOffset = getCircularOffset(
                    slotIdx,
                    prevVirtualIndexRef.current
                  );
                  const wrapped = Math.abs(offset - prevOffset) > 1;
                  const isCenter = offset === 0;
                  const isLeft = offset === -1;
                  const isSide = Math.abs(offset) === 1;
                  const isVisible = isCenter || isSide;

                  const translateX =
                    offset === 0
                      ? "0px"
                      : `calc(${Math.sign(offset) * Math.min(Math.abs(offset), 2)} * min(35vw, 490px))`;
                  const translateY = isCenter ? "0px" : "-22px";
                  const scale = isCenter ? 1 : isSide ? 0.82 : 0.68;
                  const opacity = isCenter ? 1 : isSide ? 0.92 : 0;
                  const filter = isCenter
                    ? "brightness(1) contrast(1)"
                    : "brightness(0.35) contrast(1.1)";

                  const imageSrc = isCenter ? car.frontImage : car.sideImage;

                  return (
                    <div
                      key={`${car.id}-${slotIdx}`}
                      onClick={() => {
                        if (!isVisible) return;
                        if (isCenter) {
                          handleEnterStudio();
                        } else {
                          stepCarousel(offset);
                        }
                      }}
                      style={{
                        transform: `translate3d(${translateX}, ${translateY}, 0) scale(${scale})`,
                        opacity,
                        filter,
                        zIndex: isCenter ? 20 : isSide ? 10 : 0,
                        transition: wrapped ? "none" : CAROUSEL_TRANSITION,
                      }}
                      className={`absolute flex w-[min(62vw,680px)] items-center justify-center will-change-transform ${
                        isVisible
                          ? "pointer-events-auto cursor-pointer"
                          : "pointer-events-none"
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full">
                        {/* Ombre douce de contact au sol sous les pneus */}
                        <div
                          aria-hidden="true"
                          style={{
                            background:
                              "radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.48) 46%, transparent 74%)",
                          }}
                          className="pointer-events-none absolute bottom-[8%] left-[12%] right-[12%] h-[11%] blur-[8px]"
                        />

                        {/* Image HD studio : face au centre, biais à droite, biais miroir horizontal à gauche */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageSrc}
                          alt={`${car.brand} ${car.name}`}
                          draggable={false}
                          style={{
                            transform: isLeft ? "scaleX(-1)" : "scaleX(1)",
                          }}
                          className="relative z-10 h-full w-full object-contain"
                        />

                        {/* Animation CSS "welcome light" (délai 200ms) calée exactement sur les optiques de chaque modèle */}
                        {isCenter && (
                          <div
                            key={activeCar.id}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-20"
                          >
                            {/* Phare gauche : cœur blanc vif + halo bleu/blanc */}
                            <div
                              style={{
                                top: car.headlights.top,
                                left: car.headlights.leftX,
                              }}
                              className="absolute h-[16%] w-[20%] -translate-x-1/2 -translate-y-1/2"
                            >
                              <div
                                style={{
                                  mixBlendMode: "screen",
                                  background:
                                    "radial-gradient(ellipse at center, rgba(255,255,255,1) 0%, rgba(225,242,255,0.88) 22%, rgba(165,210,255,0.42) 48%, transparent 76%)",
                                }}
                                className="animate-welcome-headlight h-full w-full rounded-full blur-[9px]"
                              />
                            </div>

                            {/* Phare droit : cœur blanc vif + halo bleu/blanc */}
                            <div
                              style={{
                                top: car.headlights.top,
                                left: car.headlights.rightX,
                              }}
                              className="absolute h-[16%] w-[20%] -translate-x-1/2 -translate-y-1/2"
                            >
                              <div
                                style={{
                                  mixBlendMode: "screen",
                                  background:
                                    "radial-gradient(ellipse at center, rgba(255,255,255,1) 0%, rgba(225,242,255,0.88) 22%, rgba(165,210,255,0.42) 48%, transparent 76%)",
                                }}
                                className="animate-welcome-headlight h-full w-full rounded-full blur-[9px]"
                              />
                            </div>

                            {/* Faisceau / reflet lumineux léger au sol devant le pare-chocs */}
                            <div
                              style={{
                                mixBlendMode: "screen",
                                background:
                                  "radial-gradient(ellipse at center, rgba(235,246,255,0.42) 0%, rgba(185,218,255,0.18) 44%, transparent 74%)",
                              }}
                              className="animate-welcome-headlight absolute bottom-[1%] left-[9%] right-[9%] h-[17%] blur-[16px]"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Infos véhicule + bouton blanc sobre CONFIGURER en bas au centre */}
            <div className="relative z-30 flex flex-col items-center gap-3.5">
              <div className="text-center">
                <p className="text-[11px] font-normal uppercase tracking-[0.26em] text-[#A1A1AA]">
                  {activeCar.brand}
                </p>
                <h3 className="mt-1 text-[22px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[26px]">
                  {activeCar.name}
                </h3>
                <p className="mt-0.5 text-[12px] font-light tracking-[0.06em] text-[#A1A1AA]">
                  {locale === "fr" ? activeCar.specFr : activeCar.specEn} ·{" "}
                  {formatPrice(activeCar.basePrice, locale)}/
                  {dayUnitShort}
                </p>
              </div>

              <button
                type="button"
                onClick={handleEnterStudio}
                className="h-10 rounded-[8px] bg-[#FFFFFF] px-7 text-[11px] font-medium tracking-[0.22em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {t.configure}
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 3 : PASSAGE À L'ACTION */}
        <LandingActionSection
          locale={locale}
          sending={sendingOnboardingWa}
          onCreateShowroom={handleCreateShowroomRequest}
        />
      </main>

      {/* FOOTER ULTRA-SOBRE SUR UNE LIGNE */}
      <LandingFooter locale={locale} onOpenLegal={setLegalModal} />

      {/* CANVAS CONFIGURATEUR 3D MONTÉ UNIQUEMENT À L'OUVERTURE (jamais 2 Canvas actifs simultanément) */}
      {view === "studio" && (
        <div className="pointer-events-auto visible fixed inset-0 z-50 bg-[#050507] opacity-100">
          <StudioScene
            vehicle={activeCar}
            paintId={paintId}
            headlightsOn={true}
            active={true}
            onReady={handleSceneReady}
          />
        </div>
      )}

      {/* ÉCRAN 2 : INTERFACE CONFIGURATEUR 3D D'ORIGINE (PLEIN ÉCRAN) */}
      {view === "studio" && (
        <div className="pointer-events-none fixed inset-0 z-50 select-none text-[#FFFFFF]">
          {/* Néon LED horizontal blanc au plafond (uniquement dans le Configurateur 3D) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-9 z-30 flex justify-center sm:top-10"
          >
            <div
              style={{
                background:
                  "linear-gradient(90deg, transparent 0%, #FFFFFF 5%, #FFFFFF 95%, transparent 100%)",
              }}
              className="h-[2px] w-[min(680px,56vw)] rounded-full shadow-[0_0_8px_1px_rgba(255,255,255,0.45)]"
            />
          </div>

          {/* Header discret du Configurateur 3D : Retour Flotte + Logo FS + Switch FR/EN */}
          <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-6 sm:px-10">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={handleBackToCarousel}
                className="inline-flex h-9 items-center gap-2 text-[13px] font-normal tracking-[0.06em] text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
              >
                <ArrowLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>{t.backToFleet}</span>
              </button>
              <FleetLogo />
            </div>

            <div
              role="group"
              aria-label="Language"
              className="flex items-center gap-2 text-[12px] tracking-[0.14em]"
            >
              <button
                type="button"
                onClick={() => setLocale("fr")}
                className={`px-1.5 py-1 transition-colors duration-150 ${
                  locale === "fr"
                    ? "font-medium text-[#FFFFFF]"
                    : "font-normal text-[#8A8A8E] hover:text-[#FFFFFF]"
                }`}
              >
                FR
              </button>
              <span className="text-[#8A8A8E]/40" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`px-1.5 py-1 transition-colors duration-150 ${
                  locale === "en"
                    ? "font-medium text-[#FFFFFF]"
                    : "font-normal text-[#8A8A8E] hover:text-[#FFFFFF]"
                }`}
              >
                EN
              </button>
            </div>
          </header>

          {/* Voile de transition doux pendant le montage initial du modèle 3D */}
          <div
            aria-hidden={studioReady}
            className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-[#050507] transition-opacity duration-300 ease-out ${
              studioReady ? "opacity-0" : "opacity-100"
            }`}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#8A8A8E]">
                {activeCar.brand}
              </p>
              <p className="text-[20px] font-light tracking-[0.04em] text-[#FFFFFF]">
                {activeCar.name}
              </p>
            </div>
          </div>

          {/* En bas au centre : pastilles rondes de peinture OEM */}
          <div className="pointer-events-none fixed inset-x-0 bottom-7 z-20 flex flex-col items-center gap-3 px-4">
            <div
              role="radiogroup"
              aria-label="Finish"
              className="pointer-events-auto flex items-center gap-3.5"
            >
              {availableSwatches.map((swatch) => {
                const selected = swatch.id === paintId;
                const label = getPaintLabel(swatch.id, locale);
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={label}
                    title={label}
                    onClick={() => setPaintId(swatch.id)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`h-6 w-6 rounded-full transition-transform duration-150 active:scale-[0.94] focus-visible:outline-none ${
                      selected
                        ? "scale-110 ring-2 ring-[#FFFFFF] ring-offset-2 ring-offset-[#050507]"
                        : "opacity-80 ring-1 ring-white/20 hover:opacity-100"
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[11px] font-normal uppercase tracking-[0.14em] text-[#8A8A8E]">
              {getPaintLabel(paintId, locale)}
            </span>
          </div>

          {/* À droite : contrôles flottant directement sur le fond (sans boîte ni bordure) */}
          <aside className="pointer-events-auto fixed right-6 top-20 z-20 flex w-[220px] flex-col gap-6 sm:right-10 sm:top-1/2 sm:w-[248px] sm:-translate-y-1/2">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">
                {activeCar.brand}
              </p>
              <h2 className="mt-1 text-[20px] font-normal tracking-[-0.01em] text-[#FFFFFF]">
                {activeCar.name}
              </h2>
            </div>

            {/* Slider Durée continu : 1 à 14 jours */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="text-[#8A8A8E]">{t.duration}</span>
                <span className="font-medium tabular-nums text-[#FFFFFF]">
                  {formatDurationLabel(days, locale)}
                </span>
              </div>
              <input
                type="range"
                min={MIN_RENTAL_DAYS}
                max={MAX_RENTAL_DAYS}
                step={1}
                aria-label={t.duration}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                style={getSliderTrackStyle(
                  days,
                  MIN_RENTAL_DAYS,
                  MAX_RENTAL_DAYS
                )}
                className="studio-slider"
              />
              <div className="flex justify-between text-[11px] tabular-nums text-[#8A8A8E]">
                {[1, 7, 14].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDays(preset)}
                    className={`transition-colors duration-150 ${
                      days === preset
                        ? "text-[#FFFFFF]"
                        : "hover:text-[#FFFFFF]/80"
                    }`}
                  >
                    {preset} {dayUnitShort}
                  </button>
                ))}
              </div>
            </div>

            {/* Slider Kilométrage continu : 100 km à 1 500 km (pas 50 km) + Illimité */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between text-[12px]">
                <span className="text-[#8A8A8E]">{t.mileage}</span>
                <span className="font-medium tabular-nums text-[#FFFFFF]">
                  {formatMileageLabel(mileageValue, locale)}
                </span>
              </div>
              <input
                type="range"
                min={MIN_MILEAGE_KM}
                max={UNLIMITED_MILEAGE_VALUE}
                step={MILEAGE_STEP_KM}
                aria-label={t.mileage}
                value={mileageValue}
                onChange={(e) => setMileageValue(Number(e.target.value))}
                style={getSliderTrackStyle(
                  mileageValue,
                  MIN_MILEAGE_KM,
                  UNLIMITED_MILEAGE_VALUE
                )}
                className="studio-slider"
              />
              <div className="flex justify-between text-[11px] tabular-nums text-[#8A8A8E]">
                <button
                  type="button"
                  onClick={() => setMileageValue(100)}
                  className={`transition-colors duration-150 ${
                    mileageValue === 100
                      ? "text-[#FFFFFF]"
                      : "hover:text-[#FFFFFF]/80"
                  }`}
                >
                  100 km
                </button>
                <button
                  type="button"
                  onClick={() => setMileageValue(800)}
                  className={`transition-colors duration-150 ${
                    mileageValue === 800
                      ? "text-[#FFFFFF]"
                      : "hover:text-[#FFFFFF]/80"
                  }`}
                >
                  800 km
                </button>
                <button
                  type="button"
                  onClick={() => setMileageValue(UNLIMITED_MILEAGE_VALUE)}
                  className={`transition-colors duration-150 ${
                    mileageValue === UNLIMITED_MILEAGE_VALUE
                      ? "text-[#FFFFFF]"
                      : "hover:text-[#FFFFFF]/80"
                  }`}
                >
                  {unlimitedLabel}
                </button>
              </div>
            </div>

            {/* Prix estimé en direct + Bouton WhatsApp sobre */}
            <div className="flex flex-col gap-3 pt-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-[#8A8A8E]">
                  {t.estimatedTotal}
                </span>
                <span className="text-[26px] font-normal tabular-nums tracking-[-0.02em] text-[#FFFFFF]">
                  {formatPrice(totalPrice, locale)}
                </span>
              </div>

              <button
                type="button"
                disabled={sendingWa}
                onClick={handleWhatsAppRequest}
                className="h-10 w-full rounded-[8px] bg-[#FFFFFF] px-4 text-[12px] font-medium tracking-[0.06em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
              >
                {sendingWa ? t.sending : t.requestWhatsapp}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MODALE LÉGALE RGPD / CGU */}
      {legalModal && (
        <LegalModal
          title={
            legalModal === "rgpd" ? t.landing.rgpdTitle : t.landing.cguTitle
          }
          paragraphs={
            legalModal === "rgpd"
              ? t.landing.rgpdParagraphs
              : t.landing.cguParagraphs
          }
          closeLabel={t.landing.close}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}