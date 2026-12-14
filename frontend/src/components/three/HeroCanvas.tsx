import React, { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useApp } from '../../context/AppContext';
import { Scene1Agriculture } from './Scene1Agriculture';
import { Scene2Subsurface } from './Scene2Subsurface';
import { Scene3Borewell } from './Scene3Borewell';
import { Scene3Rainfall, RainSimConfig } from './Scene3Rainfall';
import { Scene4KarnatakaTwin } from './Scene4KarnatakaTwin';
import { Scene6WaterCTA } from './Scene6WaterCTA';

interface HeroCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  activeScene: number;
  rainConfig: RainSimConfig;
}

const WAYPOINTS: Array<{ pos: [number, number, number]; look: [number, number, number] }> = [
  { pos: [2.5, 6.2, 18.0], look: [-1.0, 0.8, 0] }, // Scene 1: Karnataka from above
  { pos: [3.6, -16.2, -1.2], look: [0, -17.0, -14] }, // Scene 2: Journey beneath the earth
  { pos: [3.2, -30.2, -16.0], look: [0, -31.2, -28] }, // Scene 3: Borewell cross-section
  { pos: [2.4, -40.2, -30.5], look: [0, -44.2, -42] }, // Scene 4: Rainfall & recharge
  { pos: [0, -50.8, -47.5], look: [0, -56.0, -56] }, // Scene 5: AI & Karnataka terrain
  { pos: [0, -68.2, -59.5], look: [0, -71.5, -70] }, // Scene 6: Explore platform
];

const CameraRig: React.FC<{
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}> = ({ scrollProgressRef, reducedMotion }) => {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...WAYPOINTS[0].pos));
  const targetLook = useRef(new THREE.Vector3(...WAYPOINTS[0].look));

  useFrame((state) => {
    const p = Math.min(Math.max(scrollProgressRef.current, 0), 1);
    const scaled = p * (WAYPOINTS.length - 1);
    const idx = Math.min(Math.floor(scaled), WAYPOINTS.length - 2);
    const frac = scaled - idx;

    const a = WAYPOINTS[idx];
    const b = WAYPOINTS[idx + 1];

    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const swayX = Math.sin(t * 0.22) * 0.28;
    const swayY = Math.cos(t * 0.25) * 0.1;

    targetPos.current.set(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], frac) + swayX,
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], frac) + swayY,
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], frac)
    );
    camera.position.lerp(targetPos.current, 0.08);

    targetLook.current.set(
      THREE.MathUtils.lerp(a.look[0], b.look[0], frac),
      THREE.MathUtils.lerp(a.look[1], b.look[1], frac),
      THREE.MathUtils.lerp(a.look[2], b.look[2], frac)
    );
    camera.lookAt(targetLook.current);
  });

  return null;
};

export const HeroCanvas: React.FC<HeroCanvasProps> = ({
  scrollProgressRef,
  activeScene,
  rainConfig,
}) => {
  const { dpr, quality, reducedMotion, webglSupported } = useApp();
  const [contextLost, setContextLost] = useState(false);

  if (!webglSupported || contextLost) {
    return (
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-ocean via-forest/30 to-ocean flex items-end justify-center p-8 pointer-events-none">
        <div className="glass-panel rounded-xl px-4 py-2 text-xs text-ice/80">
          2D Fallback Mode Active (WebGL unavailable or disabled)
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 -z-10">
      <Canvas
        shadows={quality !== 'low'}
        dpr={dpr}
        camera={{ position: WAYPOINTS[0].pos, fov: 46, near: 0.1, far: 140 }}
        gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <color attach="background" args={['#061827']} />
        <fogExp2 attach="fog" args={['#061827', 0.022]} />

        {/* Procedural Offline HDRI Environment Lighting */}
        <Environment resolution={256}>
          <Lightformer form="ring" intensity={1.8} color="#f8fafc" position={[0, 12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[18, 18, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#168BC4" position={[-10, 4, -8]} scale={[12, 6, 1]} />
          <Lightformer form="rect" intensity={0.9} color="#806044" position={[0, -6, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
        </Environment>

        <hemisphereLight args={['#dceefb', '#244B35', 0.6]} />
        <directionalLight
          position={[18, 26, 14]}
          intensity={1.6}
          color="#fffbeb"
          castShadow={quality !== 'low'}
          shadow-mapSize-width={quality === 'high' ? 2048 : 1024}
          shadow-mapSize-height={quality === 'high' ? 2048 : 1024}
        />

        <CameraRig scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} />

        <Scene1Agriculture visible={activeScene <= 2} quality={quality} reducedMotion={reducedMotion} />
        <Scene2Subsurface visible={activeScene >= 1 && activeScene <= 3} reducedMotion={reducedMotion} />
        <Scene3Borewell visible={activeScene >= 2 && activeScene <= 4} reducedMotion={reducedMotion} />
        <Scene3Rainfall visible={activeScene >= 3 && activeScene <= 5} reducedMotion={reducedMotion} config={rainConfig} />
        <Scene4KarnatakaTwin visible={activeScene >= 4 && activeScene <= 6} reducedMotion={reducedMotion} />
        <Scene6WaterCTA visible={activeScene >= 5} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
};
