import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2, MapPin } from 'lucide-react';
import { apiGet, apiDelete } from '../api/client';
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

export const SavedLocationsPage: React.FC = () => {
  const { user } = useApp();
  const [locations, setLocations] = useState<SavedLoc[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    apiGet<{ locations: SavedLoc[] }>('/api/user/locations')
      .then((d) => setLocations(d.locations))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, [user]);

  const handleDelete = async (id: number) => {
    await apiDelete(`/api/user/locations/${id}`);
    setLocations((l) => l.filter((x) => x.id !== id));
  };

  if (!user) {
    return (
      <div className="min-h-screen pt-24 px-4 max-w-2xl mx-auto text-center">
        <div className="glass-panel rounded-2xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-aqua">Saved Land Locations</h1>
          <p className="text-sm text-slate-300">Please sign in to view and manage your saved agricultural parcels.</p>
          <Link to="/auth" className="inline-block px-5 py-2.5 rounded-xl bg-aqua text-midnight font-semibold text-sm">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-5xl mx-auto space-y-6">
      <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
        <Bookmark className="w-7 h-7 text-aqua" /> Saved Locations
      </h1>
      {error && <div className="text-xs text-red-300">{error}</div>}
      {locations.length === 0 ? (
        <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
          No saved locations yet. Run an analysis in <Link to="/analyse" className="text-aqua underline">Analyse My Land</Link> and click Save.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {locations.map((loc) => (
            <div key={loc.id} className="glass-panel rounded-2xl p-5 flex justify-between items-start gap-4">
              <div className="space-y-1">
                <div className="font-semibold text-ice">{loc.land_name}</div>
                <div className="text-xs text-slate-300">
                  {loc.district_name || 'Unknown'} / {loc.taluk_name || 'Unknown'} ({loc.purpose})
                </div>
                <div className="text-xs font-mono text-aqua">
                  {loc.latitude}, {loc.longitude}
                </div>
                <Link
                  to={`/analyse?lat=${loc.latitude}&lon=${loc.longitude}`}
                  className="inline-flex items-center gap-1 text-xs text-emerald hover:underline pt-1"
                >
                  <MapPin className="w-3.5 h-3.5" /> Re-open Analysis
                </Link>
              </div>
              <button
                onClick={() => handleDelete(loc.id)}
                className="p-2 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25"
                title="Delete Saved Location"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

