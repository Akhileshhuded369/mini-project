import React from 'react';
import { Info, ShieldAlert, Database, Cpu, Globe2 } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <Info className="w-7 h-7 text-aqua" /> About AquaPredict AI
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Intelligent Groundwater Monitoring and Borewell Decision Support System Using Machine Learning
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <Database className="w-6 h-6 text-aqua" />
          <h2 className="font-display font-semibold text-base text-ice">Real Data Integration</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Ingests CSV, Excel, GeoJSON, Shapefile, KML, GeoPackage, and ZIP archives with WGS84
            reprojection, deduplication, and Karnataka 31-district standardization.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <Cpu className="w-6 h-6 text-emerald" />
          <h2 className="font-display font-semibold text-base text-ice">Chronological ML</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Compares Historical Seasonal Baseline, Linear Regression, Random Forest, and Gradient
            Boosting using chronological splits (MAE, RMSE, R²) to prevent data leakage.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <Globe2 className="w-6 h-6 text-royal" />
          <h2 className="font-display font-semibold text-base text-ice">3D WebGL &amp; GIS</h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Powered by Three.js, React Three Fiber, MapLibre GL JS, and OpenStreetMap tiles for
            interactive 2D/3D spatial exploration and subsurface visualization.
          </p>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-6 space-y-3 border border-amber-400/25">
        <h2 className="font-display font-semibold text-base text-amber-200 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" /> Scientific Scope &amp; Limitations
        </h2>
        <ul className="text-xs text-slate-300 space-y-2 list-disc pl-5">
          <li>
            GPS coordinates and regional monitoring-station records provide regional groundwater context
            and cannot locate an exact underground fracture or guarantee borewell drilling success.
          </li>
          <li>
            3D subsurface geological strata are conceptual visual models unless site-specific borehole
            lithology logs are provided.
          </li>
          <li>
            Water quality summaries reference BIS IS 10500:2012 limits and never replace certified
            laboratory testing for drinking-water decisions.
          </li>
        </ul>
      </div>
    </div>
  );
};

