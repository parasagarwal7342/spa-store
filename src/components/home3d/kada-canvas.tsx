'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Kada } from './kada';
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
    const fit = (mobile ? 1.55 : 1.45) + e * (mobile ? 0.9 : 0.75) + final * 0.6;
    const r = fit / Math.sin(Math.min(v, h));
    const angle = o * Math.PI * 2;
    const y = 0.5 + Math.sin(o * Math.PI) * 1.3;
    target.current.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, target.current.x, 5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, target.current.y, 5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, target.current.z, 5, dt);
    // Keep the kada clear of the text: right of it on wide screens, above it on phones.
    const shiftX = mobile ? 0 : (-0.85 * side * (1 - e) - 1.35 * e) * (1 - final);
    const shiftY = mobile ? -0.95 - e * 0.5 : -0.75 * final;
    look.current.set(shiftX * Math.cos(angle), shiftY, -shiftX * Math.sin(angle));
    camera.lookAt(look.current);
  });
  return null;
}

/** Studio lighting built from light panels: an HDRI-style environment with no file to download. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer intensity={3} position={[0, 4, 2]} scale={[8, 2, 1]} rotation-x={Math.PI / 2} form="rect" />
      <Lightformer intensity={2} position={[-5, 1, 1]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
      <Lightformer intensity={2.5} position={[5, 0.5, -1]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} color="#ffe2a8" />
      <Lightformer intensity={1.2} position={[0, -3, -4]} scale={[10, 3, 1]} color="#f2b01e" />
      <Lightformer intensity={4} position={[2, 2, 5]} scale={[1.2, 1.2, 1]} form="circle" />
    </Environment>
  );
}

export default function KadaCanvas({ running, mobile, onReady }: { running: boolean; mobile: boolean; onReady: () => void }) {
  const readyOnce = useRef(false);
  useEffect(() => () => { readyOnce.current = false; }, []);
  return (
    <Canvas
      aria-hidden
      frameloop={running ? 'always' : 'never'}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 0.5, mobile ? 9 : 5.5], fov: 35, near: 0.1, far: 50 }}
      gl={{ antialias: !mobile, powerPreference: 'high-performance', alpha: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        // Report ready after the first real frame, so the loader never hides an empty canvas.
        requestAnimationFrame(() => { if (!readyOnce.current) { readyOnce.current = true; onReady(); } });
      }}
    >
      <Studio />
      <ambientLight intensity={0.15} />
      <CameraRig mobile={mobile} />
      <Kada quality={mobile ? 'low' : 'high'} />
      {!mobile && <ContactShadows position={[0, -1.15, 0]} opacity={0.55} scale={6} blur={2.6} far={2.5} resolution={512} color="#000000" />}
      {!mobile && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.35} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
