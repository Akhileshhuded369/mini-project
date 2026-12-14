import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Globe2,
  BarChart3,
  ArrowDown,
  Play,
  Pause,
  RotateCcw,
  CloudRain,
  Cpu,
  Layers,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HeroCanvas } from '../components/three/HeroCanvas';
import { RainSimConfig } from '../components/three/Scene3Rainfall';

gsap.registerPlugin(ScrollTrigger);

const DEFAULT_RAIN: RainSimConfig = {
  intensity: 95,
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
      {/* Persistent WebGL 3D Canvas */}
      <HeroCanvas
        scrollProgressRef={scrollProgressRef}
        activeScene={activeScene}
        rainConfig={rainConfig}
      />

      {/* Scroll Progress & Scene Indicator */}
      <div className="fixed right-4 top-24 z-30 hidden md:flex flex-col items-center gap-2">
        <span className="text-[10px] font-mono text-aqua">S{activeScene}/6</span>
        <div className="w-1.5 h-32 rounded-full bg-white/10 overflow-hidden">
          <div
            className="w-full bg-aqua transition-all duration-100"
            style={{ height: `${scrollPct}%` }}
          />
        </div>
        <span className="text-[10px] font-mono text-slate-300">{scrollPct}%</span>
      </div>

      {/* SCENE 1 — Agricultural Landscape */}
      <section className="relative min-h-screen flex items-center pt-16 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto w-full">
          <div className="max-w-2xl glass-panel rounded-2xl p-6 sm:p-10 glow-aqua">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-aqua/15 border border-aqua/30 text-aqua text-xs font-medium mb-5">
              <span className="w-2 h-2 rounded-full bg-emerald animate-pulse" />
              Karnataka Groundwater Intelligence Platform
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-gradient-aqua mb-4">
              Discover the Water Beneath Your Land.
            </h1>

            <p className="text-base sm:text-lg text-slate-200/90 leading-relaxed mb-8">
              AI-powered groundwater intelligence for a sustainable Karnataka.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/analyse"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-aqua text-midnight font-semibold text-sm hover:bg-aqua/90 transition-all shadow-lg shadow-aqua/20"
              >
                <MapPin className="w-4 h-4" />
                Analyse My Land
              </Link>
              <Link
                to="/karnataka-map"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-royal/25 border border-royal/50 text-ice font-semibold text-sm hover:bg-royal/35 transition-all"
              >
                <Globe2 className="w-4 h-4 text-aqua" />
                Explore Karnataka
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/20 text-ice font-semibold text-sm hover:bg-white/15 transition-all"
              >
                <BarChart3 className="w-4 h-4 text-emerald" />
                View Dashboard
              </Link>
            </div>
          </div>

          <div className="mt-10 flex items-center gap-2 text-xs text-slate-300/80 animate-bounce">
            <ArrowDown className="w-4 h-4 text-aqua" />
            <span>Scroll to journey beneath the Earth</span>
          </div>
        </div>
      </section>

      {/* SCENE 2 — Journey Beneath the Earth */}
      <section className="relative min-h-screen flex items-center justify-end px-4 sm:px-8">
        <div className="max-w-lg glass-panel rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-aqua font-semibold mb-2">
            <Layers className="w-4 h-4" />
            Subsurface Geological Cross-Section
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice mb-3">
            Journey Beneath the Soil
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-4">
            Explore how surface agriculture connects to topsoil, weathered rock, fractured hard-rock
            zones, and deeper conceptual aquifer formations monitored by borewells across Karnataka.
          </p>
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200">
            Scientific Note: Subsurface strata shown here are conceptual geological representations
            unless site-specific borehole lithology is available.
          </div>
        </div>
      </section>

      {/* SCENE 3 — Rainfall and Groundwater Recharge */}
      <section className="relative min-h-screen flex items-center px-4 sm:px-8">
        <div className="max-w-md glass-panel rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-aqua font-semibold">
              <CloudRain className="w-4 h-4" />
              Rainfall &amp; Recharge
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-300">
              Educational Simulation
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold text-ice">
            Monsoon Infiltration Dynamics
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Adjust rainfall intensity and season to observe conceptual surface runoff, soil
            infiltration, and water-table response. Not a calibrated hydrological prediction model.
          </p>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Rainfall Intensity</span>
              <span className="text-aqua font-mono">{rainConfig.intensity} mm/hr</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={rainConfig.intensity}
              onChange={(e) =>
                setRainConfig((c) => ({ ...c, intensity: Number(e.target.value) }))
              }
              className="w-full accent-aqua"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['Pre-Monsoon', 'Monsoon', 'Post-Monsoon', 'Winter'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setRainConfig((c) => ({ ...c, season: s }))}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  rainConfig.season === s
                    ? 'bg-aqua text-midnight'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={rainConfig.showRain}
                onChange={(e) => setRainConfig((c) => ({ ...c, showRain: e.target.checked }))}
                className="accent-aqua"
              />
              Rain
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={rainConfig.showRunoff}
                onChange={(e) => setRainConfig((c) => ({ ...c, showRunoff: e.target.checked }))}
                className="accent-aqua"
              />
              Infiltration
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={rainConfig.showAquifer}
                onChange={(e) => setRainConfig((c) => ({ ...c, showAquifer: e.target.checked }))}
                className="accent-aqua"
              />
              Water Table
            </label>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={() => setRainConfig((c) => ({ ...c, playing: !c.playing }))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua/20 border border-aqua/40 text-aqua text-xs font-medium"
            >
              {rainConfig.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {rainConfig.playing ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => setRainConfig(DEFAULT_RAIN)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-slate-200 text-xs font-medium hover:bg-white/15"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* SCENE 4 — Karnataka Digital Twin */}
      <section className="relative min-h-screen flex items-center justify-end px-4 sm:px-8">
        <div className="max-w-lg glass-panel rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-aqua font-semibold mb-2">
            <Globe2 className="w-4 h-4" />
            Karnataka Digital Twin
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice mb-3">
            31 Districts, Verified GIS &amp; Monitoring Stations
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-5">
            Inspect district and taluk boundaries, groundwater depth layers, and monitoring
            station observations in an interactive 2D/3D geospatial workspace.
          </p>
          <Link
            to="/karnataka-map"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-aqua text-midnight font-semibold text-sm hover:bg-aqua/90"
          >
            <Globe2 className="w-4 h-4" />
            Open Interactive Karnataka Map
          </Link>
        </div>
      </section>

      {/* SCENE 5 — Artificial Intelligence */}
      <section className="relative min-h-screen flex items-center px-4 sm:px-8">
        <div className="max-w-xl glass-panel rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-aqua font-semibold mb-2">
            <Cpu className="w-4 h-4" />
            Machine Learning Pipeline
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ice mb-3">
            From Raw Observations to Transparent Decision Support
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-4">
            Datasets → Data Cleaning → GIS Spatial Join → Chronological ML Training → Uncertainty
            Estimation → Regional Decision Support.
          </p>
          <Link
            to="/prediction"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-royal/25 border border-royal/50 text-ice font-semibold text-sm hover:bg-royal/35"
          >
            View ML Models &amp; Metrics
          </Link>
        </div>
      </section>

      {/* SCENE 6 — Final Call to Action */}
      <section className="relative min-h-screen flex items-center justify-center px-4 sm:px-8 text-center">
        <div className="max-w-2xl glass-panel rounded-3xl p-8 sm:p-12 glow-aqua">
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-gradient-aqua leading-tight mb-5">
            Understand Your Land. Protect Your Water. Plan Your Future.
          </h2>
          <p className="text-sm sm:text-base text-slate-300 mb-8">
            Run a GPS-based regional groundwater assessment for any agricultural parcel in
            Karnataka, backed by real monitoring stations and transparent scientific limits.
          </p>
          <Link
            to="/analyse"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-aqua text-midnight font-bold text-base hover:bg-aqua/90 transition-all shadow-lg shadow-aqua/25"
          >
            <MapPin className="w-5 h-5" />
            Analyse Your Land Now
          </Link>
        </div>
      </section>
    </div>
  );
};
