"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { GeistSans } from "geist/font/sans";
import { Loader2, RotateCcw } from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { StudioAuthBackdrop } from "@/components/AuthVisualPanel";
import { OAUTH_RESUME_STORAGE_KEY } from "@/components/AgencyOnboardingFlow";
import {
  OAUTH_NEXT_STORAGE_KEY,
  SUPABASE_HOST,
  isSupabaseConfigured,
  loadLocalAgency,
  supabase,
} from "@/lib/supabase";

export default function AuthCallbackPage() {
  const processedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryHref, setRetryHref] = useState<string>("/login");

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const completeAuth = async () => {
      if (!isSupabaseConfigured) {
        window.location.replace("/onboarding");
        return;
      }

      const savedNext = window.sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY);
      if (savedNext === "/onboarding") {
        setRetryHref("/login?mode=signup");
      }

      const supabaseHost = SUPABASE_HOST;
      let session: Session | null = null;

      // Bloc 1 : authentification (échange du code / setSession)
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashRaw = window.location.hash.replace(/^#/, "");
        const hashParams = new URLSearchParams(hashRaw);

        const oauthError =
          searchParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error_description") ||
          hashParams.get("error");

        if (oauthError) {
          window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
          setErrorMsg(oauthError);
          return;
        }

        const code = searchParams.get("code");
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        session = (await supabase.auth.getSession()).data.session;

        if (!session) {
          if (code) {
            const { data, error } =
              await supabase.auth.exchangeCodeForSession(code);
            if (error) {
              session = (await supabase.auth.getSession()).data.session;
              if (!session) throw error;
            } else {
              session = data.session;
            }
          } else if (accessToken && refreshToken) {
            const { data, error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) {
              session = (await supabase.auth.getSession()).data.session;
              if (!session) throw error;
            } else {
              session = data.session;
            }
          } else {
            window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
            setErrorMsg("Aucun code reçu dans l'URL de retour.");
            return;
          }
        }

        if (!session?.user) {
          window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
          setErrorMsg(
            "Session introuvable après l'authentification Google. Veuillez réessayer."
          );
          return;
        }
      } catch (error) {
        window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
        const message =
          error instanceof Error ? error.message : "Erreur inconnue";
        setErrorMsg(`Étape auth : ${message} (hôte Supabase : ${supabaseHost})`);
        return;
      }

      // Bloc 2 : vérification de l'agence — ne bloque jamais la connexion
      const oauthNext = window.sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY);
      window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
      const fallbackTarget = oauthNext || "/onboarding";

      try {
        const resumeInAppOnboarding =
          window.sessionStorage.getItem(OAUTH_RESUME_STORAGE_KEY) === "1";

        const { data: agencyRow, error: agencyError } = await supabase
          .from("agencies")
          .select("id")
          .eq("user_id", session.user.id)
          .maybeSingle();
        if (agencyError) throw agencyError;

        let hasConfiguredAgency = Boolean(agencyRow?.id);
        if (!hasConfiguredAgency) {
          const localAgency = loadLocalAgency();
          hasConfiguredAgency = Boolean(
            localAgency && localAgency.user_id === session.user.id
          );
        }

        if (hasConfiguredAgency) {
          window.sessionStorage.removeItem(OAUTH_RESUME_STORAGE_KEY);
          window.location.replace("/dashboard");
          return;
        }
        if (resumeInAppOnboarding) {
          window.location.replace("/?oauth=resume");
          return;
        }
        window.location.replace(
          oauthNext === "/dashboard" ? "/onboarding" : fallbackTarget
        );
      } catch (agencyErr) {
        console.warn("Vérification agence échouée, redirection quand même", agencyErr);
        window.location.replace(fallbackTarget);
      }
    };

    completeAuth();
  }, []);

  return (
    <div
      className={`${GeistSans.className} relative flex min-h-dvh flex-col items-center justify-center bg-[#020305] px-6 text-[#F5F5F5]`}
    >
      <StudioAuthBackdrop />

      <div className="relative z-20 mb-8">
        <FleetLogo />
      </div>

      {errorMsg ? (
        <div className="relative z-20 w-full max-w-md rounded-2xl border border-white/15 bg-[#0B0E14]/85 p-6 text-center shadow-2xl backdrop-blur-md">
          <p className="text-[15px] font-medium text-[#FFFFFF]">
            Connexion Google impossible
          </p>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-red-300">
            {errorMsg}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href={retryHref}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F5F5F5] px-5 text-[12.5px] font-semibold text-[#0A0A0A] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#FFFFFF] active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Réessayer</span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-full border border-white/15 bg-white/[0.04] px-5 text-[12.5px] font-medium text-[#D4D4D8] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:border-white/30 hover:text-[#FFFFFF] active:scale-[0.98] cursor-pointer"
            >
              Accueil
            </Link>
          </div>
        </div>
      ) : (
        <div className="relative z-20 flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#F5F5F5]" />
          <p className="text-[13px] tracking-[0.03em] text-[#A3A3A3]">
            Finalisation de votre connexion Google...
          </p>
        </div>
      )}
    </div>
  );
}