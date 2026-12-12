"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import { ThreeElements } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

export const HERO_CAR_911_MODEL_PATH = "/models/porsche-911.glb";
const DRACO_DECODER_PATH = "/draco/";

/**
 * Mots-clés stricts ciblant uniquement les petits écussons, logos et plaques.
 * Ne contient jamais "porsche", "911" ni "carrera" pour ne pas masquer la carrosserie.
 */
const HIDDEN_MESH_KEYWORDS = [
  "badge",
  "logo",
  "emblem",
  "crest",
  "decal",
  "plate",
] as const;

/**
 * Mots-clés protégés (carrosserie, vitres, roues, optiques, structure) :
 * un mesh portant l'un de ces mots ne sera jamais masqué.
 */
const PROTECTED_BODY_KEYWORDS = [
  "body",
  "paint",
  "carpaint",
  "regiona",
  "chassis",
  "bumper",
  "hood",
  "bonnet",
  "door",
  "fender",
  "roof",
  "trunk",
  "wing",
  "spoiler",
  "glass",
  "window",
  "windshield",
  "wheel",
  "rim",
  "tire",
  "tyre",
  "light",
  "headlight",
  "taillight",
  "mirror",
  "grille",
  "diffuser",
  "interior",
  "frame",
  "shell",
  "panel",
  "quarter",
  "skirt",
  "sill",
] as const;

function shouldHideBadgeMesh(child: THREE.Object3D): boolean {
  if (!(child instanceof THREE.Mesh) || child.children.length > 0) {
    return false;
  }

  const lower = (child.name || "").toLowerCase();
  if (!lower) return false;

  if (PROTECTED_BODY_KEYWORDS.some((kw) => lower.includes(kw))) {
    return false;
  }

  return HIDDEN_MESH_KEYWORDS.some((kw) => lower.includes(kw));
}

function isPorscheBodyMesh(mesh: THREE.Mesh): boolean {
  const meshName = (mesh.name || "").toLowerCase();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = mats.map((m) => (m?.name || "").toLowerCase()).join(" ");

  if (meshName.includes("wheel") || meshName.includes("rim")) {
    return false;
  }

  return (
    matNames.includes("palettematerial005") ||
    meshName.includes("exterior_a_regiona") ||
    meshName.includes("2021regiona1") ||
    meshName.includes("_carpaint_") ||
    matNames.includes("carpaint")
  );
}

function isBrakeCaliperMesh(mesh: THREE.Mesh): boolean {
  const meshName = (mesh.name || "").toLowerCase();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = mats.map((m) => (m?.name || "").toLowerCase()).join(" ");
  const combined = `${meshName} ${matNames}`;

  return (
    matNames.includes("palettematerial010") ||
    combined.includes("caliper_color") ||
    combined.includes("caliper") ||
    combined.includes("calliper")
  );
}

function isFrontHeadlightGlassMesh(mesh: THREE.Mesh): boolean {
  const meshName = (mesh.name || "").toLowerCase();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = mats.map((m) => (m?.name || "").toLowerCase()).join(" ");
  return (
    matNames.includes("palettematerial012") ||
    meshName.includes("lightfront_a_glassouter") ||
    meshName.includes("light_glass")
  );
}

function isFrontHeadlightMesh(mesh: THREE.Mesh): boolean {
  const meshName = (mesh.name || "").toLowerCase();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = mats.map((m) => (m?.name || "").toLowerCase()).join(" ");
  const combined = `${meshName} ${matNames}`;

  if (
    combined.includes("lightrear") ||
    combined.includes("rlight") ||
    combined.includes("red_glass") ||
    combined.includes("tail") ||
    combined.includes("rear") ||
    combined.includes("brake") ||
    combined.includes("reverse") ||
    combined.includes("back") ||
    combined.includes("interior") ||
    combined.includes("lignt_in") ||
    combined.includes("hood_light") ||
    combined.includes("boot") ||
    combined.includes("plate")
  ) {
    return false;
  }

  return (
    matNames.includes("light_t") ||
    matNames.includes("palettematerial017") ||
    matNames.includes("palettematerial035") ||
    meshName.includes("lightfront") ||
    combined.includes("headlight") ||
    combined.includes("head_light") ||
    combined.includes("front_light") ||
    combined.includes("frontlight") ||
    combined.includes("drl") ||
    combined.includes("daylight") ||
    combined.includes("daytime") ||
    combined.includes("lamp_front") ||
    combined.includes("led_front") ||
    combined.includes("emissive_front")
  );
}

interface SharedHeroMaterials {
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  caliperRedMat: THREE.MeshPhysicalMaterial;
  headlightGlassMat: THREE.MeshPhysicalMaterial;
  headlightEmissiveMat: THREE.MeshStandardMaterial;
  reflectionBodyMat: THREE.MeshStandardMaterial;
}

let cachedHeroMaterials: SharedHeroMaterials | null = null;

function getSharedHeroMaterials(): SharedHeroMaterials {
  if (cachedHeroMaterials) return cachedHeroMaterials;
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    name: "PaletteMaterial005",
    color: new THREE.Color("#050608"),
    metalness: 0.9,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0,
    envMapIntensity: 2.35,
  });

  const caliperRedMat = new THREE.MeshPhysicalMaterial({
    name: "PaletteMaterial010",
    color: new THREE.Color("#D91B24"),
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.6,
  });

  const headlightGlassMat = new THREE.MeshPhysicalMaterial({
    name: "PaletteMaterial012",
    color: new THREE.Color("#EEF5FF"),
    metalness: 0.05,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.22,
    envMapIntensity: 1.8,
  });

  const headlightEmissiveMat = new THREE.MeshStandardMaterial({
    name: "Light_T",
    color: new THREE.Color("#FFFFFF"),
    emissive: new THREE.Color("#EEF6FF"),
    emissiveIntensity: 1.65,
    toneMapped: false,
    roughness: 0.12,
    metalness: 0.1,
  });

  // Matériau léger sans clearcoat pour le reflet miroir au sol (divise par ~3 le coût shader du reflet)
  const reflectionBodyMat = new THREE.MeshStandardMaterial({
    name: "HeroReflectionBody",
    color: new THREE.Color("#07080b"),
    metalness: 0.8,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });

  cachedHeroMaterials = {
    bodyPaintMat,
    caliperRedMat,
    headlightGlassMat,
    headlightEmissiveMat,
    reflectionBodyMat,
  };
  return cachedHeroMaterials;
}

export interface WheelSpinTarget {
  name: string;
  nodes: THREE.Object3D[];
  direction: 1 | -1;
  worldRadius: number;
}

/**
 * Repère les 4 roues indépendantes (pneu + jante, sans l'étrier de frein)
 * et calcule leur rayon exact en unités monde après normalisation du modèle.
 */
export function collectPorscheWheels(root: THREE.Object3D | null): WheelSpinTarget[] {
  if (!root) return [];
  root.updateMatrixWorld(true);
  const wheels: WheelSpinTarget[] = [];
  const tempBox = new THREE.Box3();
  const tempSize = new THREE.Vector3();
  const forwardVec = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.children || obj.children.length === 0) return;

    const tireChild = obj.children.find((c) => c.name.toLowerCase().startsWith("tire"));
    const rimChild = obj.children.find((c) => c.name.toLowerCase().startsWith("rim"));
    if (!tireChild || !rimChild) return;

    forwardVec.set(0, 0, 1).applyQuaternion(obj.quaternion);
    const direction: 1 | -1 = forwardVec.z >= 0 ? 1 : -1;

    tempBox.setFromObject(tireChild);
    tempBox.getSize(tempSize);
    const worldRadius = tempSize.y > 0.05 ? tempSize.y / 2 : 0.34;

    wheels.push({
      name: obj.name || "wheel",
      nodes: [tireChild, rimChild],
      direction,
      worldRadius,
    });
  });

  return wheels;
}

export type HeroCar911Props = Omit<ThreeElements["group"], "ref"> & {
  modelPath?: string;
  isReflection?: boolean;
  onLoaded?: () => void;
};

export const HeroCar911 = forwardRef<THREE.Group, HeroCar911Props>(
  function HeroCar911(
    {
      modelPath = HERO_CAR_911_MODEL_PATH,
      isReflection = false,
      onLoaded,
      position,
      rotation,
      scale,
      ...groupProps
    },
    ref
  ) {
    const { scene } = useGLTF(modelPath, DRACO_DECODER_PATH);

    const clonedScene = useMemo(() => {
      const clone = scene.clone(true);

      const {
        bodyPaintMat,
        caliperRedMat,
        headlightGlassMat,
        headlightEmissiveMat,
        reflectionBodyMat,
      } = getSharedHeroMaterials();

      clone.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;

        if (shouldHideBadgeMesh(child)) {
          child.visible = false;
          return;
        }

        if (isReflection) {
          const lower = (child.name || "").toLowerCase();
          if (lower.includes("interior") || lower.includes("seat") || lower.includes("dash")) {
            child.visible = false;
            return;
          }
          if (isBrakeCaliperMesh(child)) {
            child.material = caliperRedMat;
            return;
          }
          if (isFrontHeadlightMesh(child)) {
            child.material = headlightEmissiveMat;
            return;
          }
          if (isPorscheBodyMesh(child)) {
            child.material = reflectionBodyMat;
            return;
          }
          if (isFrontHeadlightGlassMesh(child)) {
            child.visible = false;
            return;
          }
          return;
        }

        if (isPorscheBodyMesh(child)) {
          child.material = bodyPaintMat;
          return;
        }

        if (isBrakeCaliperMesh(child)) {
          child.material = caliperRedMat;
          return;
        }

        if (isFrontHeadlightGlassMesh(child)) {
          child.material = headlightGlassMat;
          return;
        }

        if (isFrontHeadlightMesh(child)) {
          child.material = headlightEmissiveMat;
        }
      });

      return clone;
    }, [scene, isReflection]);

    useEffect(() => {
      onLoaded?.();
    }, [onLoaded]);

    return (
      <group
        ref={ref}
        position={position}
        rotation={rotation}
        scale={scale}
        {...groupProps}
      >
        <primitive object={clonedScene} />
      </group>
    );
  }
);

HeroCar911.displayName = "HeroCar911";

useGLTF.preload(HERO_CAR_911_MODEL_PATH, DRACO_DECODER_PATH);

export default HeroCar911;