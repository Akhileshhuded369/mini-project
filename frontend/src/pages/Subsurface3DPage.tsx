import React, { useState } from 'react';
import { Layers } from 'lucide-react';
import { LandSubsurface3D } from '../components/three/LandSubsurface3D';

export const Subsurface3DPage: React.FC = () => {
  const [depthM, setDepthM] = useState(15);
  const [isPredicted, setIsPredicted] = useState(false);

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
            <Layers className="w-7 h-7 text-aqua" /> Interactive 3D Groundwater Model
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Explore subsurface strata, conceptual aquifer zones, and water-table depth in real-time WebGL
          </p>
        </div>

        <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-300">Water Table Depth:</span>
            <input
              type="range"
              min={2}
              max={50}
              step={0.5}
              value={depthM}
              onChange={(e) => setDepthM(Number(e.target.value))}
              className="w-28 accent-aqua"
            />
            <span className="font-mono text-aqua">{depthM} m bgl</span>
          </div>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isPredicted}
              onChange={(e) => setIsPredicted(e.target.checked)}
              className="accent-aqua"
            />
            Label as ML Predicted
          </label>
        </div>
      </div>

      <LandSubsurface3D
        waterDepthM={depthM}
        isPredicted={isPredicted}
        landName="Interactive Subsurface Explorer"
      />
    </div>
  );
};

