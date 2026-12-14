import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPBRTextureSet } from './pbrTextures';

interface Scene1Props {
  visible: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high';
  reducedMotion: boolean;
}

function fbmHeight(x: number, z: number): number {
  const ridge = Math.sin(x * 0.08) * Math.cos(z * 0.07) * 2.2;
  const hills = Math.sin(x * 0.16 + 1.1) * Math.sin(z * 0.14) * 1.1;
  const valley = -Math.exp(-((x + 3) * (x + 3)) / 32) * 1.35; // River / reservoir depression
  const distHills = z < -14 ? Math.pow((-14 - z) * 0.15, 1.55) : 0;
  return ridge * 0.5 + hills * 0.4 + valley + distHills;
}

export const Scene1Agriculture: React.FC<Scene1Props> = ({ visible, quality, reducedMotion }) => {
  const waterRef = useRef<THREE.Mesh>(null);
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const textures = useMemo(() => createPBRTextureSet(), []);

  const terrainGeo = useMemo(() => {
    const segs = quality === 'low' ? 48 : 88;
    const geo = new THREE.PlaneGeometry(80, 80, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, fbmHeight(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, [quality]);

  const treeCount = quality === 'low' ? 45 : 95;
  const treeCoords = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; s: number }> = [];
    for (let i = 0; i < treeCount; i++) {
      const x = ((i * 37) % 56) - 28;
      const z = ((i * 53) % 48) - 26;
      // Avoid placing trees inside the river/reservoir basin
      if (Math.abs(x + 3) < 4.2) continue;
      const y = fbmHeight(x, z);
      arr.push({ x, y, z, s: 0.75 + ((i * 11) % 10) * 0.06 });
    }
    return arr;
  }, [treeCount]);

  useMemo(() => {
    if (!treeCanopyRef.current || !treeTrunkRef.current) return;
    treeCoords.forEach((tc, i) => {
      dummy.position.set(tc.x, tc.y + 0.55 * tc.s, tc.z);
      dummy.scale.set(tc.s, tc.s, tc.s);
      dummy.updateMatrix();
      treeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tc.x, tc.y + 1.45 * tc.s, tc.z);
      dummy.scale.set(tc.s * 1.1, tc.s * 0.9, tc.s * 1.1);
      dummy.updateMatrix();
      treeCanopyRef.current!.setMatrixAt(i, dummy.matrix);
    });
    treeTrunkRef.current.instanceMatrix.needsUpdate = true;
    treeCanopyRef.current.instanceMatrix.needsUpdate = true;
  }, [treeCoords, dummy]);

  useFrame((state) => {
    if (!visible) return;
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    if (waterRef.current) {
      waterRef.current.position.y = -0.68 + Math.sin(t * 0.8) * 0.025;
    }
    if (treeCanopyRef.current && treeTrunkRef.current && treeCanopyRef.current.count !== treeCoords.length) {
      treeCoords.forEach((tc, i) => {
        dummy.position.set(tc.x, tc.y + 0.55 * tc.s, tc.z);
        dummy.scale.set(tc.s, tc.s, tc.s);
        dummy.updateMatrix();
        treeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tc.x, tc.y + 1.45 * tc.s, tc.z);
        dummy.scale.set(tc.s * 1.1, tc.s * 0.9, tc.s * 1.1);
        dummy.updateMatrix();
        treeCanopyRef.current!.setMatrixAt(i, dummy.matrix);
      });
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCanopyRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group visible={visible} position={[0, 0, 0]}>
      {/* Displaced Agricultural & Hill Terrain with PBR Texture */}
      <mesh geometry={terrainGeo} receiveShadow castShadow>
        <meshStandardMaterial
          map={textures.terrainTex}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>

      {/* Reflective Reservoir & River Water Surface */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[-3, -0.68, -2]} receiveShadow>
        <planeGeometry args={[10.5, 68, 24, 24]} />
        <meshPhysicalMaterial
          color="#0e4f73"
          roughness={0.12}
          metalness={0.15}
          clearcoat={0.85}
          clearcoatRoughness={0.1}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Rural Roadway */}
      <mesh rotation={[-Math.PI / 2, 0, 0.12]} position={[6.5, 0.42, 0]} receiveShadow>
        <planeGeometry args={[1.6, 52]} />
        <meshStandardMaterial color="#4b4741" roughness={0.95} />
      </mesh>

      {/* Rural Settlements */}
      {[
        { x: 9.5, z: -4, rot: 0.25 },
        { x: 11.2, z: -1.5, rot: -0.15 },
        { x: -11.5, z: 3.5, rot: 0.4 },
      ].map((h, idx) => {
        const y = fbmHeight(h.x, h.z);
        return (
          <group key={idx} position={[h.x, y, h.z]} rotation={[0, h.rot, 0]}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 1.1, 1.8]} />
              <meshStandardMaterial color="#d6cfc2" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.32, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.7, 0.65, 4]} />
              <meshStandardMaterial color="#806044" roughness={0.85} />
            </mesh>
          </group>
        );
      })}

      {/* Instanced Organic Trees */}
      <instancedMesh ref={treeTrunkRef} args={[undefined, undefined, treeCoords.length]} castShadow>
        <cylinderGeometry args={[0.11, 0.16, 1.1, 8]} />
        <meshStandardMaterial color="#5A402C" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={treeCanopyRef} args={[undefined, undefined, treeCoords.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.78, 1]} />
        <meshStandardMaterial color="#244B35" roughness={0.86} />
      </instancedMesh>
    </group>
  );
};
