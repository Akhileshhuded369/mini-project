import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { apiGet } from '../../api/client';

interface Scene5GeoProps {
  visible: boolean;
  reducedMotion: boolean;
}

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

function projectLonLat(lon: number, lat: number): [number, number] {
  return [(lon - 76.2) * 1.4, (lat - 14.8) * 1.4];
}

export const Scene4KarnatakaTwin: React.FC<Scene5GeoProps> = ({ visible, reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [stations, setStations] = useState<Array<{ latitude: number; longitude: number }>>([]);

  useEffect(() => {
    apiGet<{ stations: Array<{ latitude: number; longitude: number }> }>('/api/geo/stations')
      .then((res) => setStations(res.stations || []))
      .catch(() => {});
  }, []);

  const shapeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    KARNATAKA_OUTLINE.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    extrude.rotateX(-Math.PI / 2);
    return extrude;
  }, []);

  useFrame((_, delta) => {
    if (!visible || reducedMotion || !groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.16;
  });

  return (
    <group visible={visible} position={[0, -56, -56]}>
      <group ref={groupRef}>
        <mesh geometry={shapeGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#16425b" roughness={0.42} metalness={0.3} />
        </mesh>

        {stations.slice(0, 60).map((st, idx) => {
          if (st.latitude == null || st.longitude == null) return null;
          const [px, py] = projectLonLat(st.longitude, st.latitude);
          return (
            <mesh key={idx} position={[px, 0.72, -py]}>
              <cylinderGeometry args={[0.05, 0.05, 0.35, 8]} />
              <meshStandardMaterial color="#168BC4" roughness={0.3} metalness={0.5} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
};
