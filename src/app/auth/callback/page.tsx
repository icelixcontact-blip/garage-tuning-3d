"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { Loader2, RotateCcw } from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { StudioAuthBackdrop } from "@/components/AuthVisualPanel";
import { OAUTH_RESUME_STORAGE_KEY } from "@/components/AgencyOnboardingFlow";
import {
  OAUTH_NEXT_STORAGE_KEY,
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

        // 1. Vérifier d'abord getSession()
        let {
          data: { session },
        } = await supabase.auth.getSession();

        // 2. Si aucune session active : traiter code (PKCE), hash tokens (implicit), ou afficher l'erreur immédiatement
        if (!session) {
          if (code) {
            try {
              const { data, error } =
                await supabase.auth.exchangeCodeForSession(code);
              if (error) {
                const fallback = await supabase.auth.getSession();
                session = fallback.data.session;
                if (!session) {
                  window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
                  setErrorMsg(
                    error.message ||
                      "Impossible d'échanger le code d'authentification Google."
                  );
                  return;
                }
              } else {
                session = data.session;
              }
            } catch (exchangeErr) {
              const fallback = await supabase.auth.getSession();
              session = fallback.data.session;
              if (!session) {
                window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
                setErrorMsg(
                  exchangeErr instanceof Error
                    ? exchangeErr.message
                    : "Erreur lors de l'échange du code OAuth Google."
                );
                return;
              }
            }
          } else if (accessToken && refreshToken) {
            try {
              const { data, error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
              if (error) {
                const fallback = await supabase.auth.getSession();
                session = fallback.data.session;
                if (!session) {
                  window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
                  setErrorMsg(
                    error.message ||
                      "Impossible d'initialiser la session Google."
                  );
                  return;
                }
              } else {
                session = data.session;
              }
            } catch (setSessionErr) {
              const fallback = await supabase.auth.getSession();
              session = fallback.data.session;
              if (!session) {
                window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
                setErrorMsg(
                  setSessionErr instanceof Error
                    ? setSessionErr.message
                    : "Erreur lors de l'initialisation de la session Google."
                );
                return;
              }
            }
          } else if (accessToken && !refreshToken) {
            window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
            setErrorMsg(
              "Jeton de rafraîchissement manquant dans l'URL de retour."
            );
            return;
          } else {
            window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
            setErrorMsg("Aucun code reçu dans l'URL de retour.");
            return;
          }
        }

        // 3. Sinon écouter onAuthStateChange (SIGNED_IN / INITIAL_SESSION) avec timeout de 4s
        if (!session) {
          session = await new Promise((resolve) => {
            const timer = window.setTimeout(() => {
              subscription.unsubscribe();
              resolve(null);
            }, 4000);

            const {
              data: { subscription },
            } = supabase.auth.onAuthStateChange((event, nextSession) => {
              if (
                (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
                nextSession
              ) {
                window.clearTimeout(timer);
                subscription.unsubscribe();
                resolve(nextSession);
              }
            });
          });
        }

        if (!session?.user) {
          window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
          setErrorMsg(
            "Session introuvable après l'authentification Google (délai dépassé). Veuillez réessayer."
          );
          return;
        }

        // 4. Lire et nettoyer fleetstudio_oauth_next
        const oauthNext = window.sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY);
        window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);

        const resumeInAppOnboarding =
          window.sessionStorage.getItem(OAUTH_RESUME_STORAGE_KEY) === "1";

        let hasConfiguredAgency = false;
        try {
          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("id")
            .eq("user_id", session.user.id)
            .maybeSingle();
          if (agencyRow?.id) {
            hasConfiguredAgency = true;
          }
        } catch {
          // Fallback cache local ci-dessous
        }

        if (!hasConfiguredAgency) {
          const localAgency = loadLocalAgency();
          if (localAgency && localAgency.user_id === session.user.id) {
            hasConfiguredAgency = true;
          }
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

        if (oauthNext === "/dashboard") {
          window.location.replace("/onboarding");
          return;
        }

        window.location.replace(oauthNext || "/onboarding");
      } catch (err) {
        window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Erreur lors du retour d'authentification Google."
        );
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
