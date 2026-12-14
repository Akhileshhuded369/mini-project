import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Scene4Props {
  visible: boolean;
  reducedMotion: boolean;
}

// Simplified Karnataka outline coordinates (normalized around center 76.2E, 14.8N)
const KARNATAKA_OUTLINE: Array<[number, number]> = [
  [-1.2, 3.8],
  [0.2, 4.1],
  [1.4, 3.2],
  [1.9, 1.8],
  [1.4, 0.4],
  [2.1, -1.2],
  [1.6, -2.8],
  [0.6, -3.9],
  [-0.5, -3.5],
  [-1.4, -2.2],
  [-2.0, -0.4],
  [-2.1, 1.4],
  [-1.7, 2.8],
];

const SAMPLE_REGION_NODES = [
  { name: 'Belagavi', x: -1.3, z: 2.3, color: '#00D9E8' },
  { name: 'Kalaburagi', x: 0.9, z: 2.7, color: '#168BFF' },
  { name: 'Vijayanagara', x: 0.1, z: 0.5, color: '#10B981' },
  { name: 'Davanagere', x: -0.3, z: -0.2, color: '#00D9E8' },
  { name: 'Bengaluru', x: 1.2, z: -2.4, color: '#f59e0b' },
  { name: 'Mysuru', x: 0.2, z: -3.2, color: '#10B981' },
  { name: 'Mangaluru', x: -1.6, z: -1.8, color: '#00D9E8' },
];

export const Scene4KarnatakaTwin: React.FC<Scene4Props> = ({ visible, reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);

  const shapeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    KARNATAKA_OUTLINE.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.65,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 2,
    });
    extrude.rotateX(-Math.PI / 2);
    return extrude;
  }, []);

  useFrame((_, delta) => {
    if (!visible || reducedMotion || !groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.22;
  });

  return (
    <group visible={visible} position={[0, -42, -42]}>
      <group ref={groupRef}>
        {/* Extruded Karnataka State Mesh */}
        <mesh geometry={shapeGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#0a3656"
            emissive="#041B2D"
            emissiveIntensity={0.4}
            roughness={0.35}
            metalness={0.4}
          />
        </mesh>

        {/* Monitoring Region Markers */}
        {SAMPLE_REGION_NODES.map((node, i) => (
          <group key={i} position={[node.x, 0.9, node.z]}>
            <mesh>
              <cylinderGeometry args={[0.08, 0.08, 0.7, 12]} />
              <meshStandardMaterial color={node.color} emissive={node.color} emissiveIntensity={0.8} />
            </mesh>
            <mesh position={[0, 0.45, 0]}>
              <sphereGeometry args={[0.16, 12, 12]} />
              <meshStandardMaterial color="#F0FAFF" emissive={node.color} emissiveIntensity={0.7} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

