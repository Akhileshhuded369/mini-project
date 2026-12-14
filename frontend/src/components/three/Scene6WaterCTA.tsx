import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Scene6Props {
  visible: boolean;
  reducedMotion: boolean;
}

export const Scene6WaterCTA: React.FC<Scene6Props> = ({ visible, reducedMotion }) => {
  const waveRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!visible || reducedMotion || !waveRef.current) return;
    const t = state.clock.getElapsedTime();
    const geom = waveRef.current.geometry as THREE.PlaneGeometry;
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(x * 0.45 + t * 1.4) * 0.35 + Math.cos(y * 0.4 + t * 1.1) * 0.25);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  });

  return (
    <group visible={visible} position={[0, -70, -70]}>
      <mesh ref={waveRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.5, 0]}>
        <planeGeometry args={[28, 22, 36, 28]} />
        <meshStandardMaterial
          color="#0284c7"
          emissive="#00D9E8"
          emissiveIntensity={0.22}
          roughness={0.18}
          metalness={0.6}
          wireframe={false}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  );
};

