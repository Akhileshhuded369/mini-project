import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Scene1Props {
  visible: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high';
  reducedMotion: boolean;
}

const CROP_COUNT_MAP = {
  low: 250,
  medium: 600,
  auto: 600,
  high: 1000,
};

export const Scene1Agriculture: React.FC<Scene1Props> = ({ visible, quality, reducedMotion }) => {
  const cropsRef = useRef<THREE.InstancedMesh>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const cropCount = CROP_COUNT_MAP[quality];

  // Precompute crop positions in neat agricultural field plots
  const cropPositions = useMemo(() => {
    const arr: Array<{ x: number; z: number; scale: number; phase: number }> = [];
    for (let i = 0; i < cropCount; i++) {
      const plot = i % 2 === 0 ? -1 : 1;
      const x = plot * (2.5 + ((i * 17) % 100) / 10) + (Math.sin(i) * 0.25);
      const z = -10 + ((i * 23) % 200) / 10;
      arr.push({
        x,
        z,
        scale: 0.7 + ((i * 7) % 10) * 0.05,
        phase: i * 0.37,
      });
    }
    return arr;
  }, [cropCount]);

  // Subtle environmental pollen/mist particles
  const particleGeo = useMemo(() => {
    const count = quality === 'low' ? 120 : 300;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = 0.5 + Math.random() * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [quality]);

  // Tree positions
  const trees = useMemo(
    () => [
      [-11, -4, 1.1],
      [-13, 3, 1.3],
      [-8, -11, 1.0],
      [10, -8, 1.2],
      [13, 2, 1.1],
      [8, 8, 0.95],
      [-6, 9, 1.15],
      [14, -13, 1.35],
    ],
    []
  );

  useFrame((state) => {
    if (!visible) return;
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();

    // Animate swaying crops
    if (cropsRef.current) {
      for (let i = 0; i < cropPositions.length; i++) {
        const c = cropPositions[i];
        dummy.position.set(c.x, 0.25 * c.scale, c.z);
        dummy.rotation.set(
          Math.sin(t * 1.6 + c.phase) * 0.08,
          c.phase,
          Math.cos(t * 1.3 + c.phase) * 0.06
        );
        dummy.scale.set(0.14, 0.55 * c.scale, 0.14);
        dummy.updateMatrix();
        cropsRef.current.setMatrixAt(i, dummy.matrix);
      }
      cropsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Drift clouds slowly
    if (cloudsRef.current && !reducedMotion) {
      cloudsRef.current.children.forEach((cloud, idx) => {
        cloud.position.x = ((cloud.position.x + 0.008 * (idx + 1) + 25) % 50) - 25;
      });
    }

    // Subtle particle float
    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y = t * 0.02;
    }
  });

  return (
    <group visible={visible} position={[0, 0, 0]}>
      {/* Agricultural Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[90, 90, 24, 24]} />
        <meshStandardMaterial color="#1f4d2e" roughness={0.92} metalness={0.05} />
      </mesh>

      {/* Rich Soil Field Patches */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-7.5, 0.02, 0]} receiveShadow>
        <planeGeometry args={[10, 20]} />
        <meshStandardMaterial color="#2e6b34" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[7.5, 0.02, 0]} receiveShadow>
        <planeGeometry args={[10, 20]} />
        <meshStandardMaterial color="#255a2c" roughness={0.95} />
      </mesh>

      {/* Farm Pathway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[2.2, 28]} />
        <meshStandardMaterial color="#8c6d46" roughness={0.98} />
      </mesh>

      {/* Instanced Animated Crops */}
      <instancedMesh ref={cropsRef} args={[undefined, undefined, cropCount]} castShadow>
        <coneGeometry args={[0.5, 1.4, 5]} />
        <meshStandardMaterial color="#3fa34d" roughness={0.8} />
      </instancedMesh>

      {/* Background Mountains & Hills */}
      <group position={[0, 0, -28]}>
        {[
          { x: -20, h: 11, r: 12, color: '#1b3a4b' },
          { x: -6, h: 14, r: 14, color: '#153243' },
          { x: 10, h: 12, r: 13, color: '#1d4052' },
          { x: 24, h: 10, r: 11, color: '#183647' },
        ].map((m, idx) => (
          <mesh key={idx} position={[m.x, m.h / 2 - 0.5, -idx * 1.5]} receiveShadow castShadow>
            <coneGeometry args={[m.r, m.h, 7]} />
            <meshStandardMaterial color={m.color} roughness={0.95} flatShading />
          </mesh>
        ))}
      </group>

      {/* Trees */}
      {trees.map(([x, z, s], i) => (
        <group key={i} position={[x, 0, z]} scale={s}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.24, 1.8, 7]} />
            <meshStandardMaterial color="#5c3d28" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.3, 0]} castShadow>
            <coneGeometry args={[1.1, 2.1, 7]} />
            <meshStandardMaterial color="#1f6f43" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 3.2, 0]} castShadow>
            <coneGeometry args={[0.8, 1.6, 7]} />
            <meshStandardMaterial color="#2a8c55" roughness={0.85} flatShading />
          </mesh>
        </group>
      ))}

      {/* Small Village Houses */}
      {[
        { x: -13.5, z: -7, rot: 0.3 },
        { x: 13.5, z: -5, rot: -0.4 },
      ].map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]} rotation={[0, h.rot, 0]}>
          <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.6, 1.8, 2.2]} />
            <meshStandardMaterial color="#e5e7eb" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[2.1, 1.2, 4]} />
            <meshStandardMaterial color="#b45309" roughness={0.8} flatShading />
          </mesh>
          {/* Warm window glow */}
          <mesh position={[0, 0.9, 1.12]}>
            <planeGeometry args={[0.55, 0.55]} />
            <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}

      {/* Borewell Structure & Overhead Water Tank */}
      <group position={[3.2, 0, 2.2]}>
        {/* Concrete Pad */}
        <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
          <boxGeometry args={[2.2, 0.24, 2.2]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.9} />
        </mesh>
        {/* Borewell Casing Pipe */}
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 1.1, 16]} />
          <meshStandardMaterial color="#168BFF" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Pump Motor Housing */}
        <mesh position={[0.38, 0.45, 0]} castShadow>
          <boxGeometry args={[0.45, 0.35, 0.35]} />
          <meshStandardMaterial color="#00D9E8" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Overhead Water Tank Stand */}
        <group position={[0, 0, -2.6]}>
          {[
            [-0.55, -0.55],
            [0.55, -0.55],
            [-0.55, 0.55],
            [0.55, 0.55],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 1.3, lz]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 2.6, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 2.65, 0]} castShadow>
            <boxGeometry args={[1.4, 0.12, 1.4]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* Cylindrical Water Tank */}
          <mesh position={[0, 3.45, 0]} castShadow>
            <cylinderGeometry args={[0.75, 0.75, 1.45, 20]} />
            <meshStandardMaterial color="#0284c7" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 4.2, 0]}>
            <cylinderGeometry args={[0.3, 0.75, 0.15, 20]} />
            <meshStandardMaterial color="#0369a1" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* Moving Clouds */}
      <group ref={cloudsRef} position={[0, 12.5, -10]}>
        {[-16, -4, 9, 20].map((cx, idx) => (
          <group key={idx} position={[cx, (idx % 2) * 1.4, -idx * 2]}>
            <mesh>
              <sphereGeometry args={[1.6, 12, 12]} />
              <meshStandardMaterial color="#f0faff" roughness={1} transparent opacity={0.88} />
            </mesh>
            <mesh position={[1.3, -0.2, 0.2]}>
              <sphereGeometry args={[1.2, 12, 12]} />
              <meshStandardMaterial color="#e0f2fe" roughness={1} transparent opacity={0.85} />
            </mesh>
            <mesh position={[-1.2, -0.3, -0.1]}>
              <sphereGeometry args={[1.1, 12, 12]} />
              <meshStandardMaterial color="#e0f2fe" roughness={1} transparent opacity={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Environmental Particles */}
      <points ref={particlesRef} geometry={particleGeo}>
        <pointsMaterial size={0.09} color="#a7f3d0" transparent opacity={0.55} sizeAttenuation />
      </points>
    </group>
  );
};

