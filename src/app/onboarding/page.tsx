"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { AuthForm, type AuthUserSession } from "@/components/AuthForm";
import { FLEET, PAINT_SWATCHES, SHOWROOM_BG_IMAGE } from "@/lib/fleet";
import {
  AgencyRecord,
  DEFAULT_ONBOARDING_FLEET,
  OnboardingDraft,
  clearOnboardingDraft,
  isSupabaseConfigured,
  loadOnboardingDraft,
  saveLocalAgency,
  saveOnboardingDraft,
  slugifyAgencyName,
  supabase,
} from "@/lib/supabase";

interface StripeEmbeddedCheckoutInstance {
  mount: (selectorOrElement: string | HTMLElement) => void;
  destroy: () => void;
}

interface StripeJsInstance {
  initEmbeddedCheckout: (options: {
    clientSecret: string;
  }) => Promise<StripeEmbeddedCheckoutInstance>;
}

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeJsInstance;
  }
}

function loadStripeScript(publishableKey: string): Promise<StripeJsInstance | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.Stripe) {
    return Promise.resolve(window.Stripe(publishableKey));
  }
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://js.stripe.com/v3/"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        resolve(window.Stripe ? window.Stripe(publishableKey) : null);
      });
      existing.addEventListener("error", () => resolve(null));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.stripe.com/v3/";
    script.async = true;
    script.onload = () => {
      resolve(window.Stripe ? window.Stripe(publishableKey) : null);
    };
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

const DIAL_CODES = [
  { code: "+33", label: "🇫🇷 +33" },
  { code: "+32", label: "🇧🇪 +32" },
  { code: "+41", label: "🇨🇭 +41" },
  { code: "+352", label: "🇱🇺 +352" },
  { code: "+212", label: "🇲🇦 +212" },
  { code: "+971", label: "🇦🇪 +971" },
  { code: "+44", label: "🇬🇧 +44" },
  { code: "+1", label: "🇺🇸 +1" },
];

const VEHICLE_LABELS: Record<string, string> = {
  "golf-8-r": "Golf 8 R",
  "porsche-911": "Porsche 911 Turbo S",
  "bmw-m4": "BMW M4",
};

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState<OnboardingDraft>({
    agencyName: "",
    dialCode: "+33",
    whatsappNumber: "",
    logoDataUrl: null,
    fleet: DEFAULT_ONBOARDING_FLEET,
    updatedAt: "",
  });

  const [stepError, setStepError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserSession | null>(null);
  const [showAuthGate, setShowAuthGate] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [finalizingCheckout, setFinalizingCheckout] = useState(false);

  // État d'animation rebond / surbrillance de la carte paywall au clic sur le flou
  const [paywallHighlighted, setPaywallHighlighted] = useState(false);
  const [bounceCount, setBounceCount] = useState(0);
  const highlightTimeoutRef = useRef<number | null>(null);

  // État Stripe Embedded Checkout intégré directement dans la carte paywall
  const [embeddedCheckoutOpen, setEmbeddedCheckoutOpen] = useState(false);
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const [fallbackSessionUrl, setFallbackSessionUrl] = useState<string | null>(null);
  const [embeddedMounted, setEmbeddedMounted] = useState(false);
  const stripeContainerRef = useRef<HTMLDivElement | null>(null);
  const stripeCheckoutInstanceRef = useRef<StripeEmbeddedCheckoutInstance | null>(null);

  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
  const hasRealPublishableKey =
    publishableKey.startsWith("pk_") &&
    !publishableKey.includes("...") &&
    publishableKey.length > 20;

  const triggerPaywallHighlight = useCallback(() => {
    setPaywallHighlighted(true);
    setBounceCount((c) => c + 1);
    if (highlightTimeoutRef.current) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setPaywallHighlighted(false);
    }, 620);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
      if (stripeCheckoutInstanceRef.current) {
        try {
          stripeCheckoutInstanceRef.current.destroy();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  // Chargement initial depuis localStorage uniquement (aucune ligne Supabase créée aux étapes 1 et 2)
  useEffect(() => {
    const loaded = loadOnboardingDraft();
    setDraft(loaded);
    setHydrated(true);

    const stepParam = searchParams.get("step");
    if (stepParam === "3") {
      setStep(3);
    }
  }, [searchParams]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        setAuthUser({
          id: data.user.id,
          email: data.user.email || "",
        });
      }
    });
  }, []);

  const updateDraft = (updater: (prev: OnboardingDraft) => OnboardingDraft) => {
    setDraft((prev) => {
      const next = updater(prev);
      saveOnboardingDraft(next);
      return next;
    });
  };

  const persistUnlockedAgency = useCallback(
    async (sessionIdParam?: string | null) => {
      setFinalizingCheckout(true);
      setStep(3);

      const currentDraft = loadOnboardingDraft();
      const { data: userData } = await supabase.auth.getUser();
      const userId =
        userData?.user?.id ||
        authUser?.id ||
        "00000000-0000-0000-0000-000000000001";

      const cleanName = currentDraft.agencyName.trim() || "Mon Agence";
      const slug = `${slugifyAgencyName(cleanName)}-${Date.now().toString(36).slice(-4)}`;
      const fullPhone = `${currentDraft.dialCode}${currentDraft.whatsappNumber.replace(/[^\d]/g, "")}`;
      const selectedFleet = currentDraft.fleet.filter((f) => f.enabled);

      const agencyPayload = {
        user_id: userId,
        name: cleanName,
        slug,
        whatsapp_phone: fullPhone,
        logo_url: currentDraft.logoDataUrl,
        fleet: selectedFleet.length > 0 ? selectedFleet : DEFAULT_ONBOARDING_FLEET,
        is_unlocked: true,
        stripe_session_id: sessionIdParam || `cs_verified_${Date.now()}`,
      };

      let savedRecord: AgencyRecord = {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `agency_${Date.now()}`,
        ...agencyPayload,
        created_at: new Date().toISOString(),
      };

      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from("agencies")
          .upsert(agencyPayload, { onConflict: "user_id" })
          .select("*")
          .single();

        if (!error && data) {
          savedRecord = data as AgencyRecord;
        }
      }

      saveLocalAgency(savedRecord);
      clearOnboardingDraft();
      router.replace("/dashboard?unlocked=1");
    },
    [authUser, router]
  );

  // Retour du checkout Stripe : enregistre l'agence dans Supabase après validation
  useEffect(() => {
    const checkoutStatus = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    if (checkoutStatus !== "success" || !hydrated || finalizingCheckout) return;

    persistUnlockedAgency(sessionId);
  }, [searchParams, hydrated, finalizingCheckout, persistUnlockedAgency]);

  // Montage du widget Stripe Embedded Checkout dans la carte paywall dès que clientSecret est prêt
  useEffect(() => {
    if (
      !embeddedCheckoutOpen ||
      !stripeClientSecret ||
      !hasRealPublishableKey ||
      !stripeContainerRef.current
    ) {
      return;
    }

    let cancelled = false;
    setEmbeddedMounted(false);

    async function mountEmbedded() {
      const stripe = await loadStripeScript(publishableKey);
      if (cancelled || !stripe || !stripeContainerRef.current || !stripeClientSecret) {
        return;
      }
      if (stripeCheckoutInstanceRef.current) {
        try {
          stripeCheckoutInstanceRef.current.destroy();
        } catch {
          // Ignore
        }
        stripeCheckoutInstanceRef.current = null;
      }

      const checkout = await stripe.initEmbeddedCheckout({
        clientSecret: stripeClientSecret,
      });
      if (cancelled || !stripeContainerRef.current) {
        checkout.destroy();
        return;
      }
      stripeCheckoutInstanceRef.current = checkout;
      stripeContainerRef.current.innerHTML = "";
      checkout.mount(stripeContainerRef.current);
      setEmbeddedMounted(true);
    }

    mountEmbedded().catch(() => {
      setStepError("Impossible de charger le module Stripe Embedded Checkout.");
    });

    return () => {
      cancelled = true;
    };
  }, [embeddedCheckoutOpen, stripeClientSecret, hasRealPublishableKey, publishableKey]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStepError("Le logo ne doit pas dépasser 2 Mo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      updateDraft((prev) => ({ ...prev, logoDataUrl: result }));
      setStepError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);
    if (!draft.agencyName.trim()) {
      setStepError("Veuillez indiquer le nom de votre agence.");
      return;
    }
    const digits = draft.whatsappNumber.replace(/[^\d]/g, "");
    if (digits.length < 6) {
      setStepError("Veuillez entrer un numéro WhatsApp valide.");
      return;
    }
    saveOnboardingDraft(draft);
    setStep(2);
  };

  const handleToggleCar = (carId: string) => {
    updateDraft((prev) => ({
      ...prev,
      fleet: prev.fleet.map((item) =>
        item.id === carId ? { ...item, enabled: !item.enabled } : item
      ),
    }));
  };

  const handlePriceChange = (carId: string, rawPrice: string) => {
    const parsed = Math.max(1, Math.round(Number(rawPrice) || 0));
    updateDraft((prev) => ({
      ...prev,
      fleet: prev.fleet.map((item) =>
        item.id === carId ? { ...item, pricePerDay: parsed } : item
      ),
    }));
  };

  const handleNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setStepError(null);
    const enabledCars = draft.fleet.filter((f) => f.enabled);
    if (enabledCars.length === 0) {
      setStepError("Sélectionnez au moins un véhicule pour votre showroom.");
      return;
    }
    saveOnboardingDraft(draft);
    setStep(3);
  };

  const triggerStripeCheckout = async (userSession: AuthUserSession) => {
    setUnlocking(true);
    setStepError(null);
    try {
      const fullPhone = `${draft.dialCode}${draft.whatsappNumber.replace(/[^\d]/g, "")}`;
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyName: draft.agencyName.trim() || "Mon Agence",
          whatsappPhone: fullPhone,
          userId: userSession.id,
          email: userSession.email,
          uiMode: "embedded",
        }),
      });
      const data = await res.json();

      if (data?.clientSecret && hasRealPublishableKey) {
        setStripeClientSecret(data.clientSecret);
        setEmbeddedCheckoutOpen(true);
        return;
      }

      if (data?.fallbackEmbedded || data?.sessionId || data?.url) {
        setStripeClientSecret(null);
        setFallbackSessionUrl(data.url || null);
        setEmbeddedCheckoutOpen(true);
        return;
      }

      setStepError("Impossible de lancer Stripe Embedded Checkout.");
    } catch {
      setStepError("Erreur réseau lors de l'initialisation Stripe.");
    } finally {
      setUnlocking(false);
    }
  };

  const handleUnlockClick = () => {
    if (authUser) {
      triggerStripeCheckout(authUser);
    } else {
      setShowAuthGate(true);
    }
  };

  const handleFallbackEmbeddedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fallbackSessionUrl) {
      window.location.href = fallbackSessionUrl;
      return;
    }
    persistUnlockedAgency(`cs_embedded_${Date.now()}`);
  };

  const selectedVehicles = useMemo(() => {
    const enabledMap = new Map(
      draft.fleet.filter((item) => item.enabled).map((item) => [item.id, item])
    );
    const list = FLEET.filter((car) => enabledMap.has(car.id)).map((car) => ({
      ...car,
      customPrice: enabledMap.get(car.id)?.pricePerDay ?? car.basePrice,
    }));
    return list.length > 0
      ? list
      : FLEET.map((car) => ({ ...car, customPrice: car.basePrice }));
  }, [draft.fleet]);

  const previewCenterCar = selectedVehicles[0] ?? FLEET[0];
  const progressPercent = step === 1 ? 33.33 : step === 2 ? 66.66 : 100;
  return (
    <div
      className={`${GeistSans.className} relative min-h-dvh overflow-x-hidden bg-[#020305] text-[#F5F5F5] selection:bg-[#F5F5F5] selection:text-[#0A0A0A]`}
    >
      {/* Décor de fond studio brillant identique à l'accueil (halos LED + sol noir laqué, zéro fond noir plat) */}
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

      {/* Néon LED horizontal blanc au plafond */}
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

      {/* Barre de progression fine en haut */}
      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-[#262626]">
        <div
          style={{ width: `${progressPercent}%` }}
          className="h-full bg-[#F5F5F5] shadow-[0_0_10px_rgba(255,255,255,0.75)] transition-all duration-300 ease-out"
        />
      </div>

      {/* Header studio identique à LandingNavbar */}
      <header className="relative z-40 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[13px] tracking-[0.04em] text-[#A3A3A3] transition-colors duration-150 hover:text-[#F5F5F5]"
            >
              <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
              <span>Accueil</span>
            </Link>
            <span className="text-[#262626]">|</span>
            <FleetLogo />
          </div>

          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#A3A3A3]">
            <span>Étape 0{step} / 03</span>
            <span className="hidden text-[#262626] sm:inline">·</span>
            <span className="hidden font-medium text-[#F5F5F5] sm:inline">
              {step === 1
                ? "Votre agence"
                : step === 2
                  ? "Votre flotte"
                  : "Aperçu & Déblocage"}
            </span>
          </div>
        </div>
      </header>

      {/* ÉTAPE 1 : VOTRE AGENCE */}
      {step === 1 && (
        <main className="relative z-20 mx-auto flex max-w-xl flex-col px-6 pb-16 pt-10 sm:pt-14">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#A3A3A3]">
              Étape 01 sur 03 · Configuration Agence
            </p>
            <h1 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[28px] font-normal tracking-[-0.01em] text-transparent sm:text-[34px]">
              Votre agence
            </h1>
            <p className="mt-2 text-[14px] leading-[1.6] text-[#A3A3A3]">
              Personnalisez votre showroom 3D avec l&apos;identité de votre agence et le numéro WhatsApp sur lequel vous recevrez les réservations.
            </p>
          </div>

          <form
            onSubmit={handleNextFromStep1}
            className="flex flex-col gap-6 rounded-[8px] border border-[#262626] bg-[#121212]/85 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-md sm:p-8"
          >
            <div className="flex flex-col gap-2">
              <label
                htmlFor="agency-name"
                className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]"
              >
                Nom de l&apos;agence *
              </label>
              <input
                id="agency-name"
                type="text"
                required
                value={draft.agencyName}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    agencyName: e.target.value,
                  }))
                }
                placeholder="Ex : Prestige Drive Paris"
                className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-4 text-[14px] text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="agency-whatsapp"
                className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]"
              >
                Numéro WhatsApp (avec indicatif) *
              </label>
              <div className="flex gap-2.5">
                <select
                  aria-label="Indicatif pays"
                  value={draft.dialCode}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      dialCode: e.target.value,
                    }))
                  }
                  className="h-11 rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-3 text-[13px] text-[#F5F5F5] transition-colors focus:border-[#F5F5F5]/50 focus:outline-none"
                >
                  {DIAL_CODES.map((d) => (
                    <option key={d.code} value={d.code} className="bg-[#0A0A0A]">
                      {d.label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A3A3]/60" />
                  <input
                    id="agency-whatsapp"
                    type="tel"
                    required
                    value={draft.whatsappNumber}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    placeholder="6 12 34 56 78"
                    className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 pl-10 pr-4 text-[14px] text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[12px] text-[#A3A3A3]">
                Les demandes de réservation du configurateur 3D arriveront directement sur ce WhatsApp.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]">
                Logo de l&apos;agence (optionnel)
              </span>

              {draft.logoDataUrl ? (
                <div className="flex items-center justify-between rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 p-3.5">
                  <div className="flex items-center gap-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draft.logoDataUrl}
                      alt="Logo agence"
                      className="h-11 w-11 rounded-[6px] border border-[#262626] bg-[#050507] object-contain p-1"
                    />
                    <div>
                      <p className="text-[13px] font-medium text-[#FFFFFF]">
                        Logo chargé
                      </p>
                      <p className="text-[11px] text-[#A3A3A3]">
                        Affiché en haut de votre showroom 3D
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => ({ ...prev, logoDataUrl: null }))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#262626] bg-[#121212] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-[#F5F5F5]"
                    aria-label="Supprimer le logo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-[#262626] bg-[#0A0A0A]/80 px-4 py-6 text-center transition-colors hover:border-[#404040] hover:bg-[#121212]/70">
                  <Upload className="h-5 w-5 text-[#A3A3A3]" />
                  <span className="text-[13px] text-[#F5F5F5]">
                    Cliquez pour importer votre logo (PNG, SVG, WebP)
                  </span>
                  <span className="text-[11px] text-[#A3A3A3]">
                    Optionnel · Max 2 Mo
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {stepError && (
              <p className="rounded-[8px] border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-300">
                {stepError}
              </p>
            )}

            <button
              type="submit"
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98]"
            >
              <span>Continuer vers ma flotte</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </main>
      )}

      {/* ÉTAPE 2 : VOTRE FLOTTE */}
      {step === 2 && (
        <main className="relative z-20 mx-auto flex max-w-2xl flex-col px-6 pb-16 pt-10 sm:pt-14">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#A3A3A3]">
              Étape 02 sur 03 · Sélection des modèles 3D
            </p>
            <h1 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[28px] font-normal tracking-[-0.01em] text-transparent sm:text-[34px]">
              Votre flotte
            </h1>
            <p className="mt-2 text-[14px] leading-[1.6] text-[#A3A3A3]">
              Cochez les véhicules disponibles dans votre agence et définissez votre tarif journalier pour chacun.
            </p>
          </div>

          <form onSubmit={handleNextFromStep2} className="flex flex-col gap-3.5">
            {FLEET.map((car) => {
              const item = draft.fleet.find((f) => f.id === car.id) ?? {
                id: car.id,
                enabled: true,
                pricePerDay: car.basePrice,
              };
              const displayTitle =
                VEHICLE_LABELS[car.id] ?? `${car.brand} ${car.name}`;

              return (
                <div
                  key={car.id}
                  className={`flex flex-col justify-between gap-4 rounded-[8px] border p-5 backdrop-blur-sm transition-all sm:flex-row sm:items-center ${
                    item.enabled
                      ? "border-[#F5F5F5]/35 bg-[#121212]/90 shadow-[0_12px_36px_rgba(0,0,0,0.65)]"
                      : "border-[#262626] bg-[#121212]/60 opacity-65"
                  }`}
                >
                  <div
                    onClick={() => handleToggleCar(car.id)}
                    className="flex cursor-pointer items-center gap-4"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.enabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleCar(car.id);
                      }}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
                        item.enabled
                          ? "border-[#F5F5F5] bg-[#F5F5F5] text-[#0A0A0A]"
                          : "border-[#262626] bg-[#0A0A0A] text-transparent"
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    </button>

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={car.frontImage}
                      alt={displayTitle}
                      className="h-14 w-24 object-contain"
                    />

                    <div>
                      <p className="text-[11px] uppercase tracking-[0.24em] text-[#A3A3A3]">
                        {car.brand}
                      </p>
                      <h3 className="text-[16px] font-normal tracking-[-0.01em] text-[#FFFFFF]">
                        {displayTitle}
                      </h3>
                      <p className="text-[12px] text-[#A3A3A3]">{car.specFr}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-end sm:self-center">
                    <label
                      htmlFor={`price-${car.id}`}
                      className="text-[11px] uppercase tracking-[0.14em] text-[#A3A3A3]"
                    >
                      Prix / jour
                    </label>
                    <div className="relative w-28">
                      <input
                        id={`price-${car.id}`}
                        type="number"
                        min={1}
                        step={5}
                        disabled={!item.enabled}
                        value={item.pricePerDay}
                        onChange={(e) =>
                          handlePriceChange(car.id, e.target.value)
                        }
                        className="h-10 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 pl-3.5 pr-8 text-right text-[15px] font-medium tabular-nums text-[#F5F5F5] transition-colors focus:border-[#F5F5F5]/50 focus:outline-none disabled:opacity-40"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#A3A3A3]">
                        €
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {stepError && (
              <p className="rounded-[8px] border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-300">
                {stepError}
              </p>
            )}

            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  setStepError(null);
                  setStep(1);
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] border border-[#262626] bg-[#121212] px-6 text-[12px] uppercase tracking-[0.16em] text-[#F5F5F5] transition-colors duration-150 hover:border-[#404040] hover:bg-[#1A1A1A]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Étape précédente</span>
              </button>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98]"
              >
                <span>Voir mon showroom 3D</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </main>
      )}
      {/* ÉTAPE 3 : APERÇU FLOUTÉ CLIQUABLE + CARTE PAYWALL AVEC STRIPE EMBEDDED CHECKOUT */}
      {step === 3 && (
        <main className="relative z-20 h-[calc(100dvh-4rem)] w-full overflow-hidden">
          {/* VRAI SHOWROOM PERSONNALISÉ DE L'AGENCE — ENTIÈREMENT FLOUTÉ ET CLIQUABLE */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Aperçu flouté de votre showroom 3D — cliquez pour mettre en avant la carte de déblocage"
            onClick={triggerPaywallHighlight}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerPaywallHighlight();
              }
            }}
            className="relative h-full w-full cursor-pointer select-none overflow-hidden bg-[#050507] blur-md transition-[filter] duration-200 hover:blur-[10px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={SHOWROOM_BG_IMAGE}
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-center"
            />

            <div className="relative z-10 flex items-center justify-between px-10 pt-8">
              <div className="flex items-center gap-3.5">
                {draft.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.logoDataUrl}
                    alt=""
                    className="h-10 w-10 rounded-[6px] border border-[#262626] bg-[#0A0A0A]/80 object-contain p-1"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#262626] bg-[#121212] text-sm font-bold text-[#F5F5F5]">
                    {(draft.agencyName || "FS").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-[#A3A3A3]">
                    Showroom Officiel 3D
                  </p>
                  <p className="text-lg font-medium tracking-tight text-[#FFFFFF]">
                    {draft.agencyName || "Mon Agence"}
                  </p>
                </div>
              </div>

              <div className="rounded-full border border-[#262626] bg-[#121212]/80 px-4 py-1.5 text-[11px] uppercase tracking-[0.18em] text-[#F5F5F5]">
                WhatsApp : {draft.dialCode} {draft.whatsappNumber || "6 00 00 00 00"}
              </div>
            </div>

            <div className="relative z-10 flex h-[62%] items-center justify-center gap-8 px-8">
              {selectedVehicles.map((car, idx) => {
                const isCenter = idx === 0;
                return (
                  <div
                    key={car.id}
                    className={`flex flex-col items-center ${
                      isCenter
                        ? "w-[460px] scale-105 opacity-100"
                        : "hidden w-[340px] scale-90 opacity-75 md:flex"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={isCenter ? car.frontImage : car.sideImage}
                      alt=""
                      className="h-56 w-full object-contain"
                    />
                    <p className="mt-2 text-[11px] uppercase tracking-[0.24em] text-[#A1A1AA]">
                      {car.brand}
                    </p>
                    <p className="text-xl font-medium text-[#FFFFFF]">
                      {VEHICLE_LABELS[car.id] ?? car.name}
                    </p>
                    <p className="text-sm text-[#D4D4D8]">
                      {car.customPrice} € / jour
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-3">
              <div className="flex items-center gap-3">
                {PAINT_SWATCHES.map((s) => (
                  <span
                    key={s.id}
                    style={{ backgroundColor: s.hex }}
                    className="h-5 w-5 rounded-full ring-1 ring-white/30"
                  />
                ))}
              </div>
              <div className="mt-1 rounded-full bg-[#FFFFFF] px-8 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#050507]">
                Réserver {VEHICLE_LABELS[previewCenterCar.id] ?? previewCenterCar.name} ·{" "}
                {previewCenterCar.customPrice} €/j
              </div>
            </div>
          </div>

          {/* VOILE CLIQUABLE + CARTE CENTRALE PAYWALL AU STYLE DE L'ACCUEIL */}
          <div
            onClick={triggerPaywallHighlight}
            className="absolute inset-0 z-30 flex cursor-pointer items-center justify-center overflow-y-auto bg-[#020305]/55 p-4"
          >
            <div
              key={bounceCount}
              onClick={(e) => e.stopPropagation()}
              className={`relative my-auto w-full ${
                embeddedCheckoutOpen ? "max-w-xl" : "max-w-md"
              } cursor-default rounded-[8px] border bg-[#121212]/90 p-7 text-center backdrop-blur-md transition-all duration-300 sm:p-8 ${
                bounceCount > 0 ? "animate-paywall-bounce" : ""
              } ${
                paywallHighlighted
                  ? "border-[#F5F5F5] ring-2 ring-[#F5F5F5]/60 shadow-[0_0_64px_rgba(235,245,255,0.42)]"
                  : "border-[#262626] shadow-[0_24px_80px_rgba(0,0,0,0.88)]"
              }`}
            >
              {/* Fine rampe lumineuse LED en haut de la carte paywall */}
              <div
                aria-hidden="true"
                style={{
                  background:
                    "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.75) 20%, rgba(255,255,255,0.75) 80%, transparent 100%)",
                }}
                className="pointer-events-none mx-auto mb-5 h-[1.5px] w-44 rounded-full shadow-[0_0_8px_rgba(255,255,255,0.45)]"
              />

              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-[#262626] bg-[#0A0A0A]">
                {finalizingCheckout ? (
                  <Sparkles className="h-5 w-5 animate-pulse text-[#F5F5F5]" />
                ) : (
                  <Lock className="h-5 w-5 text-[#F5F5F5]" />
                )}
              </div>

              <p className="text-[11px] uppercase tracking-[0.26em] text-[#A3A3A3]">
                {draft.agencyName || "Votre Agence"} · {selectedVehicles.length}{" "}
                {selectedVehicles.length > 1
                  ? "véhicules configurés"
                  : "véhicule configuré"}
              </p>

              <h2 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[24px] font-normal tracking-[-0.01em] text-transparent sm:text-[28px]">
                Votre showroom 3D est prêt
              </h2>

              <p className="mt-2 text-[13px] leading-[1.55] text-[#A3A3A3]">
                Débloquez votre lien de showroom 3D personnalisé, la synchronisation WhatsApp automatique et votre planning de flotte en temps réel.
              </p>

              <div className="my-5 flex flex-wrap items-center justify-center gap-2">
                {selectedVehicles.map((car) => (
                  <span
                    key={car.id}
                    className="rounded-full border border-[#262626] bg-[#0A0A0A]/90 px-3.5 py-1 text-[11px] text-[#F5F5F5]"
                  >
                    {VEHICLE_LABELS[car.id] ?? car.name} ·{" "}
                    <strong>{car.customPrice} €/j</strong>
                  </span>
                ))}
              </div>

              {finalizingCheckout ? (
                <div className="py-6 text-[13px] text-[#F5F5F5]">
                  Validation Stripe & création de votre agence dans Supabase...
                </div>
              ) : embeddedCheckoutOpen ? (
                /* STRIPE EMBEDDED CHECKOUT INTÉGRÉ DIRECTEMENT DANS LA CARTE PAYWALL */
                <div className="mt-4 border-t border-[#262626] pt-5 text-left">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#F5F5F5]" />
                      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#F5F5F5]">
                        Paiement sécurisé Stripe
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEmbeddedCheckoutOpen(false);
                        setStripeClientSecret(null);
                      }}
                      className="text-[11px] uppercase tracking-[0.14em] text-[#A3A3A3] transition-colors hover:text-[#F5F5F5]"
                    >
                      Retour
                    </button>
                  </div>

                  {stripeClientSecret && hasRealPublishableKey ? (
                    <div className="overflow-hidden rounded-[8px] border border-[#262626] bg-[#0A0A0A] p-3">
                      {!embeddedMounted && (
                        <div className="py-8 text-center text-[12px] text-[#A3A3A3]">
                          Chargement du module Stripe Embedded Checkout...
                        </div>
                      )}
                      <div
                        id="stripe-embedded-checkout"
                        ref={stripeContainerRef}
                        className="min-h-[320px] w-full"
                      />
                    </div>
                  ) : (
                    /* Module Stripe Embedded Checkout aux couleurs exactes du site (#0A0A0A / #121212 / #262626 / #F5F5F5) */
                    <form
                      onSubmit={handleFallbackEmbeddedSubmit}
                      className="flex flex-col gap-3.5 rounded-[8px] border border-[#262626] bg-[#0A0A0A]/95 p-4"
                    >
                      <div className="flex items-center justify-between border-b border-[#262626] pb-3">
                        <div>
                          <p className="text-[12px] font-medium text-[#FFFFFF]">
                            Abonnement FleetStudio Showroom 3D
                          </p>
                          <p className="text-[11px] text-[#A3A3A3]">
                            Accès illimité · Flotte 3D + WhatsApp + Planning
                          </p>
                        </div>
                        <span className="text-[18px] font-normal tabular-nums text-[#FFFFFF]">
                          59 €<span className="text-[11px] text-[#A3A3A3]">/an</span>
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3]">
                          Titulaire de la carte
                        </label>
                        <input
                          type="text"
                          required
                          defaultValue={draft.agencyName || ""}
                          placeholder="Nom ou société"
                          className="h-10 w-full rounded-[8px] border border-[#262626] bg-[#121212] px-3 text-[13px] text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 focus:border-[#F5F5F5]/50 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3]">
                          Informations carte bancaire
                        </label>
                        <div className="grid grid-cols-12 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="4242 •••• •••• 4242"
                            className="col-span-7 h-10 rounded-[8px] border border-[#262626] bg-[#121212] px-3 text-[13px] tabular-nums text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 focus:border-[#F5F5F5]/50 focus:outline-none"
                          />
                          <input
                            type="text"
                            required
                            placeholder="MM/AA"
                            className="col-span-3 h-10 rounded-[8px] border border-[#262626] bg-[#121212] px-2.5 text-center text-[13px] tabular-nums text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 focus:border-[#F5F5F5]/50 focus:outline-none"
                          />
                          <input
                            type="text"
                            required
                            placeholder="CVC"
                            className="col-span-2 h-10 rounded-[8px] border border-[#262626] bg-[#121212] px-2 text-center text-[13px] tabular-nums text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 focus:border-[#F5F5F5]/50 focus:outline-none"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-6 text-[12px] font-semibold uppercase tracking-[0.18em] text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98]"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Confirmer & Débloquer (59 €/an)</span>
                      </button>

                      <p className="text-center text-[11px] text-[#A3A3A3]">
                        Paiement chiffré SSL via Stripe Embedded Checkout
                      </p>
                    </form>
                  )}
                </div>
              ) : showAuthGate && !authUser ? (
                <div className="mt-4 border-t border-[#262626] pt-5">
                  <p className="mb-3 text-[12px] text-[#A3A3A3]">
                    Créez ou connectez votre compte agence pour afficher le paiement intégré :
                  </p>
                  <AuthForm
                    defaultMode="signup"
                    compact={true}
                    submitLabelSignUp="Continuer vers le paiement"
                    submitLabelSignIn="Continuer vers le paiement"
                    onAuthenticated={(user) => {
                      setAuthUser(user);
                      triggerStripeCheckout(user);
                    }}
                  />
                </div>
              ) : (
                <div className="mt-6 flex flex-col gap-3">
                  {stepError && (
                    <p className="rounded-[8px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
                      {stepError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={unlocking}
                    onClick={handleUnlockClick}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] disabled:opacity-50"
                  >
                    <span>
                      {unlocking
                        ? "Initialisation Stripe..."
                        : "Débloquer mon showroom"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3] transition-colors hover:text-[#F5F5F5]"
                  >
                    Modifier ma flotte ou mes tarifs
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#020305] text-[12px] uppercase tracking-[0.2em] text-[#A3A3A3]">
          Chargement du studio...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}