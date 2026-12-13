"use client";

import React, { useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { Loader2 } from "lucide-react";
import { GoogleLogo } from "./GoogleLogo";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface AuthUserSession {
  id: string;
  email: string;
}

interface AuthFormProps {
  defaultMode?: "signup" | "signin";
  submitLabelSignUp?: string;
  submitLabelSignIn?: string;
  compact?: boolean;
  onAuthenticated: (user: AuthUserSession) => void;
}

export function AuthForm({
  defaultMode = "signup",
  submitLabelSignUp = "Créer mon compte agence",
  submitLabelSignIn = "Se connecter",
  compact = false,
  onAuthenticated,
}: AuthFormProps) {
  const [mode, setMode] = useState<"signup" | "signin">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";

  async function handleGoogleSignIn() {
    if (googleLoading || loading) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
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
    setErrorMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg("Veuillez renseigner votre email et votre mot de passe.");
      return;
    }

    if (!captchaToken) {
      setErrorMsg("Veuillez valider la vérification anti-robot Cloudflare Turnstile.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            captchaToken,
          },
        });

        if (error) {
          if (!isSupabaseConfigured) {
            onAuthenticated({
              id: `agency_user_${Date.now()}`,
              email: email.trim(),
            });
            return;
          }
          setErrorMsg(error.message);
          turnstileRef.current?.reset();
          setCaptchaToken("");
          return;
        }

        if (data?.user) {
          onAuthenticated({
            id: data.user.id,
            email: data.user.email || email.trim(),
          });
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
            onAuthenticated({
              id: `agency_user_${Date.now()}`,
              email: email.trim(),
            });
            return;
          }
          setErrorMsg(error.message);
          turnstileRef.current?.reset();
          setCaptchaToken("");
          return;
        }

        if (data?.user) {
          onAuthenticated({
            id: data.user.id,
            email: data.user.email || email.trim(),
          });
          return;
        }
      }
    } catch (err) {
      if (!isSupabaseConfigured) {
        onAuthenticated({
          id: `agency_user_${Date.now()}`,
          email: email.trim(),
        });
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : "Erreur lors de l'authentification."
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
      {/* Sélecteur Inscription / Connexion au style des cartes d'accueil (#121212 / #262626) */}
      <div className="flex items-center justify-between rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 p-1 text-[11px] uppercase tracking-[0.16em]">
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
          }}
          className={`flex-1 rounded-[6px] py-2 font-medium transition-colors duration-150 ${
            mode === "signup"
              ? "bg-[#F5F5F5] text-[#0A0A0A]"
              : "text-[#A3A3A3] hover:text-[#F5F5F5]"
          }`}
        >
          Inscription
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setErrorMsg(null);
          }}
          className={`flex-1 rounded-[6px] py-2 font-medium transition-colors duration-150 ${
            mode === "signin"
              ? "bg-[#F5F5F5] text-[#0A0A0A]"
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
        className="flex h-11 w-full items-center justify-center gap-3 rounded-[8px] border border-[#2F2F37] bg-[#0A0A0A]/90 px-4 text-[13.5px] font-medium text-white transition-colors hover:border-white/40 hover:bg-[#17171D] disabled:opacity-50"
      >
        {googleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GoogleLogo size={18} />
        )}
        <span>Continuer avec Google</span>
      </button>

      <div className="my-0.5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#26262A]" />
        <span className="text-[11px] uppercase tracking-[0.18em] text-[#71717A]">
          ou par email
        </span>
        <div className="h-px flex-1 bg-[#26262A]" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3]">
          Email professionnel
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="contact@mon-agence.fr"
          className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-3.5 text-[13px] text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3]">
          Mot de passe
        </label>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="h-11 w-full rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 px-3.5 text-[13px] text-[#F5F5F5] placeholder:text-[#A3A3A3]/45 transition-colors focus:border-[#F5F5F5]/50 focus:outline-none"
        />
      </div>

      <div className="flex justify-center overflow-hidden rounded-[8px] border border-[#262626] bg-[#0A0A0A]/90 py-2">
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
        <p className="rounded-[8px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
          {errorMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 h-11 w-full rounded-full bg-[#F5F5F5] px-6 text-[12px] font-semibold uppercase tracking-[0.18em] text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] disabled:opacity-50"
      >
        {loading
          ? "Vérification..."
          : mode === "signup"
            ? submitLabelSignUp
            : submitLabelSignIn}
      </button>
    </form>
  );
}