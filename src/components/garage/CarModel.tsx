"use client";

import React, { Component, Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BuildSelection, CATALOG } from "@/data/catalog";

interface CarModelProps {
  modelPath: string;
  selection: BuildSelection;
}

function resolveHex(zone: keyof BuildSelection, id: string): string {
  return CATALOG[zone].find((item) => item.id === id)?.colorHex ?? "#18181B";
}

function GLBCar({ modelPath, selection }: CarModelProps) {
  const { scene } = useGLTF(modelPath, "/draco/");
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
        mat.roughness = 0.22;
      } else if (name.startsWith("wheel_")) {
        mat.color.set(wheelHex);
        mat.metalness = 0.85;
        mat.roughness = 0.25;
      } else if (name.startsWith("diffuser")) {
        mat.color.set(diffuserHex);
        mat.roughness = 0.4;
      } else if (name.startsWith("exhaust")) {
        mat.color.set(exhaustHex);
        mat.metalness = 0.95;
        mat.roughness = 0.15;
      }
      obj.material = mat;
    });
  }, [cloned, paintHex, wheelHex, diffuserHex, exhaustHex]);

  return <primitive object={cloned} />;
}

function FallbackProceduralCar({ selection }: { selection: BuildSelection }) {
  const paintHex = resolveHex("paint", selection.paint);
  const wheelHex = resolveHex("wheels", selection.wheels);
  const diffuserHex = resolveHex("diffuser", selection.diffuser);
  const exhaustHex = resolveHex("exhaust", selection.exhaust);

  const wheelPositions: [string, [number, number, number]][] = [
    ["wheel_fl", [0.85, 0.34, 1.3]],
    ["wheel_fr", [-0.85, 0.34, 1.3]],
    ["wheel_rl", [0.85, 0.34, -1.3]],
    ["wheel_rr", [-0.85, 0.34, -1.3]],
  ];

  return (
    <group>
      <mesh name="body_paint" position={[0, 0.52, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.48, 4.15]} />
        <meshStandardMaterial color={paintHex} metalness={0.7} roughness={0.2} />
      </mesh>
      <mesh name="body_paint_cabin" position={[0, 0.92, -0.18]} castShadow>
        <boxGeometry args={[1.46, 0.38, 1.95]} />
        <meshStandardMaterial color={paintHex} metalness={0.7} roughness={0.2} />
      </mesh>
      {wheelPositions.map(([name, pos]) => (
        <mesh key={name} name={name} position={pos} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.26, 28]} />
          <meshStandardMaterial color={wheelHex} metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      <mesh name="diffuser" position={[0, 0.25, -2.06]} castShadow>
        <boxGeometry args={[1.45, 0.14, 0.16]} />
        <meshStandardMaterial color={diffuserHex} metalness={0.35} roughness={0.45} />
      </mesh>
      <group name="exhaust">
        {[-0.52, -0.36, 0.36, 0.52].map((x, idx) => (
          <mesh key={idx} position={[x, 0.26, -2.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.14, 16]} />
            <meshStandardMaterial color={exhaustHex} metalness={0.95} roughness={0.15} />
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

export function CarModel({ modelPath, selection }: CarModelProps) {
  const fallback = <FallbackProceduralCar selection={selection} />;
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBCar modelPath={modelPath} selection={selection} />
      </Suspense>
    </ModelErrorBoundary>
  );
}
