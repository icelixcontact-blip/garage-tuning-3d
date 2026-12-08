"use client";

import React, { memo, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  useProgress,
} from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { FleetVehicle } from "@/lib/fleet";
import { VehicleModel, preloadVehicleModel } from "./VehicleModel";

// Caméra basse alignée sur la perspective du sol béton de /cars/showroom-bg.webp
export const SHOWROOM_CAM_INTRO_POS: [number, number, number] = [0, 1.08, 9.15];
export const SHOWROOM_CAM_POS: [number, number, number] = [0, 1.05, 8.6];
export const SHOWROOM_CAM_TARGET: [number, number, number] = [0, 0.78, 0];
export const SHOWROOM_CAM_FOV = 28;

// Positions showroom des 3 véhicules alignés de face (rotation Y = 0)
const CENTER_CAR_X = 0;
const CENTER_CAR_Z = 0.4;
const SIDE_CAR_X = 3.25;
const SIDE_CAR_Z = -0.8;

// Constantes réutilisées (zéro allocation d'objet dans useFrame)
const COLOR_DRL_ON = new THREE.Color("#e8f4ff");
const COLOR_DRL_OFF = new THREE.Color("#141518");
const CAM_INTRO_VEC = new THREE.Vector3(...SHOWROOM_CAM_INTRO_POS);
const CAM_SHOWROOM_VEC = new THREE.Vector3(...SHOWROOM_CAM_POS);
const CAM_TARGET_VEC = new THREE.Vector3(...SHOWROOM_CAM_TARGET);

function getCircularOffset(idx: number, baseIdx: number, count: number): number {
  if (count <= 1) return 0;
  const raw = (idx - baseIdx + count) % count;
  return raw > Math.floor(count / 2) ? raw - count : raw;
}

function getTargetXZ(off: number): [number, number] {
  if (off === 0) return [CENTER_CAR_X, CENTER_CAR_Z];
  if (Math.abs(off) === 1) return [Math.sign(off) * SIDE_CAR_X, SIDE_CAR_Z];
  return [Math.sign(off) * (SIDE_CAR_X * 2.15), -2.2];
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, size * 0.08, half, half, half);
  grad.addColorStop(0.0, "rgba(0, 0, 0, 0.88)");
  grad.addColorStop(0.45, "rgba(0, 0, 0, 0.65)");
  grad.addColorStop(0.76, "rgba(0, 0, 0, 0.2)");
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
  vGrad.addColorStop(0.0, "rgba(232, 244, 255, 0.0)");
  vGrad.addColorStop(0.14, "rgba(232, 244, 255, 0.34)");
  vGrad.addColorStop(0.48, "rgba(220, 236, 255, 0.16)");
  vGrad.addColorStop(0.84, "rgba(210, 228, 255, 0.04)");
  vGrad.addColorStop(1.0, "rgba(205, 224, 255, 0.0)");

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.28, "rgba(0,0,0,0.5)");
  hGrad.addColorStop(0.5, "rgba(0,0,0,1)");
  hGrad.addColorStop(0.72, "rgba(0,0,0,0.5)");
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

function isRoofOrGlossDarkMesh(mesh: THREE.Mesh): boolean {
  const meshName = mesh.name.toLowerCase();
  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  const matName = (mat?.name || "").toLowerCase();
  return (
    meshName.includes("roof") ||
    meshName.includes("toit") ||
    matName.includes("roof") ||
    matName.includes("toit") ||
    matName.includes("carbon") ||
    meshName.includes("carbon")
  );
}

function isHeadlightClearLens(mesh: THREE.Mesh): boolean {
  const meshName = mesh.name.toLowerCase();
  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  const matName = (mat?.name || "").toLowerCase();
  return (
    matName === "glass_light" ||
    matName === "material_775" ||
    meshName.includes("headglass") ||
    meshName.includes("lights_glass_clear") ||
    meshName.includes("taillight_body_glass_red") ||
    meshName.includes("trunk_lid_light_glass_red")
  );
}

function isWindowOrGlassMesh(mesh: THREE.Mesh): boolean {
  const meshName = mesh.name.toLowerCase();
  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  if (!mat) return false;
  const matName = (mat.name || "").toLowerCase();
  if (meshName.includes("switch") || isHeadlightClearLens(mesh)) return false;
  return (
    meshName.includes("glass") ||
    meshName.includes("window") ||
    meshName.includes("windshield") ||
    meshName.includes("vitre") ||
    matName.includes("glass") ||
    matName.includes("window") ||
    matName.includes("windshield") ||
    matName.includes("vitre") ||
    matName === "material_699"
  );
}

const ShadowCatcherFloor = memo(function ShadowCatcherFloor() {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
      renderOrder={0}
    >
      <planeGeometry args={[36, 36]} />
      <shadowMaterial transparent opacity={0.55} color="#000000" />
    </mesh>
  );
});

const ShowroomEnvironment = memo(function ShowroomEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <group>
        <mesh scale={30}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshBasicMaterial color="#0b0c10" side={THREE.BackSide} />
        </mesh>

        {/* Fine barre avant pour le capot */}
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#ffffff"
          scale={[12, 0.12, 1]}
          position={[0, 4.2, 2.5]}
          rotation={[Math.PI / 2.6, 0, 0]}
        />

        {/* Fine ligne de reflet élégante au-dessus du pare-brise */}
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#ffffff"
          scale={[12, 0.12, 1]}
          position={[0, 3.8, 0.8]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Fine ligne douce au-dessus du toit */}
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#ffffff"
          scale={[12, 0.12, 1]}
          position={[0, 4.2, -2.2]}
          rotation={[Math.PI / 2, 0, 0]}
        />

        {/* Deux Lightformers doux sur les côtés */}
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#e8f0ff"
          scale={[9, 0.35, 1]}
          position={[-7.0, 2.2, 1.0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#e8f0ff"
          scale={[9, 0.35, 1]}
          position={[7.0, 2.2, 1.0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
      </group>
    </Environment>
  );
});

const CenterHeadlightFloorHalos = memo(function CenterHeadlightFloorHalos() {
  const streakTex = useMemo(() => createBeamStreakTexture(), []);

  useEffect(() => {
    return () => {
      streakTex.dispose();
    };
  }, [streakTex]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.62, 0.004, CENTER_CAR_Z + 3.0]}
        renderOrder={2}
      >
        <planeGeometry args={[0.82, 2.8]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.62, 0.004, CENTER_CAR_Z + 3.0]}
        renderOrder={2}
      >
        <planeGeometry args={[0.82, 2.8]} />
        <meshBasicMaterial
          map={streakTex}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
});

interface ShowroomVehicleSlotProps {
  vehicle: FleetVehicle;
  slotIndex: number;
  slotCount: number;
  activeIndexRef: React.MutableRefObject<number>;
  shadowTex: THREE.CanvasTexture;
  onSelectOffset: (offset: number) => void;
  onAnyReady: () => void;
}

/**
 * Slot 3D mémoïsé : monté UNE SEULE FOIS (zéro re-rendu React au clic sur < ou >).
 * Lit activeIndexRef.current dans useFrame et anime position, scale et phares via THREE.MathUtils.damp.
 */
const ShowroomVehicleSlot = memo(function ShowroomVehicleSlot({
  vehicle,
  slotIndex,
  slotCount,
  activeIndexRef,
  shadowTex,
  onSelectOffset,
  onAnyReady,
}: ShowroomVehicleSlotProps) {
  const groupRef = useRef<THREE.Group>(null);
  const drlMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const bodyMatsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const sentinelRef = useRef<{ mesh: THREE.Mesh; mat: THREE.Material } | null>(null);
  const readyNotifiedRef = useRef(false);

  const initialOffset = useMemo(
    () => getCircularOffset(slotIndex, activeIndexRef.current, slotCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const initialPos = useMemo(() => getTargetXZ(initialOffset), [initialOffset]);
  const prevOffsetRef = useRef(initialOffset);
  const headlightPowerRef = useRef(initialOffset === 0 ? 1 : 0);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const offset = getCircularOffset(slotIndex, activeIndexRef.current, slotCount);
    const isCenter = offset === 0;
    const isSide = Math.abs(offset) === 1;

    // 1. Mémorisation UNIQUE des matériaux au premier chargement (jamais de traverse/needsUpdate au clic < ou >)
    const sentinel = sentinelRef.current;
    if (!sentinel || sentinel.mesh.material !== sentinel.mat) {
      const foundDrl: THREE.MeshStandardMaterial[] = [];
      const foundBody: THREE.MeshPhysicalMaterial[] = [];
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

          // Vernis carrosserie et toits sombres
          if (isCarPaintMesh(obj) || isRoofOrGlossDarkMesh(obj)) {
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.clearcoat = 1.0;
              m.clearcoatRoughness = 0.05;
              m.roughness = 0.12;
              m.metalness = 0.6;
              m.envMapIntensity = isCenter ? 2.2 : 1.25;
              m.needsUpdate = true;
              foundBody.push(m);
            } else {
              const glossy = new THREE.MeshPhysicalMaterial({
                color: m.color ? m.color.clone() : new THREE.Color("#0D0E11"),
                map: m.map ?? null,
                normalMap: m.normalMap ?? null,
                roughness: 0.12,
                metalness: 0.6,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
                envMapIntensity: isCenter ? 2.2 : 1.25,
              });
              glossy.name = m.name;
              obj.material = glossy;
              foundBody.push(glossy);
            }
          }

          // Vitres / pare-brise : verre teinté gris anthracite (#2c323b)
          if (!isHeadlightDrlMesh(obj) && isWindowOrGlassMesh(obj)) {
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.color.set("#2c323b");
              m.transparent = true;
              m.opacity = 0.82;
              m.roughness = 0.08;
              m.metalness = 0.25;
              m.clearcoat = 1.0;
              m.clearcoatRoughness = 0.05;
              m.envMapIntensity = 1.1;
              m.needsUpdate = true;
            } else {
              const glassMat = new THREE.MeshPhysicalMaterial({
                color: new THREE.Color("#2c323b"),
                transparent: true,
                opacity: 0.82,
                roughness: 0.08,
                metalness: 0.25,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
                envMapIntensity: 1.1,
              });
              glassMat.name = m.name;
              glassMat.needsUpdate = true;
              obj.material = glassMat;
            }
          }

          // Phares avant / DRL
          if (isHeadlightDrlMesh(obj)) {
            m.emissive.copy(COLOR_DRL_ON);
            m.toneMapped = false;
            m.needsUpdate = true;
            foundDrl.push(m);
          } else if (m.emissive && m.emissiveIntensity > 0) {
            const mName = (m.name || "").toLowerCase();
            if (
              mName === "glow" ||
              mName === "material_161" ||
              mName === "material_1522" ||
              mName === "material_1548"
            ) {
              m.emissiveIntensity = 0;
            }
          }
        }
      });

      if (meshCount > 0) {
        drlMatsRef.current = foundDrl;
        bodyMatsRef.current = foundBody;
        if (!nextSentinel && foundDrl.length > 0) {
          nextSentinel = { mesh: group.children[0] as THREE.Mesh, mat: foundDrl[0] };
        }
        sentinelRef.current = nextSentinel;
        if (!readyNotifiedRef.current) {
          readyNotifiedRef.current = true;
          onAnyReady();
        }
      }
    }

    // 2. Téléportation propre hors champ lors d'un wrap modulo (évite de traverser le centre)
    const prevOffset = prevOffsetRef.current;
    if (offset !== prevOffset) {
      prevOffsetRef.current = offset;
      if (Math.abs(offset - prevOffset) > 1) {
        const [tx, tz] = getTargetXZ(offset);
        const entryX =
          Math.abs(offset) === 1 ? Math.sign(offset) * (SIDE_CAR_X * 2.0) : tx;
        group.position.set(entryX, 0, Math.min(tz, -1.8));
      }
    }

    // 3. Animation pure 60/120 FPS via THREE.MathUtils.damp (zéro allocation)
    const [targetX, targetZ] = getTargetXZ(offset);
    group.position.x = THREE.MathUtils.damp(group.position.x, targetX, 8.5, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, targetZ, 8.5, dt);

    const targetScale = isCenter ? 1.0 : 0.96;
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 8.5, dt);
    group.scale.set(nextScale, nextScale, nextScale);

    group.visible =
      isCenter || isSide || Math.abs(group.position.x) < SIDE_CAR_X * 1.95;

    // 4. Allumage/extinction fluide des phares (centre = 5, côtés = 0)
    headlightPowerRef.current = THREE.MathUtils.damp(
      headlightPowerRef.current,
      isCenter ? 1 : 0,
      9.0,
      dt
    );
    const p = headlightPowerRef.current < 0.01 ? 0 : headlightPowerRef.current;

    const drls = drlMatsRef.current;
    for (let i = 0; i < drls.length; i++) {
      const mat = drls[i];
      mat.emissiveIntensity = 5.0 * p;
      mat.color.copy(COLOR_DRL_OFF).lerp(COLOR_DRL_ON, p);
    }

    const targetEnv = isCenter ? 2.2 : 1.25;
    const bodies = bodyMatsRef.current;
    for (let i = 0; i < bodies.length; i++) {
      const bodyMat = bodies[i];
      bodyMat.roughness = 0.12;
      bodyMat.metalness = 0.6;
      bodyMat.envMapIntensity = THREE.MathUtils.damp(
        bodyMat.envMapIntensity,
        targetEnv,
        8.0,
        dt
      );
    }
  });

  return (
    <group
      ref={groupRef}
      name={`showroom-slot-${slotIndex}-${vehicle.id}`}
      position={[initialPos[0], 0, initialPos[1]]}
      rotation={[0, 0, 0]}
      onClick={(e) => {
        const currentOffset = getCircularOffset(
          slotIndex,
          activeIndexRef.current,
          slotCount
        );
        if (currentOffset === 0 || Math.abs(currentOffset) === 1) {
          e.stopPropagation();
          onSelectOffset(currentOffset);
        }
      }}
    >
      <VehicleModel
        vehicle={vehicle}
        paintId={vehicle.defaultPaint}
        headlightsOn={false}
        instantPaint={true}
      />

      <mesh
        name="slot-contact-shadow"
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.002, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[3.1, 5.4]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});

function LoadProgressBridge({
  onProgress,
}: {
  onProgress?: (progress: number, active: boolean) => void;
}) {
  const { progress, active } = useProgress();

  useEffect(() => {
    onProgress?.(progress, active);
  }, [progress, active, onProgress]);

  return null;
}

/**
 * Nombre constant de lumières dans la scène : seule l'intensité est animée par damp (zéro recompilation shader).
 */
function DynamicShowroomLights({
  revealedRef,
}: {
  revealedRef: React.MutableRefObject<boolean>;
}) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const topDirRef = useRef<THREE.DirectionalLight>(null);
  const frontDirRef = useRef<THREE.DirectionalLight>(null);
  const powerRef = useRef(revealedRef.current ? 1 : 0.3);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    powerRef.current = THREE.MathUtils.damp(
      powerRef.current,
      revealedRef.current ? 1 : 0.3,
      3.8,
      dt
    );
    const p = powerRef.current;

    if (ambientRef.current) ambientRef.current.intensity = 0.34 * p;
    if (hemiRef.current) hemiRef.current.intensity = 0.36 * p;
    if (topDirRef.current) topDirRef.current.intensity = 0.55 * p;
    if (frontDirRef.current) frontDirRef.current.intensity = 0.45 * p;
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.1} />
      <hemisphereLight ref={hemiRef} args={["#DCE5F2", "#14161C", 0.11]} />
      <directionalLight
        ref={topDirRef}
        castShadow
        position={[0, 9.0, 0.4]}
        intensity={0.18}
        color="#FFFFFF"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-6.5}
        shadow-camera-right={6.5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0004}
      />
      <directionalLight
        ref={frontDirRef}
        position={[0, 1.8, 7.5]}
        intensity={0.14}
        color="#EEF4FF"
      />
    </>
  );
}

function ShowroomIntroCamera({
  revealedRef,
}: {
  revealedRef: React.MutableRefObject<boolean>;
}) {
  const { camera } = useThree();
  const initializedRef = useRef(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const goal = revealedRef.current ? CAM_SHOWROOM_VEC : CAM_INTRO_VEC;

    if (!initializedRef.current) {
      initializedRef.current = true;
      camera.position.copy(goal);
      camera.lookAt(CAM_TARGET_VEC);
      return;
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.x, 4.0, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.y, 4.0, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.z, 4.0, dt);
    camera.lookAt(CAM_TARGET_VEC);
  });

  return null;
}

export interface ShowroomCarouselSceneProps {
  slots: FleetVehicle[];
  activeIndexRef: React.MutableRefObject<number>;
  revealed: boolean;
  paused?: boolean;
  onSelectOffset: (offset: number) => void;
  onProgress?: (progress: number, active: boolean) => void;
  onReady?: () => void;
}

export const ShowroomCarouselScene = memo(function ShowroomCarouselScene({
  slots,
  activeIndexRef,
  revealed,
  paused = false,
  onSelectOffset,
  onProgress,
  onReady,
}: ShowroomCarouselSceneProps) {
  const readyFiredRef = useRef(false);
  const readySlotsCountRef = useRef(0);
  const revealedRef = useRef(revealed);
  revealedRef.current = revealed;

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

  const requiredSlots = Math.min(3, Math.max(1, slots.length));
  const handleAnyReady = useMemo(
    () => () => {
      readySlotsCountRef.current += 1;
      if (readyFiredRef.current || readySlotsCountRef.current < requiredSlots) return;
      readyFiredRef.current = true;
      requestAnimationFrame(() => {
        onReady?.();
      });
    },
    [requiredSlots, onReady]
  );

  return (
    <div className="h-full w-full touch-none bg-transparent">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        frameloop={paused ? "demand" : "always"}
        camera={{
          position: SHOWROOM_CAM_INTRO_POS,
          fov: SHOWROOM_CAM_FOV,
          near: 0.1,
          far: 60,
        }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ camera, gl }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(CAM_TARGET_VEC);
        }}
      >
        <LoadProgressBridge onProgress={onProgress} />
        <DynamicShowroomLights revealedRef={revealedRef} />
        <ShowroomEnvironment />

        {/* Clés stables basées sur slotIdx uniquement : jamais de démontage/remontage au clic sur < ou > */}
        {slots.map((vehicle, slotIdx) => (
          <ShowroomVehicleSlot
            key={`slot-${slotIdx}-${vehicle.id}`}
            vehicle={vehicle}
            slotIndex={slotIdx}
            slotCount={slots.length}
            activeIndexRef={activeIndexRef}
            shadowTex={shadowTex}
            onSelectOffset={onSelectOffset}
            onAnyReady={handleAnyReady}
          />
        ))}

        <CenterHeadlightFloorHalos />
        <ShadowCatcherFloor />
        <ShowroomIntroCamera revealedRef={revealedRef} />

        <EffectComposer multisampling={0}>
          <Bloom intensity={0.6} luminanceThreshold={1.0} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
});
