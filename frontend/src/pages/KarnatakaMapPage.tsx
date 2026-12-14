import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Globe2, Layers, RotateCcw, Maximize2, MapPin, Search } from 'lucide-react';
import { apiGet } from '../api/client';
import { Karnataka3DView, GeoFeature, StationPoint } from '../components/three/Karnataka3DView';

interface DistrictItem {
  id: number;
  name: string;
  centroid_lat?: number;
  centroid_lon?: number;
  has_polygon: boolean;
  has_observations: boolean;
}

interface TalukItem {
  id: number;
  name: string;
  district_name: string;
  centroid_lat?: number;
  centroid_lon?: number;
}

export const KarnatakaMapPage: React.FC = () => {
  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [taluks, setTaluks] = useState<TalukItem[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string>('');
  const [selectedTaluk, setSelectedTaluk] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [stations, setStations] = useState<StationPoint[]>([]);
  const [clickedCoord, setClickedCoord] = useState<{ lat: number; lon: number; district?: string | null; taluk?: string | null } | null>(null);
  const [summary, setSummary] = useState<{ average_depth_m: number | null; groundwater_records: number } | null>(null);

  useEffect(() => {
    apiGet<{ districts: DistrictItem[] }>('/api/geo/districts').then((d) => setDistricts(d.districts)).catch(() => {});
    apiGet<{ features: GeoFeature[] }>('/api/geo/boundaries?level=district').then((b) => setFeatures(b.features)).catch(() => {});
    apiGet<{ stations: StationPoint[] }>('/api/geo/stations').then((s) => setStations(s.stations)).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedDistrict) {
      apiGet<{ taluks: TalukItem[] }>(`/api/geo/taluks?district=${encodeURIComponent(selectedDistrict)}`)
        .then((t) => setTaluks(t.taluks))
        .catch(() => setTaluks([]));
      apiGet<{ average_depth_m: number | null; groundwater_records: number }>(
        `/api/groundwater/summary?district=${encodeURIComponent(selectedDistrict)}${selectedTaluk ? `&taluk=${encodeURIComponent(selectedTaluk)}` : ''}`
      )
        .then(setSummary)
        .catch(() => setSummary(null));
    } else {
      setTaluks([]);
      setSummary(null);
    }
  }, [selectedDistrict, selectedTaluk]);

  // Initialize 2D MapLibre GL
  useEffect(() => {
    if (mode !== '2d' || !mapContainerRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm-tiles', type: 'raster', source: 'osm' }],
      },
      center: [76.2, 14.8],
      zoom: 6.1,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      if (features.length > 0) {
        map.addSource('ka-boundaries', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: features as never },
        });
        map.addLayer({
          id: 'ka-fill',
          type: 'fill',
          source: 'ka-boundaries',
          paint: {
            'fill-color': [
              'case',
              ['!', ['has', 'avg_depth_m']],
              '#64748b',
              ['<=', ['to-number', ['get', 'avg_depth_m']], 10],
              '#10B981',
              ['<=', ['to-number', ['get', 'avg_depth_m']], 20],
              '#168BFF',
              '#f59e0b',
            ],
            'fill-opacity': 0.42,
          },
        });
        map.addLayer({
          id: 'ka-line',
          type: 'line',
          source: 'ka-boundaries',
          paint: { 'line-color': '#00D9E8', 'line-width': 1.4 },
        });
      }

      stations.forEach((st) => {
        if (st.latitude != null && st.longitude != null) {
          new maplibregl.Marker({ color: '#00D9E8' })
            .setLngLat([st.longitude, st.latitude])
            .setPopup(
              new maplibregl.Popup().setHTML(
                `<strong>${st.station_name}</strong><br/>${st.district_name || ''} / ${st.taluk_name || ''}`
              )
            )
            .addTo(map);
        }
      });
    });

    map.on('click', async (e) => {
      const lat = Number(e.lngLat.lat.toFixed(5));
      const lon = Number(e.lngLat.lng.toFixed(5));
      try {
        const loc = await apiGet<{ district_name: string | null; taluk_name: string | null }>(
          `/api/geo/locate?lat=${lat}&lon=${lon}`
        );
        setClickedCoord({ lat, lon, district: loc.district_name, taluk: loc.taluk_name });
        if (loc.district_name) setSelectedDistrict(loc.district_name);
        if (loc.taluk_name) setSelectedTaluk(loc.taluk_name);
      } catch {
        setClickedCoord({ lat, lon });
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mode, features, stations]);

  const handleResetMap = () => {
    setSelectedDistrict('');
    setSelectedTaluk('');
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [76.2, 14.8], zoom: 6.1, pitch: 0, bearing: 0 });
    }
  };

  const handleFullscreen = () => {
    if (wrapperRef.current && document.fullscreenElement !== wrapperRef.current) {
      wrapperRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const filteredDistricts = districts.filter((d) =>
    d.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div ref={wrapperRef} className="min-h-screen pt-20 pb-12 px-4 sm:px-8 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-gradient-aqua">
            Karnataka Interactive GIS &amp; 3D Map
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            31-District Reference • Click map to select GPS coordinates • Point-in-polygon detection
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('2d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              mode === '2d' ? 'bg-aqua text-midnight' : 'bg-white/10 text-slate-300'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> 2D Map
          </button>
          <button
            onClick={() => setMode('3d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              mode === '3d' ? 'bg-aqua text-midnight' : 'bg-white/10 text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 3D Thematic
          </button>
          <button
            onClick={handleResetMap}
            className="p-2 rounded-lg bg-white/10 text-slate-200 hover:bg-white/15"
            title="Reset Map"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={handleFullscreen}
            className="p-2 rounded-lg bg-white/10 text-slate-200 hover:bg-white/15"
            title="Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Controls Sidebar */}
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search district..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-midnight/70 border border-white/15 text-xs text-ice focus:outline-none focus:border-aqua"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">District (31 Karnataka)</label>
            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedTaluk('');
              }}
              className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
            >
              <option value="">All Karnataka</option>
              {filteredDistricts.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Taluk</label>
            <select
              value={selectedTaluk}
              onChange={(e) => setSelectedTaluk(e.target.value)}
              disabled={!selectedDistrict}
              className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice disabled:opacity-50"
            >
              <option value="">All Taluks</option>
              {taluks.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {summary && (
            <div className="p-3 rounded-xl bg-aqua/10 border border-aqua/25 space-y-1 text-xs">
              <div className="font-semibold text-aqua">
                {selectedTaluk || selectedDistrict}
              </div>
              <div className="text-slate-200">
                Observations: <span className="font-mono">{summary.groundwater_records}</span>
              </div>
              <div className="text-slate-200">
                Avg Depth:{' '}
                <span className="font-mono">
                  {summary.average_depth_m !== null ? `${summary.average_depth_m} m bgl` : 'Insufficient data'}
                </span>
              </div>
            </div>
          )}

          {clickedCoord && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/15 text-xs space-y-1.5">
              <div className="font-semibold text-emerald flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Selected GPS
              </div>
              <div className="font-mono text-slate-200">
                {clickedCoord.lat}, {clickedCoord.lon}
              </div>
              <button
                onClick={() =>
                  navigate(`/analyse?lat=${clickedCoord.lat}&lon=${clickedCoord.lon}`)
                }
                className="w-full py-1.5 rounded-lg bg-aqua text-midnight font-semibold text-xs hover:bg-aqua/90"
              >
                Analyse This Location
              </button>
            </div>
          )}

          {/* Legend */}
          <div className="pt-2 border-t border-white/10 space-y-1.5 text-[11px] text-slate-300">
            <div className="font-semibold text-ice">Depth Legend (m bgl)</div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-emerald" /> Shallow (≤ 10 m)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-royal" /> Moderate (10–20 m)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-amber-500" /> Deep (&gt; 20 m)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-slate-500" /> Insufficient Data
            </div>
          </div>
        </div>

        {/* Map Canvas */}
        <div className="lg:col-span-3">
          {mode === '2d' ? (
            <div
              ref={mapContainerRef}
              className="w-full h-[560px] rounded-2xl overflow-hidden border border-aqua/20"
            />
          ) : (
            <Karnataka3DView
              features={features}
              stations={stations}
              selectedName={selectedDistrict || null}
              onSelectRegion={(name) => setSelectedDistrict(name)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

