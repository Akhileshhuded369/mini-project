import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

interface Scene5Props {
  visible: boolean;
  reducedMotion: boolean;
}

const PIPELINE_STEPS = [
  { label: 'Datasets', x: -6.2, color: '#168BFF' },
  { label: 'Cleaning', x: -3.7, color: '#00D9E8' },
  { label: 'GIS Analysis', x: -1.2, color: '#10B981' },
  { label: 'ML Training', x: 1.3, color: '#00D9E8' },
  { label: 'Prediction', x: 3.8, color: '#168BFF' },
  { label: 'Decision Support', x: 6.3, color: '#10B981' },
];

export const Scene5AIPipeline: React.FC<Scene5Props> = ({ visible, reducedMotion }) => {
  const streamRef = useRef<THREE.Points>(null);

  const streamGeo = useMemo(() => {
    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -6.5 + Math.random() * 13;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((state) => {
    if (!visible || reducedMotion || !streamRef.current) return;
    const attr = streamRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + 0.07;
      if (x > 6.5) x = -6.5;
      attr.setX(i, x);
      attr.setY(i, Math.sin(t * 2 + x) * 0.2);
    }
    attr.needsUpdate = true;
  });

  return (
    <group visible={visible} position={[0, -56, -56]}>
      {/* Connecting Rail */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 13, 12]} />
        <meshStandardMaterial color="#00D9E8" emissive="#00D9E8" emissiveIntensity={0.5} />
      </mesh>

      {/* Data Stream Particles */}
      <points ref={streamRef} geometry={streamGeo}>
        <pointsMaterial size={0.14} color="#F0FAFF" transparent opacity={0.9} />
      </points>

      {/* Pipeline Nodes */}
      {PIPELINE_STEPS.map((step, i) => (
        <group key={i} position={[step.x, 0, 0]}>
          <mesh>
            <octahedronGeometry args={[0.65, 1]} />
            <meshStandardMaterial
              color={step.color}
              emissive={step.color}
              emissiveIntensity={0.45}
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
          {visible && (
            <Html position={[0, -1.15, 0]} center distanceFactor={14}>
              <div className="px-2.5 py-1 rounded-md bg-midnight/85 border border-aqua/30 text-[11px] font-medium text-ice whitespace-nowrap pointer-events-none">
                {step.label}
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
};

