import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { createPBRTextureSet } from './pbrTextures';

interface Scene3BorewellProps {
  visible: boolean;
  reducedMotion: boolean;
}

export const Scene3Borewell: React.FC<Scene3BorewellProps> = ({ visible, reducedMotion }) => {
  const flowRef = useRef<THREE.Points>(null);
  const waterLevelRef = useRef<THREE.Mesh>(null);
  const textures = useMemo(() => createPBRTextureSet(), []);

  const flowGeo = useMemo(() => {
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 1] = -3.2 - Math.random() * 2.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((state) => {
    if (!visible || reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (waterLevelRef.current) {
      waterLevelRef.current.position.y = -3.5 + Math.sin(t * 0.9) * 0.12;
    }
    if (flowRef.current) {
      const attr = flowRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i);
        x += x > 0 ? -0.015 : 0.015;
        if (Math.abs(x) < 0.28) x = (Math.random() > 0.5 ? 1 : -1) * 4.8;
        attr.setX(i, x);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group visible={visible} position={[0, -28, -28]}>
      {/* Cutaway Rock & Soil Cross-Section */}
      <mesh position={[-3.2, -1.2, 0]} receiveShadow>
        <boxGeometry args={[5.4, 2.4, 7]} />
        <meshStandardMaterial map={textures.clayTex} roughness={0.9} transparent opacity={0.82} />
      </mesh>
      <mesh position={[3.2, -1.2, 0]} receiveShadow>
        <boxGeometry args={[5.4, 2.4, 7]} />
        <meshStandardMaterial map={textures.clayTex} roughness={0.9} transparent opacity={0.82} />
      </mesh>
      <mesh position={[-3.2, -4.2, 0]} receiveShadow>
        <boxGeometry args={[5.4, 3.6, 7]} />
        <meshStandardMaterial map={textures.bedrockTex} roughness={0.82} transparent opacity={0.78} />
      </mesh>
      <mesh position={[3.2, -4.2, 0]} receiveShadow>
        <boxGeometry args={[5.4, 3.6, 7]} />
        <meshStandardMaterial map={textures.bedrockTex} roughness={0.82} transparent opacity={0.78} />
      </mesh>

      {/* Borewell Casing & Slotted Screen */}
      <mesh position={[0, -1.3, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 2.8, 20]} />
        <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, -4.3, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 3.2, 20]} />
        <meshStandardMaterial color="#168BC4" metalness={0.5} roughness={0.35} />
      </mesh>
      {/* Submersible Pump Assembly */}
      <mesh position={[0, -5.2, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.85, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Animated Groundwater Horizon */}
      <mesh ref={waterLevelRef} position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11.6, 6.8]} />
        <meshPhysicalMaterial color="#168BC4" roughness={0.18} transparent opacity={0.62} />
      </mesh>

      {/* Subsurface Flow Particles */}
      <points ref={flowRef} geometry={flowGeo}>
        <pointsMaterial size={0.09} color="#93c5fd" transparent opacity={0.75} />
      </points>

      {[0, 15, 30, 45, 60].map((m, idx) => (
        <Html key={idx} position={[6.1, -m * 0.095, 0]} center distanceFactor={14}>
          <div className="px-1.5 py-0.5 rounded bg-ocean/90 border border-ice/20 text-[10px] font-mono text-ice whitespace-nowrap pointer-events-none">
            {m}m
          </div>
        </Html>
      ))}
    </group>
  );
};

