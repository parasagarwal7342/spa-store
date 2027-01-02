'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Kada, Ribbon } from './kada';
import { sceneState } from './scene-state';

/**
 * Camera orbits the kada as the Story section scrolls and steps back for the exploded view.
 * Distance is worked out from the screen shape, so the kada always fits (phones included).
 */
function CameraRig({ mobile }: { mobile: boolean }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3());
  const target = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    const { orbit: o, explode: e, side, final } = sceneState;
    const cam = camera as THREE.PerspectiveCamera;
    const v = THREE.MathUtils.degToRad(cam.fov / 2);
    const h = Math.atan(Math.tan(v) * (size.width / size.height));
    // Radius of the object to keep in frame: the kada, or the spread-out parts.
    const fit = (mobile ? 1.55 : 1.45 + 0.3 * side * (1 - e)) + e * (mobile ? 0.9 : 0.75) + final * 0.6;
    const r = fit / Math.sin(Math.min(v, h));
    const angle = o * Math.PI * 2;
    const y = 0.5 + Math.sin(o * Math.PI) * 1.3;
    target.current.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, target.current.x, 5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, target.current.y, 5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target.current.z, 5, dt);
    // Keep the kada clear of the text: right of it on wide screens, above it on phones.
    const shiftX = mobile ? 0 : (-1.25 * side * (1 - e) - 1.05 * e) * (1 - final);
    const shiftY = mobile ? -0.95 - e * 0.5 : -0.75 * final;
    look.current.set(shiftX * Math.cos(angle), shiftY, -shiftX * Math.sin(angle));
    camera.lookAt(look.current);
  });
  return null;
}

/** Satin ribbons flowing behind the kada; they fold away for the exploded view. */
function Ribbons({ mobile }: { mobile: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const s = Math.max(0.0001, 1 - sceneState.explode) * (1 - sceneState.final * 0.4);
    ref.current.scale.setScalar(THREE.MathUtils.damp(ref.current.scale.x, s, 5, dt));
  });
  return (
    <group ref={ref} position={[0, -0.2, -1.6]}>
      <Ribbon color="#e8c47a" width={mobile ? 1.1 : 1.5} twist={5} speed={0.07}
        points={[[-7, -2.6, -1], [-3, -1.4, 0.6], [0, -0.3, -0.4], [3, 1.3, 0.4], [7, 2.8, -1]]} />
      {!mobile && <Ribbon color="#fbf3e4" width={1.2} twist={-4} speed={0.05}
        points={[[-7, 2.2, -2], [-3.5, 0.6, -0.6], [0.5, -1.2, -1.4], [4, -0.2, -0.5], [7, -2.4, -2]]} />}
    </group>
  );
}

/** Studio lighting built from light panels: an HDRI-style environment with no file to download. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer intensity={3} position={[0, 4, 2]} scale={[8, 2, 1]} rotation-x={Math.PI / 2} form="rect" />
      <Lightformer intensity={2} position={[-5, 1, 1]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
      <Lightformer intensity={2.5} position={[5, 0.5, -1]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} color="#ffe2a8" />
      <Lightformer intensity={1.5} position={[0, -3, -4]} scale={[10, 3, 1]} color="#f6e7c8" />
      <Lightformer intensity={4} position={[2, 2, 5]} scale={[1.2, 1.2, 1]} form="circle" />
    </Environment>
  );
}

export default function KadaCanvas({ running, mobile, labels, onReady }: { running: boolean; mobile: boolean; labels: boolean; onReady: () => void }) {
  const readyOnce = useRef(false);
  useEffect(() => () => { readyOnce.current = false; }, []);
  return (
    <Canvas
      aria-hidden
      frameloop={running ? 'always' : 'never'}
      dpr={mobile ? [1, 1.5] : [1, 1.75]}
      camera={{ position: [0, 0.5, mobile ? 9 : 5.5], fov: 35, near: 0.1, far: 50 }}
      gl={{ antialias: !mobile, powerPreference: 'high-performance', alpha: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
        // Report ready after the first real frame, so the loader never hides an empty canvas.
        requestAnimationFrame(() => { if (!readyOnce.current) { readyOnce.current = true; onReady(); } });
      }}
    >
      <Studio />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.2} color="#fff4de" />
      <Ribbons mobile={mobile} />
      <CameraRig mobile={mobile} />
      <Kada quality={mobile ? 'low' : 'high'} labels={labels} />
      {!mobile && <ContactShadows position={[0, -1.2, 0]} opacity={0.35} scale={7} blur={3} far={2.5} resolution={256} color="#5a4420" />}
    </Canvas>
  );
}
