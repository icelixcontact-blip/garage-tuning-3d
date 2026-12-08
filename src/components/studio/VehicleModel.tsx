"use client";

import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { FleetVehicle, PAINT_SWATCHES, PaintKey, PaintSwatch } from "@/lib/fleet";

interface VehicleModelProps {
  vehicle: FleetVehicle;
  paintId: PaintKey;
  headlightsOn?: boolean;
  instantPaint?: boolean;
}

function getBaseCoatParams(swatch: PaintSwatch) {
  const metalness =
    swatch.metalness >= 0.25
      ? Math.min(0.72, swatch.metalness + 0.08)
      : swatch.metalness;
  const roughness = Math.min(0.32, swatch.roughness + 0.05);
  return { metalness, roughness };
}

function createHeadlightFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size * 0.38,
    4,
    size / 2,
    size * 0.5,
    size * 0.48
  );
  grad.addColorStop(0, "rgba(255, 255, 255, 0.52)");
  grad.addColorStop(0.35, "rgba(240, 244, 255, 0.22)");
  grad.addColorStop(0.75, "rgba(220, 230, 255, 0.05)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHeadlightOpticHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.28, "rgba(245, 250, 255, 0.72)");
  grad.addColorStop(0.62, "rgba(220, 238, 255, 0.22)");
  grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function LoadedVehicle({
  vehicle,
  paintId,
  headlightsOn = true,
  instantPaint = false,
}: VehicleModelProps) {
  const { scene } = useGLTF(vehicle.modelPath, "/draco/");
  const { invalidate } = useThree();

  const bodyMatsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const drlMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const targetColor = useMemo(() => new THREE.Color(), []);
  const floorBeamTex = useMemo(
    () => (typeof document !== "undefined" ? createHeadlightFloorTexture() : null),
    []
  );

  useEffect(() => {
    return () => {
      floorBeamTex?.dispose();
    };
  }, [floorBeamTex]);

  const swatch = useMemo(
    () => PAINT_SWATCHES.find((p) => p.id === paintId) ?? PAINT_SWATCHES[0],
    [paintId]
  );

  const { cloned, normScale, normOffset, normRotY } = useMemo(() => {
    const root = scene.clone(true);
    root.updateMatrixWorld(true);

    // Redressement parfait des roues avant braquées (20°) uniquement sur m4-hero.glb
    if (vehicle.id === "bmw-m4" || vehicle.modelPath.includes("m4-hero")) {
      const steeredLeft: THREE.Object3D[] = [];
      const steeredRight: THREE.Object3D[] = [];
      root.traverse((obj) => {
        const qy = Math.abs(obj.quaternion.y);
        if (Math.abs(qy - 0.573576) < 0.02 || Math.abs(qy - 0.819152) < 0.02) {
          if (obj.position.x >= 0) steeredLeft.push(obj);
          else steeredRight.push(obj);
        }
      });

      const straightenGroup = (items: THREE.Object3D[]) => {
        if (items.length === 0) return;
        const groupBox = new THREE.Box3();
        for (const it of items) {
          groupBox.expandByObject(it);
        }
        const pivot = groupBox.getCenter(new THREE.Vector3());
        const yAxis = new THREE.Vector3(0, 1, 0);
        const angle = THREE.MathUtils.degToRad(20);
        for (const it of items) {
          it.position.sub(pivot).applyAxisAngle(yAxis, angle).add(pivot);
          it.rotateOnWorldAxis(yAxis, angle);
        }
      };

      straightenGroup(steeredLeft);
      straightenGroup(steeredRight);
      root.updateMatrixWorld(true);
    }

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = vehicle.targetLength / maxDim;
    const alignY = size.x > size.z ? Math.PI / 2 : 0;
    const offset: [number, number, number] =
      alignY !== 0
        ? [-center.z * scale, -box.min.y * scale, center.x * scale]
        : [-center.x * scale, -box.min.y * scale, -center.z * scale];

    return { cloned: root, normScale: scale, normOffset: offset, normRotY: alignY };
  }, [scene, vehicle.id, vehicle.modelPath, vehicle.targetLength]);

  useEffect(() => {
    const bodyMats: THREE.MeshPhysicalMaterial[] = [];
    const drlMats: THREE.MeshStandardMaterial[] = [];
    const initialSwatch =
      PAINT_SWATCHES.find((p) => p.id === paintId) ?? PAINT_SWATCHES[0];
    const initialCoat = getBaseCoatParams(initialSwatch);

    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = false;

      const meshName = obj.name.toLowerCase();
      const origMat = obj.material as THREE.MeshStandardMaterial;
      if (!origMat) return;

      const matName = (origMat.name || "").toLowerCase();

      // 1. Carrosserie vernie bi-couche (base métallisée + vernis clearcoat réaliste)
      const isPorsche911Body =
        (matName === "palettematerial005" &&
          !meshName.includes("wheel") &&
          !meshName.includes("rim")) ||
        meshName.includes("exterior_a_regiona") ||
        meshName.includes("2021regiona1");

      if (
        matName === "carpaint" ||
        matName === "material_692" ||
        meshName.includes("_carpaint_") ||
        meshName.includes("#692_") ||
        isPorsche911Body
      ) {
        const phys = new THREE.MeshPhysicalMaterial({
          name: origMat.name || "PaletteMaterial005",
          color: new THREE.Color(initialSwatch.hex),
          metalness: initialCoat.metalness,
          roughness: initialCoat.roughness,
          clearcoat: 1.0,
          clearcoatRoughness: 0.045,
          ior: 1.52,
          reflectivity: 0.9,
          envMapIntensity: 1.15,
        });
        phys.map = null;
        phys.metalnessMap = null;
        phys.roughnessMap = null;
        phys.needsUpdate = true;
        obj.material = phys;
        bodyMats.push(phys);
        return;
      }

      // 1b. Étriers de frein Porsche 911 (PaletteMaterial010 / caliper_color_0) en noir
      if (
        matName === "palettematerial010" ||
        meshName.includes("caliper_color")
      ) {
        const caliperMat = new THREE.MeshStandardMaterial({
          name: origMat.name || "PaletteMaterial010",
          color: new THREE.Color("#111111"),
          roughness: 0.35,
          metalness: 0.3,
        });
        caliperMat.needsUpdate = true;
        obj.material = caliperMat;
        return;
      }

      // 2. Vitres fortement teintées diélectriques (effet Fresnel doux, non miroir chromé)
      const isWindow =
        matName === "windows" ||
        matName === "d_glass" ||
        matName === "material_699" ||
        matName === "palettematerial013" ||
        meshName.includes("_windows_") ||
        meshName.includes("_d_glass_") ||
        meshName.includes("windshield") ||
        (meshName.includes("window") && !meshName.includes("switch"));

      if (isWindow) {
        obj.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#050608"),
          metalness: 0.06,
          roughness: 0.07,
          ior: 1.52,
          reflectivity: 0.85,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 0.85,
          transparent: false,
        });
        return;
      }

      // Verre clair des optiques avant (pour laisser passer l'éclat des DRL)
      if (
        matName === "glass_light" ||
        matName === "material_775" ||
        matName === "palettematerial012" ||
        meshName.includes("headglass") ||
        meshName.includes("lights_glass_clear") ||
        meshName.includes("lightfront_a_glassouter") ||
        meshName.includes("light_glass")
      ) {
        obj.material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#FFFFFF"),
          metalness: 0.08,
          roughness: 0.05,
          transparent: true,
          opacity: 0.16,
          envMapIntensity: 0.9,
        });
        return;
      }

      // 3. Masquage des meshes intérieurs invisibles derrière vitres teintées
      if (
        meshName.startsWith("r:int_") ||
        meshName.startsWith("seats_") ||
        meshName.startsWith("rearseats_") ||
        meshName.startsWith("rear_seatbackrest") ||
        meshName.startsWith("dashboard_") ||
        meshName.startsWith("steering wheel") ||
        meshName.startsWith("seatbelt_") ||
        meshName.startsWith("sunvisors_")
      ) {
        obj.visible = false;
        return;
      }

      // 3b. Golf 8 R : grille/radiateur intérieur derrière le pare-chocs avant en noir mat
      if (meshName.includes("grilleinterior")) {
        obj.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color("#090A0C"),
          metalness: 0.12,
          roughness: 0.92,
          envMapIntensity: 0.35,
        });
        return;
      }

      const mat = origMat.clone();

      // 4. Signatures lumineuses Phares avant (Golf 8 R + M4 + Porsche 911)
      const isGolfFrontLight =
        meshName.includes("ext_lights_glow") ||
        meshName.includes("ext_lights_steeringwheel_grip") ||
        meshName.includes("ext_lights_chrome_squares") ||
        (meshName.includes("ext_lights") &&
          (matName === "glow" || matName === "light" || matName === "blue"));
      const isM4FrontLight =
        (meshName.startsWith("headlight") || meshName.startsWith("glsslight")) &&
        (matName === "material_701" ||
          matName === "material_716" ||
          matName === "material_708");
      const isPorsche911FrontLight =
        matName === "light_t" ||
        matName === "palettematerial017" ||
        matName === "palettematerial035" ||
        (meshName.includes("lightfront") &&
          !meshName.includes("glassouter") &&
          !meshName.includes("badge"));

      if (isGolfFrontLight || isM4FrontLight || isPorsche911FrontLight) {
        mat.map = null;
        mat.color.set(headlightsOn ? "#FFFFFF" : "#141518");
        mat.emissive = new THREE.Color("#FFFFFF");
        mat.emissiveIntensity = headlightsOn ? 4.5 : 0.0;
        mat.needsUpdate = true;
        drlMats.push(mat);
        obj.material = mat;
        return;
      }

      if (matName === "material_753" || meshName.startsWith("rim")) {
        mat.color.set("#16171B");
        mat.metalness = 0.88;
        mat.roughness = 0.24;
        mat.envMapIntensity = 1.45;
      } else if (meshName.includes("rim_")) {
        mat.metalness = 0.82;
        mat.roughness = 0.24;
        mat.envMapIntensity = 1.45;
      } else if (matName === "material_773") {
        mat.color.set("#3F3F46");
        mat.metalness = 0.75;
        mat.roughness = 0.25;
        mat.envMapIntensity = 1.1;
      } else {
        mat.envMapIntensity = 1.05;
      }

      obj.material = mat;
    });

    bodyMatsRef.current = bodyMats;
    drlMatsRef.current = drlMats;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloned]);

  useEffect(() => {
    const targetCoat = getBaseCoatParams(swatch);
    for (const mat of bodyMatsRef.current) {
      if (instantPaint) {
        mat.color.set(swatch.hex);
        mat.metalness = targetCoat.metalness;
        mat.roughness = targetCoat.roughness;
      }
      mat.needsUpdate = true;
    }
    invalidate();
  }, [swatch, instantPaint, invalidate]);

  useEffect(() => {
    for (const mat of drlMatsRef.current) {
      mat.color.set(headlightsOn ? "#FFFFFF" : "#141518");
      mat.emissiveIntensity = headlightsOn ? 4.5 : 0.0;
      mat.needsUpdate = true;
    }
    invalidate();
  }, [headlightsOn, invalidate]);

  useFrame((_, delta) => {
    targetColor.set(swatch.hex);
    const targetCoat = getBaseCoatParams(swatch);
    const t = instantPaint ? 1 : 1 - Math.exp(-7.5 * delta);
    for (const mat of bodyMatsRef.current) {
      mat.color.lerp(targetColor, t);
      mat.metalness = THREE.MathUtils.lerp(mat.metalness, targetCoat.metalness, t);
      mat.roughness = THREE.MathUtils.lerp(mat.roughness, targetCoat.roughness, t);
    }
  });

  return (
    <group>
      <group position={normOffset} rotation={[0, normRotY, 0]} scale={normScale}>
        <primitive object={cloned} />
      </group>

      {/* Reflet doux des phares sur le sol devant le bouclier avant */}
      {headlightsOn && floorBeamTex && (
        <>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0.62, 0.005, 2.55]}
            renderOrder={2}
          >
            <planeGeometry args={[1.35, 2.1]} />
            <meshBasicMaterial
              map={floorBeamTex}
              transparent
              opacity={0.75}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[-0.62, 0.005, 2.55]}
            renderOrder={2}
          >
            <planeGeometry args={[1.35, 2.1]} />
            <meshBasicMaterial
              map={floorBeamTex}
              transparent
              opacity={0.75}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <pointLight
            position={[0.64, 0.48, 2.35]}
            intensity={3.2}
            distance={2.6}
            color="#FFFFFF"
          />
          <pointLight
            position={[-0.64, 0.48, 2.35]}
            intensity={3.2}
            distance={2.6}
            color="#FFFFFF"
          />
        </>
      )}
    </group>
  );
}

export function preloadVehicleModel(modelPath: string) {
  useGLTF.preload(modelPath, "/draco/");
}

export function VehicleModel(props: VehicleModelProps) {
  return (
    <Suspense fallback={null}>
      <LoadedVehicle {...props} />
    </Suspense>
  );
}