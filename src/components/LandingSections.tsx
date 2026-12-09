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
  onHeroReady?: () => void;
}

function createNeonGlowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, "rgba(215, 234, 255, 0.0)");
  vGrad.addColorStop(0.24, "rgba(215, 234, 255, 0.07)");
  vGrad.addColorStop(0.42, "rgba(235, 246, 255, 0.34)");
  vGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.72)");
  vGrad.addColorStop(0.58, "rgba(235, 246, 255, 0.34)");
  vGrad.addColorStop(0.76, "rgba(215, 234, 255, 0.07)");
  vGrad.addColorStop(1.0, "rgba(215, 234, 255, 0.0)");
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.07, "rgba(0,0,0,0.92)");
  hGrad.addColorStop(0.93, "rgba(0,0,0,0.92)");
  hGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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
  onHeroReady?: () => void;
}

function HeroScrollRig({
  scrollProgressRef,
  step1Ref,
  step2Ref,
  step3Ref,
  bgWordRef,
  onHeroReady,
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

  const neonGlowTex = useMemo(
    () => (typeof document !== "undefined" ? createNeonGlowTexture() : null),
    []
  );

  useEffect(() => {
    return () => {
      neonGlowTex?.dispose();
    };
  }, [neonGlowTex]);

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
      ledFixtureGroupRef.current.position.y = THREE.MathUtils.lerp(1.96, 4.6, t23);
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
          <HeroCar911 ref={carRef} onLoaded={onHeroReady} />
        </group>

        {/* Reflet miroir léger (sans lag) : modèle dupliqué retourné pneu contre pneu sous y = 0 */}
        <group ref={reflectionGroupRef} scale={[1, -1, 1]}>
          <group ref={reflectionNormalizedGroupRef}>
            <HeroCar911 ref={reflectionCarRef} isReflection />
          </group>
        </group>
      </group>

      {/* Barre LED 3D suspendue + simple plan semi-transparent noir au niveau du sol (y = 0) */}
      <group ref={studioRigGroupRef} position={[1.15, -0.34, 0]}>
        {/* Rampe LED studio suspendue : rail supérieur métallique sombre + double tube néon blanc + jonction centrale + 3 câbles verticaux */}
        <group ref={ledFixtureGroupRef} position={[0, 1.96, 0]}>
          {/* Rail supérieur métallique gris-anthracite au-dessus du tube */}
          <mesh position={[0, 0.024, 0]}>
            <boxGeometry args={[4.42, 0.024, 0.052]} />
            <meshStandardMaterial color="#2b313c" metalness={0.8} roughness={0.28} />
          </mesh>
          {/* Tube LED blanc vif gauche */}
          <mesh position={[-1.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.019, 0.019, 2.16, 16]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          {/* Tube LED blanc vif droit */}
          <mesh position={[1.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.019, 0.019, 2.16, 16]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          {/* Bague de jonction centrale + embouts gauche/droite */}
          <mesh position={[0, 0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.045, 12]} />
            <meshStandardMaterial color="#232832" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[-2.2, 0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.023, 0.023, 0.03, 12]} />
            <meshStandardMaterial color="#232832" metalness={0.75} roughness={0.35} />
          </mesh>
          <mesh position={[2.2, 0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.023, 0.023, 0.03, 12]} />
            <meshStandardMaterial color="#232832" metalness={0.75} roughness={0.35} />
          </mesh>
          {/* Halo lumineux doux à bords 100 % fondus (sans cylindre visible autour du tube) */}
          {neonGlowTex && (
            <mesh position={[0, 0, 0.025]} renderOrder={2}>
              <planeGeometry args={[4.68, 0.34]} />
              <meshBasicMaterial
                map={neonGlowTex}
                color="#e8f3ff"
                transparent
                opacity={0.52}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
          {/* 3 fins câbles de suspension verticaux (gauche, centre, droite) */}
          <mesh position={[-2.06, 1.52, 0]}>
            <cylinderGeometry args={[0.0055, 0.0055, 3.0, 8]} />
            <meshBasicMaterial color="#323844" />
          </mesh>
          <mesh position={[0, 1.52, 0]}>
            <cylinderGeometry args={[0.0055, 0.0055, 3.0, 8]} />
            <meshBasicMaterial color="#323844" />
          </mesh>
          <mesh position={[2.06, 1.52, 0]}>
            <cylinderGeometry args={[0.0055, 0.0055, 3.0, 8]} />
            <meshBasicMaterial color="#323844" />
          </mesh>
        </group>

        {/* Sol miroir noir laqué ultra-brillant (y = 0) laissant ressortir un reflet net et lumineux */}
        <mesh ref={floorMeshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4.9]} renderOrder={1}>
          <planeGeometry args={[28, 12]} />
          <meshPhysicalMaterial
            color="#020305"
            transparent
            opacity={0.28}
            roughness={0.04}
            metalness={0.25}
            clearcoat={1.0}
            clearcoatRoughness={0.03}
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

export function LandingHero({
  active = true,
  onScrollToDemo,
  onHeroReady,
}: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const step1Ref = useRef<HTMLDivElement | null>(null);
  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const bgWordRef = useRef<HTMLDivElement | null>(null);

  const [heroVisible, setHeroVisible] = useState(true);

  const envLightformers = useMemo(
    () => (
      <Environment resolution={128} frames={1}>
        <group>
          <Lightformer
            form="rect"
            intensity={14.5}
            scale={[6.4, 0.38, 1]}
            position={[1.15, 2.28, 0.32]}
            rotation={[Math.PI / 2 - 0.14, 0, 0]}
            color="#ffffff"
          />
          <Lightformer
            form="rect"
            intensity={9.8}
            scale={[6.4, 0.38, 1]}
            position={[1.15, 1.32, 2.85]}
            rotation={[0.36, Math.PI, 0]}
            color="#f6f9ff"
          />
          <Lightformer
            form="rect"
            intensity={4.5}
            scale={[6.4, 0.58, 1]}
            position={[1.15, 0.36, 3.85]}
            rotation={[0, Math.PI, 0]}
            color="#ffffff"
          />
        </group>
      </Environment>
    ),
    []
  );

  useEffect(() => {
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
      <div className="sticky top-0 h-screen w-full overflow-x-clip overflow-y-hidden bg-[#020305]">
        {/* Décor de fond studio brillant (z-0) : halo studio lumineux derrière la Porsche + sol noir laqué brillant */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: [
              "radial-gradient(ellipse 56% 14% at 64% 63.5%, rgba(225,238,255,0.28) 0%, rgba(155,180,215,0.11) 44%, transparent 78%)",
              "radial-gradient(ellipse 66% 52% at 62% 36%, rgba(225,236,250,0.28) 0%, rgba(72,84,102,0.22) 38%, rgba(8,10,14,0.94) 68%, #020305 100%)",
              "linear-gradient(to bottom, #07090d 0%, #0d1118 46%, #030406 62.6%, #000000 100%)",
            ].join(", "),
          }}
        />

        {/* Ligne d'horizon brillante du sol miroir laqué */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[62.6%] z-0 h-[37.4%]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(215,230,250,0.14) 0%, rgba(120,140,170,0.05) 14%, rgba(2,3,5,0.88) 54%, #000000 100%)",
          }}
        />

        {/* Halos du néon sur le mur du fond + Grand texte FLEETSTUDIO double-contour réactif à la lumière + reflet miroir CSS (z-0) */}
        <div
          ref={bgWordRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
        >
          {/* Halo lumineux brillant sur le mur sombre juste derrière et sous la barre LED */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 58% 46% at 64% 24%, rgba(235, 245, 255, 0.44) 0%, rgba(185, 212, 248, 0.18) 46%, transparent 76%)",
            }}
          />

          {/* Second halo très fin et intense collé exactement à la barre LED */}
          <div
            className="pointer-events-none absolute left-[64.2%] top-[12.8%] h-[22px] w-[55%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: "rgba(235, 245, 255, 0.55)",
              filter: "blur(18px)",
            }}
          />
          <div
            className="pointer-events-none absolute left-[64.2%] top-[12.8%] h-[6px] w-[53%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: "rgba(255, 255, 255, 0.65)",
              filter: "blur(5px)",
            }}
          />

          {/* Texte FLEETSTUDIO double-contour posé sur la ligne d'horizon du sol (z-0) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[37.2%] flex justify-center px-4 select-none">
            <div className="relative font-[family-name:var(--font-display)] uppercase text-[13.6vw] leading-none tracking-[0.015em] whitespace-nowrap select-none pointer-events-none">
              {/* Couche externe (double contour style tube néon architectural) */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "5.5px rgba(255, 255, 255, 0.07)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6px rgba(215, 235, 255, 0.13)",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6.5px rgba(220, 238, 255, 0.17)",
                  }}
                >
                  STUDIO
                </span>
              </div>

              {/* Couche interne nette : FLEE discret à gauche, T en transition sous l'extrémité gauche du néon, STUDIO très lumineux sous le néon */}
              <div className="relative">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.26)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.02)",
                    WebkitTextStroke: "2px rgba(255, 255, 255, 0.62)",
                    filter: "drop-shadow(0 0 8px rgba(215, 235, 255, 0.25))",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.04)",
                    WebkitTextStroke: "2.4px rgba(255, 255, 255, 0.84)",
                    filter: "drop-shadow(0 0 12px rgba(220, 238, 255, 0.42))",
                  }}
                >
                  STUDIO
                </span>
              </div>
            </div>
          </div>

          {/* Reflet miroir CSS de FLEETSTUDIO retourné verticalement au sol avec le même double-contour et la même réactivité au néon */}
          <div
            className="pointer-events-none absolute inset-x-0 top-[62.8%] flex justify-center px-4 select-none"
            style={{
              maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.38) 52%, transparent 84%)",
              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.86) 0%, rgba(0,0,0,0.38) 52%, transparent 84%)",
            }}
          >
            <div className="relative font-[family-name:var(--font-display)] uppercase text-[13.6vw] leading-none tracking-[0.015em] whitespace-nowrap select-none pointer-events-none scale-y-[-1] opacity-55">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "5.5px rgba(255, 255, 255, 0.07)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6px rgba(215, 235, 255, 0.13)",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "6.5px rgba(220, 238, 255, 0.17)",
                  }}
                >
                  STUDIO
                </span>
              </div>
              <div className="relative">
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "1.5px rgba(255, 255, 255, 0.26)",
                  }}
                >
                  FLEE
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.02)",
                    WebkitTextStroke: "2px rgba(255, 255, 255, 0.62)",
                    filter: "drop-shadow(0 0 8px rgba(215, 235, 255, 0.25))",
                  }}
                >
                  T
                </span>
                <span
                  style={{
                    color: "rgba(255, 255, 255, 0.04)",
                    WebkitTextStroke: "2.4px rgba(255, 255, 255, 0.84)",
                    filter: "drop-shadow(0 0 12px rgba(220, 238, 255, 0.42))",
                  }}
                >
                  STUDIO
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SCÈNE 3D ULTRA LÉGÈRE À FOND TRANSPARENT (z-10) */}
        <div className="pointer-events-none absolute inset-0 z-10">
          {active && (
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
              <ambientLight intensity={1.05} />
              <hemisphereLight args={["#ffffff", "#1e222b", 1.45]} />
              <directionalLight position={[-4, 4, 6]} intensity={3.1} color="#ffffff" />
              <directionalLight position={[4, 5, -4]} intensity={2.2} color="#dce8ff" />
              <directionalLight position={[1.15, 4, 2]} intensity={3.8} color="#eef5ff" />
              {envLightformers}
              <Suspense fallback={null}>
                <HeroScrollRig
                  scrollProgressRef={scrollProgressRef}
                  step1Ref={step1Ref}
                  step2Ref={step2Ref}
                  step3Ref={step3Ref}
                  bgWordRef={bgWordRef}
                  onHeroReady={onHeroReady}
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
            <h1 className="font-[family-name:var(--font-display)] pt-[0.04em] text-[46px] font-normal uppercase leading-[0.92] tracking-[0.02em] sm:text-[64px] md:text-[74px]">
              <span className="block text-[#FFFFFF]">SHOWROOM</span>
              <span className="block bg-gradient-to-b from-[#F5F5F5] via-[#C8CCD4] to-[#7B808A] bg-clip-text text-transparent">
                3D
              </span>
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