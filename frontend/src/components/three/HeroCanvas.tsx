import React, { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useApp } from '../../context/AppContext';
import { Scene1Agriculture } from './Scene1Agriculture';
import { Scene2Subsurface } from './Scene2Subsurface';
import { Scene3Rainfall, RainSimConfig } from './Scene3Rainfall';
import { Scene4KarnatakaTwin } from './Scene4KarnatakaTwin';
import { Scene5AIPipeline } from './Scene5AIPipeline';
import { Scene6WaterCTA } from './Scene6WaterCTA';

interface HeroCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
  activeScene: number;
  rainConfig: RainSimConfig;
}

const WAYPOINTS: Array<{ pos: [number, number, number]; look: [number, number, number] }> = [
  { pos: [0, 4.6, 16.5], look: [0, 1.5, 0] }, // Scene 1: Agriculture
  { pos: [3.2, -16.8, -1.5], look: [0, -17.2, -14] }, // Scene 2: Subsurface
  { pos: [2.5, -26.5, -16.5], look: [0, -30.2, -28] }, // Scene 3: Rainfall
  { pos: [0, -36.5, -33.5], look: [0, -42.0, -42] }, // Scene 4: Karnataka Twin
  { pos: [0, -54.8, -44.0], look: [0, -56.0, -56] }, // Scene 5: AI Pipeline
  { pos: [0, -68.2, -59.5], look: [0, -71.5, -70] }, // Scene 6: Water CTA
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
    const swayX = Math.sin(t * 0.25) * 0.25;
    const swayY = Math.cos(t * 0.3) * 0.1;

    targetPos.current.set(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], frac) + swayX,
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], frac) + swayY,
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], frac)
    );
    camera.position.lerp(targetPos.current, 0.09);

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
      <div className="fixed inset-0 -z-10 bg-gradient-to-b from-midnight via-ocean to-midnight flex items-end justify-center p-8 pointer-events-none">
        <div className="glass-panel rounded-xl px-4 py-2 text-xs text-aqua/90">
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
        camera={{ position: [0, 4.6, 16.5], fov: 48, near: 0.1, far: 140 }}
        gl={{ antialias: quality !== 'low', powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <color attach="background" args={['#031322']} />
        <fog attach="fog" args={['#031322', 18, 55]} />

        <hemisphereLight args={['#bae6fd', '#0f291e', 0.7]} />
        <directionalLight
          position={[14, 22, 12]}
          intensity={1.45}
          color="#fff7ed"
          castShadow={quality !== 'low'}
          shadow-mapSize-width={quality === 'high' ? 2048 : 1024}
          shadow-mapSize-height={quality === 'high' ? 2048 : 1024}
        />
        <pointLight position={[0, -15, -10]} intensity={0.9} color="#00D9E8" distance={26} />
        <pointLight position={[0, -40, -35]} intensity={0.9} color="#168BFF" distance={26} />
        <pointLight position={[0, -68, -62]} intensity={1.0} color="#00D9E8" distance={26} />

        <CameraRig scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} />

        <Scene1Agriculture
          visible={activeScene <= 2}
          quality={quality}
          reducedMotion={reducedMotion}
        />
        <Scene2Subsurface
          visible={activeScene >= 1 && activeScene <= 3}
          reducedMotion={reducedMotion}
        />
        <Scene3Rainfall
          visible={activeScene >= 2 && activeScene <= 4}
          reducedMotion={reducedMotion}
          config={rainConfig}
        />
        <Scene4KarnatakaTwin
          visible={activeScene >= 3 && activeScene <= 5}
          reducedMotion={reducedMotion}
        />
        <Scene5AIPipeline
          visible={activeScene >= 4 && activeScene <= 6}
          reducedMotion={reducedMotion}
        />
        <Scene6WaterCTA visible={activeScene >= 5} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
};
