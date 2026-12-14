import React, { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { BarChart3, Filter } from 'lucide-react';
import { apiGet } from '../api/client';

interface SummaryData {
  monitored_districts: number;
  monitored_taluks: number;
  monitoring_stations: number;
  groundwater_records: number;
  average_depth_m: number | null;
  latest_observation_date: string | null;
  unit: string;
}

interface TrendsData {
  yearly: Array<{ year: number; avg_depth_m: number; count: number }>;
  seasonal: Array<{ season: string; avg_depth_m: number; count: number }>;
  district_comparison: Array<{ district_name: string; avg_depth_m: number; count: number }>;
}

export const DashboardPage: React.FC = () => {
  const [districts, setDistricts] = useState<string[]>([]);
  const [taluks, setTaluks] = useState<string[]>([]);
  const [district, setDistrict] = useState('');
  const [taluk, setTaluk] = useState('');
  const [year, setYear] = useState('');
  const [season, setSeason] = useState('');

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [trends, setTrends] = useState<TrendsData | null>(null);

  useEffect(() => {
    apiGet<{ districts: Array<{ name: string }> }>('/api/geo/districts')
      .then((d) => setDistricts(d.districts.map((x) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (district) {
      apiGet<{ taluks: Array<{ name: string }> }>(`/api/geo/taluks?district=${encodeURIComponent(district)}`)
        .then((t) => setTaluks(t.taluks.map((x) => x.name)))
        .catch(() => setTaluks([]));
    } else {
      setTaluks([]);
    }
  }, [district]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (district) params.set('district', district);
    if (taluk) params.set('taluk', taluk);
    if (year) params.set('year', year);
    if (season) params.set('season', season);
    const qs = params.toString() ? `?${params.toString()}` : '';

    apiGet<SummaryData>(`/api/groundwater/summary${qs}`).then(setSummary).catch(() => {});
    apiGet<TrendsData>(`/api/groundwater/trends${qs}`).then(setTrends).catch(() => {});
  }, [district, taluk, year, season]);

  const yearlyOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: trends?.yearly.map((y) => y.year) || [], axisLabel: { color: '#94a3b8' } },
    yAxis: { type: 'value', name: 'Depth (m bgl)', inverse: true, axisLabel: { color: '#94a3b8' }, nameTextStyle: { color: '#94a3b8' } },
    series: [
      {
        name: 'Avg Depth (m bgl)',
        type: 'line',
        smooth: true,
        data: trends?.yearly.map((y) => y.avg_depth_m) || [],
        itemStyle: { color: '#00D9E8' },
        areaStyle: { color: 'rgba(0, 217, 232, 0.18)' },
      },
    ],
  };

  const seasonalOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: trends?.seasonal.map((s) => s.season) || [], axisLabel: { color: '#94a3b8' } },
    yAxis: { type: 'value', name: 'Depth (m bgl)', axisLabel: { color: '#94a3b8' }, nameTextStyle: { color: '#94a3b8' } },
    series: [
      {
        name: 'Seasonal Avg',
        type: 'bar',
        data: trends?.seasonal.map((s) => s.avg_depth_m) || [],
        itemStyle: { color: '#168BFF', borderRadius: [6, 6, 0, 0] },
      },
    ],
  };

  const districtOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: trends?.district_comparison.slice(0, 12).map((d) => d.district_name) || [],
      axisLabel: { color: '#94a3b8', rotate: 25 },
    },
    yAxis: { type: 'value', name: 'Avg Depth (m)', axisLabel: { color: '#94a3b8' }, nameTextStyle: { color: '#94a3b8' } },
    series: [
      {
        name: 'District Avg',
        type: 'bar',
        data: trends?.district_comparison.slice(0, 12).map((d) => d.avg_depth_m) || [],
        itemStyle: { color: '#10B981', borderRadius: [6, 6, 0, 0] },
      },
    ],
  };

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-aqua" /> Groundwater Analytics Dashboard
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Live backend-driven statistics from SQLite groundwater observations
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel rounded-2xl p-4 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">District</label>
          <select
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              setTaluk('');
            }}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
          >
            <option value="">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Taluk</label>
          <select
            value={taluk}
            onChange={(e) => setTaluk(e.target.value)}
            disabled={!district}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice disabled:opacity-50"
          >
            <option value="">All Taluks</option>
            {taluks.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Year</label>
          <input
            type="number"
            placeholder="e.g. 2022"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Season</label>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
          >
            <option value="">All Seasons</option>
            <option value="Pre-Monsoon">Pre-Monsoon</option>
            <option value="Monsoon">Monsoon</option>
            <option value="Post-Monsoon">Post-Monsoon</option>
            <option value="Winter">Winter</option>
          </select>
        </div>
        <button
          onClick={() => {
            setDistrict('');
            setTaluk('');
            setYear('');
            setSeason('');
          }}
          className="px-3 py-2 rounded-lg bg-white/10 text-xs text-ice hover:bg-white/15 flex items-center justify-center gap-1.5"
        >
          <Filter className="w-3.5 h-3.5 text-aqua" /> Clear Filters
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Monitored Districts', val: summary?.monitored_districts ?? 0 },
          { label: 'Monitored Taluks', val: summary?.monitored_taluks ?? 0 },
          { label: 'Stations', val: summary?.monitoring_stations ?? 0 },
          { label: 'Observations', val: summary?.groundwater_records ?? 0 },
          {
            label: 'Avg Depth (m bgl)',
            val: summary?.average_depth_m !== null && summary?.average_depth_m !== undefined ? `${summary.average_depth_m}` : 'N/A',
          },
          { label: 'Latest Date', val: summary?.latest_observation_date || 'N/A' },
        ].map((kpi) => (
          <div key={kpi.label} className="glass-panel rounded-xl p-4">
            <div className="text-[11px] text-slate-400">{kpi.label}</div>
            <div className="text-xl font-bold font-mono text-aqua mt-1">{kpi.val}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="font-display font-semibold text-sm text-ice mb-2">Year-Wise Groundwater Depth</h3>
          <ReactECharts option={yearlyOption} style={{ height: 280 }} />
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="font-display font-semibold text-sm text-ice mb-2">Seasonal Comparison</h3>
          <ReactECharts option={seasonalOption} style={{ height: 280 }} />
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <h3 className="font-display font-semibold text-sm text-ice mb-2">District-Wise Average Depth</h3>
        <ReactECharts option={districtOption} style={{ height: 300 }} />
      </div>
    </div>
  );
};

