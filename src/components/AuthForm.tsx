"use client";

import React, { useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";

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
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3.5 text-left">
      <div className="flex items-center justify-between rounded-full border border-white/10 bg-[#0B0C10] p-1 text-[11px] uppercase tracking-[0.16em]">
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
          }}
          className={`flex-1 rounded-full py-2 font-medium transition-colors ${
            mode === "signup"
              ? "bg-white text-[#050608]"
              : "text-white/60 hover:text-white"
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
          className={`flex-1 rounded-full py-2 font-medium transition-colors ${
            mode === "signin"
              ? "bg-white text-[#050608]"
              : "text-white/60 hover:text-white"
          }`}
        >
          Connexion
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] uppercase tracking-[0.16em] text-white/60">
          Email professionnel
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="contact@mon-agence.fr"
          className="h-11 w-full rounded-xl border border-white/15 bg-[#0B0C10] px-3.5 text-[13px] text-white placeholder:text-white/30 focus:border-white/50 focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] uppercase tracking-[0.16em] text-white/60">
          Mot de passe
        </label>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="h-11 w-full rounded-xl border border-white/15 bg-[#0B0C10] px-3.5 text-[13px] text-white placeholder:text-white/30 focus:border-white/50 focus:outline-none"
        />
      </div>

      <div className="flex justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0B0C10] py-2">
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
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
          {errorMsg}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 h-11 w-full rounded-full bg-white px-6 text-[12px] font-semibold uppercase tracking-[0.18em] text-[#050608] transition-all hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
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