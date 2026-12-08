"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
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
import { VehicleModel, preloadVehicleModel } from "./VehicleModel";

// Caméra showroom reculée pour respecter l'échelle de la référence :
// grand espace noir vide en haut + grand sol béton visible au premier plan
export const SHOWROOM_CAM_POS: [number, number, number] = [0, 1.15, 8.2];
export const SHOWROOM_CAM_TARGET: [number, number, number] = [0, 0.55, 0];
export const SHOWROOM_CAM_FOV = 30;

// Cadrage configurateur 3/4 centré sur la voiture centrale (z = 0.4)
export const STUDIO_34_POS: [number, number, number] = [3.55, 1.32, 5.15];
export const STUDIO_34_TARGET: [number, number, number] = [0.18, 0.52, 0.32];
export const STUDIO_34_MOBILE_POS: [number, number, number] = [3.45, 1.35, 5.4];
export const STUDIO_34_MOBILE_TARGET: [number, number, number] = [0, 0.52, 0.4];

// Positions showroom des 3 véhicules alignés de face (rotation Y = 0)
const CENTER_CAR_X = 0;
const CENTER_CAR_Z = 0.4;
const SIDE_CAR_X = 3.4;
const SIDE_CAR_Z = -0.8;

const COLOR_DRL_ON = new THREE.Color("#e8f4ff");
const COLOR_DRL_OFF = new THREE.Color("#141518");

function getCircularOffset(idx: number, baseIdx: number, count: number): number {
  if (count <= 1) return 0;
  const raw = (idx - baseIdx + count) % count;
  return raw > Math.floor(count / 2) ? raw - count : raw;
}

/**
 * Texture procédurale légère (512x512) de béton ciré sombre
 * pour donner un vrai grain satiné aux reflets des phares.
 */
function createConcreteFloorTextures(): {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 512;
  const heightField = new Float32Array(size * size);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext("2d")!;

  rCtx.fillStyle = "rgb(155, 155, 155)";
  rCtx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 20 + rand() * 68;
    const light = rand() > 0.5;
    const alpha = 0.04 + rand() * 0.06;
    const rVal = light ? 128 : 185;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const gx = x + ox;
        const gy = y + oy;
        if (gx + rad < 0 || gx - rad > size || gy + rad < 0 || gy - rad > size) {
          continue;
        }
        const gR = rCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
        gR.addColorStop(0, `rgba(${rVal}, ${rVal}, ${rVal}, ${alpha * 1.8})`);
        gR.addColorStop(1, "rgba(155, 155, 155, 0)");
        rCtx.fillStyle = gR;
        rCtx.beginPath();
        rCtx.arc(gx, gy, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  const rImg = rCtx.getImageData(0, 0, size, size);
  const rawField = new Float32Array(size * size);
  for (let idx = 0, p = 0; idx < rImg.data.length; idx += 4, p++) {
    const g = (rand() - 0.5) * 14;
    const v = Math.max(105, Math.min(205, rImg.data[idx] + g));
    rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = v;
    rawField[p] = v / 255;
  }
  rCtx.putImageData(rImg, 0, 0);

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

  const nImg = nCtx.createImageData(size, size);
  const strength = 0.75;
  const sampleH = (x: number, y: number) =>
    heightField[((y + size) % size) * size + ((x + size) % size)];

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

  const setupTex = (canvas: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    roughnessMap: setupTex(roughCanvas),
    normalMap: setupTex(normalCanvas),
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.1, half, half, half);
  grad.addColorStop(0.0, "rgba(0, 0, 0, 0.92)");
  grad.addColorStop(0.45, "rgba(0, 0, 0, 0.72)");
  grad.addColorStop(0.75, "rgba(0, 0, 0, 0.25)");
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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
  vGrad.addColorStop(0.12, "rgba(255, 255, 255, 0.42)");
  vGrad.addColorStop(0.45, "rgba(230, 238, 255, 0.2)");
  vGrad.addColorStop(0.82, "rgba(210, 224, 255, 0.05)");
  vGrad.addColorStop(1.0, "rgba(205, 218, 255, 0.0)");

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.32, "rgba(0,0,0,0.55)");
  hGrad.addColorStop(0.5, "rgba(0,0,0,1)");
  hGrad.addColorStop(0.68, "rgba(0,0,0,0.55)");
  hGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function isHeadlightDrlMesh(mesh: THREE.Mesh): boolean {
  const meshName = mesh.name.toLowerCase();
  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  if (!mat) return false;
  const matName = (mat.name || "").toLowerCase();

  // Golf 8 R : optiques avant + DRL + fine barre LED de la calandre
  const isGolfFrontLight =
    meshName.includes("ext_lights_glow") ||
    meshName.includes("ext_lights_steeringwheel_grip") ||
    meshName.includes("ext_lights_chrome_squares") ||
    meshName.includes("grill_r_blue_accent_line") ||
    (meshName.includes("ext_lights") &&
      (matName === "glow" ||
        matName === "light" ||
        matName === "blue" ||
        matName === "chrome_reflector_squ"));

  // BMW M4 : DRL laser (Material_161) + optiques avant (701, 708, 696, 716)
  const isM4FrontLight =
    (meshName.startsWith("headlight") || meshName.startsWith("glsslight")) &&
    (matName === "material_161" ||
      matName === "material_701" ||
      matName === "material_716" ||
      matName === "material_708" ||
      matName === "material_696");

  return isGolfFrontLight || isM4FrontLight;
}

function isCarPaintMesh(mesh: THREE.Mesh): boolean {
  const meshName = mesh.name.toLowerCase();
  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  const matName = (mat?.name || "").toLowerCase();
  return (
    matName === "carpaint" ||
    matName === "material_692" ||
    meshName.includes("_carpaint_") ||
    meshName.includes("#692_")
  );
}

/**
 * Sol béton ciré sombre satiné avec MeshReflectorMaterial léger
 * pour refléter les traînées lumineuses des phares.
 */
function ConcreteShowroomFloor() {
  const concrete = useMemo(() => createConcreteFloorTextures(), []);
  const normalScale = useMemo(() => new THREE.Vector2(0.14, 0.14), []);

  useEffect(() => {
    return () => {
      concrete.roughnessMap.dispose();
      concrete.normalMap.dispose();
    };
  }, [concrete]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
      renderOrder={0}
    >
      <planeGeometry args={[42, 42]} />
      <MeshReflectorMaterial
        resolution={512}
        blur={[300, 100]}
        mixBlur={1}
        mixStrength={1.8}
        roughness={0.65}
        metalness={0.2}
        color="#121418"
        roughnessMap={concrete.roughnessMap}
        normalMap={concrete.normalMap}
        normalScale={normalScale}
        mirror={0.35}
        depthScale={0.4}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.4}
      />
    </mesh>
  );
}

/**
 * Environnement sombre avec une seule grande barre lumineuse blanche au-dessus
 * pour créer les reflets nets sur le pare-brise et le capot.
 */
function ShowroomEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <group>
        <mesh scale={30}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial color="#020203" side={THREE.BackSide} />
        </mesh>

        {/* Grande barre néon blanche au plafond */}
        <Lightformer
          form="rect"
          intensity={3.0}
          position={[0, 4.8, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[13, 0.24, 1]}
          color="#FFFFFF"
        />

        {/* Lignes rasantes latérales subtiles pour sculpter les courbes dans la pénombre */}
        <Lightformer
          form="rect"
          intensity={0.95}
          position={[-6.8, 2.2, 0.4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8.5, 0.22, 1]}
          color="#DCE8FF"
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          position={[6.8, 2.2, 0.4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8.5, 0.22, 1]}
          color="#DCE8FF"
        />
      </group>
    </Environment>
  );
}

/**
 * SpotLight doux centré uniquement sur la voiture du milieu
 * (les voitures latérales restent dans la pénombre).
 */
function CenterCarSpotLight({ view }: { view: "carousel" | "studio" }) {
  const { scene } = useThree();
  const spotRef = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(CENTER_CAR_X, 0.5, CENTER_CAR_Z);
    return o;
  }, []);

  useEffect(() => {
    scene.add(target);
    if (spotRef.current) {
      spotRef.current.target = target;
    }
    return () => {
      scene.remove(target);
    };
  }, [scene, target]);

  useFrame((_, delta) => {
    if (!spotRef.current) return;
    const t = 1 - Math.exp(-5 * delta);
    const desiredIntensity = view === "studio" ? 36 : 26;
    const desiredAngle = view === "studio" ? 0.62 : 0.44;
    spotRef.current.intensity = THREE.MathUtils.lerp(
      spotRef.current.intensity,
      desiredIntensity,
      t
    );
    spotRef.current.angle = THREE.MathUtils.lerp(
      spotRef.current.angle,
      desiredAngle,
      t
    );
  });

  return (
    <spotLight
      ref={spotRef}
      castShadow
      position={[0, 6.2, 1.2]}
      angle={0.44}
      penumbra={0.88}
      intensity={26}
      distance={14}
      decay={1.4}
      color="#F5F8FF"
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-bias={-0.0004}
    />
  );
}

/**
 * Lumières rasantes (rim lights) au-dessus des voitures gauche et droite
 * + léger éclairage latéral du sol béton pour révéler les courbes et la profondeur.
 */
function SideCarsRimAndFloorLights({ view }: { view: "carousel" | "studio" }) {
  const { scene } = useThree();
  const leftRimRef = useRef<THREE.SpotLight>(null);
  const rightRimRef = useRef<THREE.SpotLight>(null);
  const leftFloorRef = useRef<THREE.SpotLight>(null);
  const rightFloorRef = useRef<THREE.SpotLight>(null);

  const targets = useMemo(() => {
    const leftCar = new THREE.Object3D();
    leftCar.position.set(-SIDE_CAR_X, 0.65, SIDE_CAR_Z);
    const rightCar = new THREE.Object3D();
    rightCar.position.set(SIDE_CAR_X, 0.65, SIDE_CAR_Z);
    const leftFloor = new THREE.Object3D();
    leftFloor.position.set(-SIDE_CAR_X - 0.3, 0, 1.4);
    const rightFloor = new THREE.Object3D();
    rightFloor.position.set(SIDE_CAR_X + 0.3, 0, 1.4);
    return { leftCar, rightCar, leftFloor, rightFloor };
  }, []);

  useEffect(() => {
    scene.add(targets.leftCar, targets.rightCar, targets.leftFloor, targets.rightFloor);
    if (leftRimRef.current) leftRimRef.current.target = targets.leftCar;
    if (rightRimRef.current) rightRimRef.current.target = targets.rightCar;
    if (leftFloorRef.current) leftFloorRef.current.target = targets.leftFloor;
    if (rightFloorRef.current) rightFloorRef.current.target = targets.rightFloor;
    return () => {
      scene.remove(targets.leftCar, targets.rightCar, targets.leftFloor, targets.rightFloor);
    };
  }, [scene, targets]);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-5 * delta);
    const mult = view === "carousel" ? 1 : 0.25;
    if (leftRimRef.current) {
      leftRimRef.current.intensity = THREE.MathUtils.lerp(leftRimRef.current.intensity, 12 * mult, t);
    }
    if (rightRimRef.current) {
      rightRimRef.current.intensity = THREE.MathUtils.lerp(rightRimRef.current.intensity, 12 * mult, t);
    }
    if (leftFloorRef.current) {
      leftFloorRef.current.intensity = THREE.MathUtils.lerp(leftFloorRef.current.intensity, 5.5 * mult, t);
    }
    if (rightFloorRef.current) {
      rightFloorRef.current.intensity = THREE.MathUtils.lerp(rightFloorRef.current.intensity, 5.5 * mult, t);
    }
  });

  return (
    <group>
      {/* Rim lights rasants au-dessus des voitures gauche et droite */}
      <spotLight
        ref={leftRimRef}
        position={[-SIDE_CAR_X - 0.5, 4.1, SIDE_CAR_Z - 1.5]}
        angle={0.58}
        penumbra={0.95}
        intensity={12}
        distance={11}
        decay={1.5}
        color="#DCE8FF"
      />
      <spotLight
        ref={rightRimRef}
        position={[SIDE_CAR_X + 0.5, 4.1, SIDE_CAR_Z - 1.5]}
        angle={0.58}
        penumbra={0.95}
        intensity={12}
        distance={11}
        decay={1.5}
        color="#DCE8FF"
      />

      {/* Léger éclairage diffus sur le sol béton latéral pour casser le noir plat */}
      <spotLight
        ref={leftFloorRef}
        position={[-4.5, 3.6, 2.2]}
        angle={0.9}
        penumbra={1}
        intensity={5.5}
        distance={12}
        decay={1.6}
        color="#B8C8E0"
      />
      <spotLight
        ref={rightFloorRef}
        position={[4.5, 3.6, 2.2]}
        angle={0.9}
        penumbra={1}
        intensity={5.5}
        distance={12}
        decay={1.6}
        color="#B8C8E0"
      />
    </group>
  );
}

/**
 * Deux petits SpotLights discrets pointés vers le sol devant la voiture centrale
 * pour créer les deux traînées lumineuses visibles sur la référence.
 */
function CenterHeadlightFloorSpots({ enabled }: { enabled: boolean }) {
  const { scene } = useThree();
  const leftSpotRef = useRef<THREE.SpotLight>(null);
  const rightSpotRef = useRef<THREE.SpotLight>(null);
  const leftMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const rightMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const powerRef = useRef(enabled ? 1 : 0);

  const leftTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.62, 0, CENTER_CAR_Z + 3.6);
    return o;
  }, []);
  const rightTarget = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0.62, 0, CENTER_CAR_Z + 3.6);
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

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-6.5 * delta);
    powerRef.current = THREE.MathUtils.lerp(powerRef.current, enabled ? 1 : 0, t);
    const p = powerRef.current;

    if (leftSpotRef.current) leftSpotRef.current.intensity = 5.5 * p;
    if (rightSpotRef.current) rightSpotRef.current.intensity = 5.5 * p;
    if (leftMatRef.current) leftMatRef.current.opacity = 0.24 * p;
    if (rightMatRef.current) rightMatRef.current.opacity = 0.24 * p;
  });

  return (
    <group>
      <spotLight
        ref={leftSpotRef}
        position={[-0.6, 0.5, CENTER_CAR_Z + 1.85]}
        angle={0.48}
        penumbra={0.78}
        intensity={5.5}
        distance={6.5}
        decay={1.7}
        color="#F0F5FF"
      />
      <spotLight
        ref={rightSpotRef}
        position={[0.6, 0.5, CENTER_CAR_Z + 1.85]}
        angle={0.48}
        penumbra={0.78}
        intensity={5.5}
        distance={6.5}
        decay={1.7}
        color="#F0F5FF"
      />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.62, 0.004, CENTER_CAR_Z + 3.05]}
        renderOrder={2}
      >
        <planeGeometry args={[0.72, 2.75]} />
        <meshBasicMaterial
          ref={leftMatRef}
          map={streakTex}
          transparent
          opacity={0.24}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.62, 0.004, CENTER_CAR_Z + 3.05]}
        renderOrder={2}
      >
        <planeGeometry args={[0.72, 2.75]} />
        <meshBasicMaterial
          ref={rightMatRef}
          map={streakTex}
          transparent
          opacity={0.24}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

interface ShowroomVehicleSlotProps {
  vehicle: FleetVehicle;
  slotIndex: number;
  offset: number;
  view: "carousel" | "studio";
  paintId: PaintKey;
  shadowTex: THREE.CanvasTexture;
  onSelectOffset: (offset: number) => void;
  onAnyReady: () => void;
}

/**
 * Un véhicule toujours monté dans la scène :
 * anime sa position (x, z) et l'allumage/extinction de ses phares en douceur dans useFrame.
 */
function ShowroomVehicleSlot({
  vehicle,
  slotIndex,
  offset,
  view,
  paintId,
  shadowTex,
  onSelectOffset,
  onAnyReady,
}: ShowroomVehicleSlotProps) {
  const groupRef = useRef<THREE.Group>(null);
  const drlEntriesRef = useRef<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[]>([]);
  const sentinelRef = useRef<{ mesh: THREE.Mesh; mat: THREE.Material } | null>(null);
  const readyNotifiedRef = useRef(false);
  const prevOffsetRef = useRef(offset);
  const headlightPowerRef = useRef(offset === 0 ? 1 : 0);

  const isCenter = offset === 0;
  const isSide = Math.abs(offset) === 1;

  const getTargetPos = (off: number, currentView: "carousel" | "studio"): [number, number] => {
    if (off === 0) return [CENTER_CAR_X, CENTER_CAR_Z];
    if (currentView === "studio") {
      // Glisse doucement hors champ dans le brouillard noir pendant le configurateur 360°
      return [Math.sign(off) * 9.5, -5.0];
    }
    if (Math.abs(off) === 1) {
      return [Math.sign(off) * SIDE_CAR_X, SIDE_CAR_Z];
    }
    return [Math.sign(off) * (SIDE_CAR_X * 2.15), -2.2];
  };

  const initialPos = useMemo(() => getTargetPos(offset, view), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const prev = prevOffsetRef.current;
    prevOffsetRef.current = offset;
    // Si le slot vient de boucler d'un bout à l'autre (modulo), on le téléporte hors champ
    // pour qu'il n'effectue jamais un trajet en traversant la voiture centrale.
    if (groupRef.current && Math.abs(offset - prev) > 1) {
      const [tx, tz] = getTargetPos(offset, view);
      const entryX =
        Math.abs(offset) === 1 ? Math.sign(offset) * (SIDE_CAR_X * 2.0) : tx;
      groupRef.current.position.set(entryX, 0, Math.min(tz, -1.8));
    }
  }, [offset, view]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // 1. Synchronisation des matériaux (re-scan automatique si VehicleModel vient de remplacer les matériaux)
    const sentinel = sentinelRef.current;
    const needsScan = !sentinel || sentinel.mesh.material !== sentinel.mat;

    if (needsScan) {
      const foundDrl: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
      let nextSentinel: { mesh: THREE.Mesh; mat: THREE.Material } | null = null;
      let meshCount = 0;

      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.name !== "slot-contact-shadow") {
          meshCount++;
          const m = obj.material as THREE.MeshStandardMaterial | undefined;
          if (!m) return;

          if (!nextSentinel && isCarPaintMesh(obj)) {
            nextSentinel = { mesh: obj, mat: m };
          }

          if (vehicle.id === "golf-8-r" && obj.name.toLowerCase().includes("grilleinterior")) {
            obj.material = new THREE.MeshBasicMaterial({
              color: new THREE.Color("#020203"),
            });
            return;
          }

          // Force un vrai vernis automobile sur la carrosserie
          if (m instanceof THREE.MeshPhysicalMaterial && isCarPaintMesh(obj)) {
            m.clearcoat = 1.0;
            m.clearcoatRoughness = 0.08;
            m.envMapIntensity = 1.6;
            m.needsUpdate = true;
          }

          if (isHeadlightDrlMesh(obj)) {
            m.emissive = new THREE.Color("#e8f4ff");
            m.toneMapped = false;
            m.needsUpdate = true;
            foundDrl.push({ mesh: obj, mat: m });
          } else if (m.emissive && m.emissiveIntensity > 0) {
            // Coupe les éventuels résidus émissifs secondaires sur les autres meshes
            const mName = (m.name || "").toLowerCase();
            if (mName === "glow" || mName === "material_161" || mName === "material_1522" || mName === "material_1548") {
              m.emissiveIntensity = 0;
            }
          }
        }
      });

      if (meshCount > 0) {
        drlEntriesRef.current = foundDrl;
        if (!nextSentinel && foundDrl.length > 0) {
          nextSentinel = { mesh: foundDrl[0].mesh, mat: foundDrl[0].mat };
        }
        sentinelRef.current = nextSentinel;
        if (!readyNotifiedRef.current) {
          readyNotifiedRef.current = true;
          onAnyReady();
        }
      }
    }

    // 2. Lerp fluide de la position (x, z), rotation Y toujours = 0
    const [targetX, targetZ] = getTargetPos(offset, view);
    const posLerp = 1 - Math.exp(-6.5 * delta);
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetX, posLerp);
    group.position.z = THREE.MathUtils.lerp(group.position.z, targetZ, posLerp);

    // Visibilité : masque proprement les slots trop loin hors champ
    const shouldShow =
      isCenter ||
      (view === "carousel" && (isSide || Math.abs(group.position.x) < SIDE_CAR_X * 1.95)) ||
      (view === "studio" && Math.abs(group.position.x) < 8.6);
    group.visible = shouldShow;

    // 3. Allumage STRICTEMENT réservé à la voiture centrale (offset === 0) ; côtés = 0
    const lightLerp = 1 - Math.exp(-7.5 * delta);
    const targetPower = isCenter ? 1 : 0;
    headlightPowerRef.current = THREE.MathUtils.lerp(
      headlightPowerRef.current,
      targetPower,
      lightLerp
    );
    const p = headlightPowerRef.current < 0.01 ? 0 : headlightPowerRef.current;

    for (const { mat } of drlEntriesRef.current) {
      mat.emissive.copy(COLOR_DRL_ON);
      mat.emissiveIntensity = 5.0 * p;
      mat.color.copy(COLOR_DRL_OFF).lerp(COLOR_DRL_ON, p);
    }
  });

  const activePaint = isCenter ? paintId : vehicle.defaultPaint;

  return (
    <group
      ref={groupRef}
      name={`showroom-slot-${slotIndex}-${vehicle.id}`}
      position={[initialPos[0], 0, initialPos[1]]}
      rotation={[0, 0, 0]}
      onClick={(e) => {
        if (view !== "carousel") return;
        if (isCenter || isSide) {
          e.stopPropagation();
          onSelectOffset(offset);
        }
      }}
    >
      {/* headlightsOn={false} évite les pointLights/halos internes de VehicleModel :
          on pilote l'émissif DRL et les 2 SpotLights en douceur ici */}
      <VehicleModel
        vehicle={vehicle}
        paintId={activePaint}
        headlightsOn={false}
        instantPaint={!isCenter}
      />

      {/* Ombre de contact douce qui suit instantanément la voiture à 60 fps */}
      <mesh
        name="slot-contact-shadow"
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.003, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[3.2, 5.6]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.92}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Caméra persistante :
 * - En mode "carousel" : vue de face reculée [0, 1.15, 8.2] -> [0, 0.55, 0]
 * - En mode "studio" : avance et pivote en 3/4 autour de la voiture centrale + OrbitControls
 */
function ShowroomCameraRig({ view }: { view: "carousel" | "studio" }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;
  const transitioningRef = useRef(false);
  const initializedRef = useRef(false);

  const showroomPos = useMemo(() => new THREE.Vector3(...SHOWROOM_CAM_POS), []);
  const showroomTarget = useMemo(() => new THREE.Vector3(...SHOWROOM_CAM_TARGET), []);
  const studioPos = useRef(
    new THREE.Vector3(...(isDesktop ? STUDIO_34_POS : STUDIO_34_MOBILE_POS))
  );
  const studioTarget = useRef(
    new THREE.Vector3(...(isDesktop ? STUDIO_34_TARGET : STUDIO_34_MOBILE_TARGET))
  );

  useEffect(() => {
    studioPos.current.set(...(isDesktop ? STUDIO_34_POS : STUDIO_34_MOBILE_POS));
    studioTarget.current.set(
      ...(isDesktop ? STUDIO_34_TARGET : STUDIO_34_MOBILE_TARGET)
    );
  }, [isDesktop]);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      camera.position.copy(showroomPos);
      camera.lookAt(showroomTarget);
      if (controlsRef.current) {
        controlsRef.current.target.copy(showroomTarget);
        controlsRef.current.update();
      }
      return;
    }
    transitioningRef.current = true;
  }, [view, camera, showroomPos, showroomTarget]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const t = 1 - Math.exp(-4.2 * delta);

    if (view === "carousel") {
      camera.position.lerp(showroomPos, t);
      if (controls) {
        controls.target.lerp(showroomTarget, t);
        controls.update();
      } else {
        camera.lookAt(showroomTarget);
      }
      if (camera.position.distanceTo(showroomPos) < 0.01) {
        transitioningRef.current = false;
      }
      return;
    }

    if (transitioningRef.current && controls) {
      camera.position.lerp(studioPos.current, t);
      controls.target.lerp(studioTarget.current, t);
      if (
        camera.position.distanceTo(studioPos.current) < 0.025 &&
        controls.target.distanceTo(studioTarget.current) < 0.02
      ) {
        transitioningRef.current = false;
      }
    }

    controls?.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={view === "studio"}
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={3.2}
      maxDistance={8.6}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

export interface StudioSceneProps {
  slots: FleetVehicle[];
  virtualIndex: number;
  view: "carousel" | "studio";
  paintId: PaintKey;
  onSelectOffset: (offset: number) => void;
  onReady?: () => void;
}

export function StudioScene({
  slots,
  virtualIndex,
  view,
  paintId,
  onSelectOffset,
  onReady,
}: StudioSceneProps) {
  const readyFiredRef = useRef(false);
  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => {
    const seen = new Set<string>();
    for (const v of slots) {
      if (!seen.has(v.modelPath)) {
        seen.add(v.modelPath);
        preloadVehicleModel(v.modelPath);
      }
    }
  }, [slots]);

  useEffect(() => {
    return () => {
      shadowTex.dispose();
    };
  }, [shadowTex]);

  const handleAnyReady = () => {
    if (readyFiredRef.current) return;
    readyFiredRef.current = true;
    requestAnimationFrame(() => {
      onReady?.();
    });
  };

  return (
    <div className="h-full w-full touch-none bg-[#020203]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: SHOWROOM_CAM_POS, fov: SHOWROOM_CAM_FOV, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ camera }) => {
          camera.lookAt(...SHOWROOM_CAM_TARGET);
        }}
      >
        <color attach="background" args={["#020203"]} />
        <fog attach="fog" args={["#020203", 9, 18]} />

        {/* Ambiance très sombre pour laisser les voitures latérales dans la pénombre */}
        <ambientLight intensity={view === "studio" ? 0.18 : 0.08} />
        <hemisphereLight
          args={["#C8D4E8", "#020203", view === "studio" ? 0.22 : 0.1]}
        />

        <CenterCarSpotLight view={view} />
        <SideCarsRimAndFloorLights view={view} />
        <ShowroomEnvironment />

        {/* Tous les modèles 3D restent montés en permanence (zéro freeze au clic sur < ou >) */}
        {slots.map((vehicle, slotIdx) => {
          const offset = getCircularOffset(slotIdx, virtualIndex, slots.length);
          return (
            <ShowroomVehicleSlot
              key={`${vehicle.id}-${slotIdx}`}
              vehicle={vehicle}
              slotIndex={slotIdx}
              offset={offset}
              view={view}
              paintId={paintId}
              shadowTex={shadowTex}
              onSelectOffset={onSelectOffset}
              onAnyReady={handleAnyReady}
            />
          );
        })}

        {/* Traînées lumineuses au sol devant la voiture centrale uniquement */}
        <CenterHeadlightFloorSpots enabled={true} />

        {/* Sol béton ciré satiné réfléchissant */}
        <ConcreteShowroomFloor />

        <ShowroomCameraRig view={view} />

        <EffectComposer multisampling={0}>
          <Bloom intensity={0.6} luminanceThreshold={1.0} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
