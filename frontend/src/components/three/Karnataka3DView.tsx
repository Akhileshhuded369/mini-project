import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';

export interface GeoFeature {
  type: 'Feature';
  properties: {
    name: string;
    district_name?: string;
    level: 'district' | 'taluk';
    avg_depth_m: number | null;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface StationPoint {
  station_code: string;
  station_name: string;
  district_name?: string;
  taluk_name?: string;
  latitude: number;
  longitude: number;
}

interface Props {
  features: GeoFeature[];
  stations: StationPoint[];
  selectedName: string | null;
  onSelectRegion: (name: string) => void;
}

// Project WGS84 (lon, lat) centered around Karnataka (76.2E, 14.8N) to 3D scene coords
function project(lon: number, lat: number): [number, number] {
  const x = (lon - 76.2) * 2.2;
  const y = (lat - 14.8) * 2.2;
  return [x, y];
}

function depthToColor(depth: number | null, isHovered: boolean, isSelected: boolean): string {
  if (isSelected) return '#00D9E8';
  if (isHovered) return '#38bdf8';
  if (depth === null || depth === undefined) return '#64748b'; // Grey for insufficient data
  if (depth <= 8) return '#10B981';
  if (depth <= 16) return '#168BFF';
  if (depth <= 25) return '#f59e0b';
  return '#ef4444';
}

const ExtrudedFeature: React.FC<{
  feature: GeoFeature;
  isSelected: boolean;
  onSelect: (name: string) => void;
}> = ({ feature, isSelected, onSelect }) => {
  const [hovered, setHovered] = useState(false);

  const geometries = useMemo(() => {
    const polys: number[][][][] =
      feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates as number[][][]]
        : (feature.geometry.coordinates as number[][][][]);

    const depth = feature.properties.avg_depth_m;
    const height = depth !== null && depth !== undefined ? Math.min(2.2, Math.max(0.25, depth * 0.06)) : 0.2;

    const geos: THREE.ExtrudeGeometry[] = [];
    for (const poly of polys) {
      if (!poly[0] || poly[0].length < 3) continue;
      const shape = new THREE.Shape();
      poly[0].forEach(([lon, lat], idx) => {
        const [px, py] = project(lon, lat);
        if (idx === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      });
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
      });
      g.rotateX(-Math.PI / 2);
      geos.push(g);
    }
    return geos;
  }, [feature]);

  const color = depthToColor(feature.properties.avg_depth_m, hovered, isSelected);

  return (
    <group>
      {geometries.map((geo, i) => (
        <mesh
          key={i}
          geometry={geo}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(feature.properties.name);
          }}
        >
          <meshStandardMaterial color={color} roughness={0.4} metalness={0.25} />
        </mesh>
      ))}
    </group>
  );
};

export const Karnataka3DView: React.FC<Props> = ({
  features,
  stations,
  selectedName,
  onSelectRegion,
}) => {
  return (
    <div className="relative w-full h-[560px] rounded-2xl overflow-hidden border border-aqua/20 bg-midnight">
      <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-lg glass-panel text-[11px] text-aqua">
        Thematic 3D Map (Extrusion height = Avg Depth m bgl | Grey = Insufficient data)
      </div>

      {features.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-6">
          <p className="text-sm font-semibold text-ice mb-1">
            No Administrative Boundary Polygons Imported Yet
          </p>
          <p className="text-xs text-slate-400 max-w-md">
            Upload Karnataka district/taluk GeoJSON, Shapefile, KML, or GeoPackage ZIP in the Admin
            Dashboard to render extruded 3D administrative meshes.
          </p>
        </div>
      ) : (
        <Canvas camera={{ position: [0, 12, 12], fov: 45 }}>
          <color attach="background" args={['#020B18']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[10, 18, 10]} intensity={1.2} />
          <OrbitControls enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.1} />

          {features.map((f, idx) => (
            <ExtrudedFeature
              key={`${f.properties.name}-${idx}`}
              feature={f}
              isSelected={selectedName === f.properties.name}
              onSelect={onSelectRegion}
            />
          ))}

          {stations.map((s) => {
            if (s.latitude == null || s.longitude == null) return null;
            const [px, py] = project(s.longitude, s.latitude);
            return (
              <mesh key={s.station_code} position={[px, 1.3, -py]}>
                <sphereGeometry args={[0.1, 10, 10]} />
                <meshStandardMaterial color="#F0FAFF" emissive="#00D9E8" emissiveIntensity={0.8} />
                {selectedName &&
                  (s.district_name === selectedName || s.taluk_name === selectedName) && (
                    <Html position={[0, 0.3, 0]} center>
                      <div className="px-1.5 py-0.5 rounded bg-midnight/90 text-[10px] text-aqua border border-aqua/30 whitespace-nowrap">
                        {s.station_name}
                      </div>
                    </Html>
                  )}
              </mesh>
            );
          })}
        </Canvas>
      )}
    </div>
  );
};

