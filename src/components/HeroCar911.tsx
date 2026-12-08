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
  // Ne masque jamais un groupe parent ni un nœud qui contient des enfants
  if (!(child instanceof THREE.Mesh) || child.children.length > 0) {
    return false;
  }

  const lower = (child.name || "").toLowerCase();
  if (!lower) return false;

  // Ne masque jamais un élément de carrosserie ou structurel
  if (PROTECTED_BODY_KEYWORDS.some((kw) => lower.includes(kw))) {
    return false;
  }

  return HIDDEN_MESH_KEYWORDS.some((kw) => lower.includes(kw));
}

function isFrontHeadlightMesh(mesh: THREE.Mesh): boolean {
  const meshName = (mesh.name || "").toLowerCase();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = mats.map((m) => (m?.name || "").toLowerCase()).join(" ");
  const combined = `${meshName} ${matNames}`;

  // Exclut feux arrière, freins, clignotants, éclairage intérieur et plaque
  if (
    combined.includes("tail") ||
    combined.includes("rear") ||
    combined.includes("brake") ||
    combined.includes("reverse") ||
    combined.includes("back") ||
    combined.includes("interior") ||
    combined.includes("plate") ||
    combined.includes("glass") ||
    combined.includes("lens")
  ) {
    return false;
  }

  return (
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

export type HeroCar911Props = Omit<ThreeElements["group"], "ref"> & {
  /** Chemin optionnel vers le .glb (par défaut /models/porsche-911.glb) */
  modelPath?: string;
};

export const HeroCar911 = forwardRef<THREE.Group, HeroCar911Props>(
  function HeroCar911(
    {
      modelPath = HERO_CAR_911_MODEL_PATH,
      position,
      rotation,
      scale,
      ...groupProps
    },
    ref
  ) {
    const { scene } = useGLTF(modelPath, DRACO_DECODER_PATH);

    const { clonedScene, meshNames, hiddenMeshNames } = useMemo(() => {
      const clone = scene.clone(true);
      const allMeshes: string[] = [];
      const hiddenMeshes: string[] = [];

      clone.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;

        const name = child.name || "(unnamed)";
        allMeshes.push(name);

        if (shouldHideBadgeMesh(child)) {
          child.visible = false;
          hiddenMeshes.push(name);
          return;
        }

        // Léger éclat lumineux blanc/bleuté sur les phares avant si présents
        if (isFrontHeadlightMesh(child) && child.material) {
          const applyGlow = (orig: THREE.Material): THREE.Material => {
            const mat = orig.clone();
            if ("emissive" in mat && mat instanceof THREE.MeshStandardMaterial) {
              mat.emissive = new THREE.Color("#D8ECFF");
              mat.emissiveIntensity = 1.65;
              mat.needsUpdate = true;
            }
            return mat;
          };

          child.material = Array.isArray(child.material)
            ? child.material.map(applyGlow)
            : applyGlow(child.material);
        }
      });

      return {
        clonedScene: clone,
        meshNames: allMeshes,
        hiddenMeshNames: hiddenMeshes,
      };
    }, [scene]);

    useEffect(() => {
      if (process.env.NODE_ENV === "development") {
        console.log("[HeroCar911] Meshes du .glb (%d total):", meshNames.length, meshNames);
        console.log(
          "[HeroCar911] Meshes masqués (%d):",
          hiddenMeshNames.length,
          hiddenMeshNames
        );
      }
    }, [meshNames, hiddenMeshNames]);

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
