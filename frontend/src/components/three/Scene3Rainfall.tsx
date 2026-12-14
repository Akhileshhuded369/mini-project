import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPBRTextureSet } from './pbrTextures';

export interface RainSimConfig {
  intensity: number;
  playing: boolean;
  season: 'Pre-Monsoon' | 'Monsoon' | 'Post-Monsoon' | 'Winter';
  showRain: boolean;
  showRunoff: boolean;
  showAquifer: boolean;
}

interface Scene4RainProps {
  visible: boolean;
  reducedMotion: boolean;
  config: RainSimConfig;
}

export const Scene3Rainfall: React.FC<Scene4RainProps> = ({ visible, reducedMotion, config }) => {
  const rainRef = useRef<THREE.Points>(null);
  const infilRef = useRef<THREE.Points>(null);
  const waterTableRef = useRef<THREE.Mesh>(null);
  const textures = useMemo(() => createPBRTextureSet(), []);

  const rainGeo = useMemo(() => {
    const count = 800;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 10 - 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const infilGeo = useMemo(() => {
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 12;
      pos[i * 3 + 1] = -Math.random() * 4.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const seasonBaseLevel =
    config.season === 'Monsoon'
      ? -2.8
      : config.season === 'Post-Monsoon'
      ? -2.5
      : config.season === 'Winter'
      ? -3.4
      : -4.1;

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.getElapsedTime();
    const speedFactor = config.playing && !reducedMotion ? (config.intensity / 100) * 0.22 + 0.04 : 0;

    if (rainRef.current && config.showRain && speedFactor > 0) {
      const attr = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - speedFactor * 1.8;
        if (y < 0) y = 9.5;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    if (infilRef.current && config.showRunoff && speedFactor > 0) {
      const attr = infilRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - speedFactor * 0.4;
        if (y < -4.3) y = -0.2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    if (waterTableRef.current) {
      const targetY = seasonBaseLevel + (config.intensity / 200) * 0.8 + Math.sin(t) * 0.03;
      waterTableRef.current.position.y = THREE.MathUtils.lerp(waterTableRef.current.position.y, targetY, 0.05);
    }
  });

  // Wet terrain becomes slightly darker & glossier with rainfall intensity
  const wetness = Math.min(1, config.intensity / 150);

  return (
    <group visible={visible} position={[0, -42, -42]}>
      {/* Wet Terrain Surface */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[14, 0.4, 9]} />
        <meshStandardMaterial
          map={textures.terrainTex}
          roughness={0.85 - wetness * 0.45}
          metalness={wetness * 0.15}
        />
      </mesh>

      {/* Subsurface Soil Zone */}
      <mesh position={[0, -2.4, 0]}>
        <boxGeometry args={[13.8, 4.0, 8.8]} />
        <meshStandardMaterial map={textures.topsoilTex} transparent opacity={0.55} roughness={0.92} />
      </mesh>

      {/* Recharging Water Table */}
      {config.showAquifer && (
        <mesh ref={waterTableRef} position={[0, -3.5, 0]}>
          <boxGeometry args={[13.6, 1.6, 8.6]} />
          <meshPhysicalMaterial
            color="#168BC4"
            roughness={0.18}
            transparent
            opacity={0.62}
          />
        </mesh>
      )}

      {/* Atmospheric Cloud Deck */}
      <group position={[0, 7.2, -2]}>
        {[-5, 0, 5].map((cx, i) => (
          <mesh key={i} position={[cx, (i % 2) * 0.4, 0]} scale={[2.8, 0.65, 1.8]}>
            <sphereGeometry args={[1.2, 16, 16]} />
            <meshStandardMaterial color="#64748b" roughness={1} transparent opacity={0.55} />
          </mesh>
        ))}
      </group>

      {config.showRain && config.intensity > 0 && (
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial size={0.07} color="#cbd5e1" transparent opacity={0.65} />
        </points>
      )}

      {config.showRunoff && (
        <points ref={infilRef} geometry={infilGeo}>
          <pointsMaterial size={0.09} color="#38bdf8" transparent opacity={0.72} />
        </points>
      )}
    </group>
  );
};
