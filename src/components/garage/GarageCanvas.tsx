"use client";

import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import { BuildSelection, CameraZone } from "@/data/catalog";
import { CameraRig } from "./CameraRig";
import { CarModel } from "./CarModel";

interface GarageCanvasProps {
  mode: "showcase" | "configure";
  modelPath: string;
  selection: BuildSelection;
  activeZone: CameraZone;
}

export function GarageCanvas({
  mode,
  modelPath,
  selection,
  activeZone,
}: GarageCanvasProps) {
  return (
    <div className="h-full w-full touch-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.6, 1.55, 4.8], fov: 40 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#09090B"]} />
        <fog attach="fog" args={["#09090B", 10, 24]} />

        <ambientLight intensity={0.22} />

        {/* Rampes lumineuses studio au-dessus du véhicule */}
        <spotLight
          position={[0, 7.5, 2]}
          angle={0.55}
          penumbra={0.9}
          intensity={140}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[4, 5, 4]} intensity={1.1} color="#F4F4F5" />
        {/* Lumière d'accentuation discrète derrière le véhicule */}
        <spotLight
          position={[0, 2.2, -6.5]}
          angle={0.5}
          penumbra={1}
          intensity={65}
          color="#E4E4E7"
        />

        {/* Environment studio sombre sans fetch externe */}
        <Environment resolution={256} frames={1}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={2.4}
              position={[0, 5, -2]}
              scale={[8, 1.2, 1]}
              color="#FAFAFA"
            />
            <Lightformer
              form="rect"
              intensity={1.6}
              position={[0, 5, 3]}
              scale={[8, 1.2, 1]}
              color="#E4E4E7"
            />
            <Lightformer
              form="rect"
              intensity={0.9}
              position={[-6, 2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[10, 1.5, 1]}
              color="#D4D4D8"
            />
            <Lightformer
              form="rect"
              intensity={0.9}
              position={[6, 2, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[10, 1.5, 1]}
              color="#D4D4D8"
            />
          </group>
        </Environment>

        {/* Rampes lumineuses visibles au plafond */}
        <mesh position={[-1.4, 4.2, 0]}>
          <boxGeometry args={[0.14, 0.03, 5.2]} />
          <meshBasicMaterial color="#E4E4E7" />
        </mesh>
        <mesh position={[1.4, 4.2, 0]}>
          <boxGeometry args={[0.14, 0.03, 5.2]} />
          <meshBasicMaterial color="#E4E4E7" />
        </mesh>

        <CarModel modelPath={modelPath} selection={selection} />

        {/* Sol sombre béton ciré avec léger reflet réaliste */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[44, 44]} />
          <MeshReflectorMaterial
            blur={[280, 90]}
            resolution={512}
            mixBlur={0.85}
            mixStrength={18}
            roughness={0.72}
            depthScale={1.1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#0C0C0F"
            metalness={0.35}
            mirror={0.35}
          />
        </mesh>

        <CameraRig mode={mode} activeZone={activeZone} />
      </Canvas>
    </div>
  );
}