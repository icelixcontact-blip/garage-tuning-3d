"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { ShowroomPaywall } from "./ShowroomPaywall";
import {
  AgencyAccountScreen,
  AgencyAuthInfo,
  AgencyTransitionScreen,
  AgencyVehicleConfig,
  AgencyVehicleSelectionScreen,
  MileageTierKey,
  OAUTH_DRAFT_STORAGE_KEY,
  OAUTH_RESUME_STORAGE_KEY,
  createDefaultVehicleConfig,
  getDisplayAgencyName,
} from "./AgencyOnboardingFlow";
import { FleetLogo } from "./FleetLogo";
import {
  LandingActionSection,
  LandingFooter,
  type LegalKind,
  CONTACT_EMAIL,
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
  loadOnboardingDraft,
  saveOnboardingDraft,
  slugifyAgencyName,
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

function formatDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type AgencyFlowStep =
  | "idle"
  | "account"
  | "vehicles"
  | "studio-edit"
  | "transition"
  | "paywall";

export function FleetStudioApp() {
  const [locale, setLocale] = useState<Locale>("fr");
  const [view, setView] = useState<"carousel" | "studio">("carousel");
  const [heroReady, setHeroReady] = useState<boolean>(false);
  const [prewarmStudio, setPrewarmStudio] = useState<boolean>(false);
  const [studioReadyVehicles, setStudioReadyVehicles] = useState<
    Record<string, boolean>
  >({});
  const [legalModal, setLegalModal] = useState<LegalKind | null>(null);

  const [agencyFlow, setAgencyFlow] = useState<AgencyFlowStep>("idle");
  const [demoPopupVisible, setDemoPopupVisible] = useState(false);
  const [demoPopupDismissed, setDemoPopupDismissed] = useState(false);
  const [agencyNameInput, setAgencyNameInput] = useState("");
  const [agencyDialCode, setAgencyDialCode] = useState("+33");
  const [agencyWhatsappInput, setAgencyWhatsappInput] = useState("");
  const [agencyLogoDataUrl, setAgencyLogoDataUrl] = useState<string | null>(null);
  const [agencyAuth, setAgencyAuth] = useState<AgencyAuthInfo | null>(null);
  const [agencyFleetIds, setAgencyFleetIds] = useState<string[]>(() =>
    FLEET.map((c) => c.id)
  );
  const [agencyVehicleConfigs, setAgencyVehicleConfigs] = useState<
    Record<string, AgencyVehicleConfig>
  >(() => {
    const initial: Record<string, AgencyVehicleConfig> = {};
    for (const car of FLEET) {
      initial[car.id] = createDefaultVehicleConfig(car);
    }
    return initial;
  });

  const totalVehicles = FLEET.length;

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

  const [liveBookings, setLiveBookings] = useState<BookingRecord[]>([]);
  const [calendarPage, setCalendarPage] = useState<number>(0);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  const t = COPY[locale];

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const hash = window.location.hash || "";
      if (
        sp.has("code") ||
        sp.has("error") ||
        hash.includes("access_token=") ||
        hash.includes("error=")
      ) {
        window.location.replace(
          `/auth/callback${window.location.search}${window.location.hash}`
        );
        return;
      }
    }

    const draft = loadOnboardingDraft();
    if (draft.agencyName) {
      setAgencyNameInput(draft.agencyName);
    }
    if (draft.dialCode) {
      setAgencyDialCode(draft.dialCode);
    }
    if (draft.whatsappNumber) {
      setAgencyWhatsappInput(draft.whatsappNumber);
    }
    if (draft.logoDataUrl) {
      setAgencyLogoDataUrl(draft.logoDataUrl);
    }

    if (!isSupabaseConfigured) return;

    const resumeGoogleIfNeeded = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data?.session?.user;
      if (!user) return;

      const provider =
        user.app_metadata?.provider === "google" ? "google" : "email";
      const metaName =
        typeof user.user_metadata?.agency_name === "string"
          ? user.user_metadata.agency_name
          : "";
      const metaWa =
        typeof user.user_metadata?.whatsapp_phone === "string"
          ? user.user_metadata.whatsapp_phone
          : "";

      setAgencyAuth({
        userId: user.id,
        email: user.email || "",
        provider,
      });

      if (metaName) setAgencyNameInput(metaName);
      if (metaWa) setAgencyWhatsappInput(metaWa);

      if (
        typeof window !== "undefined" &&
        window.sessionStorage.getItem(OAUTH_RESUME_STORAGE_KEY) === "1"
      ) {
        window.sessionStorage.removeItem(OAUTH_RESUME_STORAGE_KEY);
        const savedOAuthDraft = window.sessionStorage.getItem(
          OAUTH_DRAFT_STORAGE_KEY
        );
        if (savedOAuthDraft) {
          try {
            const parsed = JSON.parse(savedOAuthDraft) as {
              agencyName?: string;
              dialCode?: string;
              whatsapp?: string;
            };
            if (parsed.agencyName && !metaName) {
              setAgencyNameInput(parsed.agencyName);
            }
            if (parsed.dialCode) {
              setAgencyDialCode(parsed.dialCode);
            }
            if (parsed.whatsapp && !metaWa) {
              setAgencyWhatsappInput(parsed.whatsapp);
            }
          } catch {
            // Ignore
          }
          window.sessionStorage.removeItem(OAUTH_DRAFT_STORAGE_KEY);
        }
        setPrewarmStudio(true);
        setView("studio");
        setAgencyFlow("account");
        if (window.location.search.includes("oauth=resume")) {
          window.history.replaceState(null, "", window.location.pathname);
        }
      }
    };

    resumeGoogleIfNeeded();
  }, []);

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

  const activeCarBookings = useMemo(
    () =>
      activeCar
        ? liveBookings.filter((b) => b.car_id === activeCar.id)
        : [],
    [liveBookings, activeCar]
  );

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
        dateKey: formatDateKey(dayDate),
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

  const currentSelectionConflict = useMemo(() => {
    if (!activeCar) return undefined;
    const parsedStart = new Date(bookingStart);
    const startObj = Number.isNaN(parsedStart.getTime())
      ? new Date()
      : parsedStart;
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

  useEffect(() => {
    if (view === "studio" || legalModal !== null) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [view, legalModal]);

  useEffect(() => {
    for (const car of FLEET) {
      const front = new window.Image();
      front.src = car.frontImage;
      const side = new window.Image();
      side.src = car.sideImage;
    }
  }, []);

  useEffect(() => {
    // Aucun GLB du configurateur n'est chargé sur l'accueil : uniquement démo / onboarding.
    if (!(prewarmStudio || view === "studio")) return;
    let cancelled = false;
    let idleId: number | undefined;
    const win = window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number }
      ) => number;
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
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idleId !== undefined) {
        win.cancelIdleCallback?.(idleId);
      }
    };
  }, [prewarmStudio, view]);

  const studioReady = Boolean(activeCar && studioReadyVehicles[activeCar.id]);

  useEffect(() => {
    if (
      view !== "studio" ||
      agencyFlow !== "idle" ||
      !studioReady ||
      demoPopupDismissed
    ) {
      setDemoPopupVisible(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setDemoPopupVisible(true);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [view, agencyFlow, studioReady, demoPopupDismissed]);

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

  const handleSelectStudioCar = useCallback((vehicleIdx: number) => {
    setVirtualIndex(vehicleIdx);
    setPaintId(FLEET[vehicleIdx]?.defaultPaint ?? "lapiz");
    setBookingFeedback(null);
  }, []);

  const handleEnterStudio = useCallback(() => {
    if (view !== "carousel" || !activeCar) return;
    setPaintId(activeCar.defaultPaint);
    setBookingFeedback(null);
    setDemoPopupDismissed(false);
    setDemoPopupVisible(false);
    setPrewarmStudio(true);
    setView("studio");
  }, [view, activeCar]);

  const handleBackToCarousel = useCallback(() => {
    setDemoPopupVisible(false);
    setAgencyFlow("idle");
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (legalModal !== null) return;

      if (view === "studio") {
        if (e.key === "Escape" && agencyFlow === "idle") {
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
  }, [view, legalModal, agencyFlow, stepCarousel, handleBackToCarousel]);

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
      const startObj = Number.isNaN(parsedStart.getTime())
        ? new Date()
        : parsedStart;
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
    } finally {
      setSendingWa(false);
    }
  }

  function handleOpenAgencyOnboarding() {
    setDemoPopupVisible(false);
    setPrewarmStudio(true);
    setView("studio");
    setAgencyFlow("account");
  }

  const updateActiveVehicleConfig = useCallback(
    (updater: (prev: AgencyVehicleConfig) => AgencyVehicleConfig) => {
      if (!activeCar) return;
      setAgencyVehicleConfigs((prev) => {
        const current =
          prev[activeCar.id] ?? createDefaultVehicleConfig(activeCar);
        return {
          ...prev,
          [activeCar.id]: updater(current),
        };
      });
    },
    [activeCar]
  );

  const handleToggleAgencyColor = useCallback(
    (colorId: PaintKey) => {
      updateActiveVehicleConfig((cfg) => {
        const exists = cfg.enabledColors.includes(colorId);
        if (exists) {
          if (cfg.enabledColors.length <= 1) return cfg;
          const next = cfg.enabledColors.filter((c) => c !== colorId);
          if (paintId === colorId && next[0]) {
            setPaintId(next[0]);
          }
          return { ...cfg, enabledColors: next };
        }
        setPaintId(colorId);
        return { ...cfg, enabledColors: [...cfg.enabledColors, colorId] };
      });
    },
    [updateActiveVehicleConfig, paintId]
  );

  const handleAgencyBasePriceChange = useCallback(
    (raw: string) => {
      const parsed = Math.max(1, Math.round(Number(raw) || 0));
      updateActiveVehicleConfig((cfg) => ({ ...cfg, basePrice: parsed }));
    },
    [updateActiveVehicleConfig]
  );

  const handleToggleMileageTier = useCallback(
    (tierKey: MileageTierKey) => {
      updateActiveVehicleConfig((cfg) => {
        const enabledCount = cfg.mileageTiers.filter((t) => t.enabled).length;
        return {
          ...cfg,
          mileageTiers: cfg.mileageTiers.map((t) => {
            if (t.key !== tierKey) return t;
            if (t.enabled && enabledCount <= 1) return t;
            return { ...t, enabled: !t.enabled };
          }),
        };
      });
    },
    [updateActiveVehicleConfig]
  );

  const handleMileageTierPriceChange = useCallback(
    (tierKey: MileageTierKey, raw: string) => {
      const parsed = Math.max(0, Math.round(Number(raw) || 0));
      updateActiveVehicleConfig((cfg) => ({
        ...cfg,
        mileageTiers: cfg.mileageTiers.map((t) =>
          t.key === tierKey ? { ...t, priceSupplement: parsed } : t
        ),
      }));
    },
    [updateActiveVehicleConfig]
  );

  const handleToggleAgencyDate = useCallback(
    (dateKey: string) => {
      updateActiveVehicleConfig((cfg) => {
        const isBlocked = cfg.blockedDates.includes(dateKey);
        return {
          ...cfg,
          blockedDates: isBlocked
            ? cfg.blockedDates.filter((d) => d !== dateKey)
            : [...cfg.blockedDates, dateKey],
        };
      });
    },
    [updateActiveVehicleConfig]
  );

  const handleToggleAgencyVehicleSelection = useCallback((carId: string) => {
    setAgencyFleetIds((prev) =>
      prev.includes(carId)
        ? prev.length > 1
          ? prev.filter((id) => id !== carId)
          : prev
        : [...prev, carId]
    );
  }, []);

  const handleAccountComplete = useCallback(
    (auth: AgencyAuthInfo) => {
      setAgencyAuth(auth);
      const currentDraft = loadOnboardingDraft();
      saveOnboardingDraft({
        ...currentDraft,
        agencyName: agencyNameInput.trim(),
        dialCode: agencyDialCode,
        whatsappNumber: agencyWhatsappInput.trim(),
        logoDataUrl: agencyLogoDataUrl,
      });
      setAgencyFlow("vehicles");
    },
    [agencyNameInput, agencyDialCode, agencyWhatsappInput, agencyLogoDataUrl]
  );

  const handleVehiclesContinue = useCallback(() => {
    const firstId = agencyFleetIds[0] ?? FLEET[0]?.id;
    const firstIdx = FLEET.findIndex((c) => c.id === firstId);
    if (firstIdx >= 0) {
      setVirtualIndex(firstIdx);
      const cfg = agencyVehicleConfigs[FLEET[firstIdx].id];
      setPaintId(cfg?.enabledColors[0] ?? FLEET[firstIdx].defaultPaint);
    }
    setAgencyFlow("studio-edit");
  }, [agencyFleetIds, agencyVehicleConfigs]);

  const handleTransitionFinished = useCallback(() => {
    setAgencyFlow("paywall");
  }, []);

  if (!activeCar) return null;

  const displayAgencyName = getDisplayAgencyName(agencyNameInput);
  const agencySlugPreview = slugifyAgencyName(displayAgencyName);
  const isAgencyStudioMode =
    agencyFlow === "studio-edit" ||
    agencyFlow === "transition" ||
    agencyFlow === "paywall";
  const activeAgencyConfig =
    agencyVehicleConfigs[activeCar.id] ?? createDefaultVehicleConfig(activeCar);

  const totalPrice = computeDynamicPrice(activeCar, days, mileageValue);
  const dayUnitShort = locale === "fr" ? "j" : "d";
  const unlimitedLabel = locale === "fr" ? "Illimité" : "Unlimited";

  const availableSwatches = PAINT_SWATCHES.filter((s) =>
    activeCar.colors.includes(s.id)
  );

  const studioHeaderCars = isAgencyStudioMode
    ? FLEET.filter((c) => agencyFleetIds.includes(c.id))
    : FLEET;

  const getCircularOffset = (idx: number, baseIdx: number) => {
    if (slotCount <= 1) return 0;
    const raw = (idx - baseIdx + slotCount) % slotCount;
    return raw > Math.floor(slotCount / 2) ? raw - slotCount : raw;
  };
  return (
    <div id="top" className="min-h-dvh overflow-x-clip bg-[#020305] text-[#F5F5F5]">
      {view === "carousel" && (
        <LandingNavbar
          locale={locale}
          onChangeLocale={setLocale}
          onScrollToTop={scrollToTop}
          onScrollToDemo={scrollToDemo}
        />
      )}

      <main>
        <LandingHero
          locale={locale}
          active={view === "carousel"}
          onScrollToDemo={scrollToDemo}
          onStartOnboarding={handleOpenAgencyOnboarding}
          onHeroReady={handleHeroReady}
        />

        <section
          id="demo"
          aria-label={t.chooseVehicle}
          className="relative h-[86svh] min-h-[620px] max-h-[920px] w-full scroll-mt-16 overflow-hidden border-y border-[#262626] bg-[#050507] text-[#FFFFFF] select-none"
        >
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

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[28%] bg-gradient-to-t from-[#050507]/95 via-[#050507]/55 to-transparent"
          />

          {totalVehicles > 1 && (
            <button
              type="button"
              aria-label={t.prevVehicle}
              onClick={() => stepCarousel(-1)}
              className="pointer-events-auto absolute left-2 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/60 transition-all duration-300 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:left-10"
            >
              <ChevronLeft className="h-7 w-7 stroke-[1.35]" />
            </button>
          )}

          {totalVehicles > 1 && (
            <button
              type="button"
              aria-label={t.nextVehicle}
              onClick={() => stepCarousel(1)}
              className="pointer-events-auto absolute right-2 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-white/60 transition-all duration-300 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 sm:right-10"
            >
              <ChevronRight className="h-7 w-7 stroke-[1.35]" />
            </button>
          )}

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
                    className={`absolute flex w-[min(80vw,560px)] sm:w-[min(54vw,560px)] items-center justify-center will-change-transform ${
                      wrapped
                        ? "transition-none"
                        : "transition-all duration-500 ease-out"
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
                        wrapped
                          ? "transition-none"
                          : "transition-all duration-500 ease-out"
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
                      <div className="relative z-10 aspect-[4/3] w-full overflow-hidden">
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

          <div className="pointer-events-none absolute inset-x-0 bottom-7 z-30 flex flex-col items-center gap-3.5 px-4 sm:bottom-9">
            <div className="text-center">
              <p className="text-[11px] font-normal uppercase tracking-[0.28em] text-[#A1A1AA]">
                {activeCar.brand}
              </p>
              <h3 className="mt-1 text-[22px] font-medium tracking-[-0.01em] text-[#FFFFFF] sm:text-[26px]">
                {activeCar.name}
              </h3>
              <p className="mt-0.5 text-[12px] font-light tracking-[0.06em] text-[#D4D4D8] sm:text-[13px]">
                {locale === "fr" ? activeCar.specFr : activeCar.specEn}
              </p>
            </div>

            <button
              type="button"
              onClick={handleEnterStudio}
              className="pointer-events-auto h-11 rounded-full bg-[#FFFFFF] px-8 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#050507] transition-all duration-200 hover:bg-[#FFFFFF]/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:h-10"
            >
              {t.configure}
            </button>
          </div>
        </section>

        <div className="relative overflow-hidden bg-[#020305]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background: [
                "radial-gradient(ellipse 68% 42% at 50% 0%, rgba(235, 245, 255, 0.28) 0%, rgba(165, 194, 232, 0.13) 44%, transparent 74%)",
                "radial-gradient(ellipse 64% 48% at 50% 34%, rgba(200, 218, 240, 0.16) 0%, rgba(72, 84, 102, 0.16) 38%, rgba(8, 10, 14, 0.92) 70%, #020305 100%)",
                "linear-gradient(to bottom, #07090d 0%, #0d1118 42%, #04060a 78%, #020305 100%)",
              ].join(", "),
            }}
          />
          <LandingActionSection
            locale={locale}
            sending={false}
            onCreateShowroom={handleOpenAgencyOnboarding}
          />
          <LandingFooter
            locale={locale}
            onOpenLegal={setLegalModal}
            onScrollToDemo={scrollToDemo}
          />
        </div>
      </main>

      {/* CANVAS CONFIGURATEUR 3D PERSISTANT (moteur 3D intact) */}
      {(prewarmStudio || view === "studio") && (
        <div
          aria-hidden={view !== "studio"}
          className={
            view === "studio"
              ? `pointer-events-auto visible fixed inset-0 z-50 bg-[#050507] opacity-100 transition-[filter,transform] duration-300 ${
                  agencyFlow === "paywall" ? "blur-[5px] scale-[1.01]" : ""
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

      {view === "studio" && (
        <div className="pointer-events-none fixed inset-0 z-50 select-none text-[#FFFFFF]">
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

          <header
            className={`pointer-events-auto fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-2 px-4 sm:px-10 transition-[filter] duration-300 ${
              agencyFlow === "paywall" ? "blur-[3px]" : ""
            }`}
          >
            <div className="flex min-w-0 items-center gap-3 sm:gap-6">
              {isAgencyStudioMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAgencyFlow("vehicles")}
                    className="inline-flex h-9 items-center gap-2 text-[13px] font-normal tracking-[0.06em] text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF]"
                  >
                    <ArrowLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    <span className="hidden sm:inline">Véhicules</span>
                  </button>
                  <div className="flex items-center gap-2.5">
                    <span className="truncate text-[13px] font-semibold uppercase tracking-[0.16em] text-white sm:text-[15px] sm:tracking-[0.2em]">
                      {displayAgencyName}
                    </span>
                    <span className="hidden rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#E5E5E5] sm:inline-flex">
                      Étape 04 / 04 · Édition Agence
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleBackToCarousel}
                    className="inline-flex h-9 items-center gap-2 text-[13px] font-normal tracking-[0.06em] text-[#8A8A8E] transition-colors duration-150 hover:text-[#FFFFFF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
                  >
                    <ArrowLeft className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    <span>{t.backToFleet}</span>
                  </button>
                  <FleetLogo className="[&>span]:hidden sm:[&>span]:inline" />
                </>
              )}
            </div>

            <div className="flex items-center gap-3 sm:gap-5">
              <div className="hidden items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212]/80 p-1 backdrop-blur-sm md:flex">
                {studioHeaderCars.map((car) => {
                  const fullIdx = FLEET.findIndex((c) => c.id === car.id);
                  const isCurrent = car.id === activeCar.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => {
                        if (fullIdx >= 0) {
                          handleSelectStudioCar(fullIdx);
                          if (isAgencyStudioMode) {
                            const cfg = agencyVehicleConfigs[car.id];
                            if (cfg?.enabledColors[0]) {
                              setPaintId(cfg.enabledColors[0]);
                            }
                          }
                        }
                      }}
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

              {!isAgencyStudioMode && (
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
              )}
            </div>
          </header>

          {isAgencyStudioMode && (
            <div
              className={`pointer-events-auto fixed inset-x-4 top-16 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#0B0B0E]/90 px-3.5 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md transition-[filter] duration-300 sm:inset-x-auto sm:left-10 sm:rounded-full sm:py-1.5 ${
                agencyFlow === "paywall" ? "blur-[4px]" : ""
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#D4D4D8]">
                <Lock className="h-3.5 w-3.5 text-white/75" />
                <span>
                  Aperçu <strong className="font-medium text-white">{displayAgencyName}</strong> — lien public verrouillé
                </span>
              </span>
              <span className="hidden select-none rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-white/65 blur-[2.5px] lg:inline">
                getfleetstudio.com/showroom/{agencySlugPreview}
              </span>
              <button
                type="button"
                onClick={() => setAgencyFlow("transition")}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-3.5 text-[11px] font-semibold text-[#050507] transition-opacity hover:opacity-90"
              >
                <span>Créer le showroom de {displayAgencyName}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}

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

          <div
            className={`pointer-events-none fixed inset-x-0 bottom-6 z-20 hidden flex-col items-center gap-2.5 px-4 transition-[filter] duration-300 md:flex ${
              agencyFlow === "paywall" ? "blur-[4px]" : ""
            }`}
          >
            {isAgencyStudioMode && (
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#26262E] bg-[#0B0B0E]/85 px-3 py-1 text-[11px] text-[#A3A3A3] backdrop-blur-sm">
                <Info className="h-3 w-3 shrink-0 text-white/70" />
                <span>
                  Couleurs : activez uniquement les teintes disponibles chez{" "}
                  {displayAgencyName}
                </span>
              </div>
            )}

            <div
              role="radiogroup"
              aria-label="Finish"
              className="pointer-events-auto flex items-center gap-3.5"
            >
              {availableSwatches.map((swatch) => {
                const selected = swatch.id === paintId;
                const label = getPaintLabel(swatch.id, locale);
                const isEnabledInAgency =
                  activeAgencyConfig.enabledColors.includes(swatch.id);

                if (isAgencyStudioMode) {
                  return (
                    <div
                      key={swatch.id}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <button
                        type="button"
                        aria-label={`Aperçu 3D ${label}`}
                        title={`Cliquer pour voir ${label} en 3D`}
                        onClick={() => setPaintId(swatch.id)}
                        style={{ backgroundColor: swatch.hex }}
                        className={`relative h-7 w-7 rounded-full transition-all duration-150 active:scale-[0.94] ${
                          selected
                            ? "scale-110 ring-2 ring-[#FFFFFF] ring-offset-2 ring-offset-[#050507]"
                            : "ring-1 ring-white/25 hover:opacity-100"
                        } ${!isEnabledInAgency ? "opacity-30 grayscale-[40%]" : "opacity-100"}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleAgencyColor(swatch.id)}
                        title={
                          isEnabledInAgency
                            ? `Désactiver ${label} dans votre agence`
                            : `Activer ${label} dans votre agence`
                        }
                        className={`inline-flex h-4 items-center gap-0.5 rounded-full border px-1.5 text-[9px] font-medium transition-colors ${
                          isEnabledInAgency
                            ? "border-white/50 bg-white text-[#050507]"
                            : "border-[#33333C] bg-[#111116] text-[#71717A] hover:text-white"
                        }`}
                      >
                        {isEnabledInAgency ? (
                          <>
                            <Check className="h-2.5 w-2.5 stroke-[2.8]" />
                            <span>Actif</span>
                          </>
                        ) : (
                          <span>Masqué</span>
                        )}
                      </button>
                    </div>
                  );
                }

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
          {isAgencyStudioMode ? (
            <aside
              className={`pointer-events-auto fixed inset-x-0 bottom-0 z-20 flex max-h-[46dvh] w-full flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-2xl border-t border-[#24242C] bg-[#0B0B0F]/95 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md transition-[filter] duration-300 md:inset-x-auto md:bottom-auto md:right-8 md:top-1/2 md:max-h-[calc(100dvh-5rem)] md:w-[306px] md:-translate-y-1/2 md:rounded-2xl md:border md:bg-[#0B0B0F]/90 md:pb-4 md:shadow-[0_20px_60px_rgba(0,0,0,0.8)] ${
                agencyFlow === "paywall" ? "blur-[4px]" : ""
              }`}
            >
              {/* Mobile: pastilles peinture intégrées */}
              <div className="flex flex-wrap items-center gap-2.5 border-b border-[#22222A] pb-3 md:hidden">
                {availableSwatches.map((swatch) => {
                  const selected = swatch.id === paintId;
                  const label = getPaintLabel(swatch.id, locale);
                  const isEnabledInAgency = activeAgencyConfig.enabledColors.includes(swatch.id);
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => {
                        setPaintId(swatch.id);
                        handleToggleAgencyColor(swatch.id);
                      }}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition-colors ${
                        isEnabledInAgency
                          ? "border-white/40 bg-white/10 text-white"
                          : "border-[#2A2A32] bg-[#0B0B0E] text-[#71717A] opacity-60"
                      } ${selected ? "ring-1 ring-white" : ""}`}
                    >
                      <span className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30" style={{ backgroundColor: swatch.hex }} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#8A8A94]">
                  {activeCar.brand} · Édition {displayAgencyName}
                </p>
                <h2 className="mt-0.5 text-[19px] font-medium tracking-[-0.01em] text-[#FFFFFF]">
                  {activeCar.name}
                </h2>
              </div>

              <div className="flex flex-col gap-1.5 rounded-xl border border-[#22222A] bg-[#111116]/90 p-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="agency-base-price"
                    className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#D4D4D8]"
                  >
                    Prix de base / jour
                  </label>
                  <div className="relative w-24">
                    <input
                      id="agency-base-price"
                      type="number"
                      min={1}
                      step={10}
                      value={activeAgencyConfig.basePrice}
                      onChange={(e) =>
                        handleAgencyBasePriceChange(e.target.value)
                      }
                      className="h-11 w-full rounded-lg border border-[#2B2B35] bg-[#08080C] pl-2.5 pr-6 text-right text-base font-semibold tabular-nums text-white focus:border-white/50 focus:outline-none sm:h-8 sm:text-[13px]"
                    />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#8A8A94]">
                      €
                    </span>
                  </div>
                </div>
                <p className="flex items-start gap-1.5 text-[10.5px] leading-snug text-[#8A8A94]">
                  <Info className="mt-0.5 h-3 w-3 shrink-0 text-white/60" />
                  <span>
                    Tarif journalier affiché à vos clients avant options
                    kilométriques.
                  </span>
                </p>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-[#22222A] bg-[#111116]/90 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#D4D4D8]">
                    Paliers kilométriques
                  </span>
                  <span className="text-[10px] text-[#8A8A94]">Supplément</span>
                </div>
                <p className="flex items-start gap-1.5 text-[10.5px] leading-snug text-[#8A8A94]">
                  <Info className="mt-0.5 h-3 w-3 shrink-0 text-white/60" />
                  <span>
                    Activez ou désactivez chaque forfait et ajustez son tarif.
                  </span>
                </p>

                <div className="mt-1 flex flex-col gap-1.5">
                  {activeAgencyConfig.mileageTiers.map((tier) => (
                    <div
                      key={tier.key}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                        tier.enabled
                          ? "border-[#2D2D38] bg-[#0A0A0F]"
                          : "border-[#1E1E24] bg-[#0A0A0D]/50 opacity-55"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleMileageTier(tier.key)}
                        className="flex items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            tier.enabled
                              ? "border-white bg-white text-[#050507]"
                              : "border-[#3D3D47] text-transparent"
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[2.8]" />
                        </span>
                        <span className="text-[12px] font-medium text-white">
                          {tier.label}
                        </span>
                      </button>

                      <div className="relative w-20">
                        <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10.5px] text-[#71717A]">
                          +
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={10}
                          disabled={!tier.enabled}
                          aria-label={`Supplément ${tier.label}`}
                          value={tier.priceSupplement}
                          onChange={(e) =>
                            handleMileageTierPriceChange(
                              tier.key,
                              e.target.value
                            )
                          }
                          className="h-10 w-full rounded-md border border-[#262630] bg-[#121218] pl-4 pr-5 text-right text-base tabular-nums text-white focus:border-white/50 focus:outline-none disabled:opacity-40 sm:h-7 sm:text-[12px]"
                        />
                        <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10.5px] text-[#8A8A94]">
                          €
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-[#22222A] bg-[#111116]/90 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#D4D4D8]">
                    <Calendar className="h-3.5 w-3.5 text-white" />
                    <span>Disponibilités</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={calendarPage === 0}
                      onClick={() => setCalendarPage((p) => Math.max(0, p - 1))}
                      aria-label="Semaine précédente"
                      className="flex h-5 w-5 items-center justify-center rounded border border-[#262630] bg-[#0A0A0D] text-[#A3A3A3] hover:text-white disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarPage((p) => p + 1)}
                      aria-label="Semaine suivante"
                      className="flex h-5 w-5 items-center justify-center rounded border border-[#262630] bg-[#0A0A0D] text-[#A3A3A3] hover:text-white"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <p className="flex items-start gap-1.5 text-[10.5px] leading-snug text-[#8A8A94]">
                  <Info className="mt-0.5 h-3 w-3 shrink-0 text-white/60" />
                  <span>
                    Cliquez sur une date pour l&apos;ouvrir ou la bloquer.
                  </span>
                </p>

                <div className="grid grid-cols-7 gap-1">
                  {miniCalendarDays.map((slot) => {
                    const isBlocked = activeAgencyConfig.blockedDates.includes(
                      slot.dateKey
                    );
                    return (
                      <button
                        key={slot.dateKey}
                        type="button"
                        onClick={() => handleToggleAgencyDate(slot.dateKey)}
                        title={
                          isBlocked
                            ? `${slot.dayNumber} ${slot.monthShort} — Bloqué (cliquer pour ouvrir)`
                            : `${slot.dayNumber} ${slot.monthShort} — Ouvert (cliquer pour bloquer)`
                        }
                        className={`flex flex-col items-center justify-center rounded-[5px] border py-1 text-center transition-all ${
                          isBlocked
                            ? "border-red-500/40 bg-red-500/15 text-red-300 line-through"
                            : "border-[#2A2A34] bg-[#09090D] text-[#F5F5F5] hover:border-white/60"
                        }`}
                      >
                        <span className="text-[8px] uppercase leading-none opacity-70">
                          {slot.weekdayShort}
                        </span>
                        <span className="mt-0.5 text-[11px] tabular-nums leading-tight">
                          {slot.dayNumber}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-0.5 text-[10px] text-[#A3A3A3]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm border border-[#2A2A34] bg-[#09090D]" />
                    Ouvert
                  </span>
                  <span className="inline-flex items-center gap-1 text-red-300">
                    <span className="h-2 w-2 rounded-sm border border-red-500/40 bg-red-500/20" />
                    Bloqué ({activeAgencyConfig.blockedDates.length})
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAgencyFlow("transition")}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#050507] transition-opacity hover:opacity-90 active:scale-[0.98] sm:h-10 sm:text-[12px]"
              >
                <span>Créer le showroom de {displayAgencyName}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </aside>
          ) : (
            <aside className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 flex max-h-[46dvh] w-full flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-2xl border-t border-white/15 bg-[#050507]/95 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md md:inset-x-auto md:bottom-auto md:right-10 md:top-1/2 md:max-h-[calc(100dvh-5rem)] md:w-[272px] md:-translate-y-1/2 md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:pr-1 md:backdrop-blur-none">
              {/* Mobile: sélecteur véhicules + pastilles peinture */}
              <div className="flex flex-col gap-2.5 border-b border-white/10 pb-3 md:hidden">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {studioHeaderCars.map((car) => {
                    const fullIdx = FLEET.findIndex((c) => c.id === car.id);
                    const isCurrent = car.id === activeCar.id;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => fullIdx >= 0 && handleSelectStudioCar(fullIdx)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] transition-colors ${
                          isCurrent
                            ? "bg-[#FFFFFF] font-semibold text-[#050507]"
                            : "border border-[#262626] bg-[#121212] text-[#A3A3A3]"
                        }`}
                      >
                        {car.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {availableSwatches.map((swatch) => {
                      const selected = swatch.id === paintId;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          aria-label={getPaintLabel(swatch.id, locale)}
                          onClick={() => setPaintId(swatch.id)}
                          style={{ backgroundColor: swatch.hex }}
                          className={`h-7 w-7 rounded-full transition-transform ${
                            selected
                              ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#050507]"
                              : "opacity-80 ring-1 ring-white/25"
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span className="truncate text-[11px] uppercase tracking-[0.12em] text-[#8A8A8E]">
                    {getPaintLabel(paintId, locale)}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">
                  {activeCar.brand}
                </p>
                <h2 className="mt-0.5 text-[20px] font-normal tracking-[-0.01em] text-[#FFFFFF]">
                  {activeCar.name}
                </h2>
              </div>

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
                  className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#121212]/90 px-3 text-base text-[#FFFFFF] focus:border-white/50 focus:outline-none sm:h-9 sm:px-2.5 sm:text-[12px]"
                />
              </div>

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
                      aria-label={
                        locale === "fr" ? "Semaine précédente" : "Previous week"
                      }
                      className="flex h-5 w-5 items-center justify-center rounded border border-[#262626] bg-[#0A0A0A] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF] disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarPage((p) => p + 1)}
                      aria-label={
                        locale === "fr" ? "Semaine suivante" : "Next week"
                      }
                      className="flex h-5 w-5 items-center justify-center rounded border border-[#262626] bg-[#0A0A0A] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF]"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {miniCalendarDays.map((slot) => (
                    <button
                      key={slot.dateKey}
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
                  className="h-11 w-full shrink-0 rounded-[8px] bg-[#FFFFFF] px-4 text-[13px] font-semibold tracking-[0.04em] text-[#050507] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:h-10 sm:text-[12px] sm:font-medium sm:tracking-[0.06em]"
                >
                  {sendingWa ? t.sending : t.requestWhatsapp}
                </button>
              </div>
            </aside>
          )}

          {/* 1. POP-UP DÉMO DISCRÈTE (+5 SEC APRÈS CHARGEMENT COMPLET 3D) */}
          {agencyFlow === "idle" && demoPopupVisible && (
            <div className="pointer-events-auto fixed bottom-5 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-3 rounded-2xl border border-white/20 bg-[#0B0B0F]/92 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.85)] backdrop-blur-md sm:left-6 sm:translate-x-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A3A3A3]">
                      Vous dirigez une agence ?
                    </p>
                    <p className="mt-1 text-[13px] leading-snug text-[#F5F5F5]">
                      Obtenez ce configurateur 3D au nom de votre agence avec
                      vos véhicules, vos tarifs et votre WhatsApp.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDemoPopupDismissed(true);
                    setDemoPopupVisible(false);
                  }}
                  aria-label="Fermer"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#26262C] text-[#A3A3A3] transition-colors hover:border-[#40404A] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleOpenAgencyOnboarding}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FFFFFF] px-5 text-[13px] font-semibold text-[#050507] transition-opacity hover:opacity-90 active:scale-[0.98] sm:h-10 sm:text-[12.5px]"
              >
                <span>Débloquer pour votre agence</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* 2. ONBOARDING AGENCE PLEIN ÉCRAN (ÉTAPES 1 & 2) */}
          {agencyFlow === "account" && (
            <AgencyAccountScreen
              agencyName={agencyNameInput}
              dialCode={agencyDialCode}
              whatsapp={agencyWhatsappInput}
              logoDataUrl={agencyLogoDataUrl}
              authInfo={agencyAuth}
              onChangeAgencyName={setAgencyNameInput}
              onChangeDialCode={setAgencyDialCode}
              onChangeWhatsapp={setAgencyWhatsappInput}
              onChangeLogo={setAgencyLogoDataUrl}
              onComplete={handleAccountComplete}
              onClose={() => setAgencyFlow("idle")}
            />
          )}

          {/* 3. SÉLECTION DES VÉHICULES PLEIN ÉCRAN */}
          {agencyFlow === "vehicles" && (
            <AgencyVehicleSelectionScreen
              agencyName={agencyNameInput}
              selectedIds={agencyFleetIds}
              onToggleVehicle={handleToggleAgencyVehicleSelection}
              onBack={() => setAgencyFlow("account")}
              onContinue={handleVehiclesContinue}
            />
          )}

          {/* 5a. TRANSITION PERSONNALISÉE (2-3 SEC) */}
          {agencyFlow === "transition" && (
            <AgencyTransitionScreen
              agencyName={agencyNameInput}
              activeCar={activeCar}
              vehicleConfig={activeAgencyConfig}
              selectedCount={agencyFleetIds.length}
              onFinished={handleTransitionFinished}
            />
          )}

          {/* 5b. PAYWALL PERSONNALISÉ AU-DESSUS DE L'APERÇU 3D FLOUTÉ */}
          <ShowroomPaywall
            open={agencyFlow === "paywall"}
            onClose={() => setAgencyFlow("studio-edit")}
            agencyName={displayAgencyName}
            whatsappPhone={
              agencyWhatsappInput.trim().startsWith("+")
                ? agencyWhatsappInput.trim()
                : `${agencyDialCode}${agencyWhatsappInput.replace(/[^\d]/g, "")}`
            }
            userId={agencyAuth?.userId || ""}
            email={agencyAuth?.email || ""}
          />
        </div>
      )}

      {legalModal && (
        <LegalModal
          title={
            legalModal === "rgpd"
              ? t.landing.rgpdTitle
              : legalModal === "mentions"
                ? locale === "fr"
                  ? "Mentions légales"
                  : "Legal notice"
                : t.landing.cguTitle
          }
          paragraphs={
            legalModal === "rgpd"
              ? t.landing.rgpdParagraphs
              : legalModal === "mentions"
                ? locale === "fr"
                  ? [
                      "FleetStudio est un service de showroom 3D destiné aux agences de location de véhicules.",
                      `Contact : ${CONTACT_EMAIL}. Les informations d'identification de l'éditeur sont communiquées sur simple demande à cette adresse.`,
                      "Hébergement : Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis.",
                    ]
                  : [
                      "FleetStudio is a 3D showroom service for vehicle rental agencies.",
                      `Contact: ${CONTACT_EMAIL}. Publisher identification details are available on request at this address.`,
                      "Hosting: Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, USA.",
                    ]
                : t.landing.cguParagraphs
          }
          closeLabel={t.landing.close}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}
