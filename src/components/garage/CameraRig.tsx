"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { CAMERA_PRESETS, CameraZone } from "@/data/catalog";

interface CameraRigProps {
  activeZone: CameraZone;
}

export function CameraRig({ activeZone }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(true);
  const goalPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.paint.position));
  const goalTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.paint.target));

  useEffect(() => {
    const preset = CAMERA_PRESETS[activeZone];
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    isAnimating.current = true;
  }, [activeZone]);

  useFrame((_, delta) => {
    if (!isAnimating.current || !controlsRef.current) return;
    const step = 1 - Math.exp(-5.5 * delta);
    camera.position.lerp(goalPos.current, step);
    controlsRef.current.target.lerp(goalTarget.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(goalPos.current) < 0.02 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.02
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={2.0}
      maxDistance={8.5}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}
