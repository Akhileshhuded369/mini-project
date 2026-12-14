import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Play, Pause, RotateCcw, Maximize2 } from 'lucide-react';

interface LandSubsurface3DProps {
  waterDepthM: number | null;
  isPredicted?: boolean;
  landName?: string;
}

const SubsurfaceMeshGroup: React.FC<{
  waterDepthM: number;
  showSoil: boolean;
  showRock: boolean;
  showWater: boolean;
  showBorewell: boolean;
  playing: boolean;
  seasonOffset: number;
}> = ({ waterDepthM, showSoil, showRock, showWater, showBorewell, playing, seasonOffset }) => {
  const particlesRef = useRef<THREE.Points>(null);

  // Map 0..60m depth to y in [-0.2 .. -6.2]
  const effectiveDepth = Math.min(55, Math.max(1, waterDepthM + seasonOffset));
  const waterY = -0.3 - (effectiveDepth / 60) * 5.8;

  const particleGeo = useMemo(() => {
    const count = 160;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 9.5;
      pos[i * 3 + 1] = -Math.random() * 1.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 6.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame(() => {
    if (!playing || !particlesRef.current) return;
    const attr = particlesRef.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + 0.02;
      if (x > 4.75) x = -4.75;
      attr.setX(i, x);
    }
    attr.needsUpdate = true;
  });

  return (
    <group>
      {/* Agricultural Surface & Land Boundary */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[10, 0.35, 7]} />
        <meshStandardMaterial color="#2d6a4f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.6, 2.75, 4]} />
        <meshBasicMaterial color="#00D9E8" side={THREE.DoubleSide} />
      </mesh>

      {/* Conceptual Soil Layers */}
      {showSoil && (
        <group>
          <mesh position={[0, -0.75, 0]}>
            <boxGeometry args={[10, 1.15, 7]} />
            <meshStandardMaterial color="#5c4033" transparent opacity={0.78} roughness={0.95} />
          </mesh>
          <mesh position={[0, -1.9, 0]}>
            <boxGeometry args={[10, 1.15, 7]} />
            <meshStandardMaterial color="#8d6e63" transparent opacity={0.68} roughness={0.9} />
          </mesh>
        </group>
      )}

      {/* Conceptual Rock Layers */}
      {showRock && (
        <group>
          <mesh position={[0, -3.5, 0]}>
            <boxGeometry args={[10, 2.0, 7]} />
            <meshStandardMaterial color="#475569" transparent opacity={0.62} roughness={0.85} />
          </mesh>
          <mesh position={[0, -5.5, 0]}>
            <boxGeometry args={[10, 2.0, 7]} />
            <meshStandardMaterial color="#1e293b" transparent opacity={0.65} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* Water Table & Illustrative Aquifer */}
      {showWater && (
        <group position={[0, waterY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[9.8, 6.8]} />
            <meshStandardMaterial
              color="#00D9E8"
              emissive="#168BFF"
              emissiveIntensity={0.45}
              transparent
              opacity={0.72}
            />
          </mesh>
          <points ref={particlesRef} geometry={particleGeo}>
            <pointsMaterial size={0.11} color="#bae6fd" transparent opacity={0.85} />
          </points>
        </group>
      )}

      {/* Borewell Pipe */}
      {showBorewell && (
        <group>
          <mesh position={[0, -2.8, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 6.4, 16]} />
            <meshStandardMaterial color="#168BFF" metalness={0.65} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.7, 16]} />
            <meshStandardMaterial color="#00D9E8" metalness={0.5} roughness={0.3} />
          </mesh>
        </group>
      )}

      {/* Depth Ruler in Metres */}
      {[0, 10, 20, 30, 50].map((m) => {
        const ry = -0.3 - (m / 60) * 5.8;
        return (
          <Html key={m} position={[5.4, ry, 0]} center>
            <div className="px-1.5 py-0.5 rounded bg-midnight/90 border border-aqua/30 text-[10px] font-mono text-aqua whitespace-nowrap pointer-events-none">
              {m}m
            </div>
          </Html>
        );
      })}
    </group>
  );
};

export const LandSubsurface3D: React.FC<LandSubsurface3DProps> = ({
  waterDepthM,
  isPredicted = false,
  landName = 'Selected Land',
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<never>(null);

  const [showSoil, setShowSoil] = useState(true);
  const [showRock, setShowRock] = useState(true);
  const [showWater, setShowWater] = useState(true);
  const [showBorewell, setShowBorewell] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [seasonOffset, setSeasonOffset] = useState(0);

  const depthVal = waterDepthM ?? 14.0;

  const handleReset = () => {
    setSeasonOffset(0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ctrl = controlsRef.current as any;
    if (ctrl && typeof ctrl.reset === 'function') ctrl.reset();
  };

  const handleFullscreen = () => {
    if (wrapperRef.current && document.fullscreenElement !== wrapperRef.current) {
      wrapperRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div ref={wrapperRef} className="glass-panel rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-base text-ice">
            Interactive 3D Subsurface Model — {landName}
          </h3>
          <p className="text-[11px] text-slate-300">
            {waterDepthM !== null
              ? `${isPredicted ? 'ML Predicted' : 'Regional Measured'} Depth: ${(depthVal + seasonOffset).toFixed(1)} m bgl`
              : 'Illustrative Depth (No regional observations imported yet)'}{' '}
            • Geological layers are conceptual structures
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="p-1.5 rounded-lg bg-white/10 text-aqua hover:bg-white/15"
            title="Play/Pause"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 rounded-lg bg-white/10 text-slate-200 hover:bg-white/15"
            title="Reset Camera"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={handleFullscreen}
            className="p-1.5 rounded-lg bg-white/10 text-slate-200 hover:bg-white/15"
            title="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="w-full h-[380px] rounded-xl overflow-hidden bg-midnight border border-aqua/20">
        <Canvas camera={{ position: [9, 3, 11], fov: 45 }}>
          <color attach="background" args={['#020B18']} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[10, 14, 8]} intensity={1.2} />
          <OrbitControls ref={controlsRef} enableDamping />
          <SubsurfaceMeshGroup
            waterDepthM={depthVal}
            showSoil={showSoil}
            showRock={showRock}
            showWater={showWater}
            showBorewell={showBorewell}
            playing={playing}
            seasonOffset={seasonOffset}
          />
        </Canvas>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showSoil} onChange={(e) => setShowSoil(e.target.checked)} className="accent-aqua" />
            Soil Layers
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showRock} onChange={(e) => setShowRock(e.target.checked)} className="accent-aqua" />
            Rock Layers
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showWater} onChange={(e) => setShowWater(e.target.checked)} className="accent-aqua" />
            Water Table
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showBorewell} onChange={(e) => setShowBorewell(e.target.checked)} className="accent-aqua" />
            Borewell
          </label>
        </div>

        <div className="flex items-center gap-2">
          <span>Seasonal Offset:</span>
          <input
            type="range"
            min={-5}
            max={8}
            step={0.5}
            value={seasonOffset}
            onChange={(e) => setSeasonOffset(Number(e.target.value))}
            className="w-28 accent-aqua"
          />
          <span className="font-mono text-aqua">{seasonOffset > 0 ? `+${seasonOffset}` : seasonOffset}m</span>
        </div>
      </div>
    </div>
  );
};

