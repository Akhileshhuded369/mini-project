import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Globe2,
  Cpu,
  Droplets,
  TrendingUp,
  ArrowDown,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HeroCanvas } from '../components/three/HeroCanvas';
import { RainSimConfig } from '../components/three/Scene3Rainfall';
import { apiGet } from '../api/client';

gsap.registerPlugin(ScrollTrigger);

const DEFAULT_RAIN: RainSimConfig = {
  intensity: 85,
  playing: true,
  season: 'Monsoon',
  showRain: true,
  showRunoff: true,
  showAquifer: true,
};

export const HomePage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef<number>(0);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeScene, setActiveScene] = useState(1);
  const [rainConfig, setRainConfig] = useState<RainSimConfig>(DEFAULT_RAIN);
  const [stats, setStats] = useState<{
    monitored_districts: number;
    monitored_taluks: number;
    monitoring_stations: number;
    groundwater_records: number;
    average_depth_m: number | null;
  } | null>(null);

  useEffect(() => {
    apiGet<typeof stats>('/api/groundwater/summary').then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          scrollProgressRef.current = p;
          setScrollPct(Math.round(p * 100));
          const scene = Math.min(6, Math.max(1, Math.floor(p * 6) + 1));
          setActiveScene(scene);
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative text-ice">
      <HeroCanvas
        scrollProgressRef={scrollProgressRef}
        activeScene={activeScene}
        rainConfig={rainConfig}
      />

      {/* Minimal Scroll Progress */}
      <div className="fixed right-5 top-24 z-30 hidden md:flex flex-col items-center gap-2">
        <span className="text-[10px] font-mono text-ice/70">0{activeScene} / 06</span>
        <div className="w-1 h-28 rounded-full bg-ice/15 overflow-hidden">
          <div className="w-full bg-aqua transition-all duration-150" style={{ height: `${scrollPct}%` }} />
        </div>
      </div>

      {/* SCENE 1 — Karnataka From Above */}
      <section className="relative min-h-screen flex items-center pt-16 px-6 sm:px-12">
        <div className="max-w-7xl mx-auto w-full">
          <div className="max-w-2xl space-y-5">
            <p className="text-xs uppercase tracking-[0.25em] text-ice/70 font-medium">
              Karnataka Hydrogeological Digital Twin
            </p>
            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-ice leading-[1.03]">
              AquaPredict AI
            </h1>
            <p className="text-xl sm:text-2xl font-light text-ice/85">
              Intelligence Beneath the Surface.
            </p>
            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/analyse"
                className="px-6 py-3 rounded-lg bg-aqua text-ice font-medium text-sm hover:bg-aqua/90 transition-colors"
              >
                Analyse My Land
              </Link>
              <Link
                to="/karnataka-map"
                className="px-6 py-3 rounded-lg bg-ice/10 border border-ice/20 text-ice font-medium text-sm hover:bg-ice/15 transition-colors"
              >
                Explore Karnataka
              </Link>
            </div>
          </div>

          <div className="mt-16 flex items-center gap-2 text-xs text-ice/60">
            <ArrowDown className="w-4 h-4" />
            <span>Scroll to descend beneath the surface</span>
          </div>
        </div>
      </section>

      {/* SCENE 2 — Journey Beneath the Earth */}
      <section className="relative min-h-screen flex items-center justify-end px-6 sm:px-12">
        <div className="max-w-md glass-panel rounded-xl p-7 space-y-3">
          <p className="text-[11px] uppercase tracking-[0.2em] text-aqua font-semibold">
            02 · Subsurface Strata
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice">
            Journey Beneath the Earth
          </h2>
          <p className="text-sm text-ice/80 leading-relaxed">
            Beneath Karnataka’s agricultural plains lie topsoil, alluvial clay, weathered saprolite,
            and fractured crystalline bedrock hosting regional groundwater aquifers.
          </p>
          <p className="text-[11px] text-ice/60 border-t border-ice/10 pt-3">
            Illustrative geological visualization unless site-specific borehole lithology is available.
          </p>
        </div>
      </section>

      {/* SCENE 3 — Groundwater and Borewell Visualization */}
      <section className="relative min-h-screen flex items-center px-6 sm:px-12">
        <div className="max-w-md glass-panel rounded-xl p-7 space-y-3">
          <p className="text-[11px] uppercase tracking-[0.2em] text-aqua font-semibold">
            03 · Borewell Cross-Section
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice">
            Groundwater &amp; Borewell Dynamics
          </h2>
          <p className="text-sm text-ice/80 leading-relaxed">
            Regional monitoring wells record static water levels in metres below ground level (m bgl)
            across fractured rock formations and seasonal recharge cycles.
          </p>
          <p className="text-[11px] text-ice/60 border-t border-ice/10 pt-3">
            Regional groundwater measurements do not identify exact borewell drilling depth or
            guarantee water availability at a specific parcel.
          </p>
        </div>
      </section>

      {/* SCENE 4 — Rainfall and Recharge */}
      <section className="relative min-h-screen flex items-center justify-end px-6 sm:px-12">
        <div className="max-w-md glass-panel rounded-xl p-7 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.2em] text-aqua font-semibold">
              04 · Rainfall &amp; Recharge
            </p>
            <span className="text-[10px] text-ice/60">Educational Simulation</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-ice">
            Monsoon Infiltration &amp; Water Table
          </h2>
          <div>
            <div className="flex justify-between text-xs mb-1 text-ice/80">
              <span>Rainfall Intensity</span>
              <span className="font-mono">{rainConfig.intensity} mm/hr</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={rainConfig.intensity}
              onChange={(e) => setRainConfig((c) => ({ ...c, intensity: Number(e.target.value) }))}
              className="w-full accent-aqua"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['Pre-Monsoon', 'Monsoon', 'Post-Monsoon', 'Winter'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setRainConfig((c) => ({ ...c, season: s }))}
                className={`px-2.5 py-1.5 rounded text-xs font-medium ${
                  rainConfig.season === s ? 'bg-aqua text-ice' : 'bg-ice/10 text-ice/80 hover:bg-ice/15'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRainConfig((c) => ({ ...c, playing: !c.playing }))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-ice/10 text-xs text-ice"
            >
              {rainConfig.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {rainConfig.playing ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => setRainConfig(DEFAULT_RAIN)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-ice/10 text-xs text-ice"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      </section>

      {/* SCENE 5 — AI and Geographical Intelligence */}
      <section className="relative min-h-screen flex items-center px-6 sm:px-12">
        <div className="max-w-lg glass-panel rounded-xl p-7 space-y-4">
          <p className="text-[11px] uppercase tracking-[0.2em] text-aqua font-semibold">
            05 · Geographical Intelligence
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice">
            Karnataka Monitoring &amp; ML Engine
          </h2>
          <p className="text-sm text-ice/80 leading-relaxed">
            Real CGWB monitoring stations, district/taluk/village GIS boundaries, and chronological
            Random Forest, XGBoost, and LightGBM models drive transparent regional assessments.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2 text-center">
            <div className="p-3 rounded-lg bg-ice/5">
              <div className="text-lg font-mono font-bold text-ice">{stats?.monitoring_stations ?? 0}</div>
              <div className="text-[10px] text-ice/60">Stations</div>
            </div>
            <div className="p-3 rounded-lg bg-ice/5">
              <div className="text-lg font-mono font-bold text-ice">{stats?.groundwater_records ?? 0}</div>
              <div className="text-[10px] text-ice/60">Observations</div>
            </div>
            <div className="p-3 rounded-lg bg-ice/5">
              <div className="text-lg font-mono font-bold text-ice">
                {stats?.average_depth_m !== null && stats?.average_depth_m !== undefined ? `${stats.average_depth_m}m` : '—'}
              </div>
              <div className="text-[10px] text-ice/60">Mean Depth</div>
            </div>
          </div>
        </div>
      </section>

      {/* SCENE 6 — Explore the Platform */}
      <section className="relative min-h-screen flex items-center justify-center px-6 sm:px-12">
        <div className="max-w-3xl w-full glass-panel rounded-2xl p-8 sm:p-12 text-center space-y-6">
          <p className="text-[11px] uppercase tracking-[0.22em] text-aqua font-semibold">
            06 · Explore the Platform
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-ice leading-tight">
            Scientific Groundwater Intelligence for Karnataka
          </h2>
          <p className="text-sm text-ice/75 max-w-xl mx-auto">
            Navigate directly to any analytical module backed by the FastAPI geospatial and machine
            learning engine.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/karnataka-map"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-aqua text-ice font-medium text-sm hover:bg-aqua/90"
            >
              <Globe2 className="w-4 h-4" /> Explore Karnataka
            </Link>
            <Link
              to="/analyse"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-forest text-ice font-medium text-sm hover:bg-forest/90"
            >
              <MapPin className="w-4 h-4" /> Analyse My Land
            </Link>
            <Link
              to="/prediction"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ice/10 border border-ice/20 text-ice font-medium text-sm hover:bg-ice/15"
            >
              <Cpu className="w-4 h-4" /> Predict Groundwater
            </Link>
            <Link
              to="/quality"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ice/10 border border-ice/20 text-ice font-medium text-sm hover:bg-ice/15"
            >
              <Droplets className="w-4 h-4" /> Check Water Quality
            </Link>
            <Link
              to="/historical"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ice/10 border border-ice/20 text-ice font-medium text-sm hover:bg-ice/15"
            >
              <TrendingUp className="w-4 h-4" /> View Historical Trends
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
