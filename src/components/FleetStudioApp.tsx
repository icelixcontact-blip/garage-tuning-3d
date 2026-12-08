"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const SHOWROOM_BG_WEBP = "/cars/showroom-bg.webp";

const ShowroomCarouselScene = dynamic(
  () =>
    import("./studio/ShowroomCarouselScene").then(
      (m) => m.ShowroomCarouselScene
    ),
  { ssr: false }
);

const StudioScene = dynamic(
  () => import("./studio/StudioScene").then((m) => m.StudioScene),
  { ssr: false }
);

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

  // Diffère le montage WebGL d'un tick pour que le navigateur peigne d'abord le garage WebP + l'interface
  const [mountShowroomCanvas, setMountShowroomCanvas] = useState<boolean>(false);

  // États d'entrée du Showroom 3D (écran d'accueil uniquement)
  const [showroomReady, setShowroomReady] = useState<boolean>(false);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<number>(8);

  // État du Configurateur 3D préchauffé en arrière-plan (vue studio d'origine conservée à l'identique)
  const [studioReadyVehicleId, setStudioReadyVehicleId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setMountShowroomCanvas(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const totalVehicles = FLEET.length;

  // Duplication virtuelle pour < 4 véhicules afin de garantir 3 voitures alignées + boucle fluide modulo sans saut
  const carouselSlots = useMemo(() => {
    if (totalVehicles <= 1) return FLEET;
    if (totalVehicles < 4) return [...FLEET, ...FLEET];
    return FLEET;
  }, [totalVehicles]);

  const slotCount = carouselSlots.length;
  const [virtualIndex, setVirtualIndex] = useState<number>(DEFAULT_CAR_INDEX);
  const activeIndexRef = useRef<number>(DEFAULT_CAR_INDEX);

  const activeIndex =
    totalVehicles > 0
      ? ((virtualIndex % totalVehicles) + totalVehicles) % totalVehicles
      : 0;
  const activeCar = FLEET[activeIndex];

  // Met à jour le véhicule du configurateur préchauffé uniquement après 450ms d'inactivité sur les flèches
  // (ou immédiatement à l'ouverture du configurateur) pour garder 0 freeze au clic sur < ou >
  const [studioVehicleIndex, setStudioVehicleIndex] = useState<number>(activeIndex);
  useEffect(() => {
    if (view === "studio") {
      setStudioVehicleIndex(activeIndex);
      return;
    }
    const timer = window.setTimeout(() => {
      setStudioVehicleIndex(activeIndex);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeIndex, view]);
  const studioCar = FLEET[studioVehicleIndex] ?? activeCar;

  // Configuration Studio 3D
  const [paintId, setPaintId] = useState<PaintKey>(
    activeCar?.defaultPaint ?? "lapiz"
  );
  const [days, setDays] = useState<number>(1);
  const [mileageValue, setMileageValue] = useState<number>(250);
  const [sendingWa, setSendingWa] = useState(false);

  const t = COPY[locale];

  const stepCarousel = useCallback(
    (delta: number) => {
      if (view !== "carousel" || slotCount <= 1) return;
      const next = ((activeIndexRef.current + delta) % slotCount + slotCount) % slotCount;
      activeIndexRef.current = next;
      setVirtualIndex(next);
      const nextVehicleIdx = ((next % totalVehicles) + totalVehicles) % totalVehicles;
      setPaintId(FLEET[nextVehicleIdx].defaultPaint);
    },
    [slotCount, totalVehicles, view]
  );

  const handleEnterStudio = useCallback(() => {
    if (view !== "carousel" || !activeCar) return;
    setStudioVehicleIndex(activeIndex);
    setPaintId(activeCar.defaultPaint);
    setView("studio");
  }, [view, activeCar, activeIndex]);

  const handleBackToCarousel = useCallback(() => {
    setView("carousel");
  }, []);

  const handleSelectOffset = useCallback(
    (offset: number) => {
      if (view !== "carousel") return;
      if (offset === 0) {
        handleEnterStudio();
      } else {
        stepCarousel(offset);
      }
    },
    [view, handleEnterStudio, stepCarousel]
  );

  const handleLoadProgress = useCallback((progress: number, active: boolean) => {
    setLoadProgress((prev) => {
      const next =
        !active && progress >= 100
          ? 100
          : Math.max(8, Math.min(99, progress));
      return Math.max(prev, next);
    });
  }, []);

  const handleShowroomReady = useCallback(() => {
    setLoadProgress(100);
    setShowroomReady(true);
  }, []);

  const handleStudioSceneReady = useCallback((vehicleId: string) => {
    setStudioReadyVehicleId(vehicleId);
  }, []);

  // Marge de 200ms après chargement complet pour une révélation fluide sans saccade
  useEffect(() => {
    if (!showroomReady || revealed) return;
    const timer = window.setTimeout(() => {
      setRevealed(true);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [showroomReady, revealed]);

  // Navigation clavier sur le showroom 3D (active une fois la scène révélée)
  useEffect(() => {
    if (view !== "carousel" || !revealed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") stepCarousel(-1);
      if (e.key === "ArrowRight") stepCarousel(1);
      if (e.key === "Enter") handleEnterStudio();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, revealed, stepCarousel, handleEnterStudio]);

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

  if (!activeCar) return null;

  const totalPrice = computeDynamicPrice(activeCar, days, mileageValue);
  const dayUnitShort = locale === "fr" ? "j" : "d";
  const unlimitedLabel = locale === "fr" ? "Illimité" : "Unlimited";

  const availableSwatches = PAINT_SWATCHES.filter((s) =>
    activeCar.colors.includes(s.id)
  );
  const studioReady = studioReadyVehicleId === activeCar.id;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#050507] text-[#FFFFFF] select-none">
      {/* Néon LED horizontal blanc au plafond (uniquement dans le Configurateur 3D d'origine) */}
      {view === "studio" && (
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
      )}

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

      {/* SCÈNE ACCUEIL PERSISTANTE (jamais démontée, mise en pause GPU à 0% dans le configurateur) */}
      <div
        aria-hidden={view !== "carousel"}
        className={`absolute inset-0 z-10 ${
          view === "carousel"
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none invisible"
        }`}
      >
        {/* Décor garage 2D affiché immédiatement : assombri et légèrement dézoomé pendant le chargement, puis révélé en 900ms */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={SHOWROOM_BG_WEBP}
          alt=""
          aria-hidden="true"
          draggable={false}
          fetchPriority="high"
          decoding="sync"
          style={{
            filter: revealed ? "brightness(1)" : "brightness(0.45)",
            transform: revealed ? "scale(1)" : "scale(1.04)",
            transition:
              "filter 900ms cubic-bezier(0.22, 1, 0.36, 1), transform 900ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="pointer-events-none fixed inset-0 z-0 h-full w-full object-cover object-center will-change-transform"
        />

        {/* Léger éclat d'allumage sur le néon du garage au moment de la révélation */}
        <div
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(ellipse 46% 10% at 50% 22%, rgba(220, 238, 255, 0.22) 0%, rgba(180, 215, 255, 0.06) 45%, transparent 75%)",
            opacity: revealed ? 1 : 0,
            transition: "opacity 900ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="pointer-events-none fixed inset-0 z-[5]"
        />

        {/* Showroom 3D transparent superposé au garage */}
        <div
          style={{
            opacity: revealed ? 1 : 0,
            transition: "opacity 900ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={`absolute inset-0 z-10 ${
            revealed && view === "carousel" ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {mountShowroomCanvas && (
            <ShowroomCarouselScene
              slots={carouselSlots}
              activeIndexRef={activeIndexRef}
              revealed={revealed}
              paused={view !== "carousel"}
              onSelectOffset={handleSelectOffset}
              onProgress={handleLoadProgress}
              onReady={handleShowroomReady}
            />
          )}
        </div>
      </div>

      {/* SCÈNE CONFIGURATEUR 3D D'ORIGINE PRÉCHAUFFÉE EN ARRIÈRE-PLAN (ouverture instantanée au clic sur CONFIGURER) */}
      {(revealed || view === "studio") && (
        <div
          aria-hidden={view !== "studio"}
          className={`absolute inset-0 z-10 ${
            view === "studio"
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none invisible"
          }`}
        >
          <StudioScene
            vehicle={view === "studio" ? activeCar : studioCar}
            paintId={paintId}
            headlightsOn={true}
            active={view === "studio"}
            onReady={handleStudioSceneReady}
          />
        </div>
      )}

      {/* ÉCRAN 1 : OVERLAY ACCUEIL SHOWROOM */}
      {view === "carousel" && (
        <>

          {/* Mise en scène d'attente dans le garage pendant le chargement des .glb (disparaît en 300ms) */}
          <div
            aria-hidden={revealed}
            className={`pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center gap-4 px-6 transition-opacity duration-300 ease-out ${
              revealed ? "opacity-0" : "opacity-100"
            }`}
          >
            <p className="text-center text-[11px] font-light uppercase tracking-[0.32em] text-[#FFFFFF]/85 sm:text-[13px]">
              {locale === "fr"
                ? "PRÉPARATION DE VOS BOLIDES..."
                : "PREPARING YOUR VEHICLES..."}
            </p>
            <div className="relative h-[1.5px] w-[min(240px,62vw)] overflow-hidden rounded-full bg-white/15">
              <div
                style={{
                  width: `${Math.round(loadProgress)}%`,
                  boxShadow:
                    "0 0 10px rgba(255,255,255,0.9), 0 0 22px rgba(190,225,255,0.65)",
                }}
                className="h-full rounded-full bg-[#FFFFFF] transition-[width] duration-300 ease-out"
              />
            </div>
          </div>

          {/* Interface Showroom (masquée pendant le chargement, révélée après le fondu) */}
          <section
            aria-label={t.chooseVehicle}
            aria-hidden={!revealed}
            style={{
              opacity: revealed ? 1 : 0,
              transition: "opacity 700ms cubic-bezier(0.22, 1, 0.36, 1) 180ms",
            }}
            className="pointer-events-none relative z-20 flex h-full w-full flex-col justify-between pb-9 pt-20 sm:pt-22"
          >
            {/* Dégradé noir subtil tout en bas pour garder le nom et le bouton CONFIGURER lisibles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[30vh] bg-gradient-to-t from-[#020203]/95 via-[#020203]/55 to-transparent"
            />

            {/* Titre centré en haut */}
            <div className="relative z-20 mt-2 text-center">
              <h1 className="text-[14px] font-light tracking-[0.34em] text-[#FFFFFF]/92 sm:text-[17px]">
                {t.chooseVehicle}
              </h1>
            </div>

            {/* Flèche gauche */}
            {totalVehicles > 1 && (
              <button
                type="button"
                aria-label={t.prevVehicle}
                onClick={() => stepCarousel(-1)}
                className={`${
                  revealed ? "pointer-events-auto" : "pointer-events-none"
                } absolute left-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:left-10`}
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
                className={`${
                  revealed ? "pointer-events-auto" : "pointer-events-none"
                } absolute right-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-[#A1A1AA] transition-colors duration-150 hover:text-[#FFFFFF] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:right-10`}
              >
                <ChevronRight className="h-7 w-7 stroke-[1.35]" />
              </button>
            )}

            {/* Infos véhicule + bouton blanc sobre CONFIGURER en bas au centre */}
            <div className="relative z-20 flex flex-col items-center gap-3.5">
              <div className="text-center">
                <p className="text-[11px] font-normal uppercase tracking-[0.26em] text-[#A1A1AA]">
                  {activeCar.brand}
                </p>
                <h2 className="mt-1 text-[22px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[26px]">
                  {activeCar.name}
                </h2>
                <p className="mt-0.5 text-[12px] font-light tracking-[0.06em] text-[#A1A1AA]">
                  {locale === "fr" ? activeCar.specFr : activeCar.specEn} ·{" "}
                  {formatPrice(activeCar.basePrice, locale)}/
                  {dayUnitShort}
                </p>
              </div>

              <button
                type="button"
                onClick={handleEnterStudio}
                className={`${
                  revealed ? "pointer-events-auto" : "pointer-events-none"
                } h-10 rounded-[8px] bg-[#FFFFFF] px-7 text-[11px] font-medium tracking-[0.22em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
              >
                {t.configure}
              </button>
            </div>
          </section>
        </>
      )}

      {/* ÉCRAN 2 : INTERFACE CONFIGURATEUR 3D D'ORIGINE (CONSERVÉE À L'IDENTIQUE) */}
      {view === "studio" && (
        <>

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
        </>
      )}
    </main>
  );
}
