"use client";

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GeistSans } from "geist/font/sans";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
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
  const reflectionGroupRef = useRef<THREE.Group>(null);
  const reflectionNormalizedGroupRef = useRef<THREE.Group>(null);
  const reflectionCarRef = useRef<THREE.Group>(null);

  const dampedProgressRef = useRef(scrollProgressRef.current);
  const currentCamPos = useRef(new THREE.Vector3(0, 0.72, isDesktop ? 6.65 : 7.2));
  const currentLookAt = useRef(new THREE.Vector3(0, 0.22, 0));

  // Normalise automatiquement l'échelle, le centrage au sol (y = 0 exactement sous les pneus) et la pose initiale
  useLayoutEffect(() => {
    const hideHeadlightHalos = (root: THREE.Object3D | null) => {
      if (!root) return;
      root.traverse((obj) => {
        if (obj instanceof THREE.Sprite) {
          obj.visible = false;
        }
      });
    };

    const car = carRef.current;
    const norm = normalizedGroupRef.current;
    const reflNorm = reflectionNormalizedGroupRef.current;
    hideHeadlightHalos(car);
    hideHeadlightHalos(reflectionCarRef.current);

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

        if (reflNorm) {
          reflNorm.scale.copy(norm.scale);
          reflNorm.rotation.copy(norm.rotation);
          reflNorm.position.copy(norm.position);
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

    if (reflectionGroupRef.current) {
      reflectionGroupRef.current.visible = t23 < 0.7;
    }

    if (floorMeshRef.current) {
      floorMeshRef.current.position.z = THREE.MathUtils.lerp(4.9, 0.0, t12);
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
        {/* Voiture 3D principale posée sur y = 0 */}
        <group ref={normalizedGroupRef}>
          <HeroCar911 ref={carRef} />
        </group>

        {/* Reflet miroir léger (sans lag) : modèle dupliqué retourné pneu contre pneu sous y = 0 */}
        <group ref={reflectionGroupRef} scale={[1, -1, 1]}>
          <group ref={reflectionNormalizedGroupRef}>
            <HeroCar911 ref={reflectionCarRef} />
          </group>
        </group>
      </group>

      {/* Barre LED 3D suspendue + simple plan semi-transparent noir au niveau du sol (y = 0) */}
      <group ref={studioRigGroupRef} position={[1.15, -0.34, 0]}>
        {/* Fin tube LED blanc lumineux centré juste au-dessus de la voiture + glow doux additif + 2 fins câbles verticaux */}
        <group ref={ledFixtureGroupRef} position={[0, 1.92, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 4.35, 12]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.048, 0.048, 4.38, 16]} />
            <meshBasicMaterial
              color="#dcebff"
              transparent
              opacity={0.35}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-2.05, 1.5, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 3.0, 8]} />
            <meshBasicMaterial color="#272A32" />
          </mesh>
          <mesh position={[2.05, 1.5, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 3.0, 8]} />
            <meshBasicMaterial color="#272A32" />
          </mesh>
        </group>

        {/* Simple plan horizontal semi-transparent noir (y = 0) par-dessus le reflet pour l'effet sol miroir noir */}
        <mesh ref={floorMeshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4.9]} renderOrder={1}>
          <planeGeometry args={[28, 12]} />
          <meshStandardMaterial
            color="#050608"
            transparent
            opacity={0.58}
            roughness={0.2}
            depthWrite={false}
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
      <Environment resolution={128} frames={1}>
        <group>
          {/* Fin Lightformer blanc au-dessus pour la ligne de reflet très nette de la LED sur le toit, le pare-brise, le capot et l'aile arrière */}
          <Lightformer
            form="rect"
            intensity={10}
            scale={[6, 0.35, 1]}
            position={[1.15, 2.3, 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            color="#ffffff"
          />
          {/* Grand panneau blanc doux face au profil pour éclairer les jantes et les portières */}
          <Lightformer
            form="rect"
            intensity={2.4}
            scale={[7.5, 2.6, 1]}
            position={[1.15, 1.15, 4.2]}
            rotation={[0, Math.PI, 0]}
            color="#ffffff"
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
        {/* Décor de fond HTML/CSS pur (z-0) : halo radial gris-bleu doux derrière la voiture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(ellipse at 65% 48%, rgba(255,255,255,0.12) 0%, rgba(10,12,16,0.95) 55%, #050608 100%)",
          }}
        />

        {/* Halos du néon sur le mur du fond + Grand texte FLEETSTUDIO réactif à la lumière + reflet miroir CSS (z-0) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
        >
          {/* Halo lumineux diffus sur le mur sombre juste derrière et sous la barre LED */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 55% 45% at 64% 22%, rgba(220, 235, 255, 0.28) 0%, rgba(180, 205, 240, 0.10) 45%, transparent 75%)",
            }}
          />

          {/* Second halo très fin et intense collé à la barre LED */}
          <div
            className="pointer-events-none absolute left-[64%] top-[14%] h-[16px] w-[54%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: "rgba(255, 255, 255, 0.45)",
              filter: "blur(18px)",
            }}
          />

          {/* Texte FLEETSTUDIO posé juste au-dessus de la ligne de sol, séparé en FLEET (discret) et STUDIO (éclairé par le néon) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[35.5%] flex justify-center px-4 select-none">
            <div className="font-[family-name:var(--font-display)] uppercase text-[17vw] leading-none tracking-tight whitespace-nowrap select-none pointer-events-none">
              <span
                style={{
                  color: "transparent",
                  WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.25)",
                }}
              >
                FLEET
              </span>
              <span
                style={{
                  color: "rgba(255, 255, 255, 0.04)",
                  WebkitTextStroke: "2.5px rgba(255, 255, 255, 0.72)",
                  filter: "drop-shadow(0 0 12px rgba(220, 235, 255, 0.35))",
                }}
              >
                STUDIO
              </span>
            </div>
          </div>

          {/* Reflet miroir CSS de FLEETSTUDIO retourné verticalement sous la ligne de sol avec la même différence de luminosité */}
          <div
            className="pointer-events-none absolute inset-x-0 top-[64.5%] flex justify-center px-4 select-none"
            style={{
              maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.6), transparent 65%)",
              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.6), transparent 65%)",
            }}
          >
            <div className="font-[family-name:var(--font-display)] uppercase text-[17vw] leading-none tracking-tight whitespace-nowrap select-none pointer-events-none scale-y-[-1] opacity-35">
              <span
                style={{
                  color: "transparent",
                  WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.25)",
                }}
              >
                FLEET
              </span>
              <span
                style={{
                  color: "rgba(255, 255, 255, 0.04)",
                  WebkitTextStroke: "2.5px rgba(255, 255, 255, 0.72)",
                  filter: "drop-shadow(0 0 12px rgba(220, 235, 255, 0.35))",
                }}
              >
                STUDIO
              </span>
            </div>
          </div>
        </div>

        {/* SCÈNE 3D ULTRA LÉGÈRE À FOND TRANSPARENT (z-10) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {mounted && heroVisible && active && (
            <Canvas
              dpr={[1, 1.5]}
              shadows={false}
              frameloop={heroVisible && active ? "always" : "never"}
              camera={{ position: [0, 0.72, 6.65], fov: 32 }}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: "high-performance",
              }}
            >
              <ambientLight intensity={0.9} />
              <hemisphereLight args={["#ffffff", "#1e222b", 1.2]} />
              <directionalLight position={[-4, 4, 6]} intensity={2.6} color="#ffffff" />
              <directionalLight position={[4, 5, -4]} intensity={1.8} color="#dce8ff" />
              <directionalLight position={[1.15, 4, 2]} intensity={3} color="#eef5ff" />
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