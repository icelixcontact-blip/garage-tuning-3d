"use client";

import React, { useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Loader2 } from "lucide-react";
import { GoogleLogo } from "./GoogleLogo";
import {
  OAUTH_NEXT_STORAGE_KEY,
  isSupabaseConfigured,
  loadOnboardingDraft,
  saveOnboardingDraft,
  supabase,
} from "@/lib/supabase";

export interface AuthUserSession {
  id: string;
  email: string;
}

interface AuthFormProps {
  defaultMode?: "signup" | "signin";
  submitLabelSignUp?: string;
  submitLabelSignIn?: string;
  compact?: boolean;
  onModeChange?: (mode: "signup" | "signin") => void;
  onAuthenticated: (user: AuthUserSession, mode: "signup" | "signin") => void;
}

export function AuthForm({
  defaultMode = "signup",
  submitLabelSignUp = "Créer mon compte",
  submitLabelSignIn = "Se connecter",
  compact = false,
  onModeChange,
  onAuthenticated,
}: AuthFormProps) {
  const [mode, setMode] = useState<"signup" | "signin">(defaultMode);
  const [agencyName, setAgencyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";

  function switchMode(nextMode: "signup" | "signin") {
    setMode(nextMode);
    setErrorMsg(null);
    onModeChange?.(nextMode);
  }

  async function handleGoogleSignIn() {
    if (googleLoading || loading) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      if (typeof window !== "undefined") {
        const nextTarget = mode === "signup" ? "/onboarding" : "/dashboard";
        window.sessionStorage.setItem(OAUTH_NEXT_STORAGE_KEY, nextTarget);
        if (mode === "signup" && agencyName.trim()) {
          const draft = loadOnboardingDraft();
          saveOnboardingDraft({ ...draft, agencyName: agencyName.trim() });
        }
      }

      if (!isSupabaseConfigured) {
        setErrorMsg(
          "Google OAuth nécessite Supabase configuré (NEXT_PUBLIC_SUPABASE_URL / ANON_KEY et provider Google actif)."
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
          error.message || "Impossible de lancer la connexion Google."
        );
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la connexion avec Google.");
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || googleLoading) return;
    setErrorMsg(null);

    const cleanAgencyName = agencyName.trim();
    if (mode === "signup" && !cleanAgencyName) {
      setErrorMsg("Veuillez renseigner le nom de votre agence.");
      return;
    }

    if (!email.trim() || !password.trim()) {
      setErrorMsg("Veuillez renseigner votre email et votre mot de passe.");
      return;
    }

    if (!captchaToken) {
      setErrorMsg(
        "Veuillez valider la vérification anti-robot Cloudflare Turnstile."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        if (typeof window !== "undefined" && cleanAgencyName) {
          const draft = loadOnboardingDraft();
          saveOnboardingDraft({ ...draft, agencyName: cleanAgencyName });
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            captchaToken,
            data: cleanAgencyName ? { agency_name: cleanAgencyName } : undefined,
          },
        });

        if (error) {
          if (!isSupabaseConfigured) {
            onAuthenticated(
              {
                id: `agency_user_${Date.now()}`,
                email: email.trim(),
              },
              "signup"
            );
            return;
          }
          setErrorMsg(error.message);
          turnstileRef.current?.reset();
          setCaptchaToken("");
          return;
        }

        if (data?.user) {
          onAuthenticated(
            {
              id: data.user.id,
              email: data.user.email || email.trim(),
            },
            "signup"
          );
          return;
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: {
            captchaToken,
          },
        });

        if (error) {
          if (!isSupabaseConfigured) {
            onAuthenticated(
              {
                id: `agency_user_${Date.now()}`,
                email: email.trim(),
              },
              "signin"
            );
            return;
          }
          setErrorMsg(error.message);
          turnstileRef.current?.reset();
          setCaptchaToken("");
          return;
        }

        if (data?.user) {
          onAuthenticated(
            {
              id: data.user.id,
              email: data.user.email || email.trim(),
            },
            "signin"
          );
          return;
        }
      }
    } catch (err) {
      if (!isSupabaseConfigured) {
        onAuthenticated(
          {
            id: `agency_user_${Date.now()}`,
            email: email.trim(),
          },
          mode
        );
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Erreur lors de l'authentification."
      );
      turnstileRef.current?.reset();
      setCaptchaToken("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-3.5 text-left text-[#F5F5F5]"
    >
      {/* Onglets sobres Inscription / Connexion */}
      <div className="flex items-center rounded-xl border border-white/10 bg-[#0B0E14]/70 p-1 text-[12px] backdrop-blur-sm">
        <button
          type="button"
          onClick={() => switchMode("signin")}
          className={`min-h-[44px] flex-1 rounded-lg py-2 font-medium transition-all duration-200 ease-out hover:-translate-y-[1px] active:scale-[0.98] cursor-pointer sm:min-h-0 ${
            mode === "signin"
              ? "bg-[#F5F5F5] text-[#0A0A0A] shadow-sm"
              : "text-[#A3A3A3] hover:text-[#F5F5F5]"
          }`}
        >
          Connexion
        </button>
        <button
          type="button"
          onClick={() => switchMode("signup")}
          className={`min-h-[44px] flex-1 rounded-lg py-2 font-medium transition-all duration-200 ease-out hover:-translate-y-[1px] active:scale-[0.98] cursor-pointer sm:min-h-0 ${
            mode === "signup"
              ? "bg-[#F5F5F5] text-[#0A0A0A] shadow-sm"
              : "text-[#A3A3A3] hover:text-[#F5F5F5]"
          }`}
        >
          Inscription
        </button>
      </div>

      {/* Bouton principal Google */}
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

      {/* Séparateur fin */}
      <div className="my-0.5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[11px] text-[#71717A]">ou</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      {/* Nom d'agence uniquement à l'inscription */}
      {mode === "signup" && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="auth-agency-name"
            className="text-[12px] font-medium text-[#D4D4D8]"
          >
            Nom de l&apos;agence
          </label>
          <input
            id="auth-agency-name"
            type="text"
            required
            value={agencyName}
            onChange={(e) => setAgencyName(e.target.value)}
            placeholder="Ex : Prestige Drive Paris"
            className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
          />
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-email"
          className="text-[12px] font-medium text-[#D4D4D8]"
        >
          E-mail professionnel
        </label>
        <input
          id="auth-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="contact@mon-agence.fr"
          className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-password"
          className="text-[12px] font-medium text-[#D4D4D8]"
        >
          Mot de passe
        </label>
        <input
          id="auth-password"
          type="password"
          required
          minLength={6}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="h-11 w-full rounded-xl border border-white/12 bg-[#0B0E14]/80 px-3.5 text-base text-[#F5F5F5] placeholder:text-[#71717A] transition-colors focus:border-white/40 focus:outline-none sm:text-[13.5px]"
        />
      </div>

      <div className="flex justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14]/65 py-1.5">
        <Turnstile
          ref={turnstileRef}
          siteKey={siteKey}
          onSuccess={(token) => {
            setCaptchaToken(token);
            setErrorMsg(null);
          }}
          onExpire={() => setCaptchaToken("")}
          onError={() => setCaptchaToken("")}
          options={{
            theme: "dark",
            size: compact ? "compact" : "normal",
          }}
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
        className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F5F5F5] px-6 text-[13px] font-semibold text-[#0A0A0A] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#FFFFFF] active:scale-[0.98] cursor-pointer disabled:pointer-events-none disabled:opacity-60"
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        <span>
          {loading
            ? "Vérification..."
            : mode === "signup"
              ? submitLabelSignUp
              : submitLabelSignIn}
        </span>
      </button>
    </form>
  );
}
