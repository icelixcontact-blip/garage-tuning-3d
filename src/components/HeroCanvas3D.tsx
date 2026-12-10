"use client";

import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { HeroCar911, WheelSpinTarget, collectPorscheWheels } from "./HeroCar911";

const ENTRANCE_DURATION_S = 1.2;

function smoothStepRange(value: number, edge0: number, edge1: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutQuart(t: number): number {
  const inv = 1 - THREE.MathUtils.clamp(t, 0, 1);
  return 1 - inv * inv * inv * inv;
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
    t12,
    t23,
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

interface SharedRigState {
  carBasePos: THREE.Vector3;
  carRotY: number;
  t23: number;
}

interface HeroStageRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  rigStateRef: React.MutableRefObject<SharedRigState>;
  onSyncOverlays: (p: number) => void;
}

function HeroStageRig({
  scrollProgressRef,
  rigStateRef,
  onSyncOverlays,
}: HeroStageRigProps) {
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;

  const studioRigGroupRef = useRef<THREE.Group>(null);
  const ledFixtureGroupRef = useRef<THREE.Group>(null);
  const floorMeshRef = useRef<THREE.Mesh>(null);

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

  useLayoutEffect(() => {
    const initialP = scrollProgressRef.current;
    dampedProgressRef.current = initialP;
    const init = computeRigTargets(initialP, isDesktop);

    rigStateRef.current.carBasePos.set(init.targetCarX, init.targetCarY, init.targetCarZ);
    rigStateRef.current.carRotY = init.targetRotY;
    rigStateRef.current.t23 = init.t23;

    if (studioRigGroupRef.current) {
      studioRigGroupRef.current.position.copy(rigStateRef.current.carBasePos);
    }
    currentCamPos.current.set(init.targetCamX, init.targetCamY, init.targetCamZ);
    currentLookAt.current.set(0, init.targetLookY, 0);
    camera.position.copy(currentCamPos.current);
    camera.lookAt(currentLookAt.current);
  }, [camera, isDesktop, rigStateRef, scrollProgressRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const rawP = scrollProgressRef.current;
    const p = THREE.MathUtils.damp(dampedProgressRef.current, rawP, 6.5, dt);
    dampedProgressRef.current = p;

    const {
      t12,
      t23,
      targetCarX,
      targetCarY,
      targetCarZ,
      targetRotY,
      targetCamX,
      targetCamY,
      targetCamZ,
      targetLookY,
    } = computeRigTargets(p, isDesktop);

    const rig = rigStateRef.current;
    rig.carBasePos.x = THREE.MathUtils.damp(rig.carBasePos.x, targetCarX, 7.5, dt);
    rig.carBasePos.y = THREE.MathUtils.damp(rig.carBasePos.y, targetCarY, 7.5, dt);
    rig.carBasePos.z = THREE.MathUtils.damp(rig.carBasePos.z, targetCarZ, 7.5, dt);
    rig.carRotY = THREE.MathUtils.damp(rig.carRotY, targetRotY, 7.5, dt);
    rig.t23 = t23;

    if (studioRigGroupRef.current) {
      studioRigGroupRef.current.position.copy(rig.carBasePos);
    }

    if (ledFixtureGroupRef.current) {
      ledFixtureGroupRef.current.position.y = THREE.MathUtils.lerp(1.96, 4.6, t23);
      ledFixtureGroupRef.current.visible = t23 < 0.65;
    }

    if (floorMeshRef.current) {
      floorMeshRef.current.position.z = THREE.MathUtils.lerp(4.9, 0.0, t12);
    }

    currentCamPos.current.x = THREE.MathUtils.damp(currentCamPos.current.x, targetCamX, 7.5, dt);
    currentCamPos.current.y = THREE.MathUtils.damp(currentCamPos.current.y, targetCamY, 7.5, dt);
    currentCamPos.current.z = THREE.MathUtils.damp(currentCamPos.current.z, targetCamZ, 7.5, dt);

    currentLookAt.current.set(
      0,
      THREE.MathUtils.damp(currentLookAt.current.y, targetLookY, 7.5, dt),
      0
    );

    camera.position.copy(currentCamPos.current);
    camera.lookAt(currentLookAt.current);

    onSyncOverlays(p);
  });

  return (
    <group ref={studioRigGroupRef} position={[1.15, -0.34, 0]}>
      {/* Rampe LED studio suspendue */}
      <group ref={ledFixtureGroupRef} position={[0, 1.96, 0]}>
        <mesh position={[0, 0.024, 0]}>
          <boxGeometry args={[4.42, 0.024, 0.052]} />
          <meshStandardMaterial color="#2b313c" metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[-1.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.019, 0.019, 2.16, 16]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
        <mesh position={[1.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.019, 0.019, 2.16, 16]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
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

      {/* Sol miroir noir laqué (y = 0) */}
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
  );
}

interface HeroPorscheActorProps {
  rigStateRef: React.MutableRefObject<SharedRigState>;
  onHeroReady?: () => void;
}

function HeroPorscheActor({ rigStateRef, onHeroReady }: HeroPorscheActorProps) {
  const { size } = useThree();
  const isDesktop = size.width >= 900;

  const animatedGroupRef = useRef<THREE.Group>(null);
  const normalizedGroupRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);
  const reflectionGroupRef = useRef<THREE.Group>(null);
  const reflectionNormalizedGroupRef = useRef<THREE.Group>(null);
  const reflectionCarRef = useRef<THREE.Group>(null);

  const mainWheelsRef = useRef<WheelSpinTarget[]>([]);
  const reflWheelsRef = useRef<WheelSpinTarget[]>([]);

  // État d'entrée animée depuis la droite (+X) vers la position cible
  const entranceInitializedRef = useRef(false);
  const entranceStartedRef = useRef(false);
  const entranceDoneRef = useRef(false);
  const entranceElapsedRef = useRef(0);
  const entranceStartOffsetRef = useRef(isDesktop ? 6.2 : 4.8);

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

      // Repère les 4 roues (pneus + jantes) et mesure leur rayon monde exact
      norm.updateMatrixWorld(true);
      mainWheelsRef.current = collectPorscheWheels(car);
      if (reflectionCarRef.current && reflNorm) {
        reflNorm.updateMatrixWorld(true);
        reflWheelsRef.current = collectPorscheWheels(reflectionCarRef.current);
      }
    }

    // Place immédiatement la voiture hors champ à droite avant le 1er rendu visible
    if (!entranceInitializedRef.current) {
      entranceInitializedRef.current = true;
      entranceStartOffsetRef.current = isDesktop ? 6.2 : 4.8;
      entranceElapsedRef.current = 0;
      entranceStartedRef.current = false;
      entranceDoneRef.current = false;

      if (animatedGroupRef.current) {
        const rig = rigStateRef.current;
        animatedGroupRef.current.position.set(
          rig.carBasePos.x + entranceStartOffsetRef.current,
          rig.carBasePos.y,
          rig.carBasePos.z
        );
        animatedGroupRef.current.rotation.y = rig.carRotY;
      }
    }
  }, [isDesktop, rigStateRef]);

  useFrame((_, delta) => {
    const rig = rigStateRef.current;
    let currentOffsetX = 0;

    if (!entranceDoneRef.current) {
      if (!entranceStartedRef.current) {
        // Ignore le delta potentiellement élevé de la toute première frame après décodage GLB
        entranceStartedRef.current = true;
        currentOffsetX = entranceStartOffsetRef.current;
      } else {
        const dt = Math.min(delta, 0.05);
        entranceElapsedRef.current = Math.min(
          ENTRANCE_DURATION_S,
          entranceElapsedRef.current + dt
        );
        const u = entranceElapsedRef.current / ENTRANCE_DURATION_S;
        const eased = easeOutQuart(u);
        currentOffsetX = entranceStartOffsetRef.current * (1 - eased);

        // Distance parcourue vers l'avant (de +X vers le centre) -> rotation exacte des 4 roues
        const distanceRolled = entranceStartOffsetRef.current * eased;

        const mainWheels = mainWheelsRef.current;
        for (let i = 0; i < mainWheels.length; i++) {
          const w = mainWheels[i];
          const angle = (distanceRolled / w.worldRadius) * w.direction;
          for (let j = 0; j < w.nodes.length; j++) {
            w.nodes[j].rotation.x = angle;
          }
        }

        const reflWheels = reflWheelsRef.current;
        for (let i = 0; i < reflWheels.length; i++) {
          const w = reflWheels[i];
          const angle = (distanceRolled / w.worldRadius) * w.direction;
          for (let j = 0; j < w.nodes.length; j++) {
            w.nodes[j].rotation.x = angle;
          }
        }

        if (u >= 1) {
          entranceDoneRef.current = true;
          currentOffsetX = 0;
        }
      }
    }

    if (animatedGroupRef.current) {
      animatedGroupRef.current.position.set(
        rig.carBasePos.x + currentOffsetX,
        rig.carBasePos.y,
        rig.carBasePos.z
      );
      animatedGroupRef.current.rotation.y = rig.carRotY;
    }

    if (reflectionGroupRef.current) {
      reflectionGroupRef.current.visible = rig.t23 < 0.7;
    }
  });

  return (
    <group ref={animatedGroupRef} position={[7.35, -0.34, 0]} rotation={[0, -Math.PI / 2, 0]}>
      <group ref={normalizedGroupRef}>
        <HeroCar911 ref={carRef} onLoaded={onHeroReady} />
      </group>

      <group ref={reflectionGroupRef} scale={[1, -1, 1]}>
        <group ref={reflectionNormalizedGroupRef}>
          <HeroCar911 ref={reflectionCarRef} isReflection />
        </group>
      </group>
    </group>
  );
}

export interface HeroCanvas3DProps {
  active: boolean;
  heroVisible: boolean;
  scrollProgressRef: React.MutableRefObject<number>;
  onSyncOverlays: (p: number) => void;
  onHeroReady?: () => void;
}

export function HeroCanvas3D({
  active,
  heroVisible,
  scrollProgressRef,
  onSyncOverlays,
  onHeroReady,
}: HeroCanvas3DProps) {
  const rigStateRef = useRef<SharedRigState>({
    carBasePos: new THREE.Vector3(1.15, -0.34, 0),
    carRotY: -Math.PI / 2,
    t23: 0,
  });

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

  if (!active) return null;

  return (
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
      <HeroStageRig
        scrollProgressRef={scrollProgressRef}
        rigStateRef={rigStateRef}
        onSyncOverlays={onSyncOverlays}
      />
      <Suspense fallback={null}>
        <HeroPorscheActor
          rigStateRef={rigStateRef}
          onHeroReady={onHeroReady}
        />
      </Suspense>
    </Canvas>
  );
}

export default HeroCanvas3D;
