"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { LANDING_PAINTS } from "./paints";

interface LandingCarModelProps {
  progressRef: MutableRefObject<number>;
  paintIndex: number;
}

type WipeUniforms = {
  uWipe: { value: number };
  uColorFrom: { value: THREE.Color };
  uColorTo: { value: THREE.Color };
  uBlueprint: { value: number };
};

const RIM_FINISHES = ["#18181B", "#D4D4D8", "#B45309"];

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Paint wipe: the body shader keeps the original PBR lighting and replaces the
 * base colour along a soft front-to-back band driven by uWipe.
 */
function patchBodyMaterial(material: THREE.MeshStandardMaterial, uniforms: WipeUniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWipe = uniforms.uWipe;
    shader.uniforms.uColorFrom = uniforms.uColorFrom;
    shader.uniforms.uColorTo = uniforms.uColorTo;
    shader.uniforms.uBlueprint = uniforms.uBlueprint;

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWipeWorld;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWipeWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "uniform float uWipe;",
          "uniform vec3 uColorFrom;",
          "uniform vec3 uColorTo;",
          "uniform float uBlueprint;",
          "varying vec3 vWipeWorld;",
        ].join("\n")
      )
      .replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "float wipeN = clamp((vWipeWorld.z + 2.35) / 4.7, 0.0, 0.94);",
          "float wipeThreshold = 1.0 - uWipe;",
          "float wipeMix = smoothstep(wipeThreshold - 0.045, wipeThreshold + 0.045, wipeN);",
          "vec3 wipePaint = mix(uColorFrom, uColorTo, wipeMix);",
          "float wipeBand = 1.0 - smoothstep(0.0, 0.05, abs(wipeN - wipeThreshold));",
          "float wipeActive = step(0.001, uWipe) * (1.0 - step(0.999, uWipe));",
          "wipePaint += vec3(0.22) * wipeBand * wipeActive;",
          "diffuseColor.rgb = mix(wipePaint, vec3(0.015, 0.06, 0.10), uBlueprint * 0.85);",
        ].join("\n")
      );
  };
  material.customProgramCacheKey = () => "landing-body-wipe";
  material.needsUpdate = true;
}

function RealLandingCar({ progressRef, paintIndex }: LandingCarModelProps) {
  const { scene } = useGLTF("/models/m4-hero.glb", "/draco/");
  const { camera, size } = useThree();

  const rootGroupRef = useRef<THREE.Group>(null);
  const bodyMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const rimMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const headlightMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const driverDoorRef = useRef<THREE.Object3D | null>(null);
  const driverDoorBaseYRef = useRef(0);
  const cabinLightRef = useRef<THREE.PointLight>(null);
  const underglowLightRef = useRef<THREE.PointLight>(null);

  const paintColor = useMemo(() => new THREE.Color(LANDING_PAINTS[0].hex), []);
  const targetRimColor = useMemo(() => new THREE.Color(RIM_FINISHES[0]), []);
  const cameraRight = useMemo(() => new THREE.Vector3(), []);

  const wipe = useMemo<WipeUniforms>(
    () => ({
      uWipe: { value: 1 },
      uColorFrom: { value: new THREE.Color(LANDING_PAINTS[0].hex) },
      uColorTo: { value: new THREE.Color(LANDING_PAINTS[0].hex) },
      uBlueprint: { value: 0 },
    }),
    []
  );

  // Normalisation : centre X/Z, pneus posés à Y=0, longueur ~4.7 unités.
  const { cloned, normScale, normOffset } = useMemo(() => {
    const root = scene.clone(true);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const dimensions = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(dimensions);
    box.getCenter(center);

    const maxDimension = Math.max(dimensions.x, dimensions.y, dimensions.z) || 1;
    const scale = 4.7 / maxDimension;

    return {
      cloned: root,
      normScale: scale,
      normOffset: [-center.x * scale, -box.min.y * scale, -center.z * scale] as [
        number,
        number,
        number
      ],
    };
  }, [scene]);

  // Blueprint : copie filaire des panneaux de carrosserie et des jantes.
  const wire = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#0EA5E9"),
      wireframe: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const root = cloned.clone(true);
    root.visible = false;
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const source = Array.isArray(object.material) ? object.material[0] : object.material;
      const materialName = ((source as THREE.Material | undefined)?.name ?? "").toLowerCase();
      const meshName = object.name.toLowerCase();
      const keep =
        materialName === "material_692" ||
        materialName === "material_694" ||
        materialName === "material_697" ||
        materialName === "material_698" ||
        materialName === "material_753" ||
        meshName.includes("#692_") ||
        meshName.includes("#753_") ||
        meshName.startsWith("rim");

      if (keep) {
        object.material = material;
        object.castShadow = false;
        object.receiveShadow = false;
      } else {
        object.visible = false;
      }
    });

    return { root, material };
  }, [cloned]);

  useEffect(() => {
    const bodyMats: THREE.MeshStandardMaterial[] = [];
    const rimMats: THREE.MeshStandardMaterial[] = [];
    const headlightMats: THREE.MeshStandardMaterial[] = [];
    let foundDriverDoor: THREE.Object3D | null = null;

    cloned.traverse((object) => {
      if (object.name === "Driver_Door") {
        foundDriverDoor = object;
        driverDoorBaseYRef.current = object.rotation.y;
      }

      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;

      const meshName = object.name.toLowerCase();
      const isMaterialArray = Array.isArray(object.material);
      const sourceMats = isMaterialArray
        ? (object.material as THREE.Material[])
        : [object.material as THREE.Material];

      const nextMats = sourceMats.map((source) => {
        const mat = source.clone() as THREE.MeshStandardMaterial;
        const matName = (mat.name || "").toLowerCase();

        if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;

        // 1. Carrosserie principale — le shader de balayage peinture remplace la couleur.
        if (matName === "material_692" || meshName.includes("#692_")) {
          mat.color.set("#FFFFFF");
          mat.metalness = 0.16;
          mat.roughness = 0.18;
          mat.envMapIntensity = 1.9;
          mat.emissive.set("#0EA5E9");
          mat.emissiveIntensity = 0;
          if ("clearcoat" in mat) {
            (mat as THREE.MeshPhysicalMaterial).clearcoat = 1;
            (mat as THREE.MeshPhysicalMaterial).clearcoatRoughness = 0.035;
          }
          patchBodyMaterial(mat, wipe);
          bodyMats.push(mat);
          return mat;
        }

        // 2. Jantes — finition animée pendant l'acte blueprint.
        if (matName === "material_753" || meshName.startsWith("rim")) {
          mat.color.set(RIM_FINISHES[0]);
          mat.metalness = 0.9;
          mat.roughness = 0.24;
          mat.envMapIntensity = 1.8;
          mat.emissive.set("#0EA5E9");
          mat.emissiveIntensity = 0;
          rimMats.push(mat);
          return mat;
        }

        // 3. Étriers M.
        if (matName === "material_773" || meshName.includes("brake_material #773")) {
          mat.color.set("#0EA5E9");
          mat.metalness = 0.7;
          mat.roughness = 0.2;
          return mat;
        }

        // 4. Kit aéro carbone.
        if (
          matName === "material_698" ||
          meshName.includes("diffuser") ||
          meshName.includes("spoiler") ||
          meshName.includes("rooffin")
        ) {
          mat.roughness = 0.22;
          mat.metalness = 0.55;
          mat.envMapIntensity = 1.6;
          if (!mat.map) mat.color.set("#141418");
          return mat;
        }

        // 5. Échappement.
        if (meshName.startsWith("exhaust")) {
          mat.metalness = 0.95;
          mat.roughness = 0.15;
          mat.envMapIntensity = 1.8;
          return mat;
        }

        // 6. Signature LED avant.
        if (
          (meshName.startsWith("headlight") || meshName.startsWith("glsslight")) &&
          (matName === "material_701" || matName === "material_716")
        ) {
          mat.color.set("#FFFFFF");
          mat.emissive.set("#FFFFFF");
          mat.emissiveIntensity = 3;
          headlightMats.push(mat);
          return mat;
        }
        if (meshName.startsWith("headlight") && matName === "material_708") {
          mat.color.set("#0EA5E9");
          mat.emissive.set("#0EA5E9");
          mat.emissiveIntensity = 2.4;
          return mat;
        }

        // 7. Feux arrière LED.
        if (meshName.startsWith("tailpiece") && matName === "material_739") {
          mat.emissive.set("#FF1738");
          mat.emissiveIntensity = 2.8;
        }

        return mat;
      });

      object.material = isMaterialArray ? nextMats : nextMats[0];
    });

    bodyMatsRef.current = bodyMats;
    rimMatsRef.current = rimMats;
    headlightMatsRef.current = headlightMats;
    driverDoorRef.current = foundDriverDoor;
  }, [cloned, wipe]);

  // Le changement de teinte déclenche un balayage avant → arrière.
  useEffect(() => {
    const nextHex = LANDING_PAINTS[paintIndex]?.hex ?? LANDING_PAINTS[0].hex;
    const next = new THREE.Color(nextHex);
    if (wipe.uColorTo.value.equals(next)) return;
    wipe.uColorFrom.value.copy(wipe.uColorTo.value);
    wipe.uColorTo.value.copy(next);
    wipe.uWipe.value = 0;
    paintColor.copy(next);
  }, [paintIndex, paintColor, wipe]);

  useFrame((_, delta) => {
    const progress = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const damp = 1 - Math.exp(-5 * delta);
    // Évite qu'une frame très espacée (onglet en arrière-plan) ne saute le balayage.
    const wipeDelta = Math.min(delta, 0.05);

    // Balayage peinture.
    if (wipe.uWipe.value < 1) {
      wipe.uWipe.value = Math.min(1, wipe.uWipe.value + wipeDelta * 0.75);
    }

    // Scan blueprint.
    const blueprint = smoothstep(0.45, 0.52, progress) * (1 - smoothstep(0.68, 0.74, progress));
    wipe.uBlueprint.value = blueprint;
    wire.material.opacity = blueprint * 0.9;
    wire.root.visible = blueprint > 0.01;

    for (const mat of bodyMatsRef.current) {
      mat.metalness = THREE.MathUtils.lerp(0.16, 0, blueprint);
      mat.roughness = THREE.MathUtils.lerp(0.18, 0.9, blueprint);
      mat.envMapIntensity = THREE.MathUtils.lerp(1.9, 0.15, blueprint);
      if ("clearcoat" in mat) {
        (mat as THREE.MeshPhysicalMaterial).clearcoat = 1 - blueprint;
      }
      mat.emissiveIntensity = blueprint * 0.16;
    }

    // Finition des jantes pendant l'acte 3.
    const rimLocal = THREE.MathUtils.clamp((progress - 0.47) / 0.2, 0, 1);
    const rimHex =
      rimLocal < 0.34 ? RIM_FINISHES[0] : rimLocal < 0.67 ? RIM_FINISHES[1] : RIM_FINISHES[2];
    targetRimColor.set(progress < 0.45 ? RIM_FINISHES[0] : rimHex);
    for (const mat of rimMatsRef.current) {
      mat.color.lerp(targetRimColor, damp);
      mat.metalness = THREE.MathUtils.lerp(0.9, 0.3, blueprint);
      mat.roughness = THREE.MathUtils.lerp(0.24, 0.6, blueprint);
      mat.envMapIntensity = THREE.MathUtils.lerp(1.8, 0.3, blueprint);
      mat.emissiveIntensity = blueprint * 0.35;
    }

    // Portière conducteur : ouverture puis fermeture pendant l'acte 4.
    const doorOpen =
      smoothstep(0.7, 0.755, progress) * (1 - smoothstep(0.795, 0.845, progress));
    if (driverDoorRef.current) {
      const target = driverDoorBaseYRef.current - doorOpen * 0.95;
      driverDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        driverDoorRef.current.rotation.y,
        target,
        damp
      );
    }

    if (cabinLightRef.current) {
      cabinLightRef.current.intensity = THREE.MathUtils.lerp(
        cabinLightRef.current.intensity,
        doorOpen * 8,
        damp
      );
    }

    for (const mat of headlightMatsRef.current) {
      mat.emissiveIntensity = 3 + doorOpen * 2.4;
    }

    // Reflet doux du sol : lumière teintée par la carrosserie active.
    if (underglowLightRef.current) {
      underglowLightRef.current.color.lerp(paintColor, damp);
      underglowLightRef.current.intensity = THREE.MathUtils.lerp(
        underglowLightRef.current.intensity,
        1.2,
        damp
      );
    }

    // Acte 4 : la voiture glisse sur la moitié droite de l'écran.
    if (rootGroupRef.current) {
      const split = smoothstep(0.7, 0.75, progress) * (size.width >= 1024 ? 1 : 0);
      cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const targetX = cameraRight.x * split * 1.3;
      const targetZ = cameraRight.z * split * 1.3;
      rootGroupRef.current.position.x = THREE.MathUtils.lerp(
        rootGroupRef.current.position.x,
        targetX,
        damp
      );
      rootGroupRef.current.position.z = THREE.MathUtils.lerp(
        rootGroupRef.current.position.z,
        targetZ,
        damp
      );
    }
  });

  return (
    <group ref={rootGroupRef}>
      <group position={normOffset} scale={normScale}>
        <primitive object={cloned} />
        <primitive object={wire.root} />
      </group>

      <pointLight
        ref={underglowLightRef}
        position={[0, 0.12, 0]}
        color={LANDING_PAINTS[0].hex}
        intensity={2.2}
        distance={3.6}
        decay={2}
      />
      <pointLight
        ref={cabinLightRef}
        position={[0, 0.95, 0.15]}
        color="#E0F2FE"
        intensity={0}
        distance={2.4}
        decay={2}
      />
    </group>
  );
}

useGLTF.preload("/models/m4-hero.glb", "/draco/");

export function LandingCarModel(props: LandingCarModelProps) {
  return (
    <Suspense fallback={null}>
      <RealLandingCar {...props} />
    </Suspense>
  );
}
