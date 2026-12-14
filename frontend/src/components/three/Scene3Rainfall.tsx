import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface RainSimConfig {
  intensity: number; // 0 to 200
  playing: boolean;
  season: 'Pre-Monsoon' | 'Monsoon' | 'Post-Monsoon' | 'Winter';
  showRain: boolean;
  showRunoff: boolean;
  showAquifer: boolean;
}

interface Scene3Props {
  visible: boolean;
  reducedMotion: boolean;
  config: RainSimConfig;
}

export const Scene3Rainfall: React.FC<Scene3Props> = ({ visible, reducedMotion, config }) => {
  const rainRef = useRef<THREE.Points>(null);
  const infilRef = useRef<THREE.Points>(null);
  const waterTableRef = useRef<THREE.Mesh>(null);

  const rainGeo = useMemo(() => {
    const count = 700;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 10 - 1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const infilGeo = useMemo(() => {
    const count = 240;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 12;
      pos[i * 3 + 1] = -Math.random() * 4.5;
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
      ? -2.4
      : config.season === 'Winter'
      ? -3.4
      : -4.2;

  useFrame((state) => {
    if (!visible) return;
    const t = state.clock.getElapsedTime();
    const speedFactor = config.playing && !reducedMotion ? (config.intensity / 100) * 0.18 + 0.04 : 0;

    if (rainRef.current && config.showRain && speedFactor > 0) {
      const attr = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - speedFactor * 1.6;
        if (y < 0) y = 9;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    if (infilRef.current && config.showRunoff && speedFactor > 0) {
      const attr = infilRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - speedFactor * 0.45;
        if (y < -4.6) y = -0.2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    if (waterTableRef.current) {
      const targetY = seasonBaseLevel + (config.intensity / 200) * 0.9 + Math.sin(t) * 0.04;
      waterTableRef.current.position.y = THREE.MathUtils.lerp(
        waterTableRef.current.position.y,
        targetY,
        0.05
      );
    }
  });

  return (
    <group visible={visible} position={[0, -28, -28]}>
      {/* Land Surface */}
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[14, 0.4, 9]} />
        <meshStandardMaterial color="#2d6a4f" roughness={0.9} />
      </mesh>

      {/* Soil Percolation Zone */}
      <mesh position={[0, -2.5, 0]}>
        <boxGeometry args={[13.8, 4.2, 8.8]} />
        <meshStandardMaterial color="#4a3728" transparent opacity={0.45} roughness={0.95} />
      </mesh>

      {/* Rising / Falling Conceptual Water Table */}
      {config.showAquifer && (
        <mesh ref={waterTableRef} position={[0, -3.5, 0]}>
          <boxGeometry args={[13.6, 1.8, 8.6]} />
          <meshStandardMaterial
            color="#00D9E8"
            emissive="#168BFF"
            emissiveIntensity={0.35}
            transparent
            opacity={0.62}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Animated Rainfall */}
      {config.showRain && config.intensity > 0 && (
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial size={0.11} color="#7dd3fc" transparent opacity={0.85} />
        </points>
      )}

      {/* Soil Infiltration Particles */}
      {config.showRunoff && (
        <points ref={infilRef} geometry={infilGeo}>
          <pointsMaterial size={0.13} color="#10B981" transparent opacity={0.85} />
        </points>
      )}
    </group>
  );
};

