"use client";

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GeistSans } from "geist/font/sans";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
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
  floorGlowRef: React.RefObject<HTMLDivElement | null>;
  ledBarRef: React.RefObject<HTMLDivElement | null>;
}

function applyHeroOverlays(p: number, refs: HeroOverlayRefs) {
  const t23 = smoothStepRange(p, 0.56, 0.88);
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
  if (refs.floorGlowRef.current) {
    const floorOp = THREE.MathUtils.lerp(1, 0.45, t23);
    refs.floorGlowRef.current.style.opacity = floorOp.toFixed(3);
  }
  if (refs.ledBarRef.current) {
    const ledOp = THREE.MathUtils.lerp(1, 0, t23);
    refs.ledBarRef.current.style.opacity = ledOp.toFixed(3);
  }
}

function createHeroHeadlightHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half * 0.8, 4, half, half, half * 0.96);
  grad.addColorStop(0.0, "rgba(232, 245, 255, 0.55)");
  grad.addColorStop(0.32, "rgba(195, 224, 255, 0.24)");
  grad.addColorStop(0.7, "rgba(165, 205, 255, 0.06)");
  grad.addColorStop(1.0, "rgba(165, 205, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHeroFloorAlphaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.12, half, half, half);
  grad.addColorStop(0.0, "#FFFFFF");
  grad.addColorStop(0.42, "#EAEAEA");
  grad.addColorStop(0.68, "#707070");
  grad.addColorStop(0.86, "#181818");
  grad.addColorStop(1.0, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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
  floorGlowRef: React.RefObject<HTMLDivElement | null>;
  ledBarRef: React.RefObject<HTMLDivElement | null>;
}

function HeroScrollRig({
  scrollProgressRef,
  step1Ref,
  step2Ref,
  step3Ref,
  bgWordRef,
  floorGlowRef,
  ledBarRef,
}: HeroScrollRigProps) {
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;

  const animatedGroupRef = useRef<THREE.Group>(null);
  const normalizedGroupRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);

  const dampedProgressRef = useRef(scrollProgressRef.current);
  const currentCamPos = useRef(new THREE.Vector3(0, 0.72, isDesktop ? 6.65 : 7.2));
  const currentLookAt = useRef(new THREE.Vector3(0, 0.22, 0));

  const headlightHaloTex = useMemo(
    () => (typeof document !== "undefined" ? createHeroHeadlightHaloTexture() : null),
    []
  );
  const floorAlphaTex = useMemo(
    () => (typeof document !== "undefined" ? createHeroFloorAlphaTexture() : null),
    []
  );

  useEffect(() => {
    return () => {
      headlightHaloTex?.dispose();
      floorAlphaTex?.dispose();
    };
  }, [headlightHaloTex, floorAlphaTex]);

  // Normalise automatiquement l'échelle, le centrage au sol et la pose initiale dès le montage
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

    // Aligne immédiatement la 911 et la caméra sur la progression de scroll actuelle
    const initialP = scrollProgressRef.current;
    dampedProgressRef.current = initialP;
    const init = computeRigTargets(initialP, isDesktop);
    if (animatedGroupRef.current) {
      animatedGroupRef.current.position.set(init.targetCarX, init.targetCarY, init.targetCarZ);
      animatedGroupRef.current.rotation.y = init.targetRotY;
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
      floorGlowRef,
      ledBarRef,
    });
  });

  return (
    <group ref={animatedGroupRef} position={[1.15, -0.34, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <group ref={normalizedGroupRef}>
        <HeroCar911 ref={carRef} />
      </group>

      {/* Deux petits halos lumineux discrets blanc/bleuté devant les phares avant */}
      {headlightHaloTex && (
        <>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[-0.66, 0.015, 2.38]}
            renderOrder={2}
          >
            <planeGeometry args={[1.1, 1.55]} />
            <meshBasicMaterial
              map={headlightHaloTex}
              transparent
              opacity={0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0.66, 0.015, 2.38]}
            renderOrder={2}
          >
            <planeGeometry args={[1.1, 1.55]} />
            <meshBasicMaterial
              map={headlightHaloTex}
              transparent
              opacity={0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </>
      )}
      <pointLight
        position={[-0.66, 0.56, 2.12]}
        intensity={1.55}
        distance={2.2}
        decay={2}
        color="#D8ECFF"
      />
      <pointLight
        position={[0.66, 0.56, 2.12]}
        intensity={1.55}
        distance={2.2}
        decay={2}
        color="#D8ECFF"
      />

      {/* Ombre de contact et sol noir brillant effet miroir sous la voiture */}
      <ContactShadows
        frames={1}
        position={[0, 0.008, 0]}
        opacity={0.82}
        scale={10}
        blur={1.9}
        far={2.2}
        resolution={256}
        color="#000000"
        renderOrder={1}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} renderOrder={0}>
        <circleGeometry args={[7.5, 64]} />
        <MeshReflectorMaterial
          blur={[180, 60]}
          resolution={256}
          mixBlur={0.9}
          mixStrength={1.65}
          mixContrast={1.08}
          roughness={0.18}
          depthScale={0.55}
          minDepthThreshold={0.35}
          maxDepthThreshold={1.4}
          color="#090A0D"
          metalness={0.55}
          mirror={0.62}
          alphaMap={floorAlphaTex ?? undefined}
          transparent
          depthWrite={false}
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

export function LandingHero({ active = true, onScrollToDemo }: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const bgWordRef = useRef<HTMLDivElement | null>(null);
  const floorGlowRef = useRef<HTMLDivElement | null>(null);
  const ledBarRef = useRef<HTMLDivElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);

  const envLightformers = useMemo(
    () => (
      <Environment resolution={256} frames={1}>
        <group>
          <mesh scale={25}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#0B0D12" side={THREE.BackSide} />
          </mesh>
          {/* Grande softbox studio zénithale pour souligner la ligne de toit et le capot */}
          <Lightformer
            form="rect"
            intensity={2.6}
            position={[0, 4.8, 2.0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[10, 0.9, 1]}
            color="#FFFFFF"
          />
          {/* Rim light studio douce par-dessus l'arrière pour détacher la silhouette */}
          <Lightformer
            form="rect"
            intensity={2.2}
            position={[0, 4.6, -2.6]}
            rotation={[Math.PI / 2.2, 0, 0]}
            scale={[9.5, 0.55, 1]}
            color="#DDE9FF"
          />
          {/* Bandeaux latéraux studio pour sculpter les ailes et les flancs de la 911 */}
          <Lightformer
            form="rect"
            intensity={1.95}
            position={[5.0, 1.8, 0.6]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[9.5, 0.85, 1]}
            color="#EEF3FC"
          />
          <Lightformer
            form="rect"
            intensity={1.95}
            position={[-5.0, 1.8, 0.6]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[9.5, 0.85, 1]}
            color="#E6EEFA"
          />
          {/* Léger fill avant haut pour révéler le bouclier et les optiques */}
          <Lightformer
            form="rect"
            intensity={1.35}
            position={[0, 2.2, 5.8]}
            rotation={[0, Math.PI, 0]}
            scale={[7.5, 0.8, 1]}
            color="#F4F7FC"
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
        floorGlowRef,
        ledBarRef,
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
      className={`${GeistSans.className} relative h-[300vh] w-full bg-[#0A0A0A] select-none`}
    >
      <div className="sticky top-0 h-screen w-full overflow-x-clip overflow-y-hidden bg-[#0A0A0A]">
        {/* Halo radial studio subtil derrière la voiture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(50% 44% at 60% 54%, rgba(255, 255, 255, 0.105) 0%, rgba(190, 210, 240, 0.035) 42%, rgba(10, 10, 10, 0) 74%)",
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

        {/* Fine barre LED néon blanche suspendue juste au-dessus de la voiture (rappel de #demo) */}
        <div
          ref={ledBarRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[18%] z-[2] flex flex-col items-center sm:top-[20%]"
        >
          <div
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, #FFFFFF 5%, #FFFFFF 95%, transparent 100%)",
            }}
            className="h-[2px] w-[min(680px,58vw)] rounded-full shadow-[0_0_10px_1px_rgba(255,255,255,0.5)]"
          />
          <div
            className="h-14 w-[min(620px,52vw)] blur-xl"
            style={{
              background:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.085) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />
        </div>

        {/* Grand texte en contour fin très discret en arrière-plan (Étape 1) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[44%] z-[1] flex -translate-y-1/2 justify-center overflow-hidden px-4"
        >
          <span
            className="font-[family-name:var(--font-display)] text-[21vw] font-normal uppercase leading-[0.85] tracking-[0.04em] whitespace-nowrap sm:text-[18vw]"
            style={{
              color: "transparent",
              WebkitTextStroke: "1px rgba(255, 255, 255, 0.08)",
            }}
          >
            FLEETSTUDIO
          </span>
        </div>

        {/* CANVAS THREE.JS LÉGER (dpr 1..1.25, sans ombres ni post-processing, démonté hors écran) */}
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
                toneMappingExposure: 1.24,
              }}
            >
              <ambientLight intensity={0.48} />
              <hemisphereLight args={["#E6EEFA", "#12151C", 0.65]} />
              <directionalLight
                position={[3.2, 7.2, 4.2]}
                intensity={1.75}
                color="#FFFFFF"
              />
              {/* Rim light douce par-dessus pour détacher les courbes de la 911 */}
              <directionalLight
                position={[0, 6.8, -5.2]}
                intensity={1.45}
                color="#D8E6FF"
              />
              <directionalLight
                position={[-5.2, 3.0, -1.8]}
                intensity={0.95}
                color="#DCE6F5"
              />
              <directionalLight
                position={[5.2, 2.6, 1.8]}
                intensity={0.75}
                color="#F2F6FF"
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
                  ledBarRef={ledBarRef}
                />
              </Suspense>
            </Canvas>
          )}
        </div>

        {/* ÉTAPE 1 (0% -> 33% — Profil) */}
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