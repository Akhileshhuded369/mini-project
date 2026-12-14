import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { createPBRTextureSet } from './pbrTextures';

interface Scene2Props {
  visible: boolean;
  reducedMotion: boolean;
}

export const Scene2Subsurface: React.FC<Scene2Props> = ({ visible, reducedMotion }) => {
  const waterRef = useRef<THREE.Mesh>(null);
  const textures = useMemo(() => createPBRTextureSet(), []);

  useFrame((state) => {
    if (!visible || reducedMotion || !waterRef.current) return;
    const t = state.clock.getElapsedTime();
    waterRef.current.position.y = -4.95 + Math.sin(t * 1.1) * 0.05;
  });

  return (
    <group visible={visible} position={[0, -14, -14]}>
      {/* Topsoil */}
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <boxGeometry args={[13, 0.9, 8]} />
        <meshStandardMaterial map={textures.topsoilTex} roughness={0.95} />
      </mesh>
      {/* Clay Layer */}
      <mesh position={[0, -1.5, 0]} receiveShadow>
        <boxGeometry args={[13, 1.2, 8]} />
        <meshStandardMaterial map={textures.clayTex} roughness={0.88} />
      </mesh>
      {/* Weathered Rock */}
      <mesh position={[0, -2.85, 0]} receiveShadow>
        <boxGeometry args={[13, 1.5, 8]} />
        <meshStandardMaterial map={textures.weatheredTex} roughness={0.85} />
      </mesh>
      {/* Fractured Bedrock & Saturated Zone */}
      <mesh position={[0, -4.6, 0]} receiveShadow>
        <boxGeometry args={[13, 2.0, 8]} />
        <meshStandardMaterial map={textures.bedrockTex} roughness={0.78} metalness={0.08} />
      </mesh>
      {/* Deeper Aquifer Formation */}
      <mesh position={[0, -6.3, 0]}>
        <boxGeometry args={[13, 1.4, 8]} />
        <meshPhysicalMaterial
          color="#168BC4"
          roughness={0.22}
          metalness={0.1}
          transparent
          opacity={0.48}
        />
      </mesh>

      {/* Water Table Horizon */}
      <mesh ref={waterRef} position={[0, -4.95, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.9, 7.9]} />
        <meshPhysicalMaterial
          color="#168BC4"
          roughness={0.14}
          clearcoat={0.7}
          transparent
          opacity={0.72}
        />
      </mesh>

      {[
        { y: -0.45, label: 'Topsoil & Root Zone' },
        { y: -1.5, label: 'Clay / Alluvial Horizon' },
        { y: -2.85, label: 'Weathered Rock' },
        { y: -4.6, label: 'Fractured Bedrock & Saturated Zone' },
        { y: -6.2, label: 'Conceptual Aquifer' },
      ].map((s, idx) => (
        <Html key={idx} position={[6.9, s.y, 0]} center distanceFactor={15}>
          <div className="px-2.5 py-1 rounded bg-ocean/90 border border-ice/20 text-[11px] text-ice whitespace-nowrap pointer-events-none">
            {s.label}
          </div>
        </Html>
      ))}
    </group>
  );
};
