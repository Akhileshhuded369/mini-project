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
      pos.setZ(i, Math.sin(x * 0.4 + t * 1.1) * 0.25 + Math.cos(y * 0.35 + t * 0.9) * 0.2);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
  });

  return (
    <group visible={visible} position={[0, -70, -70]}>
      <mesh ref={waveRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.6, 0]}>
        <planeGeometry args={[30, 24, 40, 32]} />
        <meshPhysicalMaterial
          color="#0e4f73"
          roughness={0.1}
          metalness={0.2}
          clearcoat={0.9}
          clearcoatRoughness={0.08}
          transparent
          opacity={0.92}
        />
      </mesh>
    </group>
  );
};
