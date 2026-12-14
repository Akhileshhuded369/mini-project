import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, Droplets } from 'lucide-react';
import { apiGet, apiPost } from '../api/client';

export const DecisionSupportPage: React.FC = () => {
  const [districts, setDistricts] = useState<string[]>([]);
  const [district, setDistrict] = useState('Vijayanagara');
  const [taluk, setTaluk] = useState('Hosapete');
  const [lat, setLat] = useState('15.2689');
  const [lon, setLon] = useState('76.3909');
  const [loading, setLoading] = useState(false);
  const [assessment, setAssessment] = useState<{
    district_name: string | null;
    taluk_name: string | null;
    data_coverage: { scope: string; observation_count: number };
    groundwater_summary: { average_depth_m: number | null; latest_depth_m: number | null };
    assessment: {
      category: string;
      factors: string[];
      recommendations: string[];
      scientific_limitation: string;
    };
  } | null>(null);

  useEffect(() => {
    apiGet<{ districts: Array<{ name: string }> }>('/api/geo/districts')
      .then((d) => setDistricts(d.districts.map((x) => x.name)))
      .catch(() => {});
  }, []);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiPost<typeof assessment>('/api/land/analyse', {
        land_name: `${taluk || district} Decision Check`,
        latitude: Number(lat),
        longitude: Number(lon),
        district_name: district,
        taluk_name: taluk,
      });
      setAssessment(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <ShieldCheck className="w-7 h-7 text-aqua" /> Borewell Decision Support System
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          Transparent regional indicators based on historical depth, seasonal shifts, station coverage &amp; conservation planning
        </p>
      </div>

      <form onSubmit={handleEvaluate} className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">District</label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
          >
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Taluk</label>
          <input
            value={taluk}
            onChange={(e) => setTaluk(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Latitude</label>
          <input
            type="number"
            step="any"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice font-mono"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Longitude</label>
          <input
            type="number"
            step="any"
            value={lon}
            onChange={(e) => setLon(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-aqua text-midnight font-semibold text-xs hover:bg-aqua/90"
        >
          {loading ? 'Evaluating...' : 'Evaluate Region'}
        </button>
      </form>

      {assessment && (
        <div className="space-y-4">
          <div className="glass-panel rounded-2xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-aqua">
                {assessment.assessment.category}
              </h2>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-white/10 text-ice">
                {assessment.data_coverage.observation_count} observations ({assessment.data_coverage.scope})
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Supporting Factors
                </h3>
                <ul className="text-xs text-slate-200 space-y-1.5 list-disc pl-4">
                  {assessment.assessment.factors.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald mb-2 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5" /> Conservation &amp; Survey Guidance
                </h3>
                <ul className="text-xs text-slate-200 space-y-1.5 list-disc pl-4">
                  {assessment.assessment.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{assessment.assessment.scientific_limitation}</span>
          </div>
        </div>
      )}
    </div>
  );
};

