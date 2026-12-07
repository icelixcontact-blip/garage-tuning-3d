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

// Caméra showroom centrale de face (niveau bas/calandre, fidèle au rendu configurateur)
export const FRONT_CAM_POS: [number, number, number] = [0, 1.18, 7.65];
export const FRONT_CAM_TARGET: [number, number, number] = [0, 0.48, 0];
export const FRONT_CAM_FOV = 32;

// Caméras 3/4 orientées vers l'intérieur pour les voitures gauche/droite du carrousel
export const SIDE_LEFT_CAM_POS: [number, number, number] = [-2.85, 1.18, 7.65];
export const SIDE_RIGHT_CAM_POS: [number, number, number] = [2.85, 1.18, 7.65];
export const SIDE_CAM_TARGET: [number, number, number] = [0, 0.48, 0];

// Cadrage Studio 3D après transition zoom fluide depuis la vue de face
export const STUDIO_34_POS: [number, number, number] = [3.65, 1.38, 5.05];
export const STUDIO_34_TARGET: [number, number, number] = [0.22, 0.52, -0.08];
export const STUDIO_34_MOBILE_POS: [number, number, number] = [3.55, 1.38, 5.2];
export const STUDIO_34_MOBILE_TARGET: [number, number, number] = [0, 0.52, 0];

export type CameraPreset = "front" | "side-left" | "side-right";

function createFloorAlphaTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.1, half, half, half);
  grad.addColorStop(0.0, "#FFFFFF");
  grad.addColorStop(0.36, "#F0F0F0");
  grad.addColorStop(0.56, "#9A9A9A");
  grad.addColorStop(0.74, "#303030");
  grad.addColorStop(0.86, "#080808");
  grad.addColorStop(0.95, "#000000");
  grad.addColorStop(1.0, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Génère des cartes procédurales sans couture pour un sol béton ciré / bitume satiné sombre.
 */
function createConcreteFloorTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  aCtx.fillStyle = "#181B22";
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(90, 90, 90)";
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "rgb(128, 128, 128)";
  bCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 190; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 24 + rand() * 78;
    const light = rand() > 0.48;
    const alpha = 0.04 + rand() * 0.06;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const gx = x + ox;
        const gy = y + oy;
        if (gx + rad < 0 || gx - rad > size || gy + rad < 0 || gy - rad > size) continue;

        const gA = aCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
        gA.addColorStop(
          0,
          light ? `rgba(52, 56, 66, ${alpha})` : `rgba(10, 12, 16, ${alpha})`
        );
        gA.addColorStop(1, "rgba(24, 27, 34, 0)");
        aCtx.fillStyle = gA;
        aCtx.beginPath();
        aCtx.arc(gx, gy, rad, 0, Math.PI * 2);
        aCtx.fill();

        const rVal = light ? 74 : 114;
        const gR = rCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
        gR.addColorStop(0, `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 1.9})`);
        gR.addColorStop(1, "rgba(90, 90, 90, 0)");
        rCtx.fillStyle = gR;
        rCtx.beginPath();
        rCtx.arc(gx, gy, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  const aImg = aCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.getImageData(0, 0, size, size);
  for (let i = 0; i < aImg.data.length; i += 4) {
    const n = (rand() - 0.5) * 16;
    aImg.data[i] = Math.max(0, Math.min(255, aImg.data[i] + n * 0.55));
    aImg.data[i + 1] = Math.max(0, Math.min(255, aImg.data[i + 1] + n * 0.55));
    aImg.data[i + 2] = Math.max(0, Math.min(255, aImg.data[i + 2] + n * 0.6));

    bImg.data[i] =
      bImg.data[i + 1] =
      bImg.data[i + 2] =
        Math.max(0, Math.min(255, 128 + n * 2.2));

    const rShift = n * 1.15;
    rImg.data[i] =
      rImg.data[i + 1] =
      rImg.data[i + 2] =
        Math.max(46, Math.min(165, rImg.data[i] + rShift));
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5.5, 5.5);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: setupTex(albedoCanvas, true),
    roughnessMap: setupTex(roughCanvas, false),
    bumpMap: setupTex(bumpCanvas, false),
  };
}

function createBeamStreakTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  // Faisceau lumineux continu partant directement sous le phare et s'étirant vers l'avant
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  vGrad.addColorStop(0.08, "rgba(255, 255, 255, 0.88)");
  vGrad.addColorStop(0.32, "rgba(242, 246, 255, 0.56)");
  vGrad.addColorStop(0.68, "rgba(220, 232, 255, 0.2)");
  vGrad.addColorStop(1.0, "rgba(205, 218, 255, 0.0)");

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.24, "rgba(0,0,0,0.55)");
  hGrad.addColorStop(0.5, "rgba(0,0,0,1)");
  hGrad.addColorStop(0.76, "rgba(0,0,0,0.55)");
  hGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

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
  grad.addColorStop(0.36, "rgba(255, 255, 255, 0.5)");
  grad.addColorStop(0.72, "rgba(255, 255, 255, 0.12)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deux vrais faisceaux spotLight projetés devant la voiture + traînées continues au sol.
 */
function HeadlightFloorBeams({ enabled }: { enabled: boolean }) {
  const { scene } = useThree();
  const leftSpotRef = useRef<THREE.SpotLight>(null);
  const rightSpotRef = useRef<THREE.SpotLight>(null);
  const leftTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.62, 0, 3.35);
    return o;
  }, []);
  const rightTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0.62, 0, 3.35);
    return o;
  }, []);
  const streakTex = useMemo(() => createBeamStreakTexture(), []);

  useEffect(() => {
    scene.add(leftTarget);
    scene.add(rightTarget);
    if (leftSpotRef.current) leftSpotRef.current.target = leftTarget;
    if (rightSpotRef.current) rightSpotRef.current.target = rightTarget;
    return () => {
      scene.remove(leftTarget);
      scene.remove(rightTarget);
      streakTex.dispose();
    };
  }, [scene, leftTarget, rightTarget, streakTex]);

  if (!enabled) return null;

  return (
    <group>
      <spotLight
        ref={leftSpotRef}
        position={[-0.6, 0.54, 1.95]}
        angle={0.54}
        penumbra={1.0}
        intensity={12}
        distance={8.5}
        decay={1.45}
        color="#F6F9FF"
      />
      <spotLight
        ref={rightSpotRef}
        position={[0.6, 0.54, 1.95]}
        angle={0.54}
        penumbra={1.0}
        intensity={12}
        distance={8.5}
        decay={1.45}
        color="#F6F9FF"
      />

      {/* Deux faisceaux blancs allongés reflétés sur le béton satiné */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.6, 0.004, 3.25]}
        renderOrder={2}
      >
        <planeGeometry args={[0.78, 3.3]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.6, 0.004, 3.25]}
        renderOrder={2}
      >
        <planeGeometry args={[0.78, 3.3]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

function FirstFrameNotifier({
  vehicleId,
  headlightsOn,
  onMeshesMounted,
  onReady,
}: {
  vehicleId: string;
  headlightsOn: boolean;
  onMeshesMounted: () => void;
  onReady: (id: string) => void;
}) {
  const { scene } = useThree();
  const stateRef = useRef({
    vehicleId,
    mountedSent: false,
    frames: 0,
    notified: false,
  });

  useEffect(() => {
    stateRef.current = {
      vehicleId,
      mountedSent: false,
      frames: 0,
      notified: false,
    };
  }, [vehicleId]);

  useFrame(() => {
    const st = stateRef.current;
    if (st.notified || st.vehicleId !== vehicleId) return;

    const root = scene.getObjectByName(`vehicle-root-${vehicleId}`);
    let hasMesh = false;
    if (root) {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          hasMesh = true;
          const name = obj.name.toLowerCase();

          // Assombrit totalement en noir mat le radiateur / fond de calandre de la Golf 8 R
          if (vehicleId === "golf-8-r" && name.includes("grilleinterior")) {
            obj.material = new THREE.MeshBasicMaterial({
              color: new THREE.Color("#020203"),
            });
          }

          // Éteint franchement les optiques quand headlightsOn=false (voitures latérales)
          if (!headlightsOn && obj.material) {
            const mat = obj.material as THREE.MeshStandardMaterial;
            const matName = (mat.name || "").toLowerCase();
            const isLight =
              name.includes("headlight") ||
              name.includes("glsslight") ||
              name.includes("ext_lights_glow") ||
              name.includes("ext_lights_steeringwheel_grip") ||
              name.includes("ext_lights_chrome_squares") ||
              (name.includes("ext_lights") &&
                (matName === "glow" || matName === "light" || matName === "blue"));
            if (isLight) {
              mat.color.set("#07080A");
              if (mat.emissive) mat.emissiveIntensity = 0;
              mat.envMapIntensity = 0.05;
              mat.roughness = 0.72;
            }
          }
        }
      });
    }
    if (!hasMesh) return;

    if (!st.mountedSent) {
      st.mountedSent = true;
      onMeshesMounted();
      return;
    }

    st.frames += 1;
    if (st.frames >= 4) {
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
  cameraPreset = "front",
  active = true,
}: {
  staticFront?: boolean;
  cameraPreset?: CameraPreset;
  active?: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;
  const autoPivoting = useRef(false);
  const elapsedRef = useRef(0);

  const presetPos =
    cameraPreset === "side-left"
      ? SIDE_LEFT_CAM_POS
      : cameraPreset === "side-right"
      ? SIDE_RIGHT_CAM_POS
      : FRONT_CAM_POS;
  const presetTarget =
    cameraPreset === "front" ? FRONT_CAM_TARGET : SIDE_CAM_TARGET;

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
    camera.position.set(...presetPos);
    camera.lookAt(...presetTarget);
    if (controlsRef.current) {
      controlsRef.current.target.set(...presetTarget);
      controlsRef.current.update();
    }
    elapsedRef.current = 0;
    autoPivoting.current = !staticFront && active;
  }, [camera, staticFront, active, presetPos, presetTarget]);

  useFrame((_, delta) => {
    if (staticFront || !active || !controlsRef.current) return;
    if (autoPivoting.current) {
      elapsedRef.current += delta;
      // Transition zoom/orbite fluide juste après le fondu d'entrée carrousel -> Studio 3D
      if (elapsedRef.current > 0.1) {
        const t = 1 - Math.exp(-3.2 * delta);
        camera.position.lerp(goalPos.current, t);
        controlsRef.current.target.lerp(goalTarget.current, t);
        if (camera.position.distanceTo(goalPos.current) < 0.02) {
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
      minDistance={3.2}
      maxDistance={8.4}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        autoPivoting.current = false;
      }}
    />
  );
}

function ConcreteShowroomFloor({ dimMood = false }: { dimMood?: boolean }) {
  const floorAlphaTex = useMemo(() => createFloorAlphaTexture(), []);
  const concrete = useMemo(() => createConcreteFloorTextures(), []);

  useEffect(() => {
    return () => {
      floorAlphaTex.dispose();
      concrete.map.dispose();
      concrete.roughnessMap.dispose();
      concrete.bumpMap.dispose();
    };
  }, [floorAlphaTex, concrete]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0.6]}
      scale={[1.15, 1.15, 1]}
      renderOrder={0}
    >
      <circleGeometry args={[8.5, 128]} />
      <MeshReflectorMaterial
        blur={[240, 84]}
        resolution={512}
        mixBlur={0.82}
        mixStrength={dimMood ? 1.2 : 2.35}
        mixContrast={1.06}
        roughness={0.4}
        roughnessMap={concrete.roughnessMap}
        map={concrete.map}
        bumpMap={concrete.bumpMap}
        bumpScale={0.008}
        depthScale={0.8}
        minDepthThreshold={0.35}
        maxDepthThreshold={1.35}
        color={dimMood ? "#181B22" : "#2A2E38"}
        metalness={0.14}
        mirror={dimMood ? 0.3 : 0.48}
        envMapIntensity={dimMood ? 0.14 : 0.34}
        alphaMap={floorAlphaTex}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

function StudioEnvironment({
  headlightsOn,
  dimMood,
}: {
  headlightsOn: boolean;
  dimMood: boolean;
}) {
  const softboxTex = useMemo(() => createSoftboxTexture(), []);

  useEffect(() => {
    return () => {
      softboxTex.dispose();
    };
  }, [softboxTex]);

  const mult = dimMood ? 0.48 : headlightsOn ? 1.0 : 0.76;

  return (
    <Environment resolution={256} frames={1}>
      <group>
        {/* Showroom noir très profond pour que seules les courbes accrochent la lumière */}
        <mesh scale={30}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#020204" side={THREE.BackSide} />
        </mesh>

        {/* Néon LED horizontal au plafond (reflété sur le capot, pare-brise et haut de toit) */}
        <Lightformer
          form="rect"
          intensity={6.8 * mult}
          position={[0, 4.5, 3.6]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[7.4, 0.12, 1]}
          color="#FFFFFF"
        />
        <Lightformer
          form="rect"
          intensity={4.2 * mult}
          position={[0, 4.9, -0.6]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6.8, 0.1, 1]}
          color="#F4F7FF"
        />

        {/* Légère diffusion douce au-dessus du néon pour modeler le capot sans griser le noir */}
        <mesh
          position={[0, 5.8, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[6.2, 8.2, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#EEF2F8"
            transparent
            opacity={0.3 * mult}
            toneMapped={false}
          />
        </mesh>

        {/* Fines lignes latérales basses pour sculpter le galbe des ailes et jantes */}
        <Lightformer
          form="rect"
          intensity={1.85 * mult}
          position={[5.2, 1.3, 0.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8.4, 0.2, 1]}
          color="#E8EDF5"
        />
        <Lightformer
          form="rect"
          intensity={1.85 * mult}
          position={[-5.2, 1.3, 0.2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8.4, 0.2, 1]}
          color="#E8EDF5"
        />
      </group>
    </Environment>
  );
}

interface StudioSceneProps {
  vehicle: FleetVehicle;
  paintId: PaintKey;
  headlightsOn?: boolean;
  staticFront?: boolean;
  cameraPreset?: CameraPreset;
  dimMood?: boolean;
  preserveDrawingBuffer?: boolean;
  active?: boolean;
  onReady?: (vehicleId: string) => void;
}

export function StudioScene({
  vehicle,
  paintId,
  headlightsOn = true,
  staticFront = false,
  cameraPreset = "front",
  dimMood = false,
  preserveDrawingBuffer = false,
  active = true,
  onReady,
}: StudioSceneProps) {
  const [sceneReady, setSceneReady] = useState(false);
  const [meshesMounted, setMeshesMounted] = useState(false);

  useEffect(() => {
    setSceneReady(false);
    setMeshesMounted(false);
  }, [vehicle.id]);

  const handleMeshesMounted = useCallback(() => {
    setMeshesMounted(true);
  }, []);

  const handleInternalReady = useCallback(
    (id: string) => {
      setSceneReady(true);
      onReady?.(id);
    },
    [onReady]
  );

  const initialPos =
    cameraPreset === "side-left"
      ? SIDE_LEFT_CAM_POS
      : cameraPreset === "side-right"
      ? SIDE_RIGHT_CAM_POS
      : FRONT_CAM_POS;
  const initialTarget =
    cameraPreset === "front" ? FRONT_CAM_TARGET : SIDE_CAM_TARGET;

  const lightMult = dimMood ? 0.44 : headlightsOn ? 1.0 : 0.74;

  return (
    <div
      className={`h-full w-full touch-none ${
        staticFront ? "bg-transparent" : "bg-[#050507]"
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={staticFront || active || !sceneReady ? "always" : "demand"}
        camera={{ position: initialPos, fov: FRONT_CAM_FOV }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: dimMood ? 0.78 : headlightsOn ? 1.04 : 0.9,
          preserveDrawingBuffer,
        }}
        onCreated={({ camera, gl }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(...initialTarget);
        }}
      >
        {!staticFront && (
          <>
            <color attach="background" args={["#050507"]} />
            <fog attach="fog" args={["#050507", 8.5, 16.5]} />
          </>
        )}

        <ambientLight intensity={0.16 * lightMult} />
        <hemisphereLight
          args={["#DDE5F2", "#050608", 0.24 * lightMult]}
        />

        {/* Éclairage clé zénithal qui projette l'ombre nette sous les 4 pneus */}
        <directionalLight
          castShadow
          position={[0.8, 7.8, 2.6]}
          intensity={0.88 * lightMult}
          color="#FFFFFF"
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={15}
          shadow-camera-left={-3.4}
          shadow-camera-right={3.4}
          shadow-camera-top={3.4}
          shadow-camera-bottom={-3.4}
          shadow-bias={-0.0004}
        />

        {/* Contre-jour froid subtil pour découper les contours en showroom sombre */}
        <directionalLight
          position={[-3.2, 4.0, -4.0]}
          intensity={0.6 * lightMult}
          color="#D0DCF0"
        />

        {/* Pool de lumière showroom au-dessus du véhicule pour révéler le béton ciré */}
        <spotLight
          position={[0, 6.2, 1.5]}
          angle={0.86}
          penumbra={0.95}
          intensity={dimMood ? 7.5 : headlightsOn ? 20 : 13}
          distance={13}
          decay={1.4}
          color="#EAEEF6"
        />

        {/* Lumière rasante latérale (activée au Studio 3D et subtile sur les côtés) */}
        <spotLight
          position={[cameraPreset === "side-left" ? -5.4 : 5.4, 0.45, 0.2]}
          angle={0.85}
          penumbra={0.9}
          intensity={dimMood ? 7.5 : headlightsOn ? 12 : 9}
          distance={10}
          decay={1.5}
          color="#EDF2FA"
        />

        <StudioEnvironment headlightsOn={headlightsOn} dimMood={dimMood} />

        <group name={`vehicle-root-${vehicle.id}`}>
          <VehicleModel
            vehicle={vehicle}
            paintId={paintId}
            headlightsOn={headlightsOn}
            instantPaint={staticFront || !active}
          />
        </group>

        <HeadlightFloorBeams enabled={headlightsOn && !dimMood} />

        <ConcreteShowroomFloor dimMood={dimMood} />

        {/* Ombre portée réelle sous la voiture */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.002, 0]}
          receiveShadow
          renderOrder={3}
        >
          <planeGeometry args={[10, 10]} />
          <shadowMaterial transparent opacity={0.86} color="#000000" />
        </mesh>

        {/* Ombre de contact serrée sous les 4 pneus */}
        {meshesMounted && (
          <>
            <ContactShadows
              key={`tire-${vehicle.id}`}
              frames={2}
              position={[0, 0.005, 0]}
              opacity={0.96}
              scale={6.0}
              blur={0.72}
              far={0.7}
              resolution={1024}
              color="#000000"
              renderOrder={3}
            />
            <ContactShadows
              key={`body-${vehicle.id}`}
              frames={2}
              position={[0, 0.003, 0]}
              opacity={0.78}
              scale={7.6}
              blur={1.9}
              far={1.5}
              resolution={512}
              color="#000000"
              renderOrder={3}
            />
          </>
        )}

        <FirstFrameNotifier
          vehicleId={vehicle.id}
          headlightsOn={headlightsOn}
          onMeshesMounted={handleMeshesMounted}
          onReady={handleInternalReady}
        />
        <StudioCameraRig
          staticFront={staticFront}
          cameraPreset={cameraPreset}
          active={active}
        />
      </Canvas>
    </div>
  );
}