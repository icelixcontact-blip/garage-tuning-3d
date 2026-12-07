"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
  OrbitControls,
} from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { FleetVehicle, PaintKey } from "@/lib/fleet";
import { VehicleModel } from "./VehicleModel";

export const FRONT_CAM_POS: [number, number, number] = [0, 0.74, 5.55];
export const FRONT_CAM_TARGET: [number, number, number] = [0, 0.52, 0];
export const STUDIO_34_POS: [number, number, number] = [3.35, 1.14, 4.15];
export const STUDIO_34_TARGET: [number, number, number] = [0, 0.48, 0];

function StudioCameraRig({ staticFront = false }: { staticFront?: boolean }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const autoPivoting = useRef(!staticFront);
  const elapsedRef = useRef(0);
  const goalPos = useRef(new THREE.Vector3(...STUDIO_34_POS));
  const goalTarget = useRef(new THREE.Vector3(...STUDIO_34_TARGET));

  useEffect(() => {
    camera.position.set(...FRONT_CAM_POS);
    camera.lookAt(...FRONT_CAM_TARGET);
    if (controlsRef.current) {
      controlsRef.current.target.set(...FRONT_CAM_TARGET);
      controlsRef.current.update();
    }
    if (!staticFront) {
      elapsedRef.current = 0;
      autoPivoting.current = true;
    }
  }, [camera, staticFront]);

  useFrame((_, delta) => {
    if (staticFront || !controlsRef.current) return;
    if (autoPivoting.current) {
      elapsedRef.current += delta;
      if (elapsedRef.current > 0.14) {
        const t = 1 - Math.exp(-3.4 * delta);
        camera.position.lerp(goalPos.current, t);
        controlsRef.current.target.lerp(goalTarget.current, t);
        if (camera.position.distanceTo(goalPos.current) < 0.025) {
          autoPivoting.current = false;
        }
      }
    }
    controlsRef.current.update();
  });

  if (staticFront) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={2.9}
      maxDistance={7.6}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        autoPivoting.current = false;
      }}
    />
  );
}

interface StudioSceneProps {
  vehicle: FleetVehicle;
  paintId: PaintKey;
  headlightsOn?: boolean;
  staticFront?: boolean;
  preserveDrawingBuffer?: boolean;
}

export function StudioScene({
  vehicle,
  paintId,
  headlightsOn = true,
  staticFront = false,
  preserveDrawingBuffer = false,
}: StudioSceneProps) {
  return (
    <div
      className={`h-full w-full touch-none ${
        staticFront ? "bg-transparent" : "bg-[#050507]"
      }`}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: FRONT_CAM_POS, fov: 33 }}
        gl={{
          antialias: true,
          alpha: staticFront,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: headlightsOn ? 1.14 : 0.9,
          preserveDrawingBuffer,
        }}
        onCreated={({ camera, gl }) => {
          if (staticFront) {
            gl.setClearColor(0x000000, 0);
          }
          camera.lookAt(...FRONT_CAM_TARGET);
        }}
      >
        {!staticFront && (
          <>
            <color attach="background" args={["#050507"]} />
            <fog attach="fog" args={["#050507", 9.5, 22]} />
          </>
        )}

        <ambientLight intensity={headlightsOn ? 0.24 : 0.14} />
        <directionalLight
          position={[3.5, 6, 4.5]}
          intensity={headlightsOn ? 1.15 : 0.72}
          color="#FFFFFF"
        />
        <directionalLight
          position={[-3.5, 4.5, -3.5]}
          intensity={0.5}
          color="#D4D4D8"
        />

        <Environment resolution={512} frames={1}>
          <group>
            <Lightformer
              form="rect"
              intensity={headlightsOn ? 3.6 : 2.5}
              position={[0, 5.2, 0.4]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1.4, 9.5, 1]}
              color="#FFFFFF"
            />
            <Lightformer
              form="rect"
              intensity={headlightsOn ? 2.1 : 1.4}
              position={[4.8, 1.8, 0.5]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[8.5, 0.55, 1]}
              color="#F4F4F5"
            />
            <Lightformer
              form="rect"
              intensity={headlightsOn ? 2.1 : 1.4}
              position={[-4.8, 1.8, 0.5]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[8.5, 0.55, 1]}
              color="#F4F4F5"
            />
            <Lightformer
              form="rect"
              intensity={headlightsOn ? 1.6 : 1.0}
              position={[0, 2.4, 6.5]}
              rotation={[0, Math.PI, 0]}
              scale={[6.5, 0.45, 1]}
              color="#FFFFFF"
            />
          </group>
        </Environment>

        <VehicleModel
          vehicle={vehicle}
          paintId={paintId}
          headlightsOn={headlightsOn}
          instantPaint={staticFront}
        />

        {/* Ombres figées sous les pneus (frames={1} = calcul unique) */}
        <ContactShadows
          key={`${vehicle.id}-${String(headlightsOn)}`}
          frames={1}
          position={[0, 0.003, 0]}
          opacity={0.86}
          scale={9.5}
          blur={1.65}
          far={2.6}
          resolution={512}
          color="#000000"
        />

        {!staticFront && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
            <planeGeometry args={[36, 36]} />
            <MeshReflectorMaterial
              blur={[260, 80]}
              resolution={512}
              mixBlur={0.9}
              mixStrength={14}
              roughness={0.68}
              depthScale={1.0}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color="#07070A"
              metalness={0.3}
              mirror={0.28}
            />
          </mesh>
        )}

        <StudioCameraRig staticFront={staticFront} />
      </Canvas>
    </div>
  );
}