"use client";

import { Suspense } from "react";
import type { MutableRefObject } from "react";
import { Canvas } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from "@react-three/drei";
import * as THREE from "three";
import { LANDING_PAINTS } from "./paints";
import { LandingCameraRig } from "./LandingCameraRig";
import { LandingCarModel } from "./LandingCarModel";

interface LandingCanvasProps {
  progressRef: MutableRefObject<number>;
  paintIndex: number;
}

export function LandingCanvas({ progressRef, paintIndex }: LandingCanvasProps) {
  const paint = LANDING_PAINTS[paintIndex] ?? LANDING_PAINTS[0];

  return (
    <div className="h-full w-full">
      <Canvas
        shadows
        dpr={[1, 1.8]}
        camera={{ position: [4.3, 1.4, 4.9], fov: 38, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        style={{ touchAction: "pan-y" }}
      >
        <color attach="background" args={["#09090B"]} />
        <fog attach="fog" args={["#09090B", 13, 34]} />

        {/* Studio noir pur : softboxes + key light, aucun élément encombrant. */}
        <hemisphereLight args={["#F4F4F5", "#0A0A0C", 0.35]} />
        <spotLight
          position={[3, 7, 4]}
          angle={0.52}
          penumbra={0.92}
          intensity={110}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-4, 3.2, -4]} intensity={0.55} color="#FFFFFF" />
        <directionalLight position={[0, 3.4, -6]} intensity={0.45} color="#F4F4F5" />

        <Environment resolution={512} frames={1}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={4}
              position={[0, 5, -2]}
              scale={[10, 1.5, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={2.6}
              position={[0, 5, 3]}
              scale={[10, 1.5, 1]}
              color="#F4F4F5"
            />
            <Lightformer
              form="rect"
              intensity={3}
              position={[5.2, 2.2, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[7.5, 2.4, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={2}
              position={[-5.2, 2.2, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[7.5, 2.2, 1]}
              color="#E4E4E7"
            />
            <Lightformer
              form="rect"
              intensity={2.2}
              position={[0, 2, 6]}
              rotation={[0, Math.PI, 0]}
              scale={[6, 1.6, 1]}
              color="#F4F4F5"
            />
          </group>
        </Environment>

        <Suspense fallback={null}>
          <LandingCarModel progressRef={progressRef} paintIndex={paintIndex} />
        </Suspense>

        {/* Ombre douce + très légère teinte de la carrosserie au sol. */}
        <ContactShadows
          position={[0, 0.004, 0]}
          opacity={0.72}
          scale={9}
          blur={2}
          far={3.2}
          color="#000000"
        />
        <ContactShadows
          position={[0, 0.006, 0.05]}
          opacity={0.14}
          scale={6.5}
          blur={3.4}
          far={2.2}
          color={paint.hex}
        />

        {/* Sol noir satiné, reflet doux. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[60, 60]} />
          <MeshReflectorMaterial
            blur={[300, 100]}
            resolution={512}
            mixBlur={1}
            mixStrength={1.4}
            roughness={0.9}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#040405"
            metalness={0.15}
            mirror={0.12}
            envMapIntensity={0}
          />
        </mesh>

        <LandingCameraRig progressRef={progressRef} />
      </Canvas>
    </div>
  );
}
