'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneState, FEATURES, type KadaPart } from './scene-state';

/** Rounded-rectangle cross-section (radius r0→r1, height h), revolved into a band. */
function bandProfile(r0: number, r1: number, h: number, round: number, steps = 4) {
  const pts: THREE.Vector2[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * round, cy + Math.sin(a) * round));
    }
  };
  corner(r1 - round, -h / 2 + round, -Math.PI / 2); // outer bottom
  corner(r1 - round, h / 2 - round, 0); // outer top
  corner(r0 + round, h / 2 - round, Math.PI / 2); // inner top
  corner(r0 + round, -h / 2 + round, Math.PI); // inner bottom
  pts.push(pts[0].clone());
  return pts;
}

/** Fine dotted texture, like the textured panels on the real Om kadas. Used as a bump map. */
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#fff';
  for (let y = 6; y < 128; y += 8) for (let x = 6 + ((y / 8) % 2) * 4; x < 256; x += 8) { g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); }
  // Two engraved border lines
  g.fillRect(0, 2, 256, 2); g.fillRect(0, 124, 256, 2);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const OFFSETS: Record<KadaPart, [number, number, number]> = {
  band: [0, 0.95, 0],
  liner: [0, -0.95, 0],
  plaque: [0, 0.2, 1.6],
  hinge: [0.3, 0, 0.75],
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function Kada({ quality }: { quality: 'high' | 'low' }) {
  const seg = quality === 'high' ? 160 : 72;
  const group = useRef<THREE.Group>(null);
  const parts = useRef<Record<KadaPart, THREE.Object3D | null>>({ band: null, liner: null, plaque: null, hinge: null });
  const rotY = useRef(0.6);

  const geo = useMemo(() => {
    const band = new THREE.LatheGeometry(bandProfile(1.0, 1.16, 0.56, 0.05), seg);
    const liner = new THREE.LatheGeometry(bandProfile(0.92, 1.0, 0.5, 0.02), seg);
    // Curved engraved panel facing the viewer (+z): a slice of a slightly larger band.
    const plaque = new THREE.LatheGeometry(bandProfile(1.15, 1.2, 0.36, 0.015), Math.round(seg / 5), -0.5, 1.0);
    return { band, liner, plaque };
  }, [seg]);

  const mats = useMemo(() => {
    const gold = new THREE.MeshPhysicalMaterial({ color: '#e5ad3c', metalness: 1, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    const silver = new THREE.MeshPhysicalMaterial({ color: '#d4d7dc', metalness: 1, roughness: 0.22 });
    const bump = dotTexture();
    bump.repeat.set(5, 1.4);
    const plaque = new THREE.MeshPhysicalMaterial({ color: '#f0c25a', metalness: 1, roughness: 0.32, bumpMap: bump, bumpScale: 0.9 });
    const hinge = new THREE.MeshPhysicalMaterial({ color: '#d9a338', metalness: 1, roughness: 0.25 });
    return { gold, silver, plaque, hinge };
  }, []);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const e = ease(Math.min(1, Math.max(0, sceneState.explode)));
    // Slow spin while assembled; frozen (and unwound to face the camera) when exploded.
    if (e < 0.01) rotY.current = (rotY.current + dt * 0.25) % (Math.PI * 2);
    const wrapped = rotY.current > Math.PI ? rotY.current - Math.PI * 2 : rotY.current;
    const targetX = 0.42 + sceneState.pointerY * 0.18 * (1 - e) - e * 0.2;
    const targetZ = -sceneState.pointerX * 0.12 * (1 - e);
    g.rotation.y = wrapped * (1 - e) + sceneState.pointerX * 0.25 * (1 - e);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 4, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, targetZ, 4, dt);
    g.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.04 * (1 - e);

    const active = sceneState.active >= 0 ? FEATURES[sceneState.active]?.part : undefined;
    (Object.keys(OFFSETS) as KadaPart[]).forEach((k) => {
      const o = parts.current[k];
      if (!o) return;
      const [x, y, z] = OFFSETS[k];
      o.position.set(x * e, y * e, z * e);
      const s = active === k ? 1.06 : 1;
      o.scale.setScalar(THREE.MathUtils.damp(o.scale.x, s, 6, dt));
    });
    const glow = (m: THREE.MeshPhysicalMaterial, on: boolean) => {
      m.emissive.set('#f2b01e');
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on ? 0.18 : 0, 6, dt);
    };
    glow(mats.gold, active === 'band');
    glow(mats.silver, active === 'liner');
    glow(mats.plaque, active === 'plaque');
    glow(mats.hinge, active === 'hinge');
  });

  return (
    <group ref={group} rotation={[0.42, 0.6, 0]}>
      <mesh ref={(m) => { parts.current.band = m; }} geometry={geo.band} material={mats.gold} castShadow />
      <mesh ref={(m) => { parts.current.liner = m; }} geometry={geo.liner} material={mats.silver} />
      <mesh ref={(m) => { parts.current.plaque = m; }} geometry={geo.plaque} material={mats.plaque} castShadow />
      {/* Hinge on the side: two knuckles and a clasp plate */}
      <group ref={(m) => { parts.current.hinge = m; }} position={[0, 0, 0]}>
        <group position={[1.2, 0, 0]}>
          <mesh material={mats.hinge} position={[0, 0.13, 0]}><cylinderGeometry args={[0.055, 0.055, 0.2, 24]} /></mesh>
          <mesh material={mats.hinge} position={[0, -0.13, 0]}><cylinderGeometry args={[0.055, 0.055, 0.2, 24]} /></mesh>
          <mesh material={mats.gold} position={[-0.02, 0, 0]}><boxGeometry args={[0.06, 0.5, 0.26]} /></mesh>
        </group>
      </group>
    </group>
  );
}
