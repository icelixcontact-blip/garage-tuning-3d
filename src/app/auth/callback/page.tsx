"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GeistSans } from "geist/font/sans";
import { Loader2 } from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { OAUTH_RESUME_STORAGE_KEY } from "@/components/AgencyOnboardingFlow";
import {
  isSupabaseConfigured,
  loadLocalAgency,
  supabase,
} from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const processedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const completeAuth = async () => {
      if (!isSupabaseConfigured) {
        router.replace("/onboarding");
        return;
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
          setErrorMsg(oauthError);
          return;
        }

        const code = searchParams.get("code");
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        let {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session && code) {
          const { data, error } =
            await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            const fallback = await supabase.auth.getSession();
            session = fallback.data.session;
            if (!session) {
              setErrorMsg(
                error.message ||
                  "Impossible de finaliser la connexion Google."
              );
              return;
            }
          } else {
            session = data.session;
          }
        } else if (!session && accessToken) {
          if (refreshToken) {
            const { data, error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (!error && data.session) {
              session = data.session;
            }
          }
          if (!session) {
            const fallback = await supabase.auth.getSession();
            session = fallback.data.session;
          }
        }

        if (!session) {
          session = await new Promise((resolve) => {
            const timer = window.setTimeout(() => {
              subscription.unsubscribe();
              resolve(null);
            }, 2500);
            const {
              data: { subscription },
            } = supabase.auth.onAuthStateChange((_event, nextSession) => {
              if (nextSession) {
                window.clearTimeout(timer);
                subscription.unsubscribe();
                resolve(nextSession);
              }
            });
          });
        }

        if (!session?.user) {
          setErrorMsg(
            "Session introuvable après l'authentification Google. Veuillez réessayer."
          );
          return;
        }

        const user = session.user;
        const resumeInAppOnboarding =
          window.sessionStorage.getItem(OAUTH_RESUME_STORAGE_KEY) === "1";

        let hasConfiguredAgency = false;
        try {
          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();
          if (agencyRow?.id) {
            hasConfiguredAgency = true;
          }
        } catch {
          // Fallback to local cache check below
        }

        if (!hasConfiguredAgency) {
          const localAgency = loadLocalAgency();
          if (localAgency && localAgency.user_id === user.id) {
            hasConfiguredAgency = true;
          }
        }

        if (hasConfiguredAgency && !resumeInAppOnboarding) {
          router.replace("/dashboard");
          return;
        }

        if (resumeInAppOnboarding) {
          router.replace("/?oauth=resume");
          return;
        }

        router.replace("/onboarding");
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Erreur lors du retour d'authentification."
        );
      }
    };

    completeAuth();
  }, [router]);

  return (
    <div
      className={`${GeistSans.className} flex min-h-dvh flex-col items-center justify-center bg-[#020305] px-6 text-[#F5F5F5]`}
    >
      <div className="mb-8">
        <FleetLogo />
      </div>

      {errorMsg ? (
        <div className="w-full max-w-md rounded-[8px] border border-[#262626] bg-[#121212]/90 p-6 text-center">
          <p className="text-[14px] font-medium text-[#FFFFFF]">
            Connexion interrompue
          </p>
          <p className="mt-2 text-[13px] text-red-300">{errorMsg}</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-full bg-[#FFFFFF] px-5 text-[12.5px] font-semibold text-[#050507] transition-opacity hover:opacity-90"
            >
              Retour à la connexion
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-full border border-[#262626] px-5 text-[12.5px] font-medium text-[#A3A3A3] transition-colors hover:text-[#FFFFFF]"
            >
              Accueil
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#F5F5F5]" />
          <p className="text-[13px] tracking-[0.04em] text-[#A3A3A3]">
            Finalisation de votre connexion Google...
          </p>
        </div>
      )}
    </div>
  );
}