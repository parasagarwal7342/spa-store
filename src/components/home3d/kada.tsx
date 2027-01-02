'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { DESIGNS, FEATURES, sceneState, type KadaPart } from './scene-state';

/** Rounded-rectangle cross-section (radius r0→r1, height h), revolved into a band. */
function bandProfile(r0: number, r1: number, h: number, round: number, steps = 4) {
  const pts: THREE.Vector2[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * round, cy + Math.sin(a) * round));
    }
  };
  corner(r1 - round, -h / 2 + round, -Math.PI / 2);
  corner(r1 - round, h / 2 - round, 0);
  corner(r0 + round, h / 2 - round, Math.PI / 2);
  corner(r0 + round, -h / 2 + round, Math.PI);
  pts.push(pts[0].clone());
  return pts;
}

const FONT = 'SpaDeva';
let fontPromise: Promise<unknown> | null = null;
/** Devanagari font (Mukta, SIL OFL) so the engraving reads the same on every device. */
function loadFont() {
  if (typeof document === 'undefined') return Promise.resolve();
  fontPromise ??= new FontFace(FONT, 'url(/fonts/mukta-devanagari-700-normal.woff2)').load()
    .then((f) => { document.fonts.add(f); })
    .catch(() => {});
  return fontPromise;
}

/** Colour map + bump map for one engraving: darker, recessed letters on polished gold. */
function engravingTextures(text: string) {
  const W = 1024, H = 224;
  const draw = (bg: string, fg: string) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 6;
    // Engraved border lines, like the real kadas
    g.beginPath(); g.moveTo(0, 14); g.lineTo(W, 14); g.moveTo(0, H - 14); g.lineTo(W, H - 14); g.stroke();
    if (text) {
      g.fillStyle = fg;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const size = text.length <= 2 ? 170 : 132;
      g.font = `700 ${size}px ${FONT}, 'Noto Sans Devanagari', sans-serif`;
      g.fillText(text, W / 2, H / 2 + 8);
      // "॥" marks either side, as on the Jai Shri Ram and Radhe kadas
      if (text.length > 2) { g.font = `700 120px ${FONT}, sans-serif`; g.fillText('॥', 70, H / 2 + 6); g.fillText('॥', W - 70, H / 2 + 6); }
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  };
  const map = draw('#ffffff', '#8c8170');
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: draw('#ffffff', '#000000') };
}

const OFFSETS: Record<KadaPart, [number, number, number]> = {
  band: [0, 0.95, 0],
  liner: [0, -0.95, 0],
  plaque: [0, 0.2, 1.55],
  hinge: [0.3, 0, 0.75],
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const GOLD = new THREE.Color('#e3aa3b');
const SILVER = new THREE.Color('#d6d9de');

/** MODE-style hotspot label pinned to a part of the kada in the exploded view. */
function Label({ text, position, show }: { text: string; position: [number, number, number]; show: boolean }) {
  // Mounted only while shown: Html adds its own DOM, which must be gone before the page unmounts.
  if (!show) return null;
  return (
    <Html position={position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span className={`flex items-center gap-2 whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-[#15120D] shadow-[0_8px_24px_rgba(60,40,10,.15)] transition-all duration-500 ${show ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}>
        <span className="h-2 w-2 rounded-full bg-[#C8911A]" />{text}
      </span>
    </Html>
  );
}

export function Kada({ quality, labels = false }: { quality: 'high' | 'low'; labels?: boolean }) {
  const seg = quality === 'high' ? 160 : 72;
  const group = useRef<THREE.Group>(null);
  const parts = useRef<Record<KadaPart, THREE.Object3D | null>>({ band: null, liner: null, plaque: null, hinge: null });
  const rotY = useRef(0.6);
  const shownDesign = useRef(-1);
  const [fontReady, setFontReady] = useState(false);

  useEffect(() => { loadFont().then(() => setFontReady(true)); }, []);

  const geo = useMemo(() => ({
    band: new THREE.LatheGeometry(bandProfile(1.0, 1.16, 0.56, 0.05), seg),
    liner: new THREE.LatheGeometry(bandProfile(0.92, 1.0, 0.5, 0.02), seg),
    // Curved engraved panel facing the viewer (+z), flush on the band.
    plaque: new THREE.CylinderGeometry(1.167, 1.167, 0.38, Math.round(seg / 3), 1, true, -0.8, 1.6),
  }), [seg]);

  // Drawn once the Devanagari font is ready (and redrawn if it arrives late).
  const textures = useMemo(() => (fontReady ? DESIGNS.map((d) => engravingTextures(d.engraving)) : []), [fontReady]);

  const mats = useMemo(() => ({
    gold: new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.1 }),
    liner: new THREE.MeshPhysicalMaterial({ color: SILVER.clone(), metalness: 1, roughness: 0.2 }),
    plaque: new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.2, clearcoat: 0.5, bumpScale: 1.4 }),
    hinge: new THREE.MeshPhysicalMaterial({ color: '#d9a338', metalness: 1, roughness: 0.25 }),
  }), []);

  useEffect(() => () => { textures.forEach((t) => { t.map.dispose(); t.bump.dispose(); }); }, [textures]);

  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    // Swap the engraving when the chosen design changes.
    const d = sceneState.design;
    if (textures.length && shownDesign.current !== d) {
      shownDesign.current = d;
      mats.plaque.map = textures[d].map;
      mats.plaque.bumpMap = textures[d].bump;
      mats.plaque.needsUpdate = true;
    }
    mats.liner.color.lerp(DESIGNS[d].liner === 'silver' ? SILVER : GOLD, 1 - Math.exp(-dt * 6));

    const e = ease(Math.min(1, Math.max(0, sceneState.explode)));
    const still = Math.max(e, sceneState.face);
    if (still < 0.01) rotY.current = (rotY.current + dt * 0.22) % (Math.PI * 2);
    const wrapped = rotY.current > Math.PI ? rotY.current - Math.PI * 2 : rotY.current;
    const targetX = 0.38 + sceneState.pointerY * 0.16 * (1 - e) - e * 0.2 - sceneState.face * 0.22;
    const targetZ = -sceneState.pointerX * 0.1 * (1 - e);
    const targetY = wrapped * (1 - still) + sceneState.pointerX * 0.25 * (1 - still) + sceneState.drag;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetY, 8, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetX, 4, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, targetZ, 4, dt);
    g.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.04 * (1 - e);

    const active = sceneState.active >= 0 ? FEATURES[sceneState.active]?.part : undefined;
    (Object.keys(OFFSETS) as KadaPart[]).forEach((k) => {
      const o = parts.current[k];
      if (!o) return;
      const [x, y, z] = OFFSETS[k];
      o.position.set(x * e, y * e, z * e);
      o.scale.setScalar(THREE.MathUtils.damp(o.scale.x, active === k ? 1.06 : 1, 6, dt));
    });
    const glow = (m: THREE.MeshPhysicalMaterial, on: boolean) => {
      m.emissive.set('#f2b01e');
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on ? 0.16 : 0, 6, dt);
    };
    glow(mats.gold, active === 'band');
    glow(mats.liner, active === 'liner');
    glow(mats.plaque, active === 'plaque');
    glow(mats.hinge, active === 'hinge');
  });

  return (
    <group ref={group} rotation={[0.38, 0.6, 0]}>
      <mesh ref={(m) => { parts.current.band = m; }} geometry={geo.band} material={mats.gold} castShadow>
        <Label text={FEATURES[0].label} position={[-1.25, 0.35, 0]} show={labels} />
      </mesh>
      <mesh ref={(m) => { parts.current.liner = m; }} geometry={geo.liner} material={mats.liner}>
        <Label text={FEATURES[2].label} position={[-1.1, -0.3, 0]} show={labels} />
      </mesh>
      <mesh ref={(m) => { parts.current.plaque = m; }} geometry={geo.plaque} material={mats.plaque}>
        <Label text={FEATURES[1].label} position={[0, 0.34, 1.2]} show={labels} />
      </mesh>
      <group ref={(m) => { parts.current.hinge = m; }}>
        <Label text={FEATURES[3].label} position={[1.45, 0.35, 0]} show={labels} />
        <group position={[1.2, 0, 0]}>
          <mesh material={mats.hinge} position={[0, 0.13, 0]}><cylinderGeometry args={[0.055, 0.055, 0.2, 24]} /></mesh>
          <mesh material={mats.hinge} position={[0, -0.13, 0]}><cylinderGeometry args={[0.055, 0.055, 0.2, 24]} /></mesh>
          <mesh material={mats.gold} position={[-0.02, 0, 0]}><boxGeometry args={[0.06, 0.5, 0.26]} /></mesh>
        </group>
      </group>
    </group>
  );
}

/** A wide, twisting satin ribbon along a curve – the flowing backdrop behind the kada. */
export function Ribbon({ points, width, twist, color, speed = 0.05 }: { points: [number, number, number][]; width: number; twist: number; color: string; speed?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const N = 220;
    const frames = curve.computeFrenetFrames(N, false);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const p = curve.getPointAt(t);
      const a = t * twist;
      const dir = frames.normals[i].clone().multiplyScalar(Math.cos(a)).add(frames.binormals[i].clone().multiplyScalar(Math.sin(a)));
      const w = width * (0.75 + 0.25 * Math.sin(t * Math.PI));
      pos.push(...p.clone().addScaledVector(dir, w / 2).toArray(), ...p.clone().addScaledVector(dir, -w / 2).toArray());
      uv.push(t, 0, t, 1);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [points, width, twist]);
  useFrame((s) => {
    if (ref.current) ref.current.rotation.z = Math.sin(s.clock.elapsedTime * speed) * 0.08 + sceneState.orbit * 0.6;
  });
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshPhysicalMaterial color={color} roughness={0.35} metalness={0.1} sheen={1} sheenColor="#fff3d6" sheenRoughness={0.4} clearcoat={0.4} side={THREE.DoubleSide} />
    </mesh>
  );
}
