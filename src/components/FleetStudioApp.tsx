"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { ShowroomPaywall } from "./ShowroomPaywall";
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
import {
  BookingRecord,
  fetchLiveBookings,
  findOverlappingBooking,
  insertWhatsAppBookingRequest,
  isSupabaseConfigured,
  supabase,
} from "@/lib/supabase";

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

function startOfLocalDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function FleetStudioApp() {
  const [locale, setLocale] = useState<Locale>("fr");
  const [view, setView] = useState<"carousel" | "studio">("carousel");
  const [heroReady, setHeroReady] = useState<boolean>(false);
  const [prewarmStudio, setPrewarmStudio] = useState<boolean>(false);
  const [studioReadyVehicles, setStudioReadyVehicles] = useState<Record<string, boolean>>({});
  const [legalModal, setLegalModal] = useState<"rgpd" | "cgu" | null>(null);
  const [sendingOnboardingWa, setSendingOnboardingWa] = useState(false);
  const [agencyFlow, setAgencyFlow] = useState<
    "idle" | "prompt" | "onboarding" | "paywall"
  >("idle");
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3>(1);
  const [agencyNameInput, setAgencyNameInput] = useState("");
  const [agencyWhatsappInput, setAgencyWhatsappInput] = useState("");
  const [agencyFleetIds, setAgencyFleetIds] = useState<string[]>(() =>
    FLEET.map((c) => c.id)
  );
  const [agencyAvailability, setAgencyAvailability] = useState<string>("7j/7");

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
  const [bookingStart, setBookingStart] = useState<string>(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  });
  const [sendingWa, setSendingWa] = useState(false);

  // Créneaux en direct depuis `bookings` pour le mini-calendrier 3D de chaque voiture
  const [liveBookings, setLiveBookings] = useState<BookingRecord[]>([]);
  const [calendarPage, setCalendarPage] = useState<number>(0);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  const t = COPY[locale];

  const refreshBookings = useCallback(async () => {
    const rows = await fetchLiveBookings();
    setLiveBookings(rows);
  }, []);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings, view, activeCar?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel("studio-live-bookings")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => {
          refreshBookings();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshBookings]);

  // Créneaux filtrés uniquement pour la voiture active dans le configurateur 3D
  const activeCarBookings = useMemo(
    () =>
      activeCar
        ? liveBookings.filter((b) => b.car_id === activeCar.id)
        : [],
    [liveBookings, activeCar]
  );

  // Grille de 14 jours du mini-calendrier en direct pour la voiture active
  const miniCalendarDays = useMemo(() => {
    const base = startOfLocalDay(new Date());
    base.setDate(base.getDate() + calendarPage * 7);

    const parsedStart = new Date(bookingStart);
    const startValid = !Number.isNaN(parsedStart.getTime())
      ? parsedStart
      : new Date();
    const selStartMs = startOfLocalDay(startValid).getTime();
    const selEndMs = selStartMs + Math.max(1, days) * 24 * 60 * 60 * 1000;

    return Array.from({ length: 14 }, (_, idx) => {
      const dayDate = new Date(base);
      dayDate.setDate(base.getDate() + idx);
      const dayStartMs = dayDate.getTime();
      const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000 - 1;

      const overlapping = activeCarBookings.find((b) => {
        const bStart = new Date(b.start_time).getTime();
        const bEnd = new Date(b.end_time).getTime();
        return bStart <= dayEndMs && bEnd >= dayStartMs;
      });

      const isSelected = dayStartMs >= selStartMs && dayStartMs < selEndMs;

      return {
        date: dayDate,
        dayNumber: dayDate.getDate(),
        weekdayShort: dayDate
          .toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
            weekday: "narrow",
          })
          .toUpperCase(),
        monthShort: dayDate.toLocaleDateString(
          locale === "fr" ? "fr-FR" : "en-US",
          { month: "short" }
        ),
        isTaken: Boolean(overlapping),
        status: overlapping?.status ?? null,
        isSelected,
      };
    });
  }, [calendarPage, bookingStart, days, activeCarBookings, locale]);

  // Vérifie en direct si la sélection actuelle chevauche un créneau déjà pris dans `bookings`
  const currentSelectionConflict = useMemo(() => {
    if (!activeCar) return undefined;
    const parsedStart = new Date(bookingStart);
    const startObj = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
    const endObj = new Date(startObj.getTime() + days * 24 * 60 * 60 * 1000);
    return findOverlappingBooking(activeCarBookings, {
      car_id: activeCar.id,
      start_time: startObj.toISOString(),
      end_time: endObj.toISOString(),
    });
  }, [activeCar, activeCarBookings, bookingStart, days]);

  const handleSelectMiniCalendarDay = useCallback(
    (dayDate: Date) => {
      setBookingFeedback(null);
      const current = new Date(bookingStart);
      const hour = !Number.isNaN(current.getTime()) ? current.getHours() : 10;
      const minute = !Number.isNaN(current.getTime()) ? current.getMinutes() : 0;
      const pad = (n: number) => String(n).padStart(2, "0");
      const nextValue = `${dayDate.getFullYear()}-${pad(
        dayDate.getMonth() + 1
      )}-${pad(dayDate.getDate())}T${pad(hour)}:${pad(minute)}`;
      setBookingStart(nextValue);
    },
    [bookingStart]
  );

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

  // Préchargement léger des autres .glb uniquement après l'arrivée complète de la Porsche 3D (zéro lag à l'ouverture)
  useEffect(() => {
    if (!heroReady) return;
    let cancelled = false;
    let idleId: number | undefined;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const runGlbPreload = () => {
      if (cancelled) return;
      import("./studio/VehicleModel")
        .then((mod) => {
          if (cancelled) return;
          for (const car of FLEET) {
            mod.preloadVehicleModel(car.modelPath);
          }
        })
        .catch(() => {});
    };

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (typeof win.requestIdleCallback === "function") {
        idleId = win.requestIdleCallback(runGlbPreload, { timeout: 2500 });
      } else {
        runGlbPreload();
      }
    }, 1800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idleId !== undefined) {
        win.cancelIdleCallback?.(idleId);
      }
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

  const handleSelectStudioCar = useCallback(
    (vehicleIdx: number) => {
      setVirtualIndex(vehicleIdx);
      setPaintId(FLEET[vehicleIdx]?.defaultPaint ?? "lapiz");
      setBookingFeedback(null);
    },
    []
  );

  const handleEnterStudio = useCallback(() => {
    if (view !== "carousel" || !activeCar) return;
    setPaintId(activeCar.defaultPaint);
    setBookingFeedback(null);
    setPrewarmStudio(true);
    setView("studio");
  }, [view, activeCar]);

  const handleBackToCarousel = useCallback(() => {
    setView("carousel");
  }, []);

  const handleHeroReady = useCallback(() => {
    setHeroReady(true);
  }, []);

  const handleSceneReady = useCallback((vehicleId: string) => {
    setStudioReadyVehicles((prev) =>
      prev[vehicleId] ? prev : { ...prev, [vehicleId]: true }
    );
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
    setBookingFeedback(null);

    if (currentSelectionConflict) {
      setBookingFeedback(
        locale === "fr"
          ? "Ce créneau est déjà pris pour ce véhicule. Sélectionnez une date disponible."
          : "This slot is already booked for this vehicle. Please pick an available date."
      );
      return;
    }

    setSendingWa(true);
    try {
      const parsedStart = new Date(bookingStart);
      const startObj = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
      const endObj = new Date(startObj.getTime() + days * 24 * 60 * 60 * 1000);
      const startIso = startObj.toISOString();
      const endIso = endObj.toISOString();
      const estimated = computeDynamicPrice(activeCar, days, mileageValue);

      const insertRes = await insertWhatsAppBookingRequest({
        carId: activeCar.id,
        carName: `${activeCar.brand} ${activeCar.name}`,
        startTime: startIso,
        endTime: endIso,
        paint: paintId,
        totalPrice: estimated,
      });

      if (insertRes.error) {
        setBookingFeedback(insertRes.error);
        await refreshBookings();
        return;
      }

      await refreshBookings();

      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carId: activeCar.id,
          paintId,
          days,
          mileageValue,
          startTime: startIso,
          endTime: endIso,
          skipDbInsert: true,
          locale,
        }),
      });
      const data = await res.json();
      if (data?.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
      setAgencyFlow("prompt");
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
      setAgencyFlow("prompt");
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
  const studioReady = Boolean(studioReadyVehicles[activeCar.id]);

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

        {/* SECTION 2 : CHOISISSEZ VOTRE VOITURE (100% HTML/CSS + IMAGES, ZÉRO 3D) */}
        <section
          id="demo"
          aria-label={t.chooseVehicle}
          className="relative h-[86svh] min-h-[620px] max-h-[920px] w-full scroll-mt-16 overflow-hidden border-y border-[#262626] bg-[#050507] text-[#FFFFFF] select-none"
        >
          {/* Fond studio garage (z-0) — contient déjà la barre LED, le titre et FLEETSTUDIO */}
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

          {/* Léger dégradé sombre tout en bas pour la lisibilité des infos véhicule */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[28%] bg-gradient-to-t from-[#050507]/95 via-[#050507]/55 to-transparent"
          />

          {/* Flèche gauche discrète */}
          {totalVehicles > 1 && (
            <button
              type="button"
              aria-label={t.prevVehicle}
              onClick={() => stepCarousel(-1)}
              className="pointer-events-auto absolute left-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/60 transition-all duration-300 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:left-10"
            >
              <ChevronLeft className="h-7 w-7 stroke-[1.35]" />
            </button>
          )}

          {/* Flèche droite discrète */}
          {totalVehicles > 1 && (
            <button
              type="button"
              aria-label={t.nextVehicle}
              onClick={() => stepCarousel(1)}
              className="pointer-events-auto absolute right-4 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/60 transition-all duration-300 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:right-10"
            >
              <ChevronRight className="h-7 w-7 stroke-[1.35]" />
            </button>
          )}

          {/* Carrousel des 3 voitures alignées sur la ligne de sol (z-10) */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
            <div className="relative flex h-full w-full items-center justify-center translate-y-[11%]">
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
                    : `calc(${Math.sign(offset) * Math.min(Math.abs(offset), 2)} * min(33vw, 440px))`;
                const translateY = isCenter ? "0px" : "-18px";
                const imageSrc = isCenter ? car.frontImage : car.sideImage;

                return (
                  <div
                    key={`${car.id}-${slotIdx}`}
                    style={{
                      transform: `translate3d(${translateX}, ${translateY}, 0)`,
                    }}
                    className={`absolute flex w-[min(54vw,560px)] items-center justify-center will-change-transform ${
                      wrapped ? "transition-none" : "transition-all duration-500 ease-out"
                    } ${
                      isCenter
                        ? "z-20"
                        : isSide
                          ? "z-10"
                          : "z-0 opacity-0 pointer-events-none"
                    }`}
                  >
                    <div
                      onClick={() => {
                        if (!isVisible) return;
                        if (isCenter) {
                          handleEnterStudio();
                        } else {
                          stepCarousel(offset);
                        }
                      }}
                      className={`relative flex w-full flex-col items-center ${
                        wrapped ? "transition-none" : "transition-all duration-500 ease-out"
                      } ${
                        isVisible
                          ? "pointer-events-auto cursor-pointer"
                          : "pointer-events-none"
                      } ${
                        isCenter
                          ? "scale-105 brightness-100 opacity-100"
                          : isSide
                            ? "scale-90 brightness-50 opacity-85 hover:brightness-75"
                            : "scale-75 opacity-0"
                      }`}
                    >
                      {/* Voiture principale posée sur la ligne de sol */}
                      <div className="relative z-10 aspect-[4/3] w-full overflow-hidden">
                        {/* Ombre douce de contact sous les pneus */}
                        <div
                          aria-hidden="true"
                          style={{
                            background:
                              "radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.42) 48%, transparent 74%)",
                          }}
                          className="pointer-events-none absolute bottom-0 left-[12%] right-[12%] z-0 h-[10%] blur-[8px]"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageSrc}
                          alt={`${car.brand} ${car.name}`}
                          draggable={false}
                          className={`relative z-10 h-full w-full translate-y-[14%] object-contain ${
                            isLeft ? "scale-x-[-1]" : ""
                          }`}
                        />
                      </div>

                      {/* Reflet miroir au sol en CSS pur */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none -mt-2 aspect-[4/1.65] w-full select-none overflow-hidden opacity-40 [mask-image:linear-gradient(to_bottom,rgba(0,0,0,0.85)_0%,transparent_65%)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageSrc}
                          alt=""
                          draggable={false}
                          className={`aspect-[4/3] w-full -translate-y-[14%] object-contain scale-y-[-1] ${
                            isLeft ? "scale-x-[-1]" : ""
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Infos véhicule + bouton blanc arrondi CONFIGURER en bas au centre (z-30) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-7 z-30 flex flex-col items-center gap-3.5 px-4 sm:bottom-9">
            <div className="text-center">
              <p className="text-[11px] font-normal uppercase tracking-[0.28em] text-[#A1A1AA]">
                {activeCar.brand}
              </p>
              <h3 className="mt-1 text-[22px] font-medium tracking-[-0.01em] text-[#FFFFFF] sm:text-[26px]">
                {activeCar.name}
              </h3>
              <p className="mt-0.5 text-[12px] font-light tracking-[0.06em] text-[#D4D4D8] sm:text-[13px]">
                {locale === "fr" ? activeCar.specFr : activeCar.specEn} ·{" "}
                {formatPrice(activeCar.basePrice, locale)}/{dayUnitShort}
              </p>
            </div>

            <button
              type="button"
              onClick={handleEnterStudio}
              className="pointer-events-auto h-10 rounded-full bg-[#FFFFFF] px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#050507] transition-all duration-200 hover:bg-[#FFFFFF]/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {t.configure}
            </button>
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

      {/* CANVAS CONFIGURATEUR 3D PERSISTANT (monté une seule fois, jamais détruit ni recréé) */}
      {(prewarmStudio || view === "studio") && (
        <div
          aria-hidden={view !== "studio"}
          className={
            view === "studio"
              ? `pointer-events-auto visible fixed inset-0 z-50 bg-[#050507] opacity-100 transition-[filter,transform] duration-300 ${
                  agencyFlow === "paywall" ? "blur-[4px] scale-[1.01]" : ""
                }`
              : "pointer-events-none invisible fixed inset-0 -z-10 bg-[#050507] opacity-0"
          }
        >
          <StudioScene
            vehicle={activeCar}
            vehicles={FLEET}
            paintId={paintId}
            headlightsOn={true}
            active={view === "studio"}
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

          {/* Header discret du Configurateur 3D : Retour Flotte + Logo FS + Sélecteur Voitures + Switch FR/EN */}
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

            <div className="flex items-center gap-3 sm:gap-5">
              {/* Sélecteur rapide des voitures dans le Studio 3D (chaque voiture affiche son mini-calendrier en direct) */}
              <div className="hidden items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212]/80 p-1 backdrop-blur-sm md:flex">
                {FLEET.map((car, idx) => {
                  const isCurrent = car.id === activeCar.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => handleSelectStudioCar(idx)}
                      className={`rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                        isCurrent
                          ? "bg-[#FFFFFF] font-medium text-[#050507]"
                          : "text-[#A3A3A3] hover:text-[#FFFFFF]"
                      }`}
                    >
                      {car.name}
                    </button>
                  );
                })}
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

          {/* À droite : contrôles studio + mini-calendrier en direct juste au-dessus du bouton "Réserver sur WhatsApp" */}
          <aside className="pointer-events-auto fixed right-6 top-16 z-20 flex max-h-[calc(100dvh-5rem)] w-[248px] flex-col gap-4 overflow-y-auto pr-1 sm:right-10 sm:top-1/2 sm:w-[272px] sm:-translate-y-1/2">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">
                {activeCar.brand}
              </p>
              <h2 className="mt-0.5 text-[20px] font-normal tracking-[-0.01em] text-[#FFFFFF]">
                {activeCar.name}
              </h2>
            </div>

            {/* Sélection Date & Heure de départ pour la réservation */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="studio-booking-start"
                className="text-[12px] text-[#8A8A8E]"
              >
                {locale === "fr" ? "Départ souhaité" : "Pickup date & time"}
              </label>
              <input
                id="studio-booking-start"
                type="datetime-local"
                value={bookingStart}
                onChange={(e) => {
                  setBookingFeedback(null);
                  setBookingStart(e.target.value);
                }}
                className="h-9 w-full rounded-[8px] border border-[#262626] bg-[#121212]/90 px-2.5 text-[12px] text-[#FFFFFF] focus:border-white/50 focus:outline-none"
              />
            </div>

            {/* Slider Durée continu : 1 à 14 jours */}
            <div className="flex flex-col gap-2">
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
                onChange={(e) => {
                  setBookingFeedback(null);
                  setDays(Number(e.target.value));
                }}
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
                    onClick={() => {
                      setBookingFeedback(null);
                      setDays(preset);
                    }}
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
            <div className="flex flex-col gap-2">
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

            {/* MINI-CALENDRIER EN DIRECT PAR VOITURE (JUSTE AU-DESSUS DU BOUTON "RÉSERVER SUR WHATSAPP") */}
            <div className="flex flex-col gap-2 rounded-[8px] border border-[#262626] bg-[#121212]/85 p-3 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#A3A3A3]">
                  <Calendar className="h-3.5 w-3.5 text-[#F5F5F5]" />
                  <span className="truncate font-medium text-[#F5F5F5]">
                    {locale === "fr"
                      ? `Dispo · ${activeCar.name}`
                      : `Live · ${activeCar.name}`}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={calendarPage === 0}
                    onClick={() => setCalendarPage((p) => Math.max(0, p - 1))}
                    aria-label={locale === "fr" ? "Semaine précédente" : "Previous week"}
                    className="flex h-5 w-5 items-center justify-center rounded border border-[#262626] bg-[#0A0A0A] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF] disabled:opacity-30"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarPage((p) => p + 1)}
                    aria-label={locale === "fr" ? "Semaine suivante" : "Next week"}
                    className="flex h-5 w-5 items-center justify-center rounded border border-[#262626] bg-[#0A0A0A] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF]"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {miniCalendarDays.map((slot) => (
                  <button
                    key={slot.date.toISOString()}
                    type="button"
                    disabled={slot.isTaken}
                    onClick={() => handleSelectMiniCalendarDay(slot.date)}
                    title={
                      slot.isTaken
                        ? locale === "fr"
                          ? `${activeCar.name} : créneau déjà pris`
                          : `${activeCar.name}: slot already booked`
                        : `${slot.dayNumber} ${slot.monthShort}`
                    }
                    className={`flex flex-col items-center justify-center rounded-[5px] border py-1 text-center transition-all ${
                      slot.isTaken
                        ? "cursor-not-allowed border-[#262626]/60 bg-[#1A1A1D]/70 text-[#52525B] line-through opacity-55"
                        : slot.isSelected
                          ? "border-[#FFFFFF] bg-[#FFFFFF] font-semibold text-[#050507]"
                          : "border-[#262626] bg-[#0A0A0A]/90 text-[#F5F5F5] hover:border-[#F5F5F5]/45 hover:bg-[#1A1A1A]"
                    }`}
                  >
                    <span className="text-[8px] uppercase leading-none opacity-70">
                      {slot.weekdayShort}
                    </span>
                    <span className="mt-0.5 text-[11px] tabular-nums leading-tight">
                      {slot.dayNumber}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-0.5 text-[10px] text-[#A3A3A3]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm border border-[#262626] bg-[#0A0A0A]" />
                  {locale === "fr" ? "Libre" : "Free"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm bg-[#FFFFFF]" />
                  {locale === "fr" ? "Sélection" : "Selected"}
                </span>
                <span className="inline-flex items-center gap-1 text-[#71717A]">
                  <span className="h-2 w-2 rounded-sm border border-[#262626] bg-[#27272A]" />
                  {locale === "fr" ? "Pris (grisé)" : "Booked"}
                </span>
              </div>
            </div>

            {/* Prix estimé en direct + Bouton "Réserver sur WhatsApp" */}
            <div className="flex flex-col gap-2.5 pt-0.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-[#8A8A8E]">
                  {t.estimatedTotal}
                </span>
                <span className="text-[26px] font-normal tabular-nums tracking-[-0.02em] text-[#FFFFFF]">
                  {formatPrice(totalPrice, locale)}
                </span>
              </div>

              {(bookingFeedback || currentSelectionConflict) && (
                <p className="rounded-[6px] border border-[#262626] bg-[#121212]/90 px-2.5 py-1.5 text-[11px] text-[#A3A3A3]">
                  {bookingFeedback ||
                    (locale === "fr"
                      ? "Créneau grisé détecté sur cette période : choisissez une date libre."
                      : "Selected period overlaps a booked slot: pick a free date.")}
                </p>
              )}

              <button
                type="button"
                disabled={sendingWa || Boolean(currentSelectionConflict)}
                onClick={handleWhatsAppRequest}
                className="h-10 w-full rounded-[8px] bg-[#FFFFFF] px-4 text-[12px] font-medium tracking-[0.06em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {sendingWa ? t.sending : t.requestWhatsapp}
              </button>
            </div>
          </aside>

          {/* Étape 1 du parcours : après clic "Demander sur WhatsApp" -> "Configurer pour mon agence" */}
          {agencyFlow === "prompt" && (
            <div className="pointer-events-auto fixed bottom-6 left-6 z-[60] max-w-sm rounded-xl border border-white/20 bg-[#0B0B0E]/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A3A3A3]">
                    Vous êtes une agence ?
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-[#F5F5F5]">
                    Lancez ce showroom 3D avec vos véhicules, vos tarifs et votre
                    WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAgencyFlow("idle")}
                  aria-label="Fermer"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#262626] text-[#A3A3A3] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOnboardingStep(1);
                  setAgencyFlow("onboarding");
                }}
                className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-4 text-[12px] font-semibold text-[#050507] transition-opacity hover:opacity-90"
              >
                <span>Configurer pour mon agence</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Étape 2 du parcours : onboarding compact (agence, véhicules, dispos) -> "Votre showroom 3D est prêt" */}
          {agencyFlow === "onboarding" && (
            <div className="pointer-events-auto fixed inset-0 z-[65] flex items-center justify-center bg-[#050507]/60 p-4 backdrop-blur-[2px]">
              <div className="relative w-full max-w-md rounded-2xl border border-[#262626] bg-[#0B0B0E]/95 p-5 text-[#F5F5F5] shadow-[0_24px_80px_rgba(0,0,0,0.9)]">
                <button
                  type="button"
                  onClick={() => setAgencyFlow("idle")}
                  aria-label="Fermer"
                  className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#262626] bg-[#141418] text-[#A3A3A3] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>

                <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#A3A3A3]">
                  Configuration agence · 0{onboardingStep} / 03
                </p>

                {onboardingStep === 1 && (
                  <div className="mt-3 flex flex-col gap-3">
                    <h3 className="text-[18px] font-medium text-white">
                      Votre agence
                    </h3>
                    <input
                      type="text"
                      value={agencyNameInput}
                      onChange={(e) => setAgencyNameInput(e.target.value)}
                      placeholder="Nom de l'agence (ex : Prestige Drive)"
                      className="h-10 w-full rounded-lg border border-[#262626] bg-[#121216] px-3 text-[13px] text-white placeholder:text-[#71717A] focus:border-white/50 focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={agencyWhatsappInput}
                      onChange={(e) => setAgencyWhatsappInput(e.target.value)}
                      placeholder="WhatsApp (ex : +33 6 12 34 56 78)"
                      className="h-10 w-full rounded-lg border border-[#262626] bg-[#121216] px-3 text-[13px] text-white placeholder:text-[#71717A] focus:border-white/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setOnboardingStep(2)}
                      className="mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-5 text-[12px] font-semibold text-[#050507] hover:opacity-90"
                    >
                      <span>Choisir mes véhicules</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {onboardingStep === 2 && (
                  <div className="mt-3 flex flex-col gap-2.5">
                    <h3 className="text-[18px] font-medium text-white">
                      Vos véhicules
                    </h3>
                    {FLEET.map((car) => {
                      const checked = agencyFleetIds.includes(car.id);
                      return (
                        <button
                          key={car.id}
                          type="button"
                          onClick={() =>
                            setAgencyFleetIds((prev) =>
                              prev.includes(car.id)
                                ? prev.length > 1
                                  ? prev.filter((id) => id !== car.id)
                                  : prev
                                : [...prev, car.id]
                            )
                          }
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                            checked
                              ? "border-white/60 bg-[#16161C]"
                              : "border-[#262626] bg-[#111115] opacity-60"
                          }`}
                        >
                          <div>
                            <p className="text-[13px] font-medium text-white">
                              {car.brand} {car.name}
                            </p>
                            <p className="text-[11px] text-[#A3A3A3]">
                              {car.basePrice} € / jour
                            </p>
                          </div>
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded border ${
                              checked
                                ? "border-white bg-white text-[#050507]"
                                : "border-[#333] text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          </span>
                        </button>
                      );
                    })}
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setOnboardingStep(1)}
                        className="h-10 rounded-full border border-[#262626] px-4 text-[12px] text-[#A3A3A3] hover:text-white"
                      >
                        Retour
                      </button>
                      <button
                        type="button"
                        onClick={() => setOnboardingStep(3)}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-5 text-[12px] font-semibold text-[#050507] hover:opacity-90"
                      >
                        <span>Configurer mes dispos</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {onboardingStep === 3 && (
                  <div className="mt-3 flex flex-col gap-3">
                    <h3 className="text-[18px] font-medium text-white">
                      Vos disponibilités
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {["7j/7", "Lun - Sam", "Week-end"].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAgencyAvailability(opt)}
                          className={`h-10 rounded-lg border text-[12px] font-medium transition-colors ${
                            agencyAvailability === opt
                              ? "border-white bg-white text-[#050507]"
                              : "border-[#262626] bg-[#121216] text-[#D4D4D8] hover:border-white/40"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    <p className="text-[12px] text-[#A3A3A3]">
                      {agencyNameInput.trim() || "Votre agence"} ·{" "}
                      {agencyFleetIds.length} véhicule(s) · {agencyAvailability}
                    </p>
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setOnboardingStep(2)}
                        className="h-10 rounded-full border border-[#262626] px-4 text-[12px] text-[#A3A3A3] hover:text-white"
                      >
                        Retour
                      </button>
                      <button
                        type="button"
                        onClick={() => setAgencyFlow("paywall")}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-5 text-[12px] font-semibold text-[#050507] hover:opacity-90"
                      >
                        <span>Votre showroom 3D est prêt</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Étape 3 : Paywall sombre compact par-dessus le vrai garage 3D légèrement flouté */}
          <ShowroomPaywall
            open={agencyFlow === "paywall"}
            onClose={() => setAgencyFlow("idle")}
            agencyName={agencyNameInput.trim() || "Mon Agence"}
            whatsappPhone={agencyWhatsappInput.trim()}
          />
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