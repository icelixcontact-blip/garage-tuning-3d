"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  CAMERA_PRESETS,
  CameraZone,
  SHOWCASE_STEPS,
  ShowcaseStep,
} from "@/data/catalog";

interface CameraRigProps {
  mode: "showcase" | "configure";
  activeZone: CameraZone;
  showcaseStep: ShowcaseStep;
}

export function CameraRig({ mode, activeZone, showcaseStep }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isAnimating = useRef(true);
  const goalPos = useRef(new THREE.Vector3(4.2, 1.48, 4.4));
  const goalTarget = useRef(new THREE.Vector3(0, 0.48, 0));

  useEffect(() => {
    if (mode === "showcase") {
      const stepCfg = SHOWCASE_STEPS[showcaseStep];
      goalPos.current.set(...stepCfg.cameraPos);
      goalTarget.current.set(...stepCfg.cameraTarget);
      isAnimating.current = true;
      return;
    }
    const preset = CAMERA_PRESETS[activeZone];
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    isAnimating.current = true;
  }, [mode, activeZone, showcaseStep]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    if (isAnimating.current) {
      const step = 1 - Math.exp(-4.2 * delta);
      camera.position.lerp(goalPos.current, step);
      controlsRef.current.target.lerp(goalTarget.current, step);
      if (
        camera.position.distanceTo(goalPos.current) < 0.03 &&
        controlsRef.current.target.distanceTo(goalTarget.current) < 0.03
      ) {
        isAnimating.current = false;
      }
    }
    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      autoRotate={mode === "showcase" && showcaseStep === 0 && !isAnimating.current}
      autoRotateSpeed={0.45}
      enableZoom={mode === "configure"}
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={1.9}
      maxDistance={8.5}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}