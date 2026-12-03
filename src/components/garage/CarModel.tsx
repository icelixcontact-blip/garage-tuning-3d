"use client";

import React, { Component, Suspense, useEffect, useMemo, useRef } from "react";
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
  new THREE.Color("#F4F4F5"),
  new THREE.Color("#6B7280"),
  new THREE.Color("#18181B"),
];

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
        mat.metalness = 0.12;
        mat.roughness = 0.2;
      } else if (name.startsWith("wheel_")) {
        mat.color.set(wheelHex);
        mat.metalness = 0.85;
        mat.roughness = 0.28;
      } else if (name.startsWith("diffuser")) {
        mat.color.set(diffuserHex);
        mat.roughness = 0.35;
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
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.35, 0.27, 36]} />
        <meshStandardMaterial color="#0F0F12" roughness={0.85} metalness={0.08} />
      </mesh>
      <mesh position={[outerX * 0.65, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.255, 0.255, 0.13, 32]} />
        <meshStandardMaterial color={rimColor} metalness={0.85} roughness={0.28} />
      </mesh>
      <mesh position={[outerX * 0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.19, 0.19, 0.04, 24]} />
        <meshStandardMaterial color="#71717A" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[outerX * 0.35, 0.06, -0.11]}>
        <boxGeometry args={[0.06, 0.11, 0.07]} />
        <meshStandardMaterial color="#0EA5E9" metalness={0.5} roughness={0.25} />
      </mesh>
      <group position={[outerX, 0, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.055, 0.055, 0.03, 16]} />
          <meshStandardMaterial color={rimColor} metalness={0.9} roughness={0.22} />
        </mesh>
        {spokes.map((angle, idx) => (
          <mesh
            key={idx}
            position={[0, Math.sin(angle) * 0.125, Math.cos(angle) * 0.125]}
            rotation={[angle, 0, 0]}
          >
            <boxGeometry args={[0.022, 0.024, 0.23]} />
            <meshStandardMaterial color={rimColor} metalness={0.9} roughness={0.22} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function SculptedM4Car({ car, selection, mode, showcaseStep }: CarModelProps) {
  const paintMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const underglowLightRef = useRef<THREE.PointLight>(null);
  const underglowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const targetColor = useMemo(() => new THREE.Color(), []);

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

  useFrame(({ clock }, delta) => {
    const step = 1 - Math.exp(-4.5 * delta);

    if (paintMatRef.current) {
      if (mode === "showcase" && showcaseStep === 0) {
        const idx = Math.floor(clock.getElapsedTime() / 1.6) % SHOWCASE_PAINT_CYCLE.length;
        targetColor.copy(SHOWCASE_PAINT_CYCLE[idx]);
      } else if (mode === "showcase") {
        targetColor.set("#F4F4F5");
      } else {
        targetColor.set(paintHex);
      }
      paintMatRef.current.color.lerp(targetColor, step);
    }

    const pulse =
      mode === "showcase" && showcaseStep === 3
        ? 1.15 + Math.sin(clock.getElapsedTime() * 4.5) * 0.55
        : selection.exhaust === "exh-led-blue" || mode === "showcase"
        ? 1.0
        : 0.15;

    if (underglowLightRef.current) {
      underglowLightRef.current.intensity = THREE.MathUtils.lerp(
        underglowLightRef.current.intensity,
        pulse * 14,
        step
      );
    }
    if (underglowMatRef.current) {
      underglowMatRef.current.opacity = THREE.MathUtils.lerp(
        underglowMatRef.current.opacity,
        Math.min(0.95, pulse * 0.72),
        step
      );
    }
  });

  const bodyGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-2.1, 0.21);
    shape.lineTo(2.08, 0.19);
    shape.quadraticCurveTo(2.22, 0.34, 2.06, 0.5);
    shape.lineTo(1.08, 0.67);
    shape.lineTo(0.34, 1.07);
    shape.quadraticCurveTo(-0.24, 1.14, -0.84, 1.03);
    shape.lineTo(-1.84, 0.72);
    shape.lineTo(-2.14, 0.62);
    shape.lineTo(-2.16, 0.3);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.68,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 5,
    });
    geo.translate(0, 0, -0.84);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const cabinGlassGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.9, 0.68);
    shape.lineTo(0.32, 1.02);
    shape.quadraticCurveTo(-0.22, 1.08, -0.78, 0.99);
    shape.lineTo(-1.64, 0.72);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.34,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -0.67);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const fins = useMemo(
    () =>
      Array.from({ length: finCount }, (_, i) => {
        const t = (i / (finCount - 1)) * 2 - 1;
        return t * 0.56;
      }),
    [finCount]
  );

  return (
    <group scale={car.bodyScale}>
      <mesh name="body_paint" geometry={bodyGeometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          ref={paintMatRef}
          color={paintHex}
          metalness={0.1}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      <mesh geometry={cabinGlassGeometry}>
        <meshPhysicalMaterial
          color="#09090B"
          metalness={0.85}
          roughness={0.08}
          clearcoat={1}
        />
      </mesh>

      <mesh position={[0.38, 0.63, 1.42]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[0.26, 0.02, 0.36]} />
        <meshStandardMaterial color="#121215" roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[-0.38, 0.63, 1.42]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[0.26, 0.02, 0.36]} />
        <meshStandardMaterial color="#121215" roughness={0.3} metalness={0.5} />
      </mesh>

      <mesh position={[0.18, 0.35, 2.15]}>
        <boxGeometry args={[0.28, 0.25, 0.05]} />
        <meshStandardMaterial color="#09090B" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[-0.18, 0.35, 2.15]}>
        <boxGeometry args={[0.28, 0.25, 0.05]} />
        <meshStandardMaterial color="#09090B" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[0.64, 0.28, 2.12]}>
        <boxGeometry args={[0.34, 0.14, 0.05]} />
        <meshStandardMaterial color="#09090B" roughness={0.4} />
      </mesh>
      <mesh position={[-0.64, 0.28, 2.12]}>
        <boxGeometry args={[0.34, 0.14, 0.05]} />
        <meshStandardMaterial color="#09090B" roughness={0.4} />
      </mesh>

      <mesh position={[0, 0.17, 2.12]} castShadow>
        <boxGeometry args={[1.88, 0.038, 0.28]} />
        <meshStandardMaterial color="#0F0F13" roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh position={[0.92, 0.26, 1.98]} rotation={[0, 0.25, -0.2]}>
        <boxGeometry args={[0.08, 0.07, 0.22]} />
        <meshStandardMaterial color="#0F0F13" roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh position={[-0.92, 0.26, 1.98]} rotation={[0, -0.25, 0.2]}>
        <boxGeometry args={[0.08, 0.07, 0.22]} />
        <meshStandardMaterial color="#0F0F13" roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh position={[0.92, 0.18, 0]} castShadow>
        <boxGeometry args={[0.09, 0.045, 2.18]} />
        <meshStandardMaterial color="#0F0F13" roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh position={[-0.92, 0.18, 0]} castShadow>
        <boxGeometry args={[0.09, 0.045, 2.18]} />
        <meshStandardMaterial color="#0F0F13" roughness={0.28} metalness={0.45} />
      </mesh>

      <group position={[0.64, 0.44, 2.12]}>
        <mesh position={[-0.08, 0, 0]}>
          <boxGeometry args={[0.14, 0.032, 0.05]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[0.09, 0.01, -0.01]}>
          <boxGeometry args={[0.14, 0.032, 0.05]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      </group>
      <group position={[-0.64, 0.44, 2.12]}>
        <mesh position={[0.08, 0, 0]}>
          <boxGeometry args={[0.14, 0.032, 0.05]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[-0.09, 0.01, -0.01]}>
          <boxGeometry args={[0.14, 0.032, 0.05]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      </group>
      <mesh position={[0, 0.54, -2.18]}>
        <boxGeometry args={[1.64, 0.04, 0.04]} />
        <meshBasicMaterial color="#F43F5E" />
      </mesh>

      {car.hasWing && (
        <group position={[0, 0.9, -1.96]}>
          <mesh position={[0.5, -0.11, 0]}>
            <boxGeometry args={[0.035, 0.24, 0.16]} />
            <meshStandardMaterial color="#0F0F13" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[-0.5, -0.11, 0]}>
            <boxGeometry args={[0.035, 0.24, 0.16]} />
            <meshStandardMaterial color="#0F0F13" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh castShadow>
            <boxGeometry args={[1.72, 0.035, 0.27]} />
            <meshStandardMaterial color={diffuserHex} metalness={0.45} roughness={0.28} />
          </mesh>
          <mesh position={[0.86, 0, 0]}>
            <boxGeometry args={[0.025, 0.12, 0.3]} />
            <meshStandardMaterial color="#0F0F13" metalness={0.45} roughness={0.3} />
          </mesh>
          <mesh position={[-0.86, 0, 0]}>
            <boxGeometry args={[0.025, 0.12, 0.3]} />
            <meshStandardMaterial color="#0F0F13" metalness={0.45} roughness={0.3} />
          </mesh>
        </group>
      )}

      <WheelAssembly name="wheel_fl" position={[0.88, 0.35, 1.32]} isLeft={true} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_fr" position={[-0.88, 0.35, 1.32]} isLeft={false} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_rl" position={[0.9, 0.35, -1.3]} isLeft={true} rimColor={wheelHex} spokeCount={spokeCount} />
      <WheelAssembly name="wheel_rr" position={[-0.9, 0.35, -1.3]} isLeft={false} rimColor={wheelHex} spokeCount={spokeCount} />

      <group name="diffuser" position={[0, 0.22, -2.12]}>
        <mesh castShadow>
          <boxGeometry args={[1.54, 0.11, 0.2]} />
          <meshStandardMaterial color={diffuserHex} metalness={0.35} roughness={0.32} />
        </mesh>
        {fins.map((x, idx) => (
          <mesh key={idx} position={[x, -0.02, -0.06]} castShadow>
            <boxGeometry args={[0.03, 0.13, 0.22]} />
            <meshStandardMaterial color={diffuserHex} metalness={0.45} roughness={0.28} />
          </mesh>
        ))}
      </group>

      <group name="exhaust">
        {[-0.62, -0.46, 0.46, 0.62].map((x, idx) => (
          <mesh key={idx} position={[x, 0.24, -2.22]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.14, 20]} />
            <meshStandardMaterial color={exhaustHex} metalness={0.96} roughness={0.14} />
          </mesh>
        ))}
      </group>

      <pointLight
        ref={underglowLightRef}
        position={[0, 0.12, 0.15]}
        color="#0EA5E9"
        intensity={14}
        distance={4.8}
        decay={2}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0.05]}>
        <planeGeometry args={[1.95, 4.15]} />
        <meshBasicMaterial
          ref={underglowMatRef}
          color="#0EA5E9"
          transparent
          opacity={0.72}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.05]}>
        <planeGeometry args={[1.55, 3.65]} />
        <meshBasicMaterial color="#09090B" />
      </mesh>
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

export function CarModel(props: CarModelProps) {
  const fallback = <SculptedM4Car {...props} />;
  return (
    <ModelErrorBoundary key={props.car.slug} fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBCar {...props} />
      </Suspense>
    </ModelErrorBoundary>
  );
}