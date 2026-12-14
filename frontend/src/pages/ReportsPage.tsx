import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, FileSpreadsheet } from 'lucide-react';
import { apiGet, apiDownloadBlob } from '../api/client';
import { useApp } from '../context/AppContext';

interface SavedLoc {
  id: number;
  land_name: string;
  district_name: string | null;
  taluk_name: string | null;
  latitude: number;
  longitude: number;
  purpose: string;
  created_at: string;
}

export const ReportsPage: React.FC = () => {
  const { user } = useApp();
  const [locations, setLocations] = useState<SavedLoc[]>([]);

  useEffect(() => {
    if (!user) return;
    apiGet<{ locations: SavedLoc[] }>('/api/user/locations')
      .then((d) => setLocations(d.locations))
      .catch(() => {});
  }, [user]);

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <FileText className="w-7 h-7 text-aqua" /> My Groundwater Reports
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          Download PDF assessment reports or CSV summaries for your saved land analyses
        </p>
      </div>

      {!user ? (
        <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-300">
            Sign in to access saved analysis reports, or generate an instant PDF directly from{' '}
            <Link to="/analyse" className="text-aqua underline">Analyse My Land</Link>.
          </p>
          <Link to="/auth" className="inline-block px-5 py-2 rounded-xl bg-aqua text-midnight font-semibold text-xs">
            Sign In
          </Link>
        </div>
      ) : locations.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
          No saved reports yet. Analyse a land parcel and save it to download reports here anytime.
        </div>
      ) : (
        <div className="space-y-3">
          {locations.map((loc) => (
            <div key={loc.id} className="glass-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-sm text-ice">{loc.land_name}</div>
                <div className="text-xs text-slate-400">
                  {loc.district_name || 'N/A'} / {loc.taluk_name || 'N/A'} • {loc.latitude}, {loc.longitude}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    apiDownloadBlob('/api/land/report/pdf', loc, `AquaPredict_${loc.id}.pdf`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua/20 border border-aqua/40 text-xs text-aqua"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  onClick={() =>
                    apiDownloadBlob('/api/land/report/csv', loc, `AquaPredict_${loc.id}.csv`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-ice"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald" /> CSV
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

