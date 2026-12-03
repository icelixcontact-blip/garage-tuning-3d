"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { CAMERA_PRESETS, CameraZone } from "@/data/catalog";

interface CameraRigProps {
  mode: "showcase" | "configure";
  activeZone: CameraZone;
}

export function CameraRig({ mode, activeZone }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(true);
  const goalPos = useRef(new THREE.Vector3(4.6, 1.55, 4.8));
  const goalTarget = useRef(new THREE.Vector3(0, 0.5, 0));

  useEffect(() => {
    if (mode === "showcase") {
      goalPos.current.set(4.6, 1.55, 4.8);
      goalTarget.current.set(0, 0.5, 0);
      isAnimating.current = true;
      return;
    }
    const preset = CAMERA_PRESETS[activeZone];
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    isAnimating.current = true;
  }, [mode, activeZone]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    if (mode === "showcase") {
      controlsRef.current.update();
      return;
    }
    if (!isAnimating.current) return;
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
      autoRotate={mode === "showcase"}
      autoRotateSpeed={0.65}
      enableZoom={mode === "configure"}
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={2.0}
      maxDistance={8.5}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.06}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}