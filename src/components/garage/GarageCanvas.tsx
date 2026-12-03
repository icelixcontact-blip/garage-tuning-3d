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
      <mesh position={[0, 2.6, -5.6]} receiveShadow>
        <planeGeometry args={[20, 6.2]} />
        <meshStandardMaterial color="#16181F" roughness={0.85} metalness={0.1} />
      </mesh>

      {/* Rideau métallique gris anthracite à gauche */}
      <group position={[-2.5, 0, -5.45]}>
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
      <mesh position={[4.6, 2.6, -0.5]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6.2]} />
        <meshStandardMaterial color="#171920" roughness={0.8} metalness={0.1} />
      </mesh>
      <group position={[4.52, 0, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 2.22, -0.02]}>
          <boxGeometry args={[4.4, 2.75, 0.04]} />
          <meshStandardMaterial color="#1E2028" roughness={0.5} />
        </mesh>
        {hexPositions.map(([y, z], idx) => (
          <mesh key={idx} position={[z, y, 0.02]} rotation={[0, 0, Math.PI / 6]}>
            <ringGeometry args={[0.25, 0.295, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        ))}
      </group>
      <pointLight position={[3.6, 2.3, -0.6]} color="#F4F4F5" intensity={24} distance={8.5} />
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
        camera={{ position: [2.45, 0.68, 2.15], fov: 38 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.22,
        }}
      >
        <color attach="background" args={["#0F1117"]} />
        <fog attach="fog" args={["#0F1117", 10.5, 25]} />

        {/* Éclairage studio équilibré pour découper les volumes de la M4 */}
        <hemisphereLight args={["#F4F4F5", "#18181B", 0.65]} />
        <spotLight
          position={[2.2, 7.2, 3.0]}
          angle={0.58}
          penumbra={0.92}
          intensity={175}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[4.5, 4.5, 3.5]} intensity={1.45} color="#FFFFFF" />
        <directionalLight position={[-4.0, 3.2, -3.5]} intensity={0.9} color="#E4E4E7" />
        <spotLight
          position={[0, 2.6, -5.8]}
          angle={0.55}
          penumbra={1}
          intensity={85}
          color="#38BDF8"
        />

        {/* Softboxes studio rectangulaires (resolution 512) */}
        <Environment resolution={512} frames={1}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={3.4}
              position={[0, 5, -2]}
              scale={[9, 1.5, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={2.4}
              position={[0, 5, 3]}
              scale={[9, 1.5, 1]}
              color="#F4F4F5"
            />
            <Lightformer
              form="rect"
              intensity={2.8}
              position={[5, 2.2, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[7.5, 2.5, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={1.8}
              position={[-5, 2.2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[7.5, 2.2, 1]}
              color="#E4E4E7"
            />
            <Lightformer
              form="rect"
              intensity={2.0}
              position={[0, 2, 6]}
              rotation={[0, Math.PI, 0]}
              scale={[6, 1.6, 1]}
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

        {/* Ombre de contact douce + halo bleu électrique diffus et fondu (zéro bordure rectangulaire) */}
        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={0.75}
          scale={10}
          blur={1.8}
          far={3.2}
          color="#000000"
        />
        <ContactShadows
          position={[0, 0.006, 0.05]}
          opacity={0.34}
          scale={6.8}
          blur={3.6}
          far={2.2}
          color="#0EA5E9"
        />

        {/* Sol studio sombre satiné avec reflet subtil */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[48, 48]} />
          <MeshReflectorMaterial
            blur={[300, 100]}
            resolution={512}
            mixBlur={0.88}
            mixStrength={14}
            roughness={0.68}
            depthScale={1.0}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#12141B"
            metalness={0.32}
            mirror={0.3}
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