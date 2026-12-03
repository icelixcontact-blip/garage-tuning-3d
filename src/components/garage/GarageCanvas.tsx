"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment } from "@react-three/drei";
import { BuildSelection, CameraZone } from "@/data/catalog";
import { CameraRig } from "./CameraRig";
import { CarModel } from "./CarModel";

interface GarageCanvasProps {
  modelPath: string;
  selection: BuildSelection;
  activeZone: CameraZone;
}

export function GarageCanvas({ modelPath, selection, activeZone }: GarageCanvasProps) {
  return (
    <div className="h-full w-full touch-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.2, 1.75, 4.5], fov: 42 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#09090B"]} />
        <fog attach="fog" args={["#09090B", 9, 22]} />

        <ambientLight intensity={0.35} />
        <spotLight
          position={[5, 8, 5]}
          angle={0.45}
          penumbra={0.8}
          intensity={160}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <spotLight position={[-5, 6, -4]} angle={0.5} penumbra={1} intensity={90} />

        <Environment preset="warehouse" environmentIntensity={0.65} />

        <CarModel modelPath={modelPath} selection={selection} />

        <ContactShadows
          position={[0, 0.005, 0]}
          opacity={0.75}
          scale={12}
          blur={1.8}
          far={4}
        />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#0D0D10" roughness={0.85} metalness={0.15} />
        </mesh>

        <CameraRig activeZone={activeZone} />
      </Canvas>
    </div>
  );
}
