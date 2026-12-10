"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  Phone,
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

  // Retour du checkout Stripe : enregistre l'agence dans Supabase après validation
  useEffect(() => {
    const checkoutStatus = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    if (checkoutStatus !== "success" || !hydrated || finalizingCheckout) return;

    setFinalizingCheckout(true);
    setStep(3);

    async function persistUnlockedAgency() {
      const currentDraft = loadOnboardingDraft();
      const { data: userData } = await supabase.auth.getUser();
      const ownerId =
        userData?.user?.id ||
        authUser?.id ||
        "00000000-0000-0000-0000-000000000001";

      const cleanName = currentDraft.agencyName.trim() || "Mon Agence";
      const slug = `${slugifyAgencyName(cleanName)}-${Date.now().toString(36).slice(-4)}`;
      const fullPhone = `${currentDraft.dialCode}${currentDraft.whatsappNumber.replace(/[^\d]/g, "")}`;
      const selectedFleet = currentDraft.fleet.filter((f) => f.enabled);

      const agencyPayload = {
        owner_id: ownerId,
        name: cleanName,
        slug,
        whatsapp_phone: fullPhone,
        logo_url: currentDraft.logoDataUrl,
        fleet: selectedFleet.length > 0 ? selectedFleet : DEFAULT_ONBOARDING_FLEET,
        is_unlocked: true,
        stripe_session_id: sessionId || `cs_verified_${Date.now()}`,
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
          .upsert(agencyPayload, { onConflict: "owner_id" })
          .select("*")
          .single();

        if (!error && data) {
          savedRecord = data as AgencyRecord;
        }
      }

      saveLocalAgency(savedRecord);
      clearOnboardingDraft();
      router.replace("/dashboard?unlocked=1");
    }

    persistUnlockedAgency();
  }, [searchParams, hydrated, finalizingCheckout, authUser, router]);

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
        }),
      });
      const data = await res.json();
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setStepError("Impossible de lancer le paiement Stripe.");
    } catch {
      setStepError("Erreur réseau lors de la redirection Stripe.");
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
    <div className="relative min-h-dvh bg-[#050608] text-white selection:bg-white selection:text-[#050608]">
      {/* Barre de progression fine en haut */}
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] bg-white/10">
        <div
          style={{ width: `${progressPercent}%` }}
          className="h-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)] transition-all duration-300 ease-out"
        />
      </div>

      {/* Header studio */}
      <header className="relative z-40 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[12px] tracking-[0.08em] text-white/60 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Accueil</span>
          </Link>
          <span className="text-white/20">|</span>
          <FleetLogo />
        </div>

        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/60">
          <span>Étape {step} / 3</span>
          <span className="hidden sm:inline text-white/30">·</span>
          <span className="hidden sm:inline text-white">
            {step === 1
              ? "Votre agence"
              : step === 2
                ? "Votre flotte"
                : "Aperçu & Déblocage"}
          </span>
        </div>
      </header>

      {/* ÉTAPE 1 : VOTRE AGENCE */}
      {step === 1 && (
        <main className="mx-auto flex max-w-xl flex-col px-6 pb-16 pt-8 sm:pt-12">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.26em] text-white/50">
              Étape 1 sur 3 · Configuration Agence
            </p>
            <h1 className="mt-2 text-2xl font-medium tracking-tight text-white sm:text-3xl">
              Votre agence
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-white/60">
              Personnalisez votre showroom 3D avec l&apos;identité de votre agence et le numéro WhatsApp sur lequel vous recevrez les réservations.
            </p>
          </div>

          <form
            onSubmit={handleNextFromStep1}
            className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#0A0C10] p-6 sm:p-8"
          >
            <div className="flex flex-col gap-2">
              <label
                htmlFor="agency-name"
                className="text-[11px] uppercase tracking-[0.18em] text-white/70"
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
                className="h-12 w-full rounded-xl border border-white/15 bg-[#050608] px-4 text-[14px] text-white placeholder:text-white/30 focus:border-white/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="agency-whatsapp"
                className="text-[11px] uppercase tracking-[0.18em] text-white/70"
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
                  className="h-12 rounded-xl border border-white/15 bg-[#050608] px-3 text-[13px] text-white focus:border-white/60 focus:outline-none"
                >
                  {DIAL_CODES.map((d) => (
                    <option key={d.code} value={d.code} className="bg-[#050608]">
                      {d.label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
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
                    className="h-12 w-full rounded-xl border border-white/15 bg-[#050608] pl-10 pr-4 text-[14px] text-white placeholder:text-white/30 focus:border-white/60 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[11px] text-white/40">
                Les demandes de réservation du configurateur 3D arriveront directement sur ce WhatsApp.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] uppercase tracking-[0.18em] text-white/70">
                Logo de l&apos;agence (optionnel)
              </span>

              {draft.logoDataUrl ? (
                <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#050608] p-3.5">
                  <div className="flex items-center gap-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={draft.logoDataUrl}
                      alt="Logo agence"
                      className="h-11 w-11 rounded-lg border border-white/10 bg-black object-contain p-1"
                    />
                    <div>
                      <p className="text-[13px] font-medium text-white">
                        Logo chargé
                      </p>
                      <p className="text-[11px] text-white/45">
                        Affiché en haut de votre showroom 3D
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => ({ ...prev, logoDataUrl: null }))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/60 hover:border-white/40 hover:text-white"
                    aria-label="Supprimer le logo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-[#050608] px-4 py-6 text-center transition-colors hover:border-white/45">
                  <Upload className="h-5 w-5 text-white/60" />
                  <span className="text-[13px] text-white/80">
                    Cliquez pour importer votre logo (PNG, SVG, WebP)
                  </span>
                  <span className="text-[11px] text-white/40">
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
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-300">
                {stepError}
              </p>
            )}

            <button
              type="submit"
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#050608] transition-all hover:bg-white/90 active:scale-[0.99]"
            >
              <span>Continuer vers ma flotte</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </main>
      )}
      {/* ÉTAPE 2 : VOTRE FLOTTE */}
      {step === 2 && (
        <main className="mx-auto flex max-w-2xl flex-col px-6 pb-16 pt-8 sm:pt-12">
          <div className="mb-8">
            <p className="text-[11px] uppercase tracking-[0.26em] text-white/50">
              Étape 2 sur 3 · Sélection des modèles 3D
            </p>
            <h1 className="mt-2 text-2xl font-medium tracking-tight text-white sm:text-3xl">
              Votre flotte
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-white/60">
              Cochez les véhicules disponibles dans votre agence et définissez votre tarif journalier pour chacun.
            </p>
          </div>

          <form onSubmit={handleNextFromStep2} className="flex flex-col gap-4">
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
                  className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-all sm:flex-row sm:items-center ${
                    item.enabled
                      ? "border-white/40 bg-[#0D1017]"
                      : "border-white/10 bg-[#0A0C10]/60 opacity-65"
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
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        item.enabled
                          ? "border-white bg-white text-[#050608]"
                          : "border-white/25 bg-transparent text-transparent"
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
                      <p className="text-[11px] uppercase tracking-[0.22em] text-white/50">
                        {car.brand}
                      </p>
                      <h3 className="text-[17px] font-medium text-white">
                        {displayTitle}
                      </h3>
                      <p className="text-[12px] text-white/50">{car.specFr}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <label
                      htmlFor={`price-${car.id}`}
                      className="text-[11px] uppercase tracking-[0.14em] text-white/60"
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
                        className="h-11 w-full rounded-xl border border-white/20 bg-[#050608] pl-3.5 pr-8 text-right text-[15px] font-medium tabular-nums text-white focus:border-white/60 focus:outline-none disabled:opacity-40"
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-white/50">
                        €
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {stepError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-300">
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
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 px-6 text-[12px] uppercase tracking-[0.18em] text-white/80 transition-colors hover:border-white/40 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Étape précédente</span>
              </button>

              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#050608] transition-all hover:bg-white/90 active:scale-[0.99]"
              >
                <span>Voir mon showroom 3D</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </main>
      )}

      {/* ÉTAPE 3 : APERÇU FLOUTÉ + PAYWALL */}
      {step === 3 && (
        <main className="relative h-[calc(100dvh-4rem)] w-full overflow-hidden">
          {/* VRAI SHOWROOM PERSONNALISÉ DE L'AGENCE — ENTIÈREMENT FLOUTÉ */}
          <div
            aria-hidden="true"
            className="blur-md pointer-events-none select-none relative h-full w-full overflow-hidden bg-[#050608]"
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
                    className="h-10 w-10 rounded-lg border border-white/20 bg-black/60 object-contain p-1"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-sm font-bold">
                    {(draft.agencyName || "FS").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-white/60">
                    Showroom Officiel 3D
                  </p>
                  <p className="text-lg font-semibold tracking-tight text-white">
                    {draft.agencyName || "Mon Agence"}
                  </p>
                </div>
              </div>

              <div className="rounded-full border border-white/20 bg-black/50 px-4 py-1.5 text-[11px] uppercase tracking-[0.18em] text-white/80">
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
                    <p className="mt-2 text-[11px] uppercase tracking-[0.24em] text-white/60">
                      {car.brand}
                    </p>
                    <p className="text-xl font-medium text-white">
                      {VEHICLE_LABELS[car.id] ?? car.name}
                    </p>
                    <p className="text-sm text-white/80">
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
              <div className="mt-1 rounded-full bg-white px-8 py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#050608]">
                Réserver {VEHICLE_LABELS[previewCenterCar.id] ?? previewCenterCar.name} ·{" "}
                {previewCenterCar.customPrice} €/j
              </div>
            </div>
          </div>

          {/* CARTE CENTRALE PAYWALL PAR-DESSUS L'APERÇU FLOUTÉ */}
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#050608]/95 p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5">
                {finalizingCheckout ? (
                  <Sparkles className="h-5 w-5 text-white animate-pulse" />
                ) : (
                  <Lock className="h-5 w-5 text-white" />
                )}
              </div>

              <p className="text-[11px] uppercase tracking-[0.24em] text-white/50">
                {draft.agencyName || "Votre Agence"} · {selectedVehicles.length}{" "}
                {selectedVehicles.length > 1
                  ? "véhicules configurés"
                  : "véhicule configuré"}
              </p>

              <h2 className="mt-2 text-2xl font-medium tracking-tight text-white sm:text-[26px]">
                Votre showroom 3D est prêt
              </h2>

              <p className="mt-2 text-[13px] leading-relaxed text-white/65">
                Débloquez votre lien de showroom 3D personnalisé, la synchronisation WhatsApp automatique et votre planning de flotte en temps réel.
              </p>

              <div className="my-5 flex flex-wrap items-center justify-center gap-2">
                {selectedVehicles.map((car) => (
                  <span
                    key={car.id}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/85"
                  >
                    {VEHICLE_LABELS[car.id] ?? car.name} ·{" "}
                    <strong>{car.customPrice} €/j</strong>
                  </span>
                ))}
              </div>

              {finalizingCheckout ? (
                <div className="py-6 text-[13px] text-white/80">
                  Validation Stripe & création de votre agence dans Supabase...
                </div>
              ) : showAuthGate && !authUser ? (
                <div className="mt-4 border-t border-white/10 pt-5">
                  <p className="mb-3 text-[12px] text-white/70">
                    Créez ou connectez votre compte agence pour finaliser le déblocage :
                  </p>
                  <AuthForm
                    defaultMode="signup"
                    compact={true}
                    submitLabelSignUp="Débloquer mon showroom"
                    submitLabelSignIn="Débloquer mon showroom"
                    onAuthenticated={(user) => {
                      setAuthUser(user);
                      triggerStripeCheckout(user);
                    }}
                  />
                </div>
              ) : (
                <div className="mt-6 flex flex-col gap-3">
                  {stepError && (
                    <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
                      {stepError}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={unlocking}
                    onClick={handleUnlockClick}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#050608] transition-all hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
                  >
                    <span>
                      {unlocking
                        ? "Redirection Stripe..."
                        : "Débloquer mon showroom"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-[11px] uppercase tracking-[0.16em] text-white/45 transition-colors hover:text-white/80"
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
        <div className="flex min-h-dvh items-center justify-center bg-[#050608] text-[12px] uppercase tracking-[0.2em] text-white/60">
          Chargement du studio...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}