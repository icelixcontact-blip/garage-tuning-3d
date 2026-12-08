"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  OrbitControls,
  useProgress,
} from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { FleetVehicle, PaintKey } from "@/lib/fleet";
import { VehicleModel, preloadVehicleModel } from "./VehicleModel";

// Caméra basse alignée sur la perspective du sol béton de /cars/showroom-bg.jpg
export const SHOWROOM_CAM_INTRO_POS: [number, number, number] = [0, 1.08, 9.15];
export const SHOWROOM_CAM_POS: [number, number, number] = [0, 1.05, 8.6];
export const SHOWROOM_CAM_TARGET: [number, number, number] = [0, 0.78, 0];
export const SHOWROOM_CAM_FOV = 28;

// Cadrage configurateur 3/4 centré sur la voiture centrale (z = 0.4)
export const STUDIO_34_POS: [number, number, number] = [3.45, 1.28, 5.2];
export const STUDIO_34_TARGET: [number, number, number] = [0.18, 0.52, 0.35];
export const STUDIO_34_MOBILE_POS: [number, number, number] = [3.4, 1.32, 5.45];
export const STUDIO_34_MOBILE_TARGET: [number, number, number] = [0, 0.52, 0.4];

// Positions showroom des 3 véhicules alignés de face (rotation Y = 0)
const CENTER_CAR_X = 0;
const CENTER_CAR_Z = 0.4;
const SIDE_CAR_X = 3.25;
const SIDE_CAR_Z = -0.8;

const COLOR_DRL_ON = new THREE.Color("#e8f4ff");
const COLOR_DRL_OFF = new THREE.Color("#141518");

function getCircularOffset(idx: number, baseIdx: number, count: number): number {
  if (count <= 1) return 0;
  const raw = (idx - baseIdx + count) % count;
  return raw > Math.floor(count / 2) ? raw - count : raw;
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

/**
 * Sol invisible captant uniquement les ombres portées sous les pneus
 * (laisse apparaître le vrai sol béton de /cars/showroom-bg.jpg).
 */
function ShadowCatcherFloor() {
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
}

/**
 * Environnement léger (resolution=128) avec un unique grand Lightformer rectangulaire
 * horizontal au plafond pour imiter le néon du garage sans tache ronde sur les pare-brises.
 */
function ShowroomEnvironment() {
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

        {/* Deux Lightformers doux sur les côtés pour sculpter les ailes et rétroviseurs */}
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
}

/**
 * Léger halo lumineux doux projeté sur le sol béton devant les phares
 * de la voiture centrale uniquement (zéro pointLight/spotLight = zéro tache ronde sur les vitres).
 */
function CenterHeadlightFloorHalos() {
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
 * anime sa position (x, z), sa luminosité (centre vif, côtés plus sombres)
 * et l'allumage/extinction de ses phares en douceur dans useFrame.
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
  const bodyMatsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const sentinelRef = useRef<{ mesh: THREE.Mesh; mat: THREE.Material } | null>(null);
  const readyNotifiedRef = useRef(false);
  const prevOffsetRef = useRef(offset);
  const headlightPowerRef = useRef(offset === 0 ? 1 : 0);

  const isCenter = offset === 0;
  const isSide = Math.abs(offset) === 1;

  const getTargetPos = (off: number, currentView: "carousel" | "studio"): [number, number] => {
    if (off === 0) return [CENTER_CAR_X, CENTER_CAR_Z];
    if (currentView === "studio") {
      return [Math.sign(off) * 9.5, -4.5];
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

    // 1. Synchronisation des matériaux (re-scan automatique si VehicleModel remplace les matériaux)
    const sentinel = sentinelRef.current;
    const needsScan = !sentinel || sentinel.mesh.material !== sentinel.mat;

    if (needsScan) {
      const foundDrl: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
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

          // Vernis automobile brillant sur la carrosserie et les toits sombres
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

          // Vitres / pare-brise : verre teinté gris anthracite réaliste (#2c323b)
          if (!isHeadlightDrlMesh(obj) && isWindowOrGlassMesh(obj)) {
            if (m instanceof THREE.MeshPhysicalMaterial) {
              m.color = new THREE.Color("#2c323b");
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

          if (isHeadlightDrlMesh(obj)) {
            m.emissive = new THREE.Color("#e8f4ff");
            m.toneMapped = false;
            m.needsUpdate = true;
            foundDrl.push({ mesh: obj, mat: m });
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
        drlEntriesRef.current = foundDrl;
        bodyMatsRef.current = foundBody;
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

    // Visibilité : masque proprement les slots hors champ ou en mode configurateur
    const shouldShow =
      isCenter ||
      (view === "carousel" && (isSide || Math.abs(group.position.x) < SIDE_CAR_X * 1.95)) ||
      (view === "studio" && Math.abs(group.position.x) < 7.2);
    group.visible = shouldShow;

    // 3. Allumage STRICTEMENT réservé à la voiture centrale (côtés éteints + légèrement plus sombres)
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

    const targetEnvIntensity = isCenter ? 2.2 : 1.25;
    for (const bodyMat of bodyMatsRef.current) {
      bodyMat.clearcoat = 1.0;
      bodyMat.clearcoatRoughness = 0.05;
      bodyMat.roughness = 0.12;
      bodyMat.metalness = 0.6;
      bodyMat.envMapIntensity = THREE.MathUtils.lerp(
        bodyMat.envMapIntensity,
        targetEnvIntensity,
        lightLerp
      );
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
      <VehicleModel
        vehicle={vehicle}
        paintId={activePaint}
        headlightsOn={false}
        instantPaint={!isCenter}
      />

      {/* Ombre de contact douce sous les pneus qui suit la voiture à 60 fps */}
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
}

/**
 * Relaye la progression réelle du chargement des .glb via useProgress (@react-three/drei)
 * vers FleetStudioApp sans alourdir le bundle principal.
 */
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
 * Monte en douceur l'intensité lumineuse 3D au moment de la révélation du garage.
 */
function DynamicShowroomLights({ revealed }: { revealed: boolean }) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const topDirRef = useRef<THREE.DirectionalLight>(null);
  const frontDirRef = useRef<THREE.DirectionalLight>(null);
  const powerRef = useRef(revealed ? 1 : 0.3);

  useFrame((_, delta) => {
    const t = 1 - Math.exp(-3.2 * delta);
    powerRef.current = THREE.MathUtils.lerp(powerRef.current, revealed ? 1 : 0.3, t);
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

/**
 * Caméra persistante :
 * - En mode "carousel" : vue basse alignée sur /cars/showroom-bg.jpg
 * - En mode "studio" : avance et pivote en 3/4 autour de la voiture centrale + OrbitControls
 */
function ShowroomCameraRig({
  view,
  revealed,
}: {
  view: "carousel" | "studio";
  revealed: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isDesktop = size.width >= 900;
  const transitioningRef = useRef(false);
  const initializedRef = useRef(false);

  const introPos = useMemo(() => new THREE.Vector3(...SHOWROOM_CAM_INTRO_POS), []);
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
      camera.position.copy(revealed ? showroomPos : introPos);
      camera.lookAt(showroomTarget);
      if (controlsRef.current) {
        controlsRef.current.target.copy(showroomTarget);
        controlsRef.current.update();
      }
      return;
    }
    transitioningRef.current = true;
  }, [view, revealed, camera, introPos, showroomPos, showroomTarget]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const t = 1 - Math.exp(-(revealed ? 3.4 : 4.2) * delta);

    if (view === "carousel") {
      camera.position.lerp(revealed ? showroomPos : introPos, t);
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

export interface ShowroomCarouselSceneProps {
  slots: FleetVehicle[];
  virtualIndex: number;
  view: "carousel" | "studio";
  paintId: PaintKey;
  revealed: boolean;
  paused?: boolean;
  onSelectOffset: (offset: number) => void;
  onProgress?: (progress: number, active: boolean) => void;
  onReady?: () => void;
}

export function ShowroomCarouselScene({
  slots,
  virtualIndex,
  view,
  paintId,
  revealed,
  paused = false,
  onSelectOffset,
  onProgress,
  onReady,
}: ShowroomCarouselSceneProps) {
  const readyFiredRef = useRef(false);
  const readySlotsCountRef = useRef(0);
  const shadowTex = useMemo(() => createContactShadowTexture(), []);

  useEffect(() => {
    // Préchargement unique par fichier .glb (décodage Draco local /public/draco/)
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
  const handleAnyReady = () => {
    readySlotsCountRef.current += 1;
    if (readyFiredRef.current || readySlotsCountRef.current < requiredSlots) return;
    readyFiredRef.current = true;
    requestAnimationFrame(() => {
      onReady?.();
    });
  };

  return (
    <div className="h-full w-full touch-none bg-transparent">
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={paused ? "demand" : "always"}
        camera={{ position: SHOWROOM_CAM_INTRO_POS, fov: SHOWROOM_CAM_FOV, near: 0.1, far: 60 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ camera, gl }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(...SHOWROOM_CAM_TARGET);
        }}
      >
        <LoadProgressBridge onProgress={onProgress} />
        <DynamicShowroomLights revealed={revealed} />

        <ShowroomEnvironment />

        {/* Tous les modèles 3D restent montés (zéro freeze au clic sur < ou >) */}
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

        {/* Halo doux des phares au sol devant la voiture centrale */}
        <CenterHeadlightFloorHalos />

        {/* Sol invisible captant uniquement les ombres sous les pneus */}
        <ShadowCatcherFloor />

        <ShowroomCameraRig view={view} revealed={revealed} />

        <EffectComposer multisampling={0}>
          <Bloom intensity={0.6} luminanceThreshold={1.0} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
