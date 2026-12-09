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
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { FleetVehicle, PaintKey } from "@/lib/fleet";
import { VehicleModel } from "./VehicleModel";

// Caméra showroom à hauteur d'œil naturel, droite de face
export const FRONT_CAM_POS: [number, number, number] = [0, 1.45, 5.8];
export const FRONT_CAM_TARGET: [number, number, number] = [0, 0.55, 0];
export const FRONT_CAM_FOV = 30;

// Cadrage Studio 3D après transition zoom/orbite fluide depuis la vue de face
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
  const grad = ctx.createRadialGradient(half, half, size * 0.14, half, half, half);
  grad.addColorStop(0.0, "#FFFFFF");
  grad.addColorStop(0.42, "#F2F2F2");
  grad.addColorStop(0.64, "#A0A0A0");
  grad.addColorStop(0.8, "#383838");
  grad.addColorStop(0.92, "#0A0A0A");
  grad.addColorStop(1.0, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Texture procédurale haute résolution (1024x1024) de béton ciré / asphalte sombre
 * avec grain minéral, normalMap Sobel et roughnessMap.
 */
let cachedConcreteTextures: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;

function createConcreteFloorTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  if (cachedConcreteTextures) return cachedConcreteTextures;
  const size = 512;
  const heightField = new Float32Array(size * size);

  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext("2d")!;

  // Base béton ciré sombre #181a1f
  aCtx.fillStyle = "#181a1f";
  aCtx.fillRect(0, 0, size, size);

  // Rugosité moyenne ~0.45 (115/255)
  rCtx.fillStyle = "rgb(115, 115, 115)";
  rCtx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Variations larges de talochage béton ciré (sans couture)
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 36 + rand() * 120;
    const light = rand() > 0.48;
    const alpha = 0.035 + rand() * 0.055;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const gx = x + ox;
        const gy = y + oy;
        if (gx + rad < 0 || gx - rad > size || gy + rad < 0 || gy - rad > size) continue;

        const gA = aCtx.createRadialGradient(gx, gy, 4, gx, gy, rad);
        gA.addColorStop(
          0,
          light ? `rgba(48, 52, 62, ${alpha})` : `rgba(10, 11, 15, ${alpha})`
        );
        gA.addColorStop(1, "rgba(24, 26, 31, 0)");
        aCtx.fillStyle = gA;
        aCtx.beginPath();
        aCtx.arc(gx, gy, rad, 0, Math.PI * 2);
        aCtx.fill();

        const rVal = light ? 96 : 136;
        const gR = rCtx.createRadialGradient(gx, gy, 4, gx, gy, rad);
        gR.addColorStop(0, `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 2.0})`);
        gR.addColorStop(1, "rgba(115, 115, 115, 0)");
        rCtx.fillStyle = gR;
        rCtx.beginPath();
        rCtx.arc(gx, gy, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  // Micro-grain doux béton ciré + lissage multi-passe pour éviter tout scintillement ponctuel
  const aImg = aCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.getImageData(0, 0, size, size);
  const rawField = new Float32Array(size * size);
  for (let idx = 0, p = 0; idx < aImg.data.length; idx += 4, p++) {
    const g1 = rand() - 0.5;
    const grain = g1 * 12;

    aImg.data[idx] = Math.max(0, Math.min(255, aImg.data[idx] + grain * 0.55));
    aImg.data[idx + 1] = Math.max(0, Math.min(255, aImg.data[idx + 1] + grain * 0.55));
    aImg.data[idx + 2] = Math.max(0, Math.min(255, aImg.data[idx + 2] + grain * 0.6));

    const rShift = grain * 0.9;
    rImg.data[idx] =
      rImg.data[idx + 1] =
      rImg.data[idx + 2] =
        Math.max(78, Math.min(168, rImg.data[idx] + rShift));

    rawField[p] = (aImg.data[idx] / 255) * 0.8 + (g1 + 0.5) * 0.2;
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Lissage 3x3 du champ de hauteur pour des micro-ondulations de béton ciré réalistes
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const wx = (x + dx + size) % size;
          const wy = (y + dy + size) % size;
          sum += rawField[wy * size + wx];
        }
      }
      heightField[y * size + x] = sum / 9;
    }
  }

  // Calcul normalMap Sobel sans couture
  const nImg = nCtx.createImageData(size, size);
  const strength = 0.85;
  const sampleH = (x: number, y: number) => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return heightField[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;

      const i = (y * size + x) * 4;
      nImg.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      nImg.data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      nImg.data[i + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nImg.data[i + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const setupTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedConcreteTextures = {
    map: setupTex(albedoCanvas, true),
    roughnessMap: setupTex(roughCanvas, false),
    normalMap: setupTex(normalCanvas, false),
  };
  return cachedConcreteTextures;
}

function createBeamStreakTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  vGrad.addColorStop(0.14, "rgba(255, 255, 255, 0.55)");
  vGrad.addColorStop(0.48, "rgba(235, 242, 255, 0.25)");
  vGrad.addColorStop(0.84, "rgba(215, 226, 255, 0.06)");
  vGrad.addColorStop(1.0, "rgba(205, 218, 255, 0.0)");

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.3, "rgba(0,0,0,0.55)");
  hGrad.addColorStop(0.5, "rgba(0,0,0,1)");
  hGrad.addColorStop(0.7, "rgba(0,0,0,0.55)");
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
  grad.addColorStop(0.36, "rgba(255, 255, 255, 0.45)");
  grad.addColorStop(0.72, "rgba(255, 255, 255, 0.1)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Faisceaux de phares réalistes et diffus au sol (sans ronds blancs brûlés).
 */
function HeadlightFloorBeams({ enabled }: { enabled: boolean }) {
  const { scene } = useThree();
  const leftSpotRef = useRef<THREE.SpotLight>(null);
  const rightSpotRef = useRef<THREE.SpotLight>(null);
  const leftTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.62, 0, 3.6);
    return o;
  }, []);
  const rightTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0.62, 0, 3.6);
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
        position={[-0.6, 0.52, 2.0]}
        angle={0.58}
        penumbra={0.68}
        intensity={4.2}
        distance={6.8}
        decay={1.6}
        color="#F2F6FF"
      />
      <spotLight
        ref={rightSpotRef}
        position={[0.6, 0.52, 2.0]}
        angle={0.58}
        penumbra={0.68}
        intensity={4.2}
        distance={6.8}
        decay={1.6}
        color="#F2F6FF"
      />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.6, 0.004, 3.05]}
        renderOrder={2}
      >
        <planeGeometry args={[0.85, 2.7]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.38}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.6, 0.004, 3.05]}
        renderOrder={2}
      >
        <planeGeometry args={[0.85, 2.7]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.38}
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
  floorOnly,
  onMeshesMounted,
  onReady,
}: {
  vehicleId: string;
  headlightsOn: boolean;
  floorOnly: boolean;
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
    let hasMesh = floorOnly;
    if (root) {
      root.traverse((obj) => {
        // Tempère les 2 pointLights internes de VehicleModel pour éviter les ronds blancs brûlés au sol
        if (obj instanceof THREE.PointLight) {
          obj.intensity = 0;
        }
        if (obj instanceof THREE.Mesh) {
          hasMesh = true;
          const name = obj.name.toLowerCase();

          // Tempère les 2 halos floorBeamTex internes de VehicleModel
          if (
            obj.renderOrder === 2 &&
            obj.material instanceof THREE.MeshBasicMaterial &&
            obj.material.blending === THREE.AdditiveBlending
          ) {
            obj.material.opacity = 0.16;
          }

          // Assombrit en noir mat l'intérieur du pare-chocs/radiateur de la Golf 8 R
          if (vehicleId === "golf-8-r" && name.includes("grilleinterior")) {
            obj.material = new THREE.MeshBasicMaterial({
              color: new THREE.Color("#020203"),
            });
          }

          // Garde le verre clair des phares transparent et l'émissif éteint quand headlightsOn=false
          if (!headlightsOn && obj.material) {
            const mat = obj.material as THREE.MeshStandardMaterial;
            const matName = (mat.name || "").toLowerCase();
            const isGolfDrl =
              name.includes("ext_lights_glow") ||
              name.includes("ext_lights_steeringwheel_grip") ||
              name.includes("ext_lights_chrome_squares") ||
              name.includes("chrome_reflector") ||
              (name.includes("ext_lights") &&
                (matName === "glow" || matName === "light" || matName === "blue"));
            const isM4Drl =
              (name.startsWith("headlight") || name.startsWith("glsslight")) &&
              (matName === "material_701" ||
                matName === "material_716" ||
                matName === "material_708");
            if (isGolfDrl || isM4Drl) {
              mat.color.set("#181A20");
              if (mat.emissive) mat.emissiveIntensity = 0;
              mat.envMapIntensity = 0.25;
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
  active = true,
}: {
  staticFront?: boolean;
  active?: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;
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
    camera.position.set(...FRONT_CAM_POS);
    camera.lookAt(...FRONT_CAM_TARGET);
    if (controlsRef.current) {
      controlsRef.current.target.set(...FRONT_CAM_TARGET);
      controlsRef.current.update();
    }
    elapsedRef.current = 0;
    autoPivoting.current = !staticFront && active;
  }, [camera, staticFront, active]);

  useFrame((_, delta) => {
    if (staticFront || !active || !controlsRef.current) return;
    if (autoPivoting.current) {
      elapsedRef.current += delta;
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
  const normalScale = useMemo(() => new THREE.Vector2(0.18, 0.18), []);

  useEffect(() => {
    return () => {
      floorAlphaTex.dispose();
    };
  }, [floorAlphaTex]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0.5]}
      scale={[1.25, 1.15, 1]}
      renderOrder={0}
    >
      <circleGeometry args={[10.5, 128]} />
      <MeshReflectorMaterial
        blur={[220, 72]}
        resolution={512}
        mixBlur={0.85}
        mixStrength={dimMood ? 0.8 : 1.45}
        mixContrast={1.04}
        roughness={0.45}
        roughnessMap={concrete.roughnessMap}
        map={concrete.map}
        normalMap={concrete.normalMap}
        normalScale={normalScale}
        depthScale={0.7}
        minDepthThreshold={0.35}
        maxDepthThreshold={1.35}
        color={dimMood ? "#A0A8B8" : "#FFFFFF"}
        metalness={0.1}
        mirror={dimMood ? 0.24 : 0.4}
        envMapIntensity={dimMood ? 0.18 : 0.32}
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

  const mult = dimMood ? 0.38 : headlightsOn ? 1.0 : 0.78;

  return (
    <Environment resolution={128} frames={1}>
      <group>
        <mesh scale={30}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#030305" side={THREE.BackSide} />
        </mesh>

        {/* Néon LED horizontal au plafond (lignes nettes sur capot, pare-brise et toit) */}
        <Lightformer
          form="rect"
          intensity={1.0 * mult}
          position={[0, 4.6, 3.8]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8.2, 0.1, 1]}
          color="#FFFFFF"
        />
        <Lightformer
          form="rect"
          intensity={1.15 * mult}
          position={[0, 5.0, -0.5]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[7.2, 0.08, 1]}
          color="#F4F7FF"
        />

        {/* Diffuseur zénithal subtil */}
        <mesh
          position={[0, 5.8, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[7.0, 9.0, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={softboxTex}
            color="#EEF2F8"
            transparent
            opacity={0.2 * mult}
            toneMapped={false}
          />
        </mesh>

        {/* Rim lights latéraux doux pour sculpter calandre, optiques et ailes dans la pénombre */}
        <Lightformer
          form="rect"
          intensity={1.0 * mult}
          position={[5.2, 1.5, 1.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8.4, 0.24, 1]}
          color="#E8EDF5"
        />
        <Lightformer
          form="rect"
          intensity={1.0 * mult}
          position={[-5.2, 1.5, 1.2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8.4, 0.24, 1]}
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
  floorOnly?: boolean;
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
  floorOnly = false,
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

  // Perspective droite de face : toutes les voitures ont rotation Y = 0,
  // les voitures latérales sont décalées à x = ±3.1, z = -0.6 vues depuis [0, 1.45, 5.8]
  const vehicleWorldPos: [number, number, number] =
    cameraPreset === "side-left"
      ? [-3.1, 0, -0.6]
      : cameraPreset === "side-right"
      ? [3.1, 0, -0.6]
      : [0, 0, 0];

  const lightMult = dimMood ? 0.38 : headlightsOn ? 1.0 : 0.8;

  return (
    <div
      className={`h-full w-full touch-none ${
        staticFront ? "bg-transparent" : "bg-[#050507]"
      }`}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={staticFront || active || !sceneReady ? "always" : "demand"}
        camera={{ position: FRONT_CAM_POS, fov: FRONT_CAM_FOV }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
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
            <fog attach="fog" args={["#050507", 9.0, 18.0]} />
          </>
        )}

        <ambientLight intensity={0.2 * lightMult} />
        <hemisphereLight
          args={["#DDE5F2", "#090B0F", 0.28 * lightMult]}
        />

        {/* Éclairage clé zénithal modéré pour projeter l'ombre nette sans saturer le vernis */}
        <directionalLight
          castShadow
          position={[0.5, 8.2, 2.4]}
          intensity={0.44 * lightMult}
          color="#FFFFFF"
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={16}
          shadow-camera-left={-5.5}
          shadow-camera-right={5.5}
          shadow-camera-top={4.0}
          shadow-camera-bottom={-4.0}
          shadow-bias={-0.0004}
        />

        {/* Deux rim lights latéraux-arrière pour sculpter contours, ailes et calandre sans éblouir le capot */}
        <directionalLight
          position={[-5.6, 2.4, -1.8]}
          intensity={dimMood ? 0.42 : 0.48 * lightMult}
          color="#DCE6F5"
        />
        <directionalLight
          position={[5.6, 2.4, -1.8]}
          intensity={dimMood ? 0.42 : 0.48 * lightMult}
          color="#DCE6F5"
        />

        {/* SpotLight large et doux au-dessus de la scène révélant le béton ciré sur toute la largeur */}
        <spotLight
          position={[0, 7.8, 0.5]}
          angle={1.24}
          penumbra={0.72}
          intensity={dimMood ? 18 : 42}
          distance={22}
          decay={0.5}
          color="#EAEFF8"
        />

        <StudioEnvironment headlightsOn={headlightsOn} dimMood={dimMood} />

        {!floorOnly && (
          <group
            name={`vehicle-root-${vehicle.id}`}
            position={vehicleWorldPos}
            rotation={[0, 0, 0]}
          >
            <VehicleModel
              key={vehicle.id}
              vehicle={vehicle}
              paintId={paintId}
              headlightsOn={headlightsOn}
              instantPaint={staticFront || !active}
            />
          </group>
        )}

        {!floorOnly && (
          <HeadlightFloorBeams
            enabled={headlightsOn && !dimMood && cameraPreset === "front"}
          />
        )}

        {(!staticFront || floorOnly) && <ConcreteShowroomFloor dimMood={dimMood} />}

        {/* Ombre portée réelle sous la voiture */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[vehicleWorldPos[0], 0.002, vehicleWorldPos[2]]}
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
              key={`tire-${vehicle.id}-${cameraPreset}`}
              frames={2}
              position={[vehicleWorldPos[0], 0.005, vehicleWorldPos[2]]}
              opacity={0.96}
              scale={6.0}
              blur={0.72}
              far={0.7}
              resolution={1024}
              color="#000000"
              renderOrder={3}
            />
            <ContactShadows
              key={`body-${vehicle.id}-${cameraPreset}`}
              frames={2}
              position={[vehicleWorldPos[0], 0.003, vehicleWorldPos[2]]}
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
          floorOnly={floorOnly}
          onMeshesMounted={handleMeshesMounted}
          onReady={handleInternalReady}
        />
        <StudioCameraRig staticFront={staticFront} active={active} />

        <EffectComposer multisampling={4}>
          <Bloom
            intensity={0.4}
            luminanceThreshold={1.1}
            mipmapBlur
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}