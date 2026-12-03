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

const SHOWCASE_PAINT_CYCLE = [
  new THREE.Color("#F4F4F5"), // Blanc Craie
  new THREE.Color("#6B7280"), // Gris Nardo
  new THREE.Color("#141418"), // Noir Carbone
];

function RealM4Model({ car, selection, mode, showcaseStep }: CarModelProps) {
  const { scene } = useGLTF(car.modelPath, "/draco/");

  const bodyMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const rimMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const aeroMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const exhaustMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const underglowLightFrontRef = useRef<THREE.PointLight>(null);
  const underglowLightCenterRef = useRef<THREE.PointLight>(null);
  const underglowStripMatRef = useRef<THREE.MeshBasicMaterial>(null);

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

  // Parcours des meshes & matériaux PBR du .glb BMW M4 Competition
  useEffect(() => {
    const bodyMats: THREE.MeshStandardMaterial[] = [];
    const rimMats: THREE.MeshStandardMaterial[] = [];
    const aeroMats: THREE.MeshStandardMaterial[] = [];
    const exhaustMats: THREE.MeshStandardMaterial[] = [];

    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const meshName = obj.name.toLowerCase();
      const origMat = obj.material as THREE.MeshStandardMaterial;
      if (!origMat) return;

      const mat = origMat.clone();
      const matName = (mat.name || "").toLowerCase();

      // 1. Carrosserie principale (Material_692 / body_paint)
      if (
        matName === "material_692" ||
        meshName.includes("#692_") ||
        meshName.startsWith("body_paint")
      ) {
        mat.color.set("#F4F4F5");
        mat.metalness = 0.14;
        mat.roughness = 0.18;
        mat.envMapIntensity = 1.65;
        if ("clearcoat" in mat) {
          (mat as THREE.MeshPhysicalMaterial).clearcoat = 1.0;
          (mat as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.04;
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
        mat.roughness = 0.24;
        mat.envMapIntensity = 1.5;
        rimMats.push(mat);
      }
      // 3. Étriers de frein M (Material_773) -> Bleu Électrique #0EA5E9
      else if (matName === "material_773" || meshName.includes("brake_material #773")) {
        mat.color.set("#0EA5E9");
        mat.metalness = 0.6;
        mat.roughness = 0.22;
      }
      // 4. Kit Aéro Carbone (Material_698, spoiler, diffuser, skirt, rooffin)
      else if (
        matName === "material_698" ||
        meshName.includes("diffuser") ||
        meshName.includes("spoiler") ||
        meshName.includes("rooffin") ||
        (meshName.startsWith("skirt") && meshName.includes("#694_"))
      ) {
        mat.roughness = 0.22;
        mat.metalness = 0.5;
        mat.envMapIntensity = 1.45;
        if (!mat.map) {
          mat.color.set("#0F0F13");
          aeroMats.push(mat);
        }
      }
      // 5. Échappement (exhausts / exhaust muffler)
      else if (meshName.startsWith("exhaust")) {
        mat.metalness = 0.94;
        mat.roughness = 0.16;
        mat.envMapIntensity = 1.6;
        if (!mat.map) {
          exhaustMats.push(mat);
        }
      }
      // 6. Signature LED Phares avant (DRL blancs + accent Laserlight bleu)
      else if (
        (meshName.startsWith("headlight") || meshName.startsWith("glsslight")) &&
        (matName === "material_701" || matName === "material_716")
      ) {
        mat.color.set("#FFFFFF");
        mat.emissive = new THREE.Color("#FFFFFF");
        mat.emissiveIntensity = 3.2;
      } else if (meshName.startsWith("headlight") && matName === "material_708") {
        mat.color.set("#0EA5E9");
        mat.emissive = new THREE.Color("#0EA5E9");
        mat.emissiveIntensity = 2.6;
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
  }, [cloned]);

  // Transitions temps réel 60 FPS (Peinture, Jantes, Aéro Carbone, Halo Châssis LED)
  useFrame(({ clock }, delta) => {
    const step = 1 - Math.exp(-4.8 * delta);

    const paintHex = resolveHex("paint", selection.paint);
    const wheelHex = resolveHex("wheels", selection.wheels);
    const diffuserHex = resolveHex("diffuser", selection.diffuser);
    const exhaustHex = resolveHex("exhaust", selection.exhaust);

    // 1. Peinture carrosserie
    if (mode === "showcase" && showcaseStep === 0) {
      const idx = Math.floor(clock.getElapsedTime() / 1.6) % SHOWCASE_PAINT_CYCLE.length;
      targetPaintColor.copy(SHOWCASE_PAINT_CYCLE[idx]);
    } else if (mode === "showcase") {
      targetPaintColor.set("#F4F4F5");
    } else {
      targetPaintColor.set(paintHex);
    }
    for (const mat of bodyMatsRef.current) {
      mat.color.lerp(targetPaintColor, step);
    }

    // 2. Jantes
    targetRimColor.set(mode === "showcase" ? "#18181B" : wheelHex);
    for (const mat of rimMatsRef.current) {
      mat.color.lerp(targetRimColor, step);
    }

    // 3. Kit Aéro Carbone
    targetAeroColor.set(mode === "showcase" ? "#09090B" : diffuserHex);
    for (const mat of aeroMatsRef.current) {
      mat.color.lerp(targetAeroColor, step);
    }

    // 4. Échappement
    targetExhaustColor.set(mode === "showcase" ? "#38BDF8" : exhaustHex);
    for (const mat of exhaustMatsRef.current) {
      mat.color.lerp(targetExhaustColor, step);
    }

    // 5. Halo lumineux Bleu Électrique (#0EA5E9) sous bas de caisse & lame avant
    const pulse =
      mode === "showcase" && showcaseStep === 3
        ? 1.2 + Math.sin(clock.getElapsedTime() * 4.5) * 0.55
        : selection.exhaust === "exh-led-blue" || mode === "showcase"
        ? 1.0
        : 0.2;

    if (underglowLightCenterRef.current) {
      underglowLightCenterRef.current.intensity = THREE.MathUtils.lerp(
        underglowLightCenterRef.current.intensity,
        pulse * 16,
        step
      );
    }
    if (underglowLightFrontRef.current) {
      underglowLightFrontRef.current.intensity = THREE.MathUtils.lerp(
        underglowLightFrontRef.current.intensity,
        pulse * 12,
        step
      );
    }
    if (underglowStripMatRef.current) {
      underglowStripMatRef.current.opacity = THREE.MathUtils.lerp(
        underglowStripMatRef.current.opacity,
        Math.min(0.92, pulse * 0.75),
        step
      );
    }
  });

  return (
    <group scale={car.bodyScale}>
      <group position={normOffset} scale={normScale}>
        <primitive object={cloned} />
      </group>

      {/* Halo Bleu Électrique (#0EA5E9) sous bas de caisse et lame avant */}
      <pointLight
        ref={underglowLightCenterRef}
        position={[0, 0.11, 0]}
        color="#0EA5E9"
        intensity={16}
        distance={4.6}
        decay={2}
      />
      <pointLight
        ref={underglowLightFrontRef}
        position={[0, 0.1, 1.75]}
        color="#38BDF8"
        intensity={12}
        distance={3.2}
        decay={2}
      />

      {/* Néons LED sous bas de caisse gauche/droite et lame avant */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.12]}>
        <planeGeometry args={[1.88, 4.18]} />
        <meshBasicMaterial
          ref={underglowStripMatRef}
          color="#0EA5E9"
          transparent
          opacity={0.75}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.08]}>
        <planeGeometry args={[1.52, 3.68]} />
        <meshBasicMaterial color="#09090B" />
      </mesh>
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