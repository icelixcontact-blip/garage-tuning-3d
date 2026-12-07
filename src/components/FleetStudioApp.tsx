"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { FleetLogo } from "./FleetLogo";
import {
  DEFAULT_CAR_INDEX,
  FLEET,
  MAX_RENTAL_DAYS,
  MILEAGE_STEP_KM,
  MIN_MILEAGE_KM,
  MIN_RENTAL_DAYS,
  PAINT_SWATCHES,
  PaintKey,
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

function getSliderTrackStyle(value: number, min: number, max: number): React.CSSProperties {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return {
    background: `linear-gradient(to right, rgba(255, 255, 255, 0.85) ${pct}%, rgba(255, 255, 255, 0.18) ${pct}%)`,
  };
}

export function FleetStudioApp() {
  const [locale, setLocale] = useState<Locale>("fr");
  const [view, setView] = useState<"carousel" | "waiting" | "fading" | "studio">("carousel");
  const [activeIndex, setActiveIndex] = useState<number>(DEFAULT_CAR_INDEX);
  const [readyCarId, setReadyCarId] = useState<string | null>(null);

  // État calibré d'allumage des phares
  const [litIndex, setLitIndex] = useState<number | null>(null);
  const [lightFadeMs, setLightFadeMs] = useState<number>(450);
  const timersRef = useRef<number[]>([]);
  const revealTimerRef = useRef<number | null>(null);

  // Configuration Studio 3D
  const activeCar = FLEET[activeIndex];
  const [paintId, setPaintId] = useState<PaintKey>(FLEET[DEFAULT_CAR_INDEX].defaultPaint);
  const [days, setDays] = useState<number>(1);
  const [mileageValue, setMileageValue] = useState<number>(250);
  const [sendingWa, setSendingWa] = useState(false);

  const t = COPY[locale];

  const clearLightTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  // À l'ouverture : précharge immédiatement le modèle central (priorité absolue) + allumage phares carrousel
  useEffect(() => {
    import("./studio/VehicleModel").then((m) => {
      m.preloadVehicleModel(FLEET[DEFAULT_CAR_INDEX].modelPath);
    });
    for (const car of FLEET) {
      for (const src of [
        car.carouselOff,
        car.carouselOn,
        `/carousel/${car.id}-left.webp`,
        `/carousel/${car.id}-right.webp`,
      ]) {
        const img = new window.Image();
        img.src = src;
      }
    }

    clearLightTimers();
    setLitIndex(null);
    const id = window.setTimeout(() => {
      setLightFadeMs(450);
      setLitIndex(DEFAULT_CAR_INDEX);
    }, 150);
    timersRef.current.push(id);
    return () => {
      clearLightTimers();
      clearRevealTimer();
    };
  }, [clearLightTimers, clearRevealTimer]);

  const startRevealFade = useCallback(() => {
    clearRevealTimer();
    setLightFadeMs(200);
    setLitIndex(activeIndex);
    setView("fading");
    revealTimerRef.current = window.setTimeout(() => {
      setView("studio");
      revealTimerRef.current = null;
    }, 250);
  }, [activeIndex, clearRevealTimer]);

  const handleSceneReady = useCallback(
    (vehicleId: string) => {
      setReadyCarId(vehicleId);
      // Une fois la voiture centrale prête, précharge le reste de la flotte en arrière-plan
      import("./studio/VehicleModel").then((m) => {
        for (const car of FLEET) {
          if (car.modelPath !== FLEET[DEFAULT_CAR_INDEX].modelPath) {
            m.preloadVehicleModel(car.modelPath);
          }
        }
      });
    },
    []
  );

  // Si l'utilisateur avait cliqué "CONFIGURER" avant la fin du premier rendu 3D, déclenche le fondu dès que prêt
  useEffect(() => {
    if (view === "waiting" && readyCarId === activeCar.id) {
      startRevealFade();
    }
  }, [view, readyCarId, activeCar.id, startRevealFade]);

  // Changement de véhicule (glissement 550ms + extinction immédiate 150ms + allumage délai 150ms / durée 400ms)
  const selectCarouselCar = useCallback(
    (nextIdx: number) => {
      if (view !== "carousel") return;
      const normalized = (nextIdx + FLEET.length) % FLEET.length;
      if (normalized === activeIndex) return;

      clearLightTimers();
      setLightFadeMs(150);
      setLitIndex(null);

      setActiveIndex(normalized);
      setPaintId(FLEET[normalized].defaultPaint);

      const onTimer = window.setTimeout(() => {
        setLightFadeMs(400);
        setLitIndex(normalized);
      }, 150);
      timersRef.current.push(onTimer);
    },
    [activeIndex, clearLightTimers, view]
  );

  const handleEnterStudio = useCallback(() => {
    if (view !== "carousel") return;
    setPaintId(activeCar.defaultPaint);
    if (readyCarId === activeCar.id) {
      startRevealFade();
    } else {
      setView("waiting");
    }
  }, [view, activeCar.defaultPaint, activeCar.id, readyCarId, startRevealFade]);

  // Navigation clavier sur le carrousel
  useEffect(() => {
    if (view !== "carousel") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") selectCarouselCar(activeIndex - 1);
      if (e.key === "ArrowRight") selectCarouselCar(activeIndex + 1);
      if (e.key === "Enter") handleEnterStudio();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, activeIndex, selectCarouselCar, handleEnterStudio]);

  const handleBackToCarousel = () => {
    clearRevealTimer();
    setView("carousel");
    clearLightTimers();
    setLitIndex(null);
    const id = window.setTimeout(() => {
      setLightFadeMs(400);
      setLitIndex(activeIndex);
    }, 150);
    timersRef.current.push(id);
  };

  async function handleWhatsAppRequest() {
    if (sendingWa) return;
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

  const totalPrice = computeDynamicPrice(activeCar, days, mileageValue);
  const studioActive = view === "fading" || view === "studio";
  const dayUnitShort = locale === "fr" ? "j" : "d";
  const unlimitedLabel = locale === "fr" ? "Illimité" : "Unlimited";

  const prevIndexRef = useRef<number>(DEFAULT_CAR_INDEX);
  useEffect(() => {
    prevIndexRef.current = activeIndex;
  }, [activeIndex]);

  const getCircularOffset = (idx: number, baseIdx: number) => {
    const raw = (idx - baseIdx + FLEET.length) % FLEET.length;
    return raw > Math.floor(FLEET.length / 2) ? raw - FLEET.length : raw;
  };

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#050507] text-[#FFFFFF] select-none">
      {/* Néon LED horizontal blanc au plafond (visible en haut + reflété sur la carrosserie 3D) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-9 z-30 flex justify-center sm:top-10"
      >
        <div
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.92) 7%, #FFFFFF 50%, rgba(255,255,255,0.92) 93%, transparent 100%)",
          }}
          className="h-[2.5px] w-[min(700px,56vw)] rounded-full shadow-[0_0_18px_3px_rgba(255,255,255,0.78),0_0_44px_8px_rgba(220,235,255,0.28)]"
        />
      </div>

      {/* Header discret commun : Logo FS + Retour Flotte + Switch FR/EN */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between px-6 sm:px-10">
        <div className="flex items-center gap-6">
          {view === "studio" ? (
            <button
              type="button"
              onClick={handleBackToCarousel}
              className="inline-flex h-9 items-center gap-2 text-[13px] font-normal tracking-[0.06em] text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
            >
              <ArrowLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              <span>{t.backToFleet}</span>
            </button>
          ) : null}
          <FleetLogo />
        </div>

        {/* Switch international FR / EN discret */}
        <div
          role="group"
          aria-label="Language"
          className="flex items-center gap-2 text-[12px] tracking-[0.14em]"
        >
          <button
            type="button"
            onClick={() => setLocale("fr")}
            className={`px-1.5 py-1 transition-colors duration-150 ${
              locale === "fr" ? "font-medium text-[#FFFFFF]" : "font-normal text-[#8A8A8E] hover:text-[#FFFFFF]"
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
              locale === "en" ? "font-medium text-[#FFFFFF]" : "font-normal text-[#8A8A8E] hover:text-[#FFFFFF]"
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* COUCHE STUDIO 3D : déjà montée et pré-rendue en arrière-plan pour un affichage instantané */}
      <div
        className={`absolute inset-0 z-10 ${
          studioActive ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <StudioScene
          vehicle={activeCar}
          paintId={paintId}
          headlightsOn={true}
          active={studioActive}
          onReady={handleSceneReady}
        />
      </div>

      {/* ÉCRAN 1 : CARROUSEL SHOWROOM 3 VOITURES (.webp) — fondu puis transition zoom fluide vers Studio 3D */}
      {view !== "studio" && (
        <section
          aria-label={t.chooseVehicle}
          className={`relative z-20 flex h-full w-full flex-col justify-between bg-[#050507] pb-9 pt-20 transition-opacity duration-[250ms] ease-out sm:pt-22 ${
            view === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          {/* Légère nappe de sol béton gris anthracite très sombre sous les 3 véhicules */}
          <div
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(ellipse 80% 70% at 50% 100%, rgba(30, 33, 40, 0.44) 0%, rgba(12, 14, 18, 0.18) 58%, transparent 100%)",
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[38vh]"
          />

          {/* Titre centré en haut en lettres fines blanches sous le néon */}
          <div className="relative z-30 text-center">
            <h1 className="text-[14px] font-light tracking-[0.34em] text-[#FFFFFF]/92 sm:text-[17px]">
              {t.chooseVehicle}
            </h1>
          </div>

          {/* Scène showroom pleine hauteur centrée exactement comme le Canvas 3D */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
            {/* Flèche gauche fine */}
            <button
              type="button"
              aria-label={t.prevVehicle}
              onClick={() => selectCarouselCar(activeIndex - 1)}
              className="pointer-events-auto absolute left-4 z-30 flex h-11 w-11 items-center justify-center text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:left-10"
            >
              <ChevronLeft className="h-6 w-6 stroke-[1.25]" />
            </button>

            {/* Flèche droite fine */}
            <button
              type="button"
              aria-label={t.nextVehicle}
              onClick={() => selectCarouselCar(activeIndex + 1)}
              className="pointer-events-auto absolute right-4 z-30 flex h-11 w-11 items-center justify-center text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:right-10"
            >
              <ChevronRight className="h-6 w-6 stroke-[1.25]" />
            </button>

            {/* 3 voitures visibles : centrale allumée de face + latérales 3/4 vers l'intérieur dans la pénombre */}
            <div className="relative flex h-full w-full items-center justify-center">
              {FLEET.map((car, idx) => {
                const offset = getCircularOffset(idx, activeIndex);
                const prevOffset = getCircularOffset(idx, prevIndexRef.current);
                const wrapped = Math.abs(offset - prevOffset) > 1;
                const isCenter = offset === 0;
                const isLit = litIndex === idx;
                const sideSrc =
                  offset < 0
                    ? `/carousel/${car.id}-left.webp`
                    : `/carousel/${car.id}-right.webp`;

                return (
                  <div
                    key={car.id}
                    onClick={() => {
                      if (isCenter) {
                        handleEnterStudio();
                      } else {
                        selectCarouselCar(idx);
                      }
                    }}
                    style={{
                      transform: `translate3d(calc(${offset} * min(31vw, 445px)), ${
                        isCenter ? "-8px" : "-18px"
                      }, 0) scale(${isCenter ? 1 : 0.8})`,
                      opacity: isCenter ? 1 : 0.9,
                      zIndex: isCenter ? 20 : 10,
                      transitionProperty: wrapped ? "none" : "transform, opacity",
                      ...(isCenter
                        ? {}
                        : {
                            WebkitMaskImage:
                              "radial-gradient(ellipse 72% 84% at 50% 56%, #000 56%, transparent 94%)",
                            maskImage:
                              "radial-gradient(ellipse 72% 84% at 50% 56%, #000 56%, transparent 94%)",
                          }),
                    }}
                    className="pointer-events-auto absolute flex w-[min(100vw,160dvh)] cursor-pointer items-center justify-center duration-[550ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)]"
                  >
                    <div className="relative aspect-[16/10] w-full">
                      {isCenter ? (
                        <>
                          {/* Voiture centrale : phares éteints */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={car.carouselOff}
                            alt={`${car.brand} ${car.name}`}
                            draggable={false}
                            className="absolute inset-0 h-full w-full object-contain"
                          />
                          {/* Surcouche : phares allumés + double faisceau reflété au sol */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={car.carouselOn}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            style={{
                              opacity: isLit ? 1 : 0,
                              transition: `opacity ${lightFadeMs}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                            }}
                            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                          />
                        </>
                      ) : (
                        /* Voitures latérales : 3/4 vers l'intérieur, phares éteints, pénombre showroom */
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sideSrc}
                          alt={`${car.brand} ${car.name}`}
                          draggable={false}
                          className="absolute inset-0 h-full w-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Nom du modèle + bouton blanc sobre CONFIGURER en bas au centre */}
          <div className="relative z-30 flex flex-col items-center gap-3.5">
            <div className="text-center">
              <p className="text-[11px] font-normal uppercase tracking-[0.26em] text-[#8A8A8E]">
                {activeCar.brand}
              </p>
              <h2 className="mt-1 text-[22px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[26px]">
                {activeCar.name}
              </h2>
              <p className="mt-0.5 text-[12px] font-light tracking-[0.06em] text-[#8A8A8E]">
                {locale === "fr" ? activeCar.specFr : activeCar.specEn}
              </p>
            </div>

            <button
              type="button"
              onClick={handleEnterStudio}
              disabled={view !== "carousel"}
              className="h-10 rounded-[8px] bg-[#FFFFFF] px-7 text-[11px] font-medium tracking-[0.22em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {t.configure}
            </button>
          </div>
        </section>
      )}

      {/* ÉCRAN 2 : HUD MINIMALISTE DU STUDIO 3D (zéro carte encadrée, flottant sur le fond) */}
      {view === "studio" && (
        <>
          {/* En bas au centre : pastilles rondes de peinture OEM */}
          <div className="pointer-events-none fixed inset-x-0 bottom-7 z-20 flex flex-col items-center gap-3 px-4">
            <div
              role="radiogroup"
              aria-label="Finish"
              className="pointer-events-auto flex items-center gap-3.5"
            >
              {PAINT_SWATCHES.map((swatch) => {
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
            <span className="text-[11px] font-normal tracking-[0.14em] text-[#8A8A8E] uppercase">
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
                style={getSliderTrackStyle(days, MIN_RENTAL_DAYS, MAX_RENTAL_DAYS)}
                className="studio-slider"
              />
              <div className="flex justify-between text-[11px] tabular-nums text-[#8A8A8E]">
                {[1, 7, 14].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDays(preset)}
                    className={`transition-colors duration-150 ${
                      days === preset ? "text-[#FFFFFF]" : "hover:text-[#FFFFFF]/80"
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
                    mileageValue === 100 ? "text-[#FFFFFF]" : "hover:text-[#FFFFFF]/80"
                  }`}
                >
                  100 km
                </button>
                <button
                  type="button"
                  onClick={() => setMileageValue(800)}
                  className={`transition-colors duration-150 ${
                    mileageValue === 800 ? "text-[#FFFFFF]" : "hover:text-[#FFFFFF]/80"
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
                <span className="text-[12px] text-[#8A8A8E]">{t.estimatedTotal}</span>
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
        </>
      )}
    </main>
  );
}