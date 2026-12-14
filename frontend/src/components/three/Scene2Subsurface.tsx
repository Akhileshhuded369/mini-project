import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

interface Scene2Props {
  visible: boolean;
  reducedMotion: boolean;
}

export const Scene2Subsurface: React.FC<Scene2Props> = ({ visible, reducedMotion }) => {
  const waterRef = useRef<THREE.Mesh>(null);
  const flowParticlesRef = useRef<THREE.Points>(null);

  const flowGeo = useMemo(() => {
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 11;
      pos[i * 3 + 1] = -5.8 + (Math.random() - 0.5) * 1.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((state) => {
    if (!visible) return;
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    if (waterRef.current) {
      waterRef.current.position.y = -5.1 + Math.sin(t * 1.4) * 0.08;
    }
    if (flowParticlesRef.current && !reducedMotion) {
      const attr = flowParticlesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i) + 0.025;
        if (x > 5.5) x = -5.5;
        attr.setX(i, x);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group visible={visible} position={[0, -14, -14]}>
      {/* Cutaway Geological Layers (Conceptual) */}
      {/* Topsoil */}
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <boxGeometry args={[12, 1.2, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.95} transparent opacity={0.85} />
      </mesh>
      {/* Weathered Rock */}
      <mesh position={[0, -2.1, 0]} receiveShadow>
        <boxGeometry args={[12, 1.8, 8]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.9} transparent opacity={0.78} />
      </mesh>
      {/* Fractured Rock */}
      <mesh position={[0, -4.0, 0]} receiveShadow>
        <boxGeometry args={[12, 2.0, 8]} />
        <meshStandardMaterial color="#475569" roughness={0.85} transparent opacity={0.72} />
      </mesh>
      {/* Illustrative Aquifer Layer */}
      <mesh position={[0, -6.0, 0]}>
        <boxGeometry args={[12, 2.0, 8]} />
        <meshStandardMaterial
          color="#0284c7"
          roughness={0.3}
          metalness={0.15}
          transparent
          opacity={0.45}
        />
      </mesh>

      {/* Animated Underground Water Table */}
      <mesh ref={waterRef} position={[0, -5.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11.8, 7.8, 16, 16]} />
        <meshStandardMaterial
          color="#00D9E8"
          emissive="#0284c7"
          emissiveIntensity={0.45}
          transparent
          opacity={0.68}
          roughness={0.2}
        />
      </mesh>

      {/* Underground Water Flow Particles */}
      <points ref={flowParticlesRef} geometry={flowGeo}>
        <pointsMaterial size={0.12} color="#7dd3fc" transparent opacity={0.85} />
      </points>

      {/* Borewell Pipe & Depth Rings */}
      <mesh position={[0, -3.2, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 7.2, 16]} />
        <meshStandardMaterial color="#168BFF" metalness={0.6} roughness={0.3} />
      </mesh>
      {[
        { y: -0.6, label: '0–10m Topsoil' },
        { y: -2.1, label: '10–30m Weathered Rock' },
        { y: -4.0, label: '30–60m Fractured Rock' },
        { y: -5.8, label: '60m+ Conceptual Aquifer' },
      ].map((ring, idx) => (
        <group key={idx} position={[0, ring.y, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.25, 0.03, 8, 24]} />
            <meshStandardMaterial color="#00D9E8" emissive="#00D9E8" emissiveIntensity={0.6} />
          </mesh>
          {visible && (
            <Html position={[6.5, 0, 0]} center distanceFactor={14}>
              <div className="px-2.5 py-1 rounded-md bg-midnight/85 border border-aqua/30 text-[11px] text-ice whitespace-nowrap pointer-events-none">
                {ring.label}
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
};

