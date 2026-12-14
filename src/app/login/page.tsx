"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { ArrowLeft } from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { AuthForm } from "@/components/AuthForm";
import {
  AuthVisualPanel,
  StudioAuthBackdrop,
} from "@/components/AuthVisualPanel";
import {
  isSupabaseConfigured,
  loadLocalAgency,
  supabase,
} from "@/lib/supabase";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

function LoginPageInner() {
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "signup" ? "signup" : "signin";
  const [activeMode, setActiveMode] = useState<"signup" | "signin">(
    initialMode
  );

  // Si une session est déjà active à l'ouverture de la page de connexion, redirige automatiquement
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;

    const redirectIfAuthenticated = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled || !session?.user) return;

        let hasAgency = false;
        try {
          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("id")
            .eq("user_id", session.user.id)
            .maybeSingle();
          if (agencyRow?.id) {
            hasAgency = true;
          }
        } catch {
          // Fallback local ci-dessous
        }

        if (!hasAgency) {
          const localAgency = loadLocalAgency();
          if (localAgency && localAgency.user_id === session.user.id) {
            hasAgency = true;
          }
        }

        if (!cancelled) {
          window.location.replace(hasAgency ? "/dashboard" : "/onboarding");
        }
      } catch {
        // Ignore et laisse l'utilisateur s'authentifier manuellement
      }
    };

    redirectIfAuthenticated();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className={`${GeistSans.className} relative grid min-h-screen w-full overflow-x-hidden bg-[#020305] text-[#F5F5F5] lg:grid-cols-2`}
    >
      <StudioAuthBackdrop />

      {/* Colonne gauche : auth épurée façon Lovable, sans grosse carte lourde */}
      <main className="relative z-20 flex min-h-screen flex-col justify-between bg-transparent px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto flex w-full max-w-[380px] items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#A3A3A3] transition-all duration-200 ease-out hover:-translate-y-[1px] hover:text-[#F5F5F5] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>Accueil</span>
          </Link>
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px] py-10">
          <Link href="/" className="inline-flex items-center">
            <FleetLogo />
          </Link>

          <div className="mb-7 mt-7">
            <h1 className="text-[26px] font-medium tracking-[-0.02em] text-[#FFFFFF] sm:text-[28px]">
              {activeMode === "signup"
                ? "Créer votre compte"
                : "Se connecter"}
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#A3A3A3]">
              {activeMode === "signup"
                ? "Configurez votre showroom 3D et recevez vos réservations sur WhatsApp."
                : "Accédez à votre espace agence FleetStudio."}
            </p>
          </div>

          <AuthForm
            defaultMode={initialMode}
            onModeChange={setActiveMode}
            onAuthenticated={(_user, mode) => {
              window.location.replace(
                mode === "signup" ? "/onboarding" : "/dashboard"
              );
            }}
          />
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
