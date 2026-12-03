"use client";

import React, { Component, Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BuildSelection, CATALOG, CarModelConfig } from "@/data/catalog";

interface CarModelProps {
  car: CarModelConfig;
  selection: BuildSelection;
}

function resolveHex(zone: keyof BuildSelection, id: string): string {
  return CATALOG[zone].find((item) => item.id === id)?.colorHex ?? "#18181B";
}

function GLBCar({ car, selection }: CarModelProps) {
  const { scene } = useGLTF(car.modelPath, "/draco/");
  const cloned = useMemo(() => scene.clone(true), [scene]);

  const paintHex = resolveHex("paint", selection.paint);
  const wheelHex = resolveHex("wheels", selection.wheels);
  const diffuserHex = resolveHex("diffuser", selection.diffuser);
  const exhaustHex = resolveHex("exhaust", selection.exhaust);

  useEffect(() => {
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const name = obj.name.toLowerCase();
      const mat = (obj.material as THREE.MeshStandardMaterial).clone();

      if (name.startsWith("body_paint")) {
        mat.color.set(paintHex);
        mat.metalness = 0.65;
        mat.roughness = 0.2;
      } else if (name.startsWith("wheel_")) {
        mat.color.set(wheelHex);
        mat.metalness = 0.88;
        mat.roughness = 0.22;
      } else if (name.startsWith("diffuser")) {
        mat.color.set(diffuserHex);
        mat.roughness = 0.38;
      } else if (name.startsWith("exhaust")) {
        mat.color.set(exhaustHex);
        mat.metalness = 0.95;
        mat.roughness = 0.14;
      }
      obj.material = mat;
    });
  }, [cloned, paintHex, wheelHex, diffuserHex, exhaustHex]);

  return <primitive object={cloned} />;
}

function WheelAssembly({
  name,
  position,
  isLeft,
  rimColor,
  spokeCount,
}: {
  name: string;
  position: [number, number, number];
  isLeft: boolean;
  rimColor: string;
  spokeCount: number;
}) {
  const outerX = isLeft ? 0.11 : -0.11;
  const spokes = useMemo(
    () => Array.from({ length: spokeCount }, (_, i) => (i * Math.PI * 2) / spokeCount),
    [spokeCount]
  );

  return (
    <group name={name} position={position}>
      {/* Pneu caoutchouc */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.35, 0.26, 36]} />
        <meshStandardMaterial color="#111114" roughness={0.85} metalness={0.08} />
      </mesh>
      {/* Voile de jante */}
      <mesh position={[outerX * 0.65, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.25, 0.25, 0.12, 32]} />
        <meshStandardMaterial color={rimColor} metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Disque de frein + étrier rouge */}
      <mesh position={[outerX * 0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.19, 0.19, 0.04, 24]} />
        <meshStandardMaterial color="#9CA3AF" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[outerX * 0.35, 0.06, -0.11]}>
        <boxGeometry args={[0.06, 0.11, 0.07]} />
        <meshStandardMaterial color="#EF4444" metalness={0.4} roughness={0.3} />
      </mesh>
      {/* Branches dynamiques */}
      <group position={[outerX, 0, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.055, 0.055, 0.03, 16]} />
          <meshStandardMaterial color={rimColor} metalness={0.92} roughness={0.18} />
        </mesh>
        {spokes.map((angle, idx) => (
          <mesh
            key={idx}
            position={[0, Math.sin(angle) * 0.12, Math.cos(angle) * 0.12]}
            rotation={[angle, 0, 0]}
          >
            <boxGeometry args={[0.025, 0.028, 0.22]} />
            <meshStandardMaterial color={rimColor} metalness={0.92} roughness={0.18} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function SculptedProceduralCar({ car, selection }: CarModelProps) {
  const paintHex = resolveHex("paint", selection.paint);
  const wheelHex = resolveHex("wheels", selection.wheels);
  const diffuserHex = resolveHex("diffuser", selection.diffuser);
  const exhaustHex = resolveHex("exhaust", selection.exhaust);

  const spokeCount =
    selection.wheels === "wheel-stock"
      ? 5
      : selection.wheels === "wheel-bronze"
      ? 7
      : 10;

  const finCount =
    selection.diffuser === "diff-stock"
      ? 2
      : selection.diffuser === "diff-abs"
      ? 3
      : 5;

  const isQuadExhaust = selection.exhaust !== "exh-stock";

  const bodyGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    // Profil coupé sportif (Z = longueur avant +2.15 à arrière -2.15, Y = hauteur)
    shape.moveTo(-2.08, 0.22);
    shape.lineTo(2.05, 0.2);
    shape.quadraticCurveTo(2.18, 0.34, 2.02, 0.48);
    shape.lineTo(1.05, 0.66); // capot plongeant
    shape.lineTo(0.32, 1.08); // pare-brise incliné
    shape.quadraticCurveTo(-0.25, 1.15, -0.82, 1.04); // toit fastback
    shape.lineTo(-1.82, 0.72); // lunette arrière
    shape.lineTo(-2.12, 0.62); // coffre
    shape.lineTo(-2.15, 0.32);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.66,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 4,
    });
    // Centrer sur X et orienter longueur sur Z
    geo.translate(0, 0, -0.83);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const cabinGlassGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.88, 0.67);
    shape.lineTo(0.3, 1.03);
    shape.quadraticCurveTo(-0.22, 1.09, -0.76, 1.0);
    shape.lineTo(-1.62, 0.72);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.32,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -0.66);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const fins = useMemo(() => {
    return Array.from({ length: finCount }, (_, i) => {
      const t = (i / (finCount - 1)) * 2 - 1;
      return t * 0.56;
    });
  }, [finCount]);

  return (
    <group scale={car.bodyScale}>
      {/* Carrosserie principale vernie */}
      <mesh name="body_paint" geometry={bodyGeometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={paintHex}
          metalness={0.62}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Vitrage teinté */}
      <mesh geometry={cabinGlassGeometry}>
        <meshPhysicalMaterial
          color="#09090B"
          metalness={0.9}
          roughness={0.08}
          clearcoat={1}
        />
      </mesh>

      {/* Lame avant & bas de caisse */}
      <mesh position={[0, 0.18, 2.08]} castShadow>
        <boxGeometry args={[1.82, 0.04, 0.24]} />
        <meshStandardMaterial color="#141418" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[0.91, 0.19, 0]} castShadow>
        <boxGeometry args={[0.08, 0.05, 2.15]} />
        <meshStandardMaterial color="#141418" roughness={0.45} metalness={0.3} />
      </mesh>
      <mesh position={[-0.91, 0.19, 0]} castShadow>
        <boxGeometry args={[0.08, 0.05, 2.15]} />
        <meshStandardMaterial color="#141418" roughness={0.45} metalness={0.3} />
      </mesh>

      {/* Phares LED avant + bandeau LED arrière */}
      <mesh position={[0.64, 0.44, 2.1]}>
        <boxGeometry args={[0.38, 0.05, 0.06]} />
        <meshBasicMaterial color="#FAFAFA" />
      </mesh>
      <mesh position={[-0.64, 0.44, 2.1]}>
        <boxGeometry args={[0.38, 0.05, 0.06]} />
        <meshBasicMaterial color="#FAFAFA" />
      </mesh>
      <mesh position={[0, 0.54, -2.16]}>
        <boxGeometry args={[1.64, 0.045, 0.04]} />
        <meshBasicMaterial color="#EF4444" />
      </mesh>

      {/* Aileron GT optionnel selon le modèle */}
      {car.hasWing && (
        <group position={[0, 0.88, -1.96]}>
          <mesh position={[0.52, -0.1, 0]}>
            <boxGeometry args={[0.04, 0.22, 0.16]} />
            <meshStandardMaterial color="#18181B" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[-0.52, -0.1, 0]}>
            <boxGeometry args={[0.04, 0.22, 0.16]} />
            <meshStandardMaterial color="#18181B" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[1.68, 0.035, 0.26]} />
            <meshStandardMaterial color={diffuserHex} metalness={0.4} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* 4 Roues + freins */}
      <WheelAssembly name="wheel_fl" position={[0.88, 0.35, 1.32]} isLeft={true} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_fr" position={[-0.88, 0.35, 1.32]} isLeft={false} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_rl" position={[0.9, 0.35, -1.3]} isLeft={true} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_rr" position={[-0.9, 0.35, -1.3]} isLeft={false} rimColor={wheelHex} spokeCount={spokeCount} />

      {/* Diffuseur arrière + ailettes dynamiques */}
      <group name="diffuser" position={[0, 0.22, -2.1]}>
        <mesh castShadow>
          <boxGeometry args={[1.52, 0.11, 0.2]} />
          <meshStandardMaterial color={diffuserHex} metalness={0.35} roughness={0.38} />
        </mesh>
        {fins.map((x, idx) => (
          <mesh key={idx} position={[x, -0.02, -0.06]} castShadow>
            <boxGeometry args={[0.03, 0.13, 0.22]} />
            <meshStandardMaterial color={diffuserHex} metalness={0.45} roughness={0.32} />
          </mesh>
        ))}
      </group>

      {/* Sorties d'échappement (double ou quad) */}
      <group name="exhaust">
        {(isQuadExhaust ? [-0.62, -0.46, 0.46, 0.62] : [-0.52, 0.52]).map((x, idx) => (
          <mesh key={idx} position={[x, 0.24, -2.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.14, 20]} />
            <meshStandardMaterial color={exhaustHex} metalness={0.96} roughness={0.14} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

class ModelErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function CarModel({ car, selection }: CarModelProps) {
  const fallback = <SculptedProceduralCar car={car} selection={selection} />;
  return (
    <ModelErrorBoundary key={car.slug} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBCar car={car} selection={selection} />
      </Suspense>
    </ModelErrorBoundary>
  );
}