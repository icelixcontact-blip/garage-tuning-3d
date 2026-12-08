"use client";

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { FleetLogo } from "./FleetLogo";
import { HeroCar911 } from "./HeroCar911";
import { COPY, Locale } from "@/lib/i18n";

interface LandingNavbarProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onScrollToTop: () => void;
  onScrollToDemo: () => void;
}

export function LandingNavbar({
  locale,
  onChangeLocale,
  onScrollToTop,
  onScrollToDemo,
}: LandingNavbarProps) {
  const t = COPY[locale];

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        <button
          type="button"
          onClick={onScrollToTop}
          aria-label="FleetStudio"
          className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40"
        >
          <FleetLogo />
        </button>

        <div className="flex items-center gap-4 sm:gap-6">
          <div
            role="group"
            aria-label="Language"
            className="flex items-center gap-1.5 text-[12px] tracking-[0.14em]"
          >
            <button
              type="button"
              onClick={() => onChangeLocale("fr")}
              className={`px-1.5 py-1 transition-colors duration-150 ${
                locale === "fr"
                  ? "font-medium text-[#F5F5F5]"
                  : "font-normal text-[#A3A3A3] hover:text-[#F5F5F5]"
              }`}
            >
              FR
            </button>
            <span className="text-[#262626]" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onChangeLocale("en")}
              className={`px-1.5 py-1 transition-colors duration-150 ${
                locale === "en"
                  ? "font-medium text-[#F5F5F5]"
                  : "font-normal text-[#A3A3A3] hover:text-[#F5F5F5]"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={onScrollToDemo}
            className="h-9 rounded-[6px] border border-[#262626] bg-[#121212] px-3.5 text-[13px] font-medium text-[#F5F5F5] transition-colors duration-150 hover:border-[#404040] hover:bg-[#1A1A1A] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:px-4"
          >
            {t.landing.navDemoCta}
          </button>
        </div>
      </div>
    </header>
  );
}

interface LandingHeroProps {
  locale: Locale;
  onScrollToDemo: () => void;
}

function smoothStepRange(value: number, edge0: number, edge1: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function computeBandOpacity(
  p: number,
  fadeInStart: number,
  fadeInEnd: number,
  fadeOutStart: number,
  fadeOutEnd: number
): number {
  const fadeIn =
    fadeInEnd <= fadeInStart ? 1 : smoothStepRange(p, fadeInStart, fadeInEnd);
  const fadeOut =
    fadeOutEnd <= fadeOutStart
      ? 1
      : 1 - smoothStepRange(p, fadeOutStart, fadeOutEnd);
  return fadeIn * fadeOut;
}

interface HeroScrollRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  step1Ref: React.RefObject<HTMLDivElement | null>;
  step2Ref: React.RefObject<HTMLDivElement | null>;
  step3Ref: React.RefObject<HTMLDivElement | null>;
  bgWordRef: React.RefObject<HTMLDivElement | null>;
  floorGlowRef: React.RefObject<HTMLDivElement | null>;
}

function HeroScrollRig({
  scrollProgressRef,
  step1Ref,
  step2Ref,
  step3Ref,
  bgWordRef,
  floorGlowRef,
}: HeroScrollRigProps) {
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;

  const animatedGroupRef = useRef<THREE.Group>(null);
  const normalizedGroupRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);

  const dampedProgressRef = useRef(0);
  const currentCamPos = useRef(new THREE.Vector3(0, 0.78, 6.2));
  const currentLookAt = useRef(new THREE.Vector3(0, 0.25, 0));

  // Normalise automatiquement l'échelle et le centrage au sol de HeroCar911 au montage
  useLayoutEffect(() => {
    const car = carRef.current;
    const norm = normalizedGroupRef.current;
    if (!car || !norm) return;

    norm.position.set(0, 0, 0);
    norm.rotation.set(0, 0, 0);
    norm.scale.setScalar(1);
    car.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(car);
    if (box.isEmpty()) return;

    const boxSize = new THREE.Vector3();
    const boxCenter = new THREE.Vector3();
    box.getSize(boxSize);
    box.getCenter(boxCenter);

    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z) || 1;
    const targetLength = 4.35;
    const scale = targetLength / maxDim;

    // Si le modèle a son axe longitudinal sur X plutôt que Z, on l'aligne sur Z
    const alignY = boxSize.x > boxSize.z ? Math.PI / 2 : 0;

    norm.scale.setScalar(scale);
    norm.rotation.set(0, alignY, 0);

    if (alignY !== 0) {
      norm.position.set(
        -boxCenter.z * scale,
        -box.min.y * scale,
        boxCenter.x * scale
      );
    } else {
      norm.position.set(
        -boxCenter.x * scale,
        -box.min.y * scale,
        -boxCenter.z * scale
      );
    }
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const rawP = scrollProgressRef.current;
    const p = THREE.MathUtils.damp(dampedProgressRef.current, rawP, 6.5, dt);
    dampedProgressRef.current = p;

    // Interpolation fluide entre les 3 étapes :
    // Étape 1 (0 -> 0.33) : Profil au centre-bas
    // Étape 2 (0.33 -> 0.66) : 3/4 avant décalée à droite
    // Étape 3 (0.66 -> 1.0) : Vue verticale du dessus au centre
    const t12 = smoothStepRange(p, 0.16, 0.48);
    const t23 = smoothStepRange(p, 0.56, 0.88);

    // Position de la voiture
    const stage1X = isDesktop ? 0.15 : 0.0;
    const stage1Y = -0.34;
    const stage1Z = 0.0;

    const stage2X = isDesktop ? 1.18 : 0.0;
    const stage2Y = -0.18;
    const stage2Z = 0.25;

    const stage3X = 0.0;
    const stage3Y = 0.0;
    const stage3Z = 0.0;

    const pos12X = THREE.MathUtils.lerp(stage1X, stage2X, t12);
    const pos12Y = THREE.MathUtils.lerp(stage1Y, stage2Y, t12);
    const pos12Z = THREE.MathUtils.lerp(stage1Z, stage2Z, t12);

    const targetCarX = THREE.MathUtils.lerp(pos12X, stage3X, t23);
    const targetCarY = THREE.MathUtils.lerp(pos12Y, stage3Y, t23);
    const targetCarZ = THREE.MathUtils.lerp(pos12Z, stage3Z, t23);

    // Rotation Y de la voiture : Profil (-90°) -> 3/4 avant (-34°) -> Verticale centrée (0°)
    const rot1Y = -Math.PI / 2;
    const rot2Y = -0.58;
    const rot3Y = 0.0;
    const rot12Y = THREE.MathUtils.lerp(rot1Y, rot2Y, t12);
    const targetRotY = THREE.MathUtils.lerp(rot12Y, rot3Y, t23);

    if (animatedGroupRef.current) {
      animatedGroupRef.current.position.x = THREE.MathUtils.damp(
        animatedGroupRef.current.position.x,
        targetCarX,
        7.5,
        dt
      );
      animatedGroupRef.current.position.y = THREE.MathUtils.damp(
        animatedGroupRef.current.position.y,
        targetCarY,
        7.5,
        dt
      );
      animatedGroupRef.current.position.z = THREE.MathUtils.damp(
        animatedGroupRef.current.position.z,
        targetCarZ,
        7.5,
        dt
      );
      animatedGroupRef.current.rotation.y = THREE.MathUtils.damp(
        animatedGroupRef.current.rotation.y,
        targetRotY,
        7.5,
        dt
      );
    }

    // Caméra : Profil horizontal -> 3/4 studio -> Zénithale verticale au-dessus de la voiture
    const cam1X = 0.0;
    const cam1Y = 0.72;
    const cam1Z = isDesktop ? 6.1 : 7.1;

    const cam2X = 0.0;
    const cam2Y = 1.15;
    const cam2Z = isDesktop ? 5.75 : 6.8;

    const cam3X = 0.0;
    const cam3Y = isDesktop ? 6.35 : 7.4;
    const cam3Z = 0.36; // Léger offset Z pour éviter tout retournement du vecteur up

    const cam12X = THREE.MathUtils.lerp(cam1X, cam2X, t12);
    const cam12Y = THREE.MathUtils.lerp(cam1Y, cam2Y, t12);
    const cam12Z = THREE.MathUtils.lerp(cam1Z, cam2Z, t12);

    const targetCamX = THREE.MathUtils.lerp(cam12X, cam3X, t23);
    const targetCamY = THREE.MathUtils.lerp(cam12Y, cam3Y, t23);
    const targetCamZ = THREE.MathUtils.lerp(cam12Z, cam3Z, t23);

    const look1Y = 0.22;
    const look2Y = 0.26;
    const look3Y = 0.0;
    const look12Y = THREE.MathUtils.lerp(look1Y, look2Y, t12);
    const targetLookY = THREE.MathUtils.lerp(look12Y, look3Y, t23);

    currentCamPos.current.x = THREE.MathUtils.damp(
      currentCamPos.current.x,
      targetCamX,
      7.5,
      dt
    );
    currentCamPos.current.y = THREE.MathUtils.damp(
      currentCamPos.current.y,
      targetCamY,
      7.5,
      dt
    );
    currentCamPos.current.z = THREE.MathUtils.damp(
      currentCamPos.current.z,
      targetCamZ,
      7.5,
      dt
    );

    currentLookAt.current.set(
      0,
      THREE.MathUtils.damp(currentLookAt.current.y, targetLookY, 7.5, dt),
      0
    );

    camera.position.copy(currentCamPos.current);
    camera.lookAt(currentLookAt.current);

    // Mise à jour directe des overlays DOM via refs (0 re-render React)
    const op1 = computeBandOpacity(p, 0.0, 0.0, 0.23, 0.34);
    const op2 = computeBandOpacity(p, 0.28, 0.38, 0.57, 0.67);
    const op3 = computeBandOpacity(p, 0.62, 0.73, 1.1, 1.2);

    if (step1Ref.current) {
      step1Ref.current.style.opacity = op1.toFixed(3);
      step1Ref.current.style.transform = `translate3d(0, ${((1 - op1) * -14).toFixed(1)}px, 0)`;
      step1Ref.current.style.pointerEvents = op1 > 0.45 ? "auto" : "none";
    }
    if (bgWordRef.current) {
      bgWordRef.current.style.opacity = op1.toFixed(3);
      bgWordRef.current.style.transform = `translate3d(0, ${((1 - op1) * -10).toFixed(1)}px, 0)`;
    }
    if (step2Ref.current) {
      step2Ref.current.style.opacity = op2.toFixed(3);
      step2Ref.current.style.transform = `translate3d(0, ${((1 - op2) * 14).toFixed(1)}px, 0)`;
      step2Ref.current.style.pointerEvents = op2 > 0.45 ? "auto" : "none";
    }
    if (step3Ref.current) {
      step3Ref.current.style.opacity = op3.toFixed(3);
      step3Ref.current.style.transform = `translate3d(0, ${((1 - op3) * 14).toFixed(1)}px, 0)`;
      step3Ref.current.style.pointerEvents = op3 > 0.45 ? "auto" : "none";
    }
    if (floorGlowRef.current) {
      const floorOp = THREE.MathUtils.lerp(1, 0.45, t23);
      floorGlowRef.current.style.opacity = floorOp.toFixed(3);
    }
  });

  return (
    <group ref={animatedGroupRef} position={[0.15, -0.34, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <group ref={normalizedGroupRef}>
        <HeroCar911 ref={carRef} />
      </group>

      {/* Ombre de contact et reflet subtil au sol sous la voiture */}
      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.72}
        scale={10}
        blur={2.1}
        far={2.4}
        resolution={256}
        color="#000000"
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[3.6, 48]} />
        <meshStandardMaterial
          color="#111113"
          roughness={0.28}
          metalness={0.65}
          transparent
          opacity={0.34}
        />
      </mesh>
    </group>
  );
}

const STEP2_BADGES = [
  {
    label: "Chargement instantané",
    posClass:
      "left-[4%] top-[19%] sm:left-[44%] sm:top-[21%] lg:left-[46%] lg:top-[22%]",
  },
  {
    label: "Configurateur 3D interactif",
    posClass:
      "right-[4%] top-[19%] sm:right-[7%] sm:top-[20%] lg:right-[9%] lg:top-[21%]",
  },
  {
    label: "Réservation WhatsApp directe",
    posClass:
      "left-[4%] bottom-[12%] sm:left-[43%] sm:bottom-[17%] lg:left-[45%] lg:bottom-[18%]",
  },
  {
    label: "100 % sur-mesure",
    posClass:
      "right-[4%] bottom-[12%] sm:right-[8%] sm:bottom-[16%] lg:right-[10%] lg:bottom-[17%]",
  },
] as const;

const STEP3_LEFT_CARDS = [
  {
    title: "Showroom HD",
    desc: "Présentation studio haute définition de chaque véhicule de votre flotte.",
  },
  {
    title: "Configurateur 3D",
    desc: "Rotation 360°, teintes carrosserie, durée et kilométrage en temps réel.",
  },
  {
    title: "Devis WhatsApp",
    desc: "Récapitulatif complet envoyé instantanément sur votre numéro d'agence.",
  },
] as const;

const STEP3_RIGHT_CARDS = [
  {
    title: "Mise à jour facile de la flotte",
    desc: "Ajoutez ou modifiez vos modèles et tarifs sans intervention complexe.",
  },
  {
    title: "Mobile-first",
    desc: "Fluidité native sur iPhone et Android, là où réservent vos clients.",
  },
  {
    title: "Image premium",
    desc: "Un univers sombre sur-mesure à la hauteur de vos véhicules de prestige.",
  },
] as const;

export function LandingHero({ onScrollToDemo }: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const bgWordRef = useRef<HTMLDivElement | null>(null);
  const floorGlowRef = useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] = useState(false);

  const envLightformers = useMemo(
    () => (
      <Environment resolution={128} frames={1}>
        <group>
          <mesh scale={25}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#050506" side={THREE.BackSide} />
          </mesh>
          <Lightformer
            form="rect"
            intensity={1.6}
            position={[0, 4.5, 2.2]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[8, 0.18, 1]}
            color="#FFFFFF"
          />
          <Lightformer
            form="rect"
            intensity={1.35}
            position={[0, 4.8, -1.4]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[7.5, 0.14, 1]}
            color="#F5F7FA"
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            position={[4.8, 1.4, 0.5]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[8, 0.35, 1]}
            color="#E5E9F0"
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            position={[-4.8, 1.4, 0.5]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[8, 0.35, 1]}
            color="#E5E9F0"
          />
        </group>
      </Environment>
    ),
    []
  );

  useEffect(() => {
    setMounted(true);

    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      scrollProgressRef.current = THREE.MathUtils.clamp(
        -rect.top / scrollable,
        0,
        1
      );
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Showroom 3D"
      className="relative h-[300vh] w-full bg-[#0A0A0A] select-none"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden bg-[#0A0A0A]">
        {/* Halo radial studio central */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(55% 48% at 52% 52%, rgba(255, 255, 255, 0.075) 0%, rgba(255, 255, 255, 0.025) 42%, rgba(10, 10, 10, 0) 76%)",
          }}
        />

        {/* Reflet subtil au sol */}
        <div
          ref={floorGlowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[6%] z-0 mx-auto h-[24vh] w-[78vw] max-w-5xl rounded-full blur-2xl"
          style={{
            background:
              "radial-gradient(50% 50% at 50% 50%, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0.03) 48%, rgba(10, 10, 10, 0) 80%)",
          }}
        />

        {/* Grand texte en contour fin très discret en arrière-plan (Étape 1) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 z-[1] flex -translate-y-1/2 justify-center overflow-hidden px-4"
        >
          <span
            className="text-[13vw] font-bold uppercase leading-none tracking-[0.12em] whitespace-nowrap"
            style={{
              color: "transparent",
              WebkitTextStroke: "1px rgba(255, 255, 255, 0.065)",
            }}
          >
            FLEETSTUDIO
          </span>
        </div>

        {/* CANVAS THREE.JS LÉGER (dpr 1..1.5) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {mounted && (
            <Canvas
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.72, 6.1], fov: 32 }}
              gl={{
                antialias: true,
                alpha: true,
                powerPreference: "high-performance",
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.15,
              }}
            >
              <ambientLight intensity={0.35} />
              <directionalLight
                position={[2.5, 6.5, 4.0]}
                intensity={1.15}
                color="#FFFFFF"
              />
              <directionalLight
                position={[-4.5, 3.0, -2.0]}
                intensity={0.65}
                color="#E4E9F2"
              />
              {envLightformers}
              <Suspense fallback={null}>
                <HeroScrollRig
                  scrollProgressRef={scrollProgressRef}
                  step1Ref={step1Ref}
                  step2Ref={step2Ref}
                  step3Ref={step3Ref}
                  bgWordRef={bgWordRef}
                  floorGlowRef={floorGlowRef}
                />
              </Suspense>
            </Canvas>
          )}
        </div>

        {/* ÉTAPE 1 (0% -> 33% — Profil) */}
        <div
          ref={step1Ref}
          className=" absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-between px-6 pb-8 pt-24 sm:px-10 sm:pb-10 sm:pt-28"
        >
          <div className="my-auto max-w-md pb-24 sm:pb-16">
            <h1 className="text-[36px] font-bold uppercase leading-[1.04] tracking-[-0.02em] text-[#F5F5F5] sm:text-[52px] md:text-[60px]">
              SHOWROOM 3D
            </h1>
            <p className="mt-4 max-w-sm text-[15px] leading-[1.6] text-[#A3A3A3] sm:text-[17px]">
              Vos véhicules configurables en 3D, réservés sur WhatsApp.
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={onScrollToDemo}
                className="h-11 rounded-full bg-[#F5F5F5] px-7 text-[14px] font-medium text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5]/60"
              >
                Tester la démo
              </button>
            </div>
          </div>

          {/* Indicateur SCROLL en bas au centre */}
          <div className="mx-auto flex flex-col items-center gap-2 text-[#A3A3A3]">
            <span className="text-[11px] font-medium uppercase tracking-[0.28em]">
              SCROLL
            </span>
            <span
              aria-hidden="true"
              className="h-6 w-[1px] bg-gradient-to-b from-[#A3A3A3]/80 to-transparent"
            />
          </div>
        </div>

        {/* ÉTAPE 2 (33% -> 66% — 3/4 avant) */}
        <div
          ref={step2Ref}
          style={{ opacity: 0, pointerEvents: "none" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl items-center px-6 pt-16 sm:px-10"
        >
          <div className="max-w-sm">
            <h2 className="text-[30px] font-bold uppercase leading-[1.06] tracking-[-0.02em] text-[#F5F5F5] sm:text-[42px]">
              PENSÉ POUR CONVERTIR
            </h2>
            <p className="mt-4 text-[15px] leading-[1.6] text-[#A3A3A3] sm:text-[16px]">
              Une expérience client fluide et immersive qui transforme chaque visite en demande de réservation qualifiée.
            </p>
          </div>

          {/* 4 badges sombres épurés autour de la voiture */}
          {STEP2_BADGES.map((badge) => (
            <div
              key={badge.label}
              className={`absolute ${badge.posClass} rounded-full border border-[#262626] bg-[#121212]/80 px-4 py-2 text-[12px] font-medium tracking-[0.02em] text-[#F5F5F5] backdrop-blur-md sm:text-[13px]`}
            >
              {badge.label}
            </div>
          ))}
        </div>

        {/* ÉTAPE 3 (66% -> 100% — Vue du dessus) */}
        <div
          ref={step3Ref}
          style={{ opacity: 0, pointerEvents: "none" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-between px-6 pb-10 pt-24 sm:px-10 sm:pb-14 sm:pt-28"
        >
          <div className="text-center">
            <h2 className="text-[28px] font-bold uppercase tracking-[-0.02em] text-[#F5F5F5] sm:text-[40px]">
              TOUT POUR VOTRE AGENCE
            </h2>
          </div>

          <div className="my-auto grid grid-cols-1 gap-3 pt-4 md:grid-cols-12 md:items-center md:gap-6">
            {/* Colonne gauche : 3 cartes */}
            <div className="flex flex-col gap-3 md:col-span-4">
              {STEP3_LEFT_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[8px] border border-[#262626] bg-[#121212]/85 p-4 backdrop-blur-sm sm:p-5"
                >
                  <h3 className="text-[14px] font-semibold text-[#F5F5F5] sm:text-[15px]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-[13px] leading-[1.5] text-[#A3A3A3]">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Espace central pour la voiture en vue de dessus */}
            <div className="hidden md:col-span-4 md:block" aria-hidden="true" />

            {/* Colonne droite : 3 cartes */}
            <div className="flex flex-col gap-3 md:col-span-4">
              {STEP3_RIGHT_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-[8px] border border-[#262626] bg-[#121212]/85 p-4 backdrop-blur-sm sm:p-5"
                >
                  <h3 className="text-[14px] font-semibold text-[#F5F5F5] sm:text-[15px]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-[13px] leading-[1.5] text-[#A3A3A3]">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface LandingActionSectionProps {
  locale: Locale;
  sending: boolean;
  onCreateShowroom: () => void;
}

export function LandingActionSection({
  locale,
  sending,
  onCreateShowroom,
}: LandingActionSectionProps) {
  const t = COPY[locale];

  return (
    <section className="mx-auto max-w-5xl px-6 py-24 sm:px-10 sm:py-32">
      <div className="text-center">
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-[#F5F5F5] sm:text-[34px]">
          {t.landing.stepsTitle}
        </h2>
      </div>

      <ol className="mt-12 grid grid-cols-1 divide-y divide-[#262626] rounded-[8px] border border-[#262626] bg-[#121212] md:grid-cols-3 md:divide-x md:divide-y-0">
        {t.landing.steps.map((step, index) => (
          <li key={index} className="flex flex-col gap-3 p-7 sm:p-8">
            <span className="text-[12px] font-medium tabular-nums tracking-[0.14em] text-[#A3A3A3]">
              0{index + 1}
            </span>
            <p className="text-[15px] leading-[1.55] text-[#F5F5F5]">{step}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex justify-center">
        <button
          type="button"
          disabled={sending}
          onClick={onCreateShowroom}
          className="h-11 rounded-[8px] bg-[#F5F5F5] px-7 text-[14px] font-medium text-[#0A0A0A] transition-[transform,background-color] duration-150 hover:bg-[#FFFFFF] active:scale-[0.98] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F5F5]/60"
        >
          {sending ? t.sending : t.landing.ctaCreateShowroom}
        </button>
      </div>
    </section>
  );
}

interface LandingFooterProps {
  locale: Locale;
  onOpenLegal: (kind: "rgpd" | "cgu") => void;
}

export function LandingFooter({ locale, onOpenLegal }: LandingFooterProps) {
  const t = COPY[locale];

  return (
    <footer className="border-t border-[#262626]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-[13px] text-[#A3A3A3] sm:px-10">
        <span>{t.landing.footerCopyright}</span>
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onOpenLegal("rgpd")}
            className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
          >
            {t.landing.rgpd}
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal("cgu")}
            className="transition-colors duration-150 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:underline"
          >
            {t.landing.cgu}
          </button>
        </div>
      </div>
    </footer>
  );
}