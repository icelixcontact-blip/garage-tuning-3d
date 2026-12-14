"use client";

import React, { useEffect, useMemo, useState } from "react";
import { GeistSans } from "geist/font/sans";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Phone,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { FleetLogo } from "./FleetLogo";
import { GoogleLogo } from "./GoogleLogo";
import { AuthVisualPanel } from "./AuthVisualPanel";
import {
  FLEET,
  FleetVehicle,
  PAINT_SWATCHES,
  PaintKey,
  formatPrice,
  getPaintLabel,
} from "@/lib/fleet";
import { OAUTH_NEXT_STORAGE_KEY, isSupabaseConfigured, supabase } from "@/lib/supabase";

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

function StudioBackdrop() {
  return (
    <>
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
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-[62.6%] z-0 h-[37.4%]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(215,230,250,0.14) 0%, rgba(120,140,170,0.05) 14%, rgba(2,3,5,0.88) 54%, #000000 100%)",
        }}
      />
    </>
  );
}

function StudioLedBar() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center"
    >
      <div
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, #FFFFFF 5%, #FFFFFF 95%, transparent 100%)",
        }}
        className="h-[2px] w-[min(640px,62vw)] rounded-full shadow-[0_0_8px_1px_rgba(255,255,255,0.45)]"
      />
    </div>
  );
}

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
  dialCode: string;
  whatsapp: string;
  logoDataUrl: string | null;
  authInfo: AgencyAuthInfo | null;
  onChangeAgencyName: (v: string) => void;
  onChangeDialCode: (v: string) => void;
  onChangeWhatsapp: (v: string) => void;
  onChangeLogo: (v: string | null) => void;
  onComplete: (auth: AgencyAuthInfo) => void;
  onClose: () => void;
}

export function AgencyAccountScreen({
  agencyName,
  dialCode,
  whatsapp,
  logoDataUrl,
  authInfo,
  onChangeAgencyName,
  onChangeDialCode,
  onChangeWhatsapp,
  onChangeLogo,
  onComplete,
  onClose,
}: AgencyAccountScreenProps) {
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [subStep, setSubStep] = useState<1 | 2>(() => (authInfo ? 2 : 1));
  const [resolvedAuth, setResolvedAuth] = useState<AgencyAuthInfo | null>(
    authInfo
  );
  const [email, setEmail] = useState(authInfo?.email ?? "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isGoogleUser =
    resolvedAuth?.provider === "google" || authInfo?.provider === "google";

  useEffect(() => {
    if (authInfo) {
      setResolvedAuth(authInfo);
      if (authInfo.email && !email) {
        setEmail(authInfo.email);
      }
      setSubStep(2);
    }
  }, [authInfo, email]);

  // Si une session Supabase est déjà active à l'ouverture de l'étape auth, redirige ou saute l'étape compte
  useEffect(() => {
    if (!isSupabaseConfigured || authInfo) return;
    let cancelled = false;

    const checkActiveSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled || !session?.user) return;

        const user = session.user;
        try {
          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();
          if (agencyRow?.id && !cancelled) {
            window.location.replace("/dashboard");
            return;
          }
        } catch {
          // Continue vers l'étape suivante de l'onboarding
        }

        if (cancelled) return;
        const provider =
          user.app_metadata?.provider === "google" ? "google" : "email";
        const metaName =
          typeof user.user_metadata?.agency_name === "string"
            ? user.user_metadata.agency_name
            : "";
        if (metaName && !agencyName.trim()) {
          onChangeAgencyName(metaName);
        }
        setResolvedAuth({
          userId: user.id,
          email: user.email || "",
          provider,
        });
        setEmail(user.email || "");
        setSubStep(2);
      } catch {
        // Ignore
      }
    };

    checkActiveSession();
    return () => {
      cancelled = true;
    };
  }, [authInfo, agencyName, onChangeAgencyName]);

  const handleGoogleSignIn = async () => {
    if (googleLoading || loading) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(OAUTH_NEXT_STORAGE_KEY, "/onboarding");
        window.sessionStorage.setItem(OAUTH_RESUME_STORAGE_KEY, "1");
        window.sessionStorage.setItem(
          OAUTH_DRAFT_STORAGE_KEY,
          JSON.stringify({ agencyName, dialCode, whatsapp })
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
          ? `${window.location.origin}/auth/callback`
          : undefined;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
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

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Le logo ne doit pas dépasser 2 Mo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      onChangeLogo(result);
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setErrorMsg(null);

    const cleanName = agencyName.trim();
    if (authMode === "signup" && !cleanName) {
      setErrorMsg(
        "Veuillez indiquer le nom de votre agence (ex. Prestige Drive Paris)."
      );
      return;
    }

    if (resolvedAuth && resolvedAuth.email === email.trim()) {
      setSubStep(2);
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
        setResolvedAuth({
          userId: `agency_${Date.now()}`,
          email: email.trim(),
          provider: "email",
        });
        setSubStep(2);
        return;
      }

      if (authMode === "signin") {
        const signInRes = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInRes.error || !signInRes.data.user) {
          setErrorMsg(
            signInRes.error?.message || "Email ou mot de passe incorrect."
          );
          return;
        }
        const user = signInRes.data.user;
        try {
          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();
          if (agencyRow?.id) {
            window.location.replace("/dashboard");
            return;
          }
        } catch {
          // Continue onboarding
        }
        setResolvedAuth({
          userId: user.id,
          email: user.email || email.trim(),
          provider: "email",
        });
        setSubStep(2);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { agency_name: cleanName } },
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
          setResolvedAuth({
            userId: signInRes.data.user.id,
            email: signInRes.data.user.email || email.trim(),
            provider: "email",
          });
          setSubStep(2);
          return;
        }
        setErrorMsg(error.message);
        return;
      }

      setResolvedAuth({
        userId: data?.user?.id || `agency_${Date.now()}`,
        email: data?.user?.email || email.trim(),
        provider: "email",
      });
      setSubStep(2);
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

  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = agencyName.trim();
    if (!cleanName) {
      setErrorMsg(
        "Veuillez indiquer le nom de votre agence (ex. Prestige Drive Paris)."
      );
      return;
    }

    const digits = whatsapp.replace(/[^\d]/g, "");
    if (digits.length < 6) {
      setErrorMsg(
        "Veuillez renseigner un numéro de téléphone / WhatsApp professionnel valide."
      );
      return;
    }

    const fullPhone = `${dialCode}${digits}`;
    const finalAuth: AgencyAuthInfo = resolvedAuth ??
      authInfo ?? {
        userId: `agency_${Date.now()}`,
        email: email.trim(),
        provider: "email",
      };

    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        await supabase.auth.updateUser({
          data: { agency_name: cleanName, whatsapp_phone: fullPhone },
        });
      }
      onComplete(finalAuth);
    } catch {
      onComplete(finalAuth);
    } finally {
      setLoading(false);
    }
  };

  const displayAgencyName = getDisplayAgencyName(agencyName);
  const progressPercent = subStep === 1 ? 25 : 50;

  if (subStep === 1) {
    return (
      <div
        className={`${GeistSans.className} pointer-events-auto fixed inset-0 z-[65] grid min-h-screen w-full overflow-x-hidden overflow-y-auto bg-[#020305] text-[#F5F5F5] selection:bg-[#F5F5F5] selection:text-[#0A0A0A] lg:grid-cols-2`}
      >
        <StudioBackdrop />

        <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-[#262626]">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full bg-[#F5F5F5] shadow-[0_0_10px_rgba(255,255,255,0.75)] transition-all duration-300 ease-out"
          />
        </div>

        {/* Colonne gauche : auth épurée façon Lovable, sans grosse carte lourde */}
        <main className="relative z-20 flex min-h-screen flex-col justify-between bg-transparent px-4 py-6 sm:px-6 sm:py-8">
          <div className="mx-auto flex w-full max-w-[380px] items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex items-center gap-1.5 text-[12.5px] text-[#A3A3A3] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:text-[#F5F5F5] active:scale-[0.98] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[1.6]" />
              <span>Retour</span>
            </button>
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#71717A]">
              Étape 01 / 04
            </span>
          </div>

          <div className="mx-auto my-auto w-full max-w-[380px] py-8">
            <FleetLogo />

            <div className="mb-6 mt-7">
              <h1 className="text-[26px] font-medium tracking-[-0.02em] text-[#FFFFFF] sm:text-[28px]">
                {authMode === "signup"
                  ? "Créer votre compte"
                  : "Se connecter"}
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#A3A3A3]">
                {authMode === "signup"
                  ? "Configurez votre showroom 3D et recevez vos réservations sur WhatsApp."
                  : "Accédez à votre espace agence FleetStudio."}
              </p>
            </div>

            <div className="mb-4 flex items-center rounded-xl border border-white/10 bg-[#0B0E14]/70 p-1 text-[12px] backdrop-blur-sm">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] flex-1 rounded-lg py-2 font-medium transition-all duration-200 ease-out hover:-translate-y-[1px] active:scale-[0.98] cursor-pointer sm:min-h-0 ${
                  authMode === "signup"
                    ? "bg-[#F5F5F5] text-[#0A0A0A] shadow-sm"
                    : "text-[#A3A3A3] hover:text-[#F5F5F5]"
                }`}
              >
                Inscription
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signin");
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] flex-1 rounded-lg py-2 font-medium transition-all duration-200 ease-out hover:-translate-y-[1px] active:scale-[0.98] cursor-pointer sm:min-h-0 ${
                  authMode === "signin"
                    ? "bg-[#F5F5F5] text-[#0A0A0A] shadow-sm"
                    : "text-[#A3A3A3] hover:text-[#F5F5F5]"
                }`}
              >
                Connexion
              </button>
            </div>

            <button
              type="button"
              disabled={googleLoading || loading}
              onClick={handleGoogleSignIn}
              className="flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-[#0D1017]/85 px-4 text-[13.5px] font-medium text-white backdrop-blur-sm transition-all duration-200 ease-out hover:-translate-y-[1px] hover:border-white/35 hover:bg-[#151923] active:scale-[0.98] cursor-pointer disabled:pointer-events-none disabled:opacity-60"
            >
              {googleLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white/90" />
                  <span>Redirection vers Google...</span>
                </>
              ) : (
                <>
                  <GoogleLogo size={18} />
                  <span>Continuer avec Google</span>
                </>
              )}
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] text-[#71717A]">ou</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleStep1Submit} className="flex flex-col gap-3.5">
              {authMode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="ob-agency-name"
                    className="text-[12px] font-medium text-[#D4D4D8]"
                  >
                    Nom de l&apos;agence
                  </label>
                  <input
                    id="ob-agency-name"
                    type="text"
                    required
                    value={agencyName}
                    onChange={(e) => onChangeAgencyName(e.target.value)}
                    placeholder="Ex : Prestige Drive Paris"
                    className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="ob-email"
                  className="text-[12px] font-medium text-[#D4D4D8]"
                >
                  E-mail professionnel
                </label>
                <input
                  id="ob-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contact@prestige-drive.fr"
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="ob-password"
                  className="text-[12px] font-medium text-[#D4D4D8]"
                >
                  Mot de passe
                </label>
                <input
                  id="ob-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    authMode === "signup" ? "new-password" : "current-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-300">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-6 text-[13px] font-semibold text-[#0A0A0A] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#FFFFFF] active:scale-[0.98] cursor-pointer disabled:pointer-events-none disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {loading
                    ? "Vérification..."
                    : authMode === "signup"
                      ? "Créer mon compte"
                      : "Se connecter"}
                </span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>

          <p className="mx-auto w-full max-w-[380px] text-center text-[11.5px] text-[#71717A] lg:text-left">
            © FleetStudio · Showroom 3D pour agences de location
          </p>
        </main>

        {/* Colonne droite : panneau visuel Porsche + 4 badges flottants */}
        <AuthVisualPanel />
      </div>
    );
  }

  return (
    <div
      className={`${GeistSans.className} pointer-events-auto fixed inset-0 z-[65] flex flex-col overflow-x-hidden overflow-y-auto bg-[#020305] text-[#F5F5F5] selection:bg-[#F5F5F5] selection:text-[#0A0A0A]`}
    >
      <StudioBackdrop />

      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-[#262626]">
        <div
          style={{ width: `${progressPercent}%` }}
          className="h-full bg-[#F5F5F5] shadow-[0_0_10px_rgba(255,255,255,0.75)] transition-all duration-300 ease-out"
        />
      </div>

      <header className="relative z-40 shrink-0 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-10">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex items-center gap-2 text-[13px] tracking-[0.04em] text-[#A3A3A3] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:text-[#F5F5F5] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
              <span>Retour</span>
            </button>
            <span className="text-[#262626]">|</span>
            <FleetLogo />
          </div>

          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#A3A3A3]">
            <span>Étape 02 / 04</span>
            <span className="hidden text-[#262626] sm:inline">·</span>
            <span className="hidden font-medium text-[#F5F5F5] sm:inline">
              Coordonnées &amp; Identité
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-20 mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <StudioLedBar />

        <div className="mb-8">
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#A3A3A3]">
            Étape 02 sur 04 · Coordonnées &amp; Identité
          </p>
          <h1 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[28px] font-normal tracking-[-0.01em] text-transparent sm:text-[34px]">
            Finalisez le profil de {displayAgencyName}
          </h1>
          <p className="mt-2 text-[14px] leading-[1.6] text-[#A3A3A3]">
            Renseignez le WhatsApp sur lequel vous recevrez les réservations
            et ajoutez votre logo si vous le souhaitez.
          </p>
        </div>

        <form
          onSubmit={handleStep2Submit}
          className="flex flex-col gap-6 rounded-[8px] border border-[#262626] bg-[#121212]/85 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-md sm:p-8"
        >
          {isGoogleUser && (resolvedAuth?.email || authInfo?.email) && (
            <div className="flex items-center justify-between rounded-[8px] border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-[12.5px] text-emerald-200">
              <span>
                Connecté avec Google · {resolvedAuth?.email || authInfo?.email}
              </span>
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label
              htmlFor="ob-step2-agency-name"
              className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]"
            >
              Nom de l&apos;agence *
            </label>
            <input
              id="ob-step2-agency-name"
              type="text"
              required
              value={agencyName}
              onChange={(e) => onChangeAgencyName(e.target.value)}
              placeholder="Ex : Prestige Drive Paris"
              className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-4 text-base text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none sm:text-[14px]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="ob-whatsapp"
              className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]"
            >
              Numéro de téléphone / WhatsApp *
            </label>
            <div className="flex gap-2.5">
              <select
                aria-label="Indicatif pays"
                value={dialCode}
                onChange={(e) => onChangeDialCode(e.target.value)}
                className="h-11 shrink-0 rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-2.5 text-base text-[#F5F5F5] transition-colors focus:border-[#F5F5F5]/50 focus:outline-none sm:px-3 sm:text-[13px]"
              >
                {DIAL_CODES.map((d) => (
                  <option
                    key={d.code}
                    value={d.code}
                    className="bg-[#0A0A0A]"
                  >
                    {d.label}
                  </option>
                ))}
              </select>
              <div className="relative flex-1">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3A3A3]/60" />
                <input
                  id="ob-whatsapp"
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => onChangeWhatsapp(e.target.value)}
                  placeholder="6 12 34 56 78"
                  className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 pl-10 pr-4 text-base text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none sm:text-[14px]"
                />
              </div>
            </div>
            <p className="text-[12px] text-[#A3A3A3]">
              Les demandes de réservation du configurateur 3D arriveront
              directement sur ce WhatsApp.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#A3A3A3]">
              Logo de l&apos;agence (optionnel)
            </span>

            {logoDataUrl ? (
              <div className="flex items-center justify-between rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 p-3.5">
                <div className="flex items-center gap-3.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoDataUrl}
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
                  onClick={() => onChangeLogo(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#262626] bg-[#121212] text-[#A3A3A3] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:border-[#404040] hover:text-[#F5F5F5] active:scale-[0.98] cursor-pointer"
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
                  accept="image/png,image/svg+xml,image/webp,image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <p className="rounded-[8px] border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-[12px] text-red-300">
              {errorMsg}
            </p>
          )}

          <div className="mt-1 flex flex-col gap-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-8 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#0A0A0A] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#FFFFFF] active:scale-[0.98] cursor-pointer disabled:pointer-events-none disabled:opacity-50"
            >
              <span>
                {loading
                  ? "Enregistrement..."
                  : "Continuer vers ma flotte"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSubStep(1);
              }}
              className="inline-flex h-11 items-center justify-center gap-1.5 text-[12px] text-[#A3A3A3] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:text-[#F5F5F5] active:scale-[0.98] cursor-pointer sm:h-9"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Modifier le compte</span>
            </button>
          </div>
        </form>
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
    <div
      className={`${GeistSans.className} pointer-events-auto fixed inset-0 z-[65] flex flex-col overflow-x-hidden overflow-y-auto bg-[#020305] text-[#F5F5F5]`}
    >
      <StudioBackdrop />

      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-[#262626]">
        <div
          style={{ width: "75%" }}
          className="h-full bg-[#F5F5F5] shadow-[0_0_10px_rgba(255,255,255,0.75)] transition-all duration-300 ease-out"
        />
      </div>

      <header className="relative z-40 shrink-0 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-10">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 items-center gap-1.5 text-[13px] text-[#A3A3A3] transition-colors hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Retour</span>
            </button>
            <span className="text-[#262626]">|</span>
            <span className="truncate text-[12px] font-semibold uppercase tracking-[0.16em] text-white sm:text-[13px] sm:tracking-[0.2em]">
              {displayAgencyName}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[11px] uppercase tracking-[0.2em] text-[#A3A3A3] sm:inline">
              Étape 03 / 04 · Votre flotte
            </span>
            <span className="rounded-full border border-[#2A2A32] bg-[#111116] px-3 py-1 text-[11px] font-medium text-[#D4D4D8]">
              {selectedIds.length} véhicule{selectedIds.length > 1 ? "s" : ""} sélectionné
              {selectedIds.length > 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-20 mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-28 pt-12 sm:px-10 sm:pt-20">
        <StudioLedBar />

        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#A3A3A3]">
            Étape 03 sur 04 · Catalogue 3D disponible
          </p>
          <h1 className="mt-2 bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-[28px] font-normal tracking-[-0.02em] text-transparent sm:text-[36px]">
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
            className="h-12 w-full rounded-xl border border-[#26262C] bg-[#0D0D12] pl-11 pr-4 text-base text-white placeholder:text-[#63636E] transition-colors focus:border-white/50 focus:outline-none sm:text-[14px]"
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

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#222226] bg-[#050507]/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-10 sm:py-4">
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
    <div className="pointer-events-auto fixed inset-0 z-[68] flex items-center justify-center overflow-y-auto bg-[#050507]/90 p-4 text-[#F5F5F5] backdrop-blur-md sm:p-6">
      <div className="w-full max-w-lg rounded-2xl border border-[#26262E] bg-[#0C0C11]/95 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.9)] sm:p-8">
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