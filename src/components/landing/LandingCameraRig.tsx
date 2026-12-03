"use client";

import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

interface LandingCameraRigProps {
  progressRef: MutableRefObject<number>;
}

type CameraKey = {
  p: number;
  pos: readonly [number, number, number];
  target: readonly [number, number, number];
};

const CAMERA_KEYS: CameraKey[] = [
  { p: 0.0, pos: [4.3, 1.4, 4.9], target: [0, 0.55, 0] },
  { p: 0.18, pos: [4.05, 1.28, 4.55], target: [0, 0.52, 0] },
  { p: 0.28, pos: [4.95, 1.18, 1.5], target: [0, 0.48, 0.15] },
  { p: 0.38, pos: [3.9, 1.0, 3.05], target: [0.2, 0.42, 0.7] },
  { p: 0.45, pos: [2.55, 0.74, 2.4], target: [0.95, 0.35, 1.3] },
  { p: 0.6, pos: [2.95, 0.88, 2.05], target: [0.9, 0.4, 1.2] },
  { p: 0.7, pos: [2.55, 0.74, 2.4], target: [0.95, 0.35, 1.3] },
  { p: 0.78, pos: [3.55, 1.16, 0.7], target: [0.2, 0.62, 0.05] },
  { p: 0.86, pos: [-1.7, 0.92, -2.9], target: [0, 0.4, -1.7] },
  { p: 0.94, pos: [-2.6, 0.86, -3.8], target: [0, 0.35, -1.9] },
  { p: 1.0, pos: [-3.0, 0.95, -4.2], target: [0, 0.35, -1.9] },
];

function smoothstep(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function sampleKeys(p: number, outPos: THREE.Vector3, outTarget: THREE.Vector3) {
  let index = 0;
  while (index < CAMERA_KEYS.length - 2 && p > CAMERA_KEYS[index + 1].p) {
    index += 1;
  }

  const from = CAMERA_KEYS[index];
  const to = CAMERA_KEYS[index + 1];
  const span = Math.max(0.0001, to.p - from.p);
  const t = smoothstep((p - from.p) / span);

  outPos.set(
    THREE.MathUtils.lerp(from.pos[0], to.pos[0], t),
    THREE.MathUtils.lerp(from.pos[1], to.pos[1], t),
    THREE.MathUtils.lerp(from.pos[2], to.pos[2], t)
  );
  outTarget.set(
    THREE.MathUtils.lerp(from.target[0], to.target[0], t),
    THREE.MathUtils.lerp(from.target[1], to.target[1], t),
    THREE.MathUtils.lerp(from.target[2], to.target[2], t)
  );
}

export function LandingCameraRig({ progressRef }: LandingCameraRigProps) {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_KEYS[0].pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_KEYS[0].target));
  const lookAt = useRef(new THREE.Vector3(...CAMERA_KEYS[0].target));

  useFrame((_, delta) => {
    const progress = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    sampleKeys(progress, desiredPos.current, desiredTarget.current);

    const damp = 1 - Math.exp(-7 * delta);

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredPos.current.x, damp);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredPos.current.y, damp);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredPos.current.z, damp);

    lookAt.current.x = THREE.MathUtils.lerp(lookAt.current.x, desiredTarget.current.x, damp);
    lookAt.current.y = THREE.MathUtils.lerp(lookAt.current.y, desiredTarget.current.y, damp);
    lookAt.current.z = THREE.MathUtils.lerp(lookAt.current.z, desiredTarget.current.z, damp);

    camera.lookAt(lookAt.current);
  });

  return null;
}
