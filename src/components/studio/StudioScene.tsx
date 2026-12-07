"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
  OrbitControls,
} from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { FleetVehicle, PaintKey } from "@/lib/fleet";
import { VehicleModel } from "./VehicleModel";

// Hauteur d'œil humain debout face au véhicule (capot + pare-brise + début du toit visibles)
export const FRONT_CAM_POS: [number, number, number] = [0, 1.6, 5.6];
export const FRONT_CAM_TARGET: [number, number, number] = [0, 0.65, 0];

// Cadrage 3/4 studio desktop : léger décalage cible à droite => voiture décalée à gauche du panneau HUD
export const STUDIO_34_POS: [number, number, number] = [3.85, 1.48, 4.95];
export const STUDIO_34_TARGET: [number, number, number] = [0.38, 0.56, -0.28];

// Cadrage 3/4 mobile : centré et légèrement reculé
export const STUDIO_34_MOBILE_POS: [number, number, number] = [3.65, 1.45, 5.2];
export const STUDIO_34_MOBILE_TARGET: [number, number, number] = [0, 0.56, 0];

function createFloorAlphaTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  // Dégradé radial très progressif qui atteint strictement 0 avant 72% du rayon => aucune bordure visible
  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  grad.addColorStop(0.0, "#FFFFFF");
  grad.addColorStop(0.18, "#E0E0E0");
  grad.addColorStop(0.35, "#888888");
  grad.addColorStop(0.52, "#323232");
  grad.addColorStop(0.66, "#0B0B0B");
  grad.addColorStop(0.75, "#000000");
  grad.addColorStop(1.0, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSoftboxTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.36, "rgba(255, 255, 255, 0.52)");
  grad.addColorStop(0.72, "rgba(255, 255, 255, 0.12)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function FirstFrameNotifier({
  vehicleId,
  onReady,
}: {
  vehicleId: string;
  onReady: (id: string) => void;
}) {
  const { scene } = useThree();
  const stateRef = useRef({ vehicleId, frames: 0, notified: false });

  useEffect(() => {
    stateRef.current = { vehicleId, frames: 0, notified: false };
  }, [vehicleId]);

  useFrame(() => {
    const st = stateRef.current;
    if (st.notified || st.vehicleId !== vehicleId) return;

    const root = scene.getObjectByName(`vehicle-root-${vehicleId}`);
    let hasMesh = false;
    if (root) {
      root.traverse((obj) => {
        if (!hasMesh && obj instanceof THREE.Mesh) {
          hasMesh = true;
        }
      });
    }
    if (!hasMesh) return;

    st.frames += 1;
    if (st.frames >= 2) {
      st.notified = true;
      const readyId = vehicleId;
      requestAnimationFrame(() => {
        onReady(readyId);
      });
    }
  });

  return null;
}

function StudioCameraRig({
  staticFront = false,
  active = true,
}: {
  staticFront?: boolean;
  active?: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isDesktop = size.width >= 768;
  const autoPivoting = useRef(false);
  const elapsedRef = useRef(0);
  const goalPos = useRef(
    new THREE.Vector3(...(isDesktop ? STUDIO_34_POS : STUDIO_34_MOBILE_POS))
  );
  const goalTarget = useRef(
    new THREE.Vector3(...(isDesktop ? STUDIO_34_TARGET : STUDIO_34_MOBILE_TARGET))
  );

  useEffect(() => {
    goalPos.current.set(...(isDesktop ? STUDIO_34_POS : STUDIO_34_MOBILE_POS));
    goalTarget.current.set(
      ...(isDesktop ? STUDIO_34_TARGET : STUDIO_34_MOBILE_TARGET)
    );
  }, [isDesktop]);

  useEffect(() => {
    if (staticFront || !active) {
      camera.position.set(...FRONT_CAM_POS);
      camera.lookAt(...FRONT_CAM_TARGET);
      if (controlsRef.current) {
        controlsRef.current.target.set(...FRONT_CAM_TARGET);
        controlsRef.current.update();
      }
      autoPivoting.current = false;
      elapsedRef.current = 0;
      return;
    }

    camera.position.set(...FRONT_CAM_POS);
    camera.lookAt(...FRONT_CAM_TARGET);
    if (controlsRef.current) {
      controlsRef.current.target.set(...FRONT_CAM_TARGET);
      controlsRef.current.update();
    }
    elapsedRef.current = 0;
    autoPivoting.current = true;
  }, [camera, staticFront, active]);

  useFrame((_, delta) => {
    if (staticFront || !active || !controlsRef.current) return;
    if (autoPivoting.current) {
      elapsedRef.current += delta;
      if (elapsedRef.current > 0.08) {
        const t = 1 - Math.exp(-3.6 * delta);
        camera.position.lerp(goalPos.current, t);
        controlsRef.current.target.lerp(goalTarget.current, t);
        if (camera.position.distanceTo(goalPos.current) < 0.025) {
          autoPivoting.current = false;
        }
      }
    }
    controlsRef.current.update();
  });

  if (staticFront) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={active}
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={3.1}
      maxDistance={8.2}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        autoPivoting.current = false;
      }}
    />
  );
}

function InfiniteStudioFloor() {
  const floorAlphaTex = useMemo(() => createFloorAlphaTexture(), []);

  useEffect(() => {
    return () => {
      floorAlphaTex.dispose();
    };
  }, [floorAlphaTex]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} renderOrder={0}>
      <circleGeometry args={[18, 128]} />
      <MeshReflectorMaterial
        blur={[240, 80]}
        resolution={256}
        mixBlur={0.92}
        mixStrength={10}
        roughness={0.72}
        depthScale={1.0}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.4}
        color="#050507"
        metalness={0.22}
        mirror={0.24}
        alphaMap={floorAlphaTex}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

function StudioEnvironment({ headlightsOn }: { headlightsOn: boolean }) {
  const softboxTex = useMemo(() => createSoftboxTexture(), []);

  useEffect(() => {
    return () => {
      softboxTex.dispose();
    };
  }, [softboxTex]);

  const topMult = headlightsOn ? 1.0 : 0.72;

  return (
    <Environment resolution={256} frames={1}>
      <group>
        {/* Dôme sombre très subtil */}
        <mesh scale={30}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#090A0E" side={THREE.BackSide} />
        </mesh>

        {/* Grande boîte à lumière zénithale très diffuse (gradient sans bord dur) */}
        <mesh
          position={[0, 6.4, -0.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8.5, 11.5, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#F5F7FA"
            transparent
            opacity={0.78 * topMult}
            toneMapped={false}
          />
        </mesh>

        {/* Deux fines rampes studio latérales hautes pour sculpter le pavillon sans barrer le pare-brise */}
        <Lightformer
          form="rect"
          intensity={0.95 * topMult}
          position={[2.4, 5.4, -0.5]}
          rotation={[Math.PI / 2, -0.25, 0]}
          scale={[0.45, 7.2, 1]}
          color="#F8FAFC"
        />
        <Lightformer
          form="rect"
          intensity={0.95 * topMult}
          position={[-2.4, 5.4, -0.5]}
          rotation={[Math.PI / 2, 0.25, 0]}
          scale={[0.45, 7.2, 1]}
          color="#F8FAFC"
        />

        {/* Diffuseurs latéraux doux (courbes des ailes et des flancs) */}
        <mesh
          position={[5.8, 2.2, 0.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[9.5, 2.8, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#EEF2F6"
            transparent
            opacity={0.82 * topMult}
            toneMapped={false}
          />
        </mesh>
        <mesh
          position={[-5.8, 2.2, 0.2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[9.5, 2.8, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#EEF2F6"
            transparent
            opacity={0.82 * topMult}
            toneMapped={false}
          />
        </mesh>

        {/* Fines lignes de lumière latérales pour souligner les arêtes et les jantes noires */}
        <Lightformer
          form="rect"
          intensity={1.25 * topMult}
          position={[5.4, 0.85, 0.3]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[7.5, 0.22, 1]}
          color="#F4F4F5"
        />
        <Lightformer
          form="rect"
          intensity={1.25 * topMult}
          position={[-5.4, 0.85, 0.3]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[7.5, 0.22, 1]}
          color="#F4F4F5"
        />

        {/* Remplissage frontal haut & doux hors axe pare-brise */}
        <mesh
          position={[0, 4.6, 6.4]}
          rotation={[0.48, Math.PI, 0]}
          scale={[8.2, 2.6, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#FFFFFF"
            transparent
            opacity={0.52 * topMult}
            toneMapped={false}
          />
        </mesh>
      </group>
    </Environment>
  );
}

interface StudioSceneProps {
  vehicle: FleetVehicle;
  paintId: PaintKey;
  headlightsOn?: boolean;
  staticFront?: boolean;
  preserveDrawingBuffer?: boolean;
  active?: boolean;
  onReady?: (vehicleId: string) => void;
}

export function StudioScene({
  vehicle,
  paintId,
  headlightsOn = true,
  staticFront = false,
  preserveDrawingBuffer = false,
  active = true,
  onReady,
}: StudioSceneProps) {
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    setSceneReady(false);
  }, [vehicle.id]);

  const handleInternalReady = useCallback(
    (id: string) => {
      setSceneReady(true);
      onReady?.(id);
    },
    [onReady]
  );

  return (
    <div
      className={`h-full w-full touch-none ${
        staticFront ? "bg-transparent" : "bg-[#050507]"
      }`}
    >
      <Canvas
        dpr={[1, 2]}
        frameloop={staticFront || active || !sceneReady ? "always" : "demand"}
        camera={{ position: FRONT_CAM_POS, fov: 33 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: headlightsOn ? 1.04 : 0.85,
          preserveDrawingBuffer,
        }}
        onCreated={({ camera, gl }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(...FRONT_CAM_TARGET);
        }}
      >
        {!staticFront && (
          <>
            <color attach="background" args={["#050507"]} />
            <fog attach="fog" args={["#050507", 8.8, 16.5]} />
          </>
        )}

        <ambientLight intensity={headlightsOn ? 0.2 : 0.12} />
        <hemisphereLight
          args={["#E4E8EE", "#08090D", headlightsOn ? 0.26 : 0.15]}
        />
        <directionalLight
          position={[3.8, 6.2, 4.4]}
          intensity={headlightsOn ? 0.88 : 0.56}
          color="#FFFFFF"
        />
        <directionalLight
          position={[-3.6, 4.4, -3.5]}
          intensity={headlightsOn ? 0.44 : 0.3}
          color="#D4DCE8"
        />

        <StudioEnvironment headlightsOn={headlightsOn} />

        <group name={`vehicle-root-${vehicle.id}`}>
          <VehicleModel
            vehicle={vehicle}
            paintId={paintId}
            headlightsOn={headlightsOn}
            instantPaint={staticFront || !active}
          />
        </group>

        {/* Ombres figées sous les pneus (frames={1}, 512px = calcul léger unique) */}
        <ContactShadows
          key={vehicle.id}
          frames={1}
          position={[0, 0.003, 0]}
          opacity={0.86}
          scale={9.5}
          blur={1.75}
          far={2.6}
          resolution={512}
          color="#000000"
        />

        {!staticFront && <InfiniteStudioFloor />}

        <FirstFrameNotifier vehicleId={vehicle.id} onReady={handleInternalReady} />
        <StudioCameraRig staticFront={staticFront} active={active} />
      </Canvas>
    </div>
  );
}