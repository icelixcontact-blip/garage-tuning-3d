"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from "@react-three/drei";
import * as THREE from "three";
import {
  BuildSelection,
  CameraZone,
  CarModelConfig,
  ShowcaseStep,
} from "@/data/catalog";
import { CameraRig } from "./CameraRig";
import { CarModel } from "./CarModel";

interface GarageCanvasProps {
  mode: "showcase" | "configure";
  car: CarModelConfig;
  selection: BuildSelection;
  activeZone: CameraZone;
  showcaseStep: ShowcaseStep;
}

function GarageEnvironmentDecor() {
  const slats = useMemo(() => Array.from({ length: 28 }, (_, i) => 0.14 + i * 0.15), []);
  const hexPositions = useMemo(() => {
    const items: [number, number][] = [];
    const cols = 5;
    const rows = 4;
    const dx = 0.68;
    const dy = 0.58;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const z = (c - (cols - 1) / 2) * dx + (r % 2 === 1 ? dx * 0.5 : 0);
        const y = 1.35 + r * dy;
        items.push([y, z]);
      }
    }
    return items;
  }, []);

  return (
    <group>
      <mesh position={[0, 2.6, -5.4]} receiveShadow>
        <planeGeometry args={[18, 6]} />
        <meshStandardMaterial color="#121216" roughness={0.85} metalness={0.1} />
      </mesh>

      {/* Rideau métallique gris anthracite à gauche */}
      <group position={[-2.4, 0, -5.25]}>
        <mesh position={[0, 2.2, 0]}>
          <boxGeometry args={[3.5, 4.4, 0.08]} />
          <meshStandardMaterial color="#27272A" roughness={0.55} metalness={0.65} />
        </mesh>
        {slats.map((y, idx) => (
          <mesh key={idx} position={[0, y, 0.05]}>
            <boxGeometry args={[3.36, 0.09, 0.04]} />
            <meshStandardMaterial color="#3F3F46" roughness={0.45} metalness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Mur droit + grande grille LED hexagonale blanche éclairée */}
      <mesh position={[4.5, 2.6, -0.5]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial color="#141418" roughness={0.8} metalness={0.1} />
      </mesh>
      <group position={[4.42, 0, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 2.22, -0.02]}>
          <boxGeometry args={[4.4, 2.75, 0.04]} />
          <meshStandardMaterial color="#18181B" roughness={0.5} />
        </mesh>
        {hexPositions.map(([y, z], idx) => (
          <mesh key={idx} position={[z, y, 0.02]} rotation={[0, 0, Math.PI / 6]}>
            <ringGeometry args={[0.25, 0.295, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        ))}
      </group>
      <pointLight position={[3.6, 2.3, -0.6]} color="#F4F4F5" intensity={28} distance={8} />
    </group>
  );
}

export function GarageCanvas({
  mode,
  car,
  selection,
  activeZone,
  showcaseStep,
}: GarageCanvasProps) {
  return (
    <div className="h-full w-full touch-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.2, 1.48, 4.4], fov: 38 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        <color attach="background" args={["#09090B"]} />
        <fog attach="fog" args={["#09090B", 9.5, 22]} />

        <ambientLight intensity={0.35} />
        <spotLight
          position={[1.8, 7.2, 2.8]}
          angle={0.55}
          penumbra={0.9}
          intensity={165}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[4, 5, 4]} intensity={1.35} color="#F4F4F5" />
        <spotLight
          position={[-3.2, 3, -5.5]}
          angle={0.5}
          penumbra={1}
          intensity={75}
          color="#38BDF8"
        />

        {/* Softboxes studio rectangulaires au plafond et sur les flancs (resolution 512) */}
        <Environment resolution={512} frames={1}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={3.2}
              position={[0, 5, -2]}
              scale={[9, 1.4, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={2.2}
              position={[0, 5, 3]}
              scale={[9, 1.4, 1]}
              color="#E4E4E7"
            />
            <Lightformer
              form="rect"
              intensity={2.6}
              position={[5, 2.2, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[7, 2.5, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={1.5}
              position={[-5, 2.2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[7, 2.2, 1]}
              color="#D4D4D8"
            />
            <Lightformer
              form="rect"
              intensity={1.8}
              position={[0, 2, 6]}
              rotation={[0, Math.PI, 0]}
              scale={[6, 1.5, 1]}
              color="#F4F4F5"
            />
          </group>
        </Environment>

        <GarageEnvironmentDecor />

        <CarModel
          car={car}
          selection={selection}
          mode={mode}
          showcaseStep={showcaseStep}
        />

        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={0.78}
          scale={11}
          blur={1.7}
          far={3.5}
          color="#000000"
        />

        {/* Sol en béton ciré sombre légèrement réfléchissant */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[44, 44]} />
          <MeshReflectorMaterial
            blur={[300, 100]}
            resolution={512}
            mixBlur={0.85}
            mixStrength={24}
            roughness={0.6}
            depthScale={1.1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#111115"
            metalness={0.4}
            mirror={0.45}
          />
        </mesh>

        <CameraRig
          mode={mode}
          activeZone={activeZone}
          showcaseStep={showcaseStep}
        />
      </Canvas>
    </div>
  );
}