import React, { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Clock } from 'lucide-react';
import { apiGet } from '../api/client';

interface TrendsResp {
  yearly: Array<{ year: number; avg_depth_m: number; count: number }>;
  seasonal: Array<{ season: string; avg_depth_m: number; count: number }>;
  district_comparison: Array<{ district_name: string; avg_depth_m: number; count: number }>;
}

export const HistoricalTrendsPage: React.FC = () => {
  const [trends, setTrends] = useState<TrendsResp | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  useEffect(() => {
    apiGet<TrendsResp>('/api/groundwater/trends')
      .then((d) => {
        setTrends(d);
        if (d.yearly.length > 0) setSelectedYear(d.yearly[d.yearly.length - 1].year);
      })
      .catch(() => {});
  }, []);

  const years = trends?.yearly.map((y) => y.year) || [];
  const activePoint = trends?.yearly.find((y) => y.year === selectedYear);

  const option = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: years, axisLabel: { color: '#94a3b8' } },
    yAxis: { type: 'value', name: 'Depth (m bgl)', inverse: true, axisLabel: { color: '#94a3b8' }, nameTextStyle: { color: '#94a3b8' } },
    series: [
      {
        name: 'Average Depth (m bgl)',
        type: 'line',
        smooth: true,
        data: trends?.yearly.map((y) => y.avg_depth_m) || [],
        itemStyle: { color: '#00D9E8' },
        areaStyle: { color: 'rgba(0, 217, 232, 0.16)' },
      },
    ],
  };

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <Clock className="w-7 h-7 text-aqua" /> Historical Groundwater Explorer
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          Move the time slider to inspect year-wise groundwater depth, seasonal shifts &amp; recovery/decline
        </p>
      </div>

      {years.length > 0 ? (
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-slate-400">Selected Observation Year:</span>
              <span className="ml-2 font-mono text-xl font-bold text-aqua">{selectedYear}</span>
            </div>
            {activePoint && (
              <div className="text-xs text-slate-200">
                Avg Depth: <strong className="text-aqua font-mono">{activePoint.avg_depth_m} m bgl</strong> ({activePoint.count} records)
              </div>
            )}
          </div>
          <input
            type="range"
            min={0}
            max={years.length - 1}
            value={Math.max(0, years.indexOf(selectedYear ?? years[0]))}
            onChange={(e) => setSelectedYear(years[Number(e.target.value)])}
            className="w-full accent-aqua"
          />
          <ReactECharts option={option} style={{ height: 320 }} />
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
          No historical groundwater observations imported yet.
        </div>
      )}
    </div>
  );
};

