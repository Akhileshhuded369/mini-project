import React, { useEffect, useState } from 'react';
import { Droplets, AlertTriangle } from 'lucide-react';
import { apiGet } from '../api/client';

interface QualityResponse {
  total_records: number;
  parameters: Record<string, { avg: number | null; min: number | null; max: number | null; count: number }>;
  standards: Record<string, { limit: string; unit: string; source: string }>;
  missing_parameters: string[];
  drinking_water_warning: string;
}

export const QualityPage: React.FC = () => {
  const [district, setDistrict] = useState('');
  const [districts, setDistricts] = useState<string[]>([]);
  const [data, setData] = useState<QualityResponse | null>(null);

  useEffect(() => {
    apiGet<{ districts: Array<{ name: string }> }>('/api/geo/districts')
      .then((d) => setDistricts(d.districts.map((x) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const qs = district ? `?district=${encodeURIComponent(district)}` : '';
    apiGet<QualityResponse>(`/api/groundwater/quality${qs}`).then(setData).catch(() => {});
  }, [district]);

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
            <Droplets className="w-7 h-7 text-aqua" /> Groundwater Quality Analysis
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Chemical parameter evaluation referenced against BIS IS 10500:2012 &amp; CGWB/FAO guidelines
          </p>
        </div>

        <select
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
        >
          <option value="">All Districts</option>
          {districts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {data && (
        <>
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{data.drinking_water_warning}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(data.parameters).map(([param, stat]) => {
              const std = data.standards[param];
              return (
                <div key={param} className="glass-panel rounded-2xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="uppercase font-display font-bold text-sm text-aqua">{param}</span>
                    <span className="text-[10px] text-slate-400">{stat.count} samples</span>
                  </div>
                  <div className="text-2xl font-mono font-bold text-ice">
                    {stat.avg !== null ? stat.avg : 'Missing'}
                  </div>
                  {stat.avg !== null && (
                    <div className="text-[11px] text-slate-300">
                      Range: {stat.min} – {stat.max} {std?.unit || ''}
                    </div>
                  )}
                  {std && (
                    <div className="text-[10px] text-slate-400 border-t border-white/10 pt-2">
                      Limit: {std.limit} {std.unit} ({std.source})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

