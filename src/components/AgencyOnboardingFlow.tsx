"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { FleetLogo } from "./FleetLogo";
import {
  FLEET,
  FleetVehicle,
  PAINT_SWATCHES,
  PaintKey,
  formatPrice,
  getPaintLabel,
} from "@/lib/fleet";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export type MileageTierKey = "100" | "250" | "800" | "unlimited";

export interface MileageTierConfig {
  key: MileageTierKey;
  label: string;
  enabled: boolean;
  priceSupplement: number;
}

export interface AgencyVehicleConfig {
  basePrice: number;
  enabledColors: PaintKey[];
  mileageTiers: MileageTierConfig[];
  blockedDates: string[]; // YYYY-MM-DD
}

export interface AgencyAuthInfo {
  userId: string;
  email: string;
  provider: "email" | "google";
}

export const OAUTH_RESUME_STORAGE_KEY = "fleetstudio_oauth_resume";
export const OAUTH_DRAFT_STORAGE_KEY = "fleetstudio_oauth_draft";

export function createDefaultVehicleConfig(
  car: FleetVehicle
): AgencyVehicleConfig {
  const s100 = car.mileageSupplements[0] ?? 0;
  const s250 =
    car.mileageSupplements[1] ?? Math.round((car.basePrice * 0.25) / 10) * 10;
  const sUnlimited =
    car.mileageSupplements[2] ?? Math.round((car.basePrice * 0.7) / 10) * 10;
  const s800 = Math.round(((s250 + sUnlimited) / 2) / 10) * 10;

  return {
    basePrice: car.basePrice,
    enabledColors: [...car.colors],
    mileageTiers: [
      { key: "100", label: "100 km", enabled: true, priceSupplement: s100 },
      { key: "250", label: "250 km", enabled: true, priceSupplement: s250 },
      { key: "800", label: "800 km", enabled: true, priceSupplement: s800 },
      {
        key: "unlimited",
        label: "Illimité",
        enabled: true,
        priceSupplement: sUnlimited,
      },
    ],
    blockedDates: [],
  };
}

export function getDisplayAgencyName(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  return trimmed.length > 0 ? trimmed : "votre agence";
}

interface AgencyAccountScreenProps {
  agencyName: string;
  whatsapp: string;
  authInfo: AgencyAuthInfo | null;
  onChangeAgencyName: (v: string) => void;
  onChangeWhatsapp: (v: string) => void;
  onComplete: (auth: AgencyAuthInfo) => void;
  onClose: () => void;
}

export function AgencyAccountScreen({
  agencyName,
  whatsapp,
  authInfo,
  onChangeAgencyName,
  onChangeWhatsapp,
  onComplete,
  onClose,
}: AgencyAccountScreenProps) {
  const isGoogleUser = authInfo?.provider === "google";
  const [email, setEmail] = useState(authInfo?.email ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (googleLoading) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(OAUTH_RESUME_STORAGE_KEY, "1");
        window.sessionStorage.setItem(
          OAUTH_DRAFT_STORAGE_KEY,
          JSON.stringify({ agencyName, whatsapp })
        );
      }

      if (!isSupabaseConfigured) {
        setErrorMsg(
          "Google OAuth nécessite Supabase configuré (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY et le provider Google activé dans Supabase Auth)."
        );
        setGoogleLoading(false);
        return;
      }

      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}${window.location.pathname}`
          : undefined;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMsg(
          error.message ||
            "Impossible de lancer la connexion Google. Vérifiez que le provider Google est activé dans Supabase Auth."
        );
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la connexion avec Google.");
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = agencyName.trim();
    const cleanWhatsapp = whatsapp.trim();

    if (!cleanName) {
      setErrorMsg("Veuillez indiquer le nom de votre agence (ex. AutoWide).");
      return;
    }

    const digits = cleanWhatsapp.replace(/[^\d]/g, "");
    if (digits.length < 6) {
      setErrorMsg(
        "Veuillez renseigner un numéro WhatsApp professionnel valide."
      );
      return;
    }

    if (isGoogleUser && authInfo) {
      setLoading(true);
      try {
        if (isSupabaseConfigured) {
          await supabase.auth.updateUser({
            data: {
              agency_name: cleanName,
              whatsapp_phone: cleanWhatsapp,
            },
          });
        }
        onComplete(authInfo);
      } catch {
        onComplete(authInfo);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password.trim()) {
      setErrorMsg("Veuillez renseigner votre email et votre mot de passe.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        onComplete({
          userId: `agency_${Date.now()}`,
          email: email.trim(),
          provider: "email",
        });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            agency_name: cleanName,
            whatsapp_phone: cleanWhatsapp,
          },
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("already registered") ||
          error.message.toLowerCase().includes("already exists")
        ) {
          const signInRes = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (signInRes.error || !signInRes.data.user) {
            setErrorMsg(
              signInRes.error?.message ||
                "Compte existant : mot de passe incorrect."
            );
            return;
          }
          onComplete({
            userId: signInRes.data.user.id,
            email: signInRes.data.user.email || email.trim(),
            provider: "email",
          });
          return;
        }
        setErrorMsg(error.message);
        return;
      }

      onComplete({
        userId: data?.user?.id || `agency_${Date.now()}`,
        email: data?.user?.email || email.trim(),
        provider: "email",
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Impossible de créer le compte agence."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[65] flex flex-col overflow-y-auto bg-[#050507] text-[#F5F5F5]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 42% at 50% 10%, rgba(255,255,255,0.09) 0%, rgba(120,130,150,0.04) 48%, transparent 78%)",
        }}
      />

      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-[#222226] px-6 sm:px-10">
        <FleetLogo />
        <button
          type="button"
          onClick={onClose}
          aria-label="Retour à la démo"
          className="inline-flex h-9 items-center gap-2 rounded-full border border-[#262626] bg-[#111114] px-3.5 text-[12px] text-[#A3A3A3] transition-colors hover:border-[#404040] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
          <span>Fermer</span>
        </button>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 py-10">
        <div className="mb-7 text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#8A8A94]">
            Espace Agence · Configuration
          </p>
          <h1 className="mt-2.5 text-[28px] font-medium tracking-[-0.02em] text-white sm:text-[34px]">
            {isGoogleUser
              ? "Finalisez votre profil agence"
              : "Créez votre showroom 3D"}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#A3A3A3]">
            {isGoogleUser
              ? "Votre compte Google est connecté. Indiquez simplement le nom de votre agence et votre WhatsApp pro."
              : "Personnalisez le configurateur 3D au nom de votre agence et recevez vos réservations sur WhatsApp."}
          </p>
        </div>

        <div className="rounded-2xl border border-[#262626] bg-[#0D0D11]/95 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-8">
          {isGoogleUser && authInfo ? (
            <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-[12.5px] text-emerald-200">
              <span>Connecté avec Google · {authInfo.email}</span>
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={handleGoogleSignIn}
                className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#2F2F37] bg-[#15151B] px-4 text-[13.5px] font-medium text-white transition-colors hover:border-white/40 hover:bg-[#1B1B22] disabled:opacity-50"
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
                    />
                  </svg>
                )}
                <span>Continuer avec Google</span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#26262A]" />
                <span className="text-[11px] uppercase tracking-[0.18em] text-[#71717A]">
                  ou par email
                </span>
                <div className="h-px flex-1 bg-[#26262A]" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ob-agency-name"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A3A3A3]"
              >
                Nom de l&apos;agence *
              </label>
              <input
                id="ob-agency-name"
                type="text"
                required
                value={agencyName}
                onChange={(e) => onChangeAgencyName(e.target.value)}
                placeholder="ex. AutoWide"
                className="h-11 w-full rounded-xl border border-[#26262C] bg-[#08080B] px-4 text-[14px] text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none"
              />
            </div>

            {!isGoogleUser && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="ob-email"
                    className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A3A3A3]"
                  >
                    Email *
                  </label>
                  <input
                    id="ob-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@autowide.fr"
                    className="h-11 w-full rounded-xl border border-[#26262C] bg-[#08080B] px-4 text-[14px] text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="ob-password"
                    className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A3A3A3]"
                  >
                    Mot de passe *
                  </label>
                  <input
                    id="ob-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 caractères minimum"
                    className="h-11 w-full rounded-xl border border-[#26262C] bg-[#08080B] px-4 text-[14px] text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ob-whatsapp"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#A3A3A3]"
              >
                WhatsApp pro *
              </label>
              <input
                id="ob-whatsapp"
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => onChangeWhatsapp(e.target.value)}
                placeholder="+33 6 12 34 56 78"
                className="h-11 w-full rounded-xl border border-[#26262C] bg-[#08080B] px-4 text-[14px] text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12.5px] text-red-300">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-[13px] font-semibold tracking-[0.04em] text-[#050507] transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
            >
              <span>
                {loading
                  ? "Création en cours..."
                  : "Continuer vers mes véhicules"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

interface AgencyVehicleSelectionScreenProps {
  agencyName: string;
  selectedIds: string[];
  onToggleVehicle: (carId: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function AgencyVehicleSelectionScreen({
  agencyName,
  selectedIds,
  onToggleVehicle,
  onBack,
  onContinue,
}: AgencyVehicleSelectionScreenProps) {
  const [query, setQuery] = useState("");
  const displayAgencyName = getDisplayAgencyName(agencyName);

  const filteredFleet = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FLEET;
    return FLEET.filter(
      (car) =>
        car.brand.toLowerCase().includes(q) ||
        car.name.toLowerCase().includes(q) ||
        car.specFr.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="pointer-events-auto fixed inset-0 z-[65] flex flex-col overflow-y-auto bg-[#050507] text-[#F5F5F5]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 64% 40% at 50% 0%, rgba(255,255,255,0.08) 0%, transparent 72%)",
        }}
      />

      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-[#222226] px-6 sm:px-10">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 text-[13px] text-[#A3A3A3] transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour</span>
          </button>
          <span className="text-[#262626]">|</span>
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-white">
            {displayAgencyName}
          </span>
        </div>

        <span className="rounded-full border border-[#2A2A32] bg-[#111116] px-3 py-1 text-[11px] font-medium text-[#D4D4D8]">
          {selectedIds.length} véhicule{selectedIds.length > 1 ? "s" : ""} sélectionné
          {selectedIds.length > 1 ? "s" : ""}
        </span>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 pb-28 pt-10 sm:px-10">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#8A8A94]">
            Catalogue 3D disponible
          </p>
          <h1 className="mt-2 text-[28px] font-medium tracking-[-0.02em] text-white sm:text-[36px]">
            Bonjour {displayAgencyName}, sélectionnez vos véhicules
          </h1>
          <p className="mt-2 text-[14px] text-[#A3A3A3]">
            Recherchez et cochez les modèles présents dans votre flotte. Vous
            pourrez ensuite régler leurs couleurs, tarifs et disponibilités en
            3D en direct.
          </p>
        </div>

        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un modèle (ex. Porsche, Golf, BMW, 510 ch)..."
            className="h-12 w-full rounded-xl border border-[#26262C] bg-[#0D0D12] pl-11 pr-4 text-[14px] text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none"
          />
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFleet.map((car) => {
            const isSelected = selectedIds.includes(car.id);
            return (
              <button
                key={car.id}
                type="button"
                onClick={() => onToggleVehicle(car.id)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border p-5 text-left transition-all ${
                  isSelected
                    ? "border-white/80 bg-[#14141B] shadow-[0_14px_40px_rgba(0,0,0,0.65)] ring-1 ring-white/25"
                    : "border-[#24242A] bg-[#0C0C10] hover:border-[#3E3E48]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A94]">
                      {car.brand}
                    </p>
                    <h2 className="mt-0.5 text-[18px] font-medium text-white">
                      {car.name}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-[#A3A3A3]">
                      {car.specFr}
                    </p>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isSelected
                        ? "border-white bg-white text-[#050507]"
                        : "border-[#383842] bg-[#0A0A0D] text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.6]" />
                  </span>
                </div>

                <div className="relative my-4 flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-xl bg-[#07070A]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={car.frontImage}
                    alt={`${car.brand} ${car.name}`}
                    className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-[#22222A] pt-3">
                  <div className="flex items-center gap-1.5">
                    {PAINT_SWATCHES.filter((s) => car.colors.includes(s.id)).map(
                      (s) => (
                        <span
                          key={s.id}
                          style={{ backgroundColor: s.hex }}
                          className="h-3 w-3 rounded-full ring-1 ring-white/25"
                        />
                      )
                    )}
                  </div>
                  <span className="text-[13px] font-medium tabular-nums text-white">
                    {formatPrice(car.basePrice, "fr")}/j
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {filteredFleet.length === 0 && (
          <div className="mt-10 rounded-2xl border border-[#26262C] bg-[#0D0D12] p-8 text-center">
            <p className="text-[14px] text-[#A3A3A3]">
              Aucun modèle ne correspond à &laquo; {query} &raquo;.
            </p>
          </div>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#222226] bg-[#050507]/95 px-6 py-4 backdrop-blur-md sm:px-10">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
          <p className="hidden text-[13px] text-[#A3A3A3] sm:block">
            <span className="font-medium text-white">{selectedIds.length}</span>{" "}
            véhicule{selectedIds.length > 1 ? "s" : ""} prêt
            {selectedIds.length > 1 ? "s" : ""} à configurer pour{" "}
            <span className="font-medium text-white">{displayAgencyName}</span>
          </p>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={onContinue}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-7 text-[13px] font-semibold tracking-[0.04em] text-[#050507] transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40 sm:w-auto"
          >
            <span>Configurer en 3D</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface AgencyTransitionScreenProps {
  agencyName: string;
  activeCar: FleetVehicle;
  vehicleConfig: AgencyVehicleConfig;
  selectedCount: number;
  onFinished: () => void;
}

export function AgencyTransitionScreen({
  agencyName,
  activeCar,
  vehicleConfig,
  selectedCount,
  onFinished,
}: AgencyTransitionScreenProps) {
  const [progress, setProgress] = useState(14);
  const displayAgencyName = getDisplayAgencyName(agencyName);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(62), 450);
    const t2 = window.setTimeout(() => setProgress(94), 1500);
    const t3 = window.setTimeout(() => {
      setProgress(100);
      onFinished();
    }, 2600);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onFinished]);

  const activeSwatches = PAINT_SWATCHES.filter((s) =>
    vehicleConfig.enabledColors.includes(s.id)
  );
  const activeTiers = vehicleConfig.mileageTiers.filter((t) => t.enabled);

  return (
    <div className="pointer-events-auto fixed inset-0 z-[68] flex items-center justify-center bg-[#050507]/90 p-6 text-[#F5F5F5] backdrop-blur-md">
      <div className="w-full max-w-lg rounded-2xl border border-[#26262E] bg-[#0C0C11]/95 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:p-8">
        <div className="flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.24em] text-[#A3A3A3]">
          <Sparkles className="h-3.5 w-3.5 text-white" />
          <span>Préparation du showroom</span>
        </div>

        <h2 className="mt-3 text-[22px] font-medium leading-snug tracking-[-0.015em] text-white sm:text-[25px]">
          {displayAgencyName}, nous configurons votre showroom 3D personnalisé...
        </h2>

        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#1E1E26]">
          <div
            style={{ width: `${progress}%` }}
            className="h-full rounded-full bg-white transition-all duration-700 ease-out"
          />
        </div>

        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#22222A] bg-[#08080C] p-4 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#8A8A94]">Véhicule configuré</span>
            <span className="font-medium text-white">
              {activeCar.brand} {activeCar.name}
              {selectedCount > 1 ? ` (+${selectedCount - 1})` : ""}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[#8A8A94]">Couleurs actives</span>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {activeSwatches.map((s) => (
                <span
                  key={s.id}
                  title={getPaintLabel(s.id, "fr")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#282832] bg-[#121218] px-2 py-0.5 text-[11px] text-[#D4D4D8]"
                >
                  <span
                    style={{ backgroundColor: s.hex }}
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/30"
                  />
                  {getPaintLabel(s.id, "fr")}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[#8A8A94]">Tarif de base</span>
            <span className="font-medium tabular-nums text-white">
              {formatPrice(vehicleConfig.basePrice, "fr")} / jour
            </span>
          </div>

          <div className="flex flex-col gap-1.5 border-t border-[#1D1D24] pt-2.5">
            <span className="text-[11.5px] text-[#8A8A94]">
              Paliers kilométriques actifs
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeTiers.map((tier) => (
                <span
                  key={tier.key}
                  className="rounded-md border border-[#262630] bg-[#121218] px-2 py-0.5 text-[11px] tabular-nums text-[#E5E5E5]"
                >
                  {tier.label} ·{" "}
                  {tier.priceSupplement === 0
                    ? "Inclus"
                    : `+${tier.priceSupplement} €`}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#1D1D24] pt-2.5 text-[12px] text-[#A3A3A3]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              Lien public {displayAgencyName}
            </span>
            <span className="select-none blur-[3px]">
              getfleetstudio.com/showroom
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}