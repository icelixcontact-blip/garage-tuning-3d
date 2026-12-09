"use client";

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GeistSans } from "geist/font/sans";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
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
    <header className={`${GeistSans.className} fixed inset-x-0 top-0 z-40 border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-sm`}>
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
  active?: boolean;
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

interface HeroOverlayRefs {
  step1Ref: React.RefObject<HTMLDivElement | null>;
  step2Ref: React.RefObject<HTMLDivElement | null>;
  step3Ref: React.RefObject<HTMLDivElement | null>;
  bgWordRef: React.RefObject<HTMLDivElement | null>;
}

function applyHeroOverlays(p: number, refs: HeroOverlayRefs) {
  const op1 = computeBandOpacity(p, 0.0, 0.0, 0.23, 0.34);
  const op2 = computeBandOpacity(p, 0.28, 0.38, 0.57, 0.67);
  const op3 = computeBandOpacity(p, 0.62, 0.73, 1.1, 1.2);

  if (refs.step1Ref.current) {
    refs.step1Ref.current.style.opacity = op1.toFixed(3);
    refs.step1Ref.current.style.transform = `translate3d(0, ${((1 - op1) * -14).toFixed(1)}px, 0)`;
    refs.step1Ref.current.style.pointerEvents = op1 > 0.45 ? "auto" : "none";
  }
  if (refs.bgWordRef.current) {
    refs.bgWordRef.current.style.opacity = op1.toFixed(3);
    refs.bgWordRef.current.style.transform = `translate3d(0, ${((1 - op1) * -10).toFixed(1)}px, 0)`;
  }
  if (refs.step2Ref.current) {
    refs.step2Ref.current.style.opacity = op2.toFixed(3);
    refs.step2Ref.current.style.transform = `translate3d(0, ${((1 - op2) * 14).toFixed(1)}px, 0)`;
    refs.step2Ref.current.style.pointerEvents = op2 > 0.45 ? "auto" : "none";
  }
  if (refs.step3Ref.current) {
    refs.step3Ref.current.style.opacity = op3.toFixed(3);
    refs.step3Ref.current.style.transform = `translate3d(0, ${((1 - op3) * 14).toFixed(1)}px, 0)`;
    refs.step3Ref.current.style.pointerEvents = op3 > 0.45 ? "auto" : "none";
  }
}

function computeRigTargets(p: number, isDesktop: boolean) {
  const t12 = smoothStepRange(p, 0.16, 0.48);
  const t23 = smoothStepRange(p, 0.56, 0.88);

  const stage1X = isDesktop ? 1.15 : 0.0;
  const stage1Y = -0.34;
  const stage1Z = 0.0;

  const stage2X = isDesktop ? 1.18 : 0.0;
  const stage2Y = -0.18;
  const stage2Z = 0.25;

  const stage3X = 0.0;
  const stage3Y = 0.0;
  const stage3Z = 0.0;

  const targetCarX = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(stage1X, stage2X, t12),
    stage3X,
    t23
  );
  const targetCarY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(stage1Y, stage2Y, t12),
    stage3Y,
    t23
  );
  const targetCarZ = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(stage1Z, stage2Z, t12),
    stage3Z,
    t23
  );

  const targetRotY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(-Math.PI / 2, -0.58, t12),
    0.0,
    t23
  );

  const cam1Z = isDesktop ? 6.65 : 7.2;
  const cam2Z = isDesktop ? 5.75 : 6.8;
  const cam3Y = isDesktop ? 7.65 : 8.75;

  const targetCamX = 0.0;
  const targetCamY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(0.72, 1.15, t12),
    cam3Y,
    t23
  );
  const targetCamZ = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(cam1Z, cam2Z, t12),
    0.36,
    t23
  );
  const targetLookY = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(0.22, 0.26, t12),
    0.0,
    t23
  );

  return {
    targetCarX,
    targetCarY,
    targetCarZ,
    targetRotY,
    targetCamX,
    targetCamY,
    targetCamZ,
    targetLookY,
  };
}

interface HeroScrollRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  step1Ref: React.RefObject<HTMLDivElement | null>;
  step2Ref: React.RefObject<HTMLDivElement | null>;
  step3Ref: React.RefObject<HTMLDivElement | null>;
  bgWordRef: React.RefObject<HTMLDivElement | null>;
}

function HeroScrollRig({
  scrollProgressRef,
  step1Ref,
  step2Ref,
  step3Ref,
  bgWordRef,
}: HeroScrollRigProps) {
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;

  const animatedGroupRef = useRef<THREE.Group>(null);
  const studioRigGroupRef = useRef<THREE.Group>(null);
  const ledFixtureGroupRef = useRef<THREE.Group>(null);
  const floorMeshRef = useRef<THREE.Mesh>(null);
  const normalizedGroupRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);

  const dampedProgressRef = useRef(scrollProgressRef.current);
  const currentCamPos = useRef(new THREE.Vector3(0, 0.72, isDesktop ? 6.65 : 7.2));
  const currentLookAt = useRef(new THREE.Vector3(0, 0.22, 0));

  // Normalise automatiquement l'échelle, le centrage au sol (y = 0 exactement sous les pneus) et la pose initiale
  useLayoutEffect(() => {
    const car = carRef.current;
    const norm = normalizedGroupRef.current;
    if (car && norm) {
      norm.position.set(0, 0, 0);
      norm.rotation.set(0, 0, 0);
      norm.scale.setScalar(1);
      car.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(car);
      if (!box.isEmpty()) {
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
      }
    }

    const initialP = scrollProgressRef.current;
    dampedProgressRef.current = initialP;
    const init = computeRigTargets(initialP, isDesktop);
    if (animatedGroupRef.current) {
      animatedGroupRef.current.position.set(init.targetCarX, init.targetCarY, init.targetCarZ);
      animatedGroupRef.current.rotation.y = init.targetRotY;
    }
    if (studioRigGroupRef.current) {
      studioRigGroupRef.current.position.set(init.targetCarX, init.targetCarY, init.targetCarZ);
    }
    currentCamPos.current.set(init.targetCamX, init.targetCamY, init.targetCamZ);
    currentLookAt.current.set(0, init.targetLookY, 0);
    camera.position.copy(currentCamPos.current);
    camera.lookAt(currentLookAt.current);
  }, [camera, isDesktop, scrollProgressRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const rawP = scrollProgressRef.current;
    const p = THREE.MathUtils.damp(dampedProgressRef.current, rawP, 6.5, dt);
    dampedProgressRef.current = p;

    const {
      targetCarX,
      targetCarY,
      targetCarZ,
      targetRotY,
      targetCamX,
      targetCamY,
      targetCamZ,
      targetLookY,
    } = computeRigTargets(p, isDesktop);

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
      if (studioRigGroupRef.current) {
        studioRigGroupRef.current.position.copy(animatedGroupRef.current.position);
      }
    }

    const t12 = smoothStepRange(p, 0.16, 0.48);
    const t23 = smoothStepRange(p, 0.56, 0.88);

    if (ledFixtureGroupRef.current) {
      ledFixtureGroupRef.current.position.y = THREE.MathUtils.lerp(1.92, 4.6, t23);
      ledFixtureGroupRef.current.visible = t23 < 0.65;
    }

    if (floorMeshRef.current) {
      floorMeshRef.current.position.z = THREE.MathUtils.lerp(5.05, 0.0, t12);
    }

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

    applyHeroOverlays(p, {
      step1Ref,
      step2Ref,
      step3Ref,
      bgWordRef,
    });
  });

  return (
    <>
      <group ref={animatedGroupRef} position={[1.15, -0.34, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <group ref={normalizedGroupRef}>
          <HeroCar911 ref={carRef} />
        </group>
      </group>

      {/* Décor studio aligné avec la voiture : barre LED 3D suspendue + vrai sol miroir collé sous les pneus (y = 0) */}
      <group ref={studioRigGroupRef} position={[1.15, -0.34, 0]}>
        {/* Vraie barre LED 3D fine horizontale centrée uniquement au-dessus de la voiture + 2 câbles verticaux */}
        <group ref={ledFixtureGroupRef} position={[0, 1.92, 0]}>
          <mesh>
            <boxGeometry args={[4.35, 0.028, 0.036]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[-2.14, 1.5, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 3.0, 8]} />
            <meshBasicMaterial color="#272A32" />
          </mesh>
          <mesh position={[2.14, 1.5, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 3.0, 8]} />
            <meshBasicMaterial color="#272A32" />
          </mesh>
        </group>

        {/* Vrai sol miroir noir net collé exactement sous les pneus (y = 0, zéro espace) */}
        <mesh ref={floorMeshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 5.05]}>
          <planeGeometry args={[32, 12]} />
          <MeshReflectorMaterial
            resolution={512}
            mirror={0.9}
            mixBlur={0.35}
            blur={[100, 30]}
            mixStrength={1.8}
            roughness={0.14}
            metalness={0.85}
            color="#050608"
            depthScale={0.4}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
          />
        </mesh>
      </group>
    </>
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

export function LandingHero({ active = true, onScrollToDemo }: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const bgWordRef = useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);

  const envLightformers = useMemo(
    () => (
      <Environment resolution={256} frames={1}>
        <group>
          <mesh scale={25}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#050608" side={THREE.BackSide} />
          </mesh>
          {/* Lightformer principal aligné exactement au-dessus de la voiture */}
          <Lightformer
            form="rect"
            intensity={5.5}
            scale={[5, 0.3, 1]}
            position={[1.15, 2.6, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            color="#ffffff"
          />
          {/* Second Lightformer latéral doux pour dessiner des lignes de reflets propres et nettes sur le capot, le toit et les portières noires */}
          <Lightformer
            form="rect"
            intensity={2.2}
            scale={[5.5, 0.45, 1]}
            position={[1.15, 1.35, 3.8]}
            rotation={[0, Math.PI, 0]}
            color="#E8F0FF"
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
      const nextP = THREE.MathUtils.clamp(-rect.top / scrollable, 0, 1);
      scrollProgressRef.current = nextP;
      applyHeroOverlays(nextP, {
        step1Ref,
        step2Ref,
        step3Ref,
        bgWordRef,
      });
    };

    updateProgress();
    const rafId = window.requestAnimationFrame(updateProgress);
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setHeroVisible(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Showroom 3D"
      className={`${GeistSans.className} relative h-[300vh] w-full bg-[#050608] select-none`}
    >
      <div className="sticky top-0 h-screen w-full overflow-x-clip overflow-y-hidden bg-[#050608]">
        {/* Très léger dégradé radial gris/bleu nuit derrière la voiture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(46% 40% at 64% 50%, rgba(30, 41, 59, 0.24) 0%, rgba(15, 23, 42, 0.10) 48%, rgba(5, 6, 8, 0) 76%)",
          }}
        />

        {/* Grand texte FLEETSTUDIO en contour derrière la voiture (z-0, bas des lettres arrêté au niveau de la ligne de sol de la voiture) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[36%] z-0 flex justify-center overflow-hidden px-4 select-none"
        >
          <span
            className="font-[family-name:var(--font-display)] uppercase text-[18vw] leading-none tracking-tight whitespace-nowrap select-none pointer-events-none"
            style={{
              color: "transparent",
              WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.22)",
            }}
          >
            FLEETSTUDIO
          </span>
        </div>

        {/* CANVAS THREE.JS TRANSPARENT AU-DESSUS DU TEXTE FLEETSTUDIO (z-10) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {mounted && heroVisible && active && (
            <Canvas
              dpr={[1, 1.25]}
              shadows={false}
              frameloop={heroVisible && active ? "always" : "never"}
              camera={{ position: [0, 0.72, 6.65], fov: 32 }}
              gl={{
                antialias: true,
                alpha: true,
                powerPreference: "high-performance",
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.2,
              }}
            >
              <ambientLight intensity={0.35} />
              <hemisphereLight args={["#DCE6F7", "#050608", 0.45]} />
              {envLightformers}
              <Suspense fallback={null}>
                <HeroScrollRig
                  scrollProgressRef={scrollProgressRef}
                  step1Ref={step1Ref}
                  step2Ref={step2Ref}
                  step3Ref={step3Ref}
                  bgWordRef={bgWordRef}
                />
              </Suspense>
            </Canvas>
          )}
        </div>

        {/* ÉTAPE 1 (0% -> 33% — Profil, bloc texte à gauche au premier plan z-20 devant FLEET) */}
        <div
          ref={step1Ref}
          style={{ opacity: 1, pointerEvents: "auto" }}
          className="absolute inset-0 z-20 mx-auto flex max-w-6xl flex-col justify-between px-6 pb-8 pt-24 sm:px-10 sm:pb-10 sm:pt-28"
        >
          <div className="my-auto max-w-[340px] pb-24 sm:max-w-[380px] sm:pb-16">
            <h1 className="font-[family-name:var(--font-display)] bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pt-[0.06em] text-[44px] font-normal uppercase leading-[0.9] tracking-[0.02em] text-transparent sm:text-[64px] md:text-[76px]">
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

          {/* Indicateur discret SCROLL + fin trait vertical centré tout en bas (z-20) */}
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
            <h2 className="font-[family-name:var(--font-display)] bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pt-[0.06em] text-[36px] font-normal uppercase leading-[0.9] tracking-[0.02em] text-transparent sm:text-[52px] md:text-[60px]">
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
              className={`absolute ${badge.posClass} rounded-full border border-[#262626] bg-[#121212]/80 px-4 py-2 text-[12px] font-normal tracking-[0.04em] text-[#F5F5F5] backdrop-blur-md sm:text-[13px]`}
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
            <h2 className="font-[family-name:var(--font-display)] bg-gradient-to-b from-white via-white to-neutral-400 bg-clip-text pt-[0.06em] text-[34px] font-normal uppercase leading-[0.9] tracking-[0.02em] text-transparent sm:text-[48px] md:text-[56px]">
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
                  <h3 className="text-[14px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[15px]">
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
                  <h3 className="text-[14px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[15px]">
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
    <section className={`${GeistSans.className} mx-auto max-w-5xl px-6 py-24 sm:px-10 sm:py-32`}>
      <div className="text-center">
        <h2 className="text-[26px] font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-[34px]">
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
    <footer className={`${GeistSans.className} border-t border-[#262626]`}>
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