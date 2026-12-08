"use client";

import React, { forwardRef, useEffect, useMemo } from "react";
import { ThreeElements } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

export const HERO_CAR_911_MODEL_PATH = "/models/porsche-911.glb";
const DRACO_DECODER_PATH = "/draco/";

/**
 * Mots-clés ciblant les écussons, logos, lettrages et plaques à masquer.
 * Note : le fichier 2021_porsche_911_turbo_s_992.glb préfixe presque tous ses
 * meshes avec le namespace Maya "Porsche:" / "Porsche_911TurboS992..." et les
 * tags matériaux "Textured" / "NonTextured". On retire ces préfixes/tags avant
 * le test pour ne pas masquer la carrosserie, les vitres ou les jantes.
 */
const HIDDEN_MESH_KEYWORDS = [
  "badge",
  "badging",
  "logo",
  "emblem",
  "crest",
  "porsche",
  "carrera",
  "911",
  "text",
  "letter",
  "decal",
  "plate",
] as const;

function normalizeMeshNameForBadgeCheck(rawName: string): string {
  return rawName
    .toLowerCase()
    .replace(/porsche:porsche_911turbos992_2021/g, "")
    .replace(/porsche_911turbos992(?:_202|_2)?/g, "")
    .replace(/porsche_911turbos9?/g, "")
    .replace(/porsche_911tur(?:bo)?/g, "")
    .replace(/porsche_911t?/g, "")
    .replace(/porsche_91/g, "")
    .replace(/porsche:/g, "")
    .replace(/geo_porsche__/g, "geo_")
    .replace(/nontextured|textured|nontextu/g, "");
}

function shouldHideMesh(meshName: string): boolean {
  const normalized = normalizeMeshNameForBadgeCheck(meshName);
  return HIDDEN_MESH_KEYWORDS.some((keyword) => normalized.includes(keyword));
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
        if ((child as THREE.Mesh).isMesh) {
          const name = child.name || "(unnamed)";
          allMeshes.push(name);

          if (shouldHideMesh(name)) {
            child.visible = false;
            hiddenMeshes.push(name);
          }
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

export default HeroCar911;