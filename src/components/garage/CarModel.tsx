"use client";

import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  BuildSelection,
  CATALOG,
  CarModelConfig,
  ShowcaseStep,
} from "@/data/catalog";

interface CarModelProps {
  car: CarModelConfig;
  selection: BuildSelection;
  mode: "showcase" | "configure";
  showcaseStep: ShowcaseStep;
}

function resolveHex(zone: keyof BuildSelection, id: string): string {
  return CATALOG[zone].find((item) => item.id === id)?.colorHex ?? "#F4F4F5";
}

const SHOWCASE_RIM_CYCLE = [
  new THREE.Color("#18181B"), // Noir satiné
  new THREE.Color("#D4D4D8"), // Aluminium brossé
  new THREE.Color("#B45309"), // Bronze forgé
];

function RealM4Model({ car, selection, mode, showcaseStep }: CarModelProps) {
  const { scene } = useGLTF(car.modelPath, "/draco/");

  const bodyMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const rimMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const aeroMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const exhaustMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const driverDoorRef = useRef<THREE.Object3D | null>(null);
  const driverDoorBaseYRef = useRef<number>(Math.PI / 2);
  const underglowLightRef = useRef<THREE.PointLight>(null);

  const targetPaintColor = useMemo(() => new THREE.Color(), []);
  const targetRimColor = useMemo(() => new THREE.Color(), []);
  const targetAeroColor = useMemo(() => new THREE.Color(), []);
  const targetExhaustColor = useMemo(() => new THREE.Color(), []);

  // Centrage automatique Box3 (X=0, Z=0), pneus posés à Y=0, longueur normalisée ~4.7 unités
  const { cloned, normScale, normOffset } = useMemo(() => {
    const root = scene.clone(true);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 4.7 / maxDim;
    const offset: [number, number, number] = [
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale,
    ];

    return { cloned: root, normScale: scale, normOffset: offset };
  }, [scene]);

  // Ciblage matériaux PBR + détection du noeud Driver_Door pour ouverture portière
  useEffect(() => {
    const bodyMats: THREE.MeshStandardMaterial[] = [];
    const rimMats: THREE.MeshStandardMaterial[] = [];
    const aeroMats: THREE.MeshStandardMaterial[] = [];
    const exhaustMats: THREE.MeshStandardMaterial[] = [];
    let foundDriverDoor: THREE.Object3D | null = null;

    cloned.traverse((obj) => {
      if (obj.name === "Driver_Door") {
        foundDriverDoor = obj;
        driverDoorBaseYRef.current = obj.rotation.y;
      }

      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const meshName = obj.name.toLowerCase();
      const origMat = obj.material as THREE.MeshStandardMaterial;
      if (!origMat) return;

      const mat = origMat.clone();
      const matName = (mat.name || "").toLowerCase();

      // 1. Carrosserie principale (Material_692)
      if (
        matName === "material_692" ||
        meshName.includes("#692_") ||
        meshName.startsWith("body_paint")
      ) {
        mat.color.set("#F4F4F5");
        mat.metalness = 0.12;
        mat.roughness = 0.16;
        mat.envMapIntensity = 1.85;
        if ("clearcoat" in mat) {
          (mat as THREE.MeshPhysicalMaterial).clearcoat = 1.0;
          (mat as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.035;
        }
        bodyMats.push(mat);
      }
      // 2. Jantes (Material_753 / Rim*)
      else if (
        matName === "material_753" ||
        meshName.startsWith("rim") ||
        meshName.startsWith("wheel_")
      ) {
        mat.color.set("#18181B");
        mat.metalness = 0.88;
        mat.roughness = 0.22;
        mat.envMapIntensity = 1.75;
        rimMats.push(mat);
      }
      // 3. Étriers de frein M (Material_773) -> Bleu Électrique #0EA5E9
      else if (matName === "material_773" || meshName.includes("brake_material #773")) {
        mat.color.set("#0EA5E9");
        mat.metalness = 0.65;
        mat.roughness = 0.2;
      }
      // 4. Kit Aéro Carbone (Material_698, spoiler, diffuser, skirt, rooffin)
      else if (
        matName === "material_698" ||
        meshName.includes("diffuser") ||
        meshName.includes("spoiler") ||
        meshName.includes("rooffin") ||
        (meshName.startsWith("skirt") && meshName.includes("#694_"))
      ) {
        mat.roughness = 0.2;
        mat.metalness = 0.55;
        mat.envMapIntensity = 1.6;
        if (!mat.map) {
          mat.color.set("#141418");
          aeroMats.push(mat);
        }
      }
      // 5. Échappement (exhausts / exhaust muffler)
      else if (meshName.startsWith("exhaust")) {
        mat.metalness = 0.95;
        mat.roughness = 0.14;
        mat.envMapIntensity = 1.8;
        if (!mat.map) {
          exhaustMats.push(mat);
        }
      }
      // 6. Signature LED Phares avant
      else if (
        (meshName.startsWith("headlight") || meshName.startsWith("glsslight")) &&
        (matName === "material_701" || matName === "material_716")
      ) {
        mat.color.set("#FFFFFF");
        mat.emissive = new THREE.Color("#FFFFFF");
        mat.emissiveIntensity = 3.0;
      } else if (meshName.startsWith("headlight") && matName === "material_708") {
        mat.color.set("#0EA5E9");
        mat.emissive = new THREE.Color("#0EA5E9");
        mat.emissiveIntensity = 2.4;
      }
      // 7. Feux arrière LED
      else if (meshName.startsWith("tailpiece") && matName === "material_739") {
        mat.emissive = new THREE.Color("#FF1738");
        mat.emissiveIntensity = 3.2;
      }

      obj.material = mat;
    });

    bodyMatsRef.current = bodyMats;
    rimMatsRef.current = rimMats;
    aeroMatsRef.current = aeroMats;
    exhaustMatsRef.current = exhaustMats;
    driverDoorRef.current = foundDriverDoor;
  }, [cloned]);

  // Animation temps réel 60 FPS (Jantes Step 0, Ouverture Portière Step 1, Échappement Step 2)
  useFrame(({ clock }, delta) => {
    const step = 1 - Math.exp(-5.0 * delta);

    const paintHex = resolveHex("paint", selection.paint);
    const wheelHex = resolveHex("wheels", selection.wheels);
    const diffuserHex = resolveHex("diffuser", selection.diffuser);
    const exhaustHex = resolveHex("exhaust", selection.exhaust);

    // 1. Peinture carrosserie (Blanc Craie pur en vitrine pour faire ressortir les lignes de la M4)
    targetPaintColor.set(mode === "showcase" ? "#F4F4F5" : paintHex);
    for (const mat of bodyMatsRef.current) {
      mat.color.lerp(targetPaintColor, step);
    }

    // 2. Étape 01 : Simulation de choix de jantes (cycle de finition sur les roues en vitrine Step 0)
    if (mode === "showcase" && showcaseStep === 0) {
      const idx = Math.floor(clock.getElapsedTime() / 1.8) % SHOWCASE_RIM_CYCLE.length;
      targetRimColor.copy(SHOWCASE_RIM_CYCLE[idx]);
    } else if (mode === "showcase") {
      targetRimColor.set("#27272A");
    } else {
      targetRimColor.set(wheelHex);
    }
    for (const mat of rimMatsRef.current) {
      mat.color.lerp(targetRimColor, step);
    }

    // 3. Étape 02 : Ouverture progressive de la portière conducteur autour de sa charnière
    if (driverDoorRef.current) {
      const baseRotY = driverDoorBaseYRef.current;
      const targetDoorRotY =
        mode === "showcase" && showcaseStep === 1 ? baseRotY - 0.78 : baseRotY;
      driverDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        driverDoorRef.current.rotation.y,
        targetDoorRotY,
        step
      );
    }

    // 4. Kit Aéro & Échappement (Étape 03 met en valeur la finition des sorties)
    targetAeroColor.set(mode === "showcase" ? "#141418" : diffuserHex);
    for (const mat of aeroMatsRef.current) {
      mat.color.lerp(targetAeroColor, step);
    }

    if (mode === "showcase" && showcaseStep === 2) {
      const t = (Math.sin(clock.getElapsedTime() * 2.5) + 1) * 0.5;
      targetExhaustColor.set("#E4E4E7").lerp(new THREE.Color("#38BDF8"), t * 0.65);
    } else {
      targetExhaustColor.set(mode === "showcase" ? "#E4E4E7" : exhaustHex);
    }
    for (const mat of exhaustMatsRef.current) {
      mat.color.lerp(targetExhaustColor, step);
    }

    // 5. Halo sous caisse diffus et fondu (sans aucun rectangle géométrique)
    if (underglowLightRef.current) {
      const targetIntensity =
        selection.exhaust === "exh-led-blue" || mode === "showcase" ? 9.5 : 2.0;
      underglowLightRef.current.intensity = THREE.MathUtils.lerp(
        underglowLightRef.current.intensity,
        targetIntensity,
        step
      );
    }
  });

  return (
    <group scale={car.bodyScale}>
      <group position={normOffset} scale={normScale}>
        <primitive object={cloned} />
      </group>

      {/* Halo bleu électrique diffus et naturel sous le châssis (zéro rectangle rigide) */}
      <pointLight
        ref={underglowLightRef}
        position={[0, 0.14, 0.1]}
        color="#0EA5E9"
        intensity={9.5}
        distance={3.8}
        decay={2}
      />
    </group>
  );
}

useGLTF.preload("/models/m4-hero.glb", "/draco/");

export function CarModel(props: CarModelProps) {
  return (
    <Suspense fallback={null}>
      <RealM4Model {...props} />
    </Suspense>
  );
}