import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Globe2, Layers, RotateCcw, Maximize2, MapPin, Search, AlertCircle } from 'lucide-react';
import { apiGet } from '../api/client';
import { Karnataka3DView, GeoFeature, StationPoint } from '../components/three/Karnataka3DView';

interface DistrictItem {
  id: number;
  name: string;
  district_code?: string | null;
  centroid_lat?: number | null;
  centroid_lon?: number | null;
  has_polygon: boolean;
  has_observations: boolean;
}

interface TalukItem {
  id: number;
  name: string;
  taluk_code?: string | null;
  district_id?: number | null;
  district_name: string;
  centroid_lat?: number | null;
  centroid_lon?: number | null;
}

interface VillageItem {
  id: number;
  name: string;
  village_code?: string | null;
  taluk_name: string;
  district_name: string;
  centroid_lat?: number | null;
  centroid_lon?: number | null;
}

type BasemapStyle = 'osm' | 'satellite' | 'terrain';

const BASEMAP_TILES: Record<BasemapStyle, { tiles: string[]; attribution: string }> = {
  osm: {
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
  },
  satellite: {
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: '© Esri, Maxar, Earthstar Geographics',
  },
  terrain: {
    tiles: ['https://tile.opentopomap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenTopoMap (CC-BY-SA)',
  },
};

export const KarnatakaMapPage: React.FC = () => {
  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [basemap, setBasemap] = useState<BasemapStyle>('osm');
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [taluks, setTaluks] = useState<TalukItem[]>([]);
  const [villages, setVillages] = useState<VillageItem[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string>('');
  const [selectedTaluk, setSelectedTaluk] = useState<string>('');
  const [selectedVillage, setSelectedVillage] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  const [loadingGeo, setLoadingGeo] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [talukFeatures, setTalukFeatures] = useState<GeoFeature[]>([]);
  const [villageFeatures, setVillageFeatures] = useState<GeoFeature[]>([]);
  const [stations, setStations] = useState<StationPoint[]>([]);
  const [clickedCoord, setClickedCoord] = useState<{
    lat: number;
    lon: number;
    district?: string | null;
    taluk?: string | null;
    village?: string | null;
  } | null>(null);
  const [summary, setSummary] = useState<{ average_depth_m: number | null; groundwater_records: number } | null>(null);

  useEffect(() => {
    setLoadingGeo(true);
    Promise.all([
      apiGet<{ districts: DistrictItem[] }>('/api/geo/districts').then((d) => setDistricts(d.districts)),
      apiGet<{ features: GeoFeature[] }>('/api/geo/boundaries?level=district').then((b) => setFeatures(b.features)),
      apiGet<{ stations: StationPoint[] }>('/api/geo/stations').then((s) => setStations(s.stations)),
    ])
      .catch((e) => setGeoError(e instanceof Error ? e.message : 'Failed to load GIS data'))
      .finally(() => setLoadingGeo(false));
  }, []);

  // Fetch taluks & zoom when district changes
  useEffect(() => {
    if (!selectedDistrict) {
      setTaluks([]);
      setTalukFeatures([]);
      setVillages([]);
      setVillageFeatures([]);
      setSummary(null);
      return;
    }

    const dObj = districts.find((d) => d.name === selectedDistrict);
    if (dObj?.centroid_lat && dObj?.centroid_lon && mapRef.current) {
      mapRef.current.flyTo({ center: [dObj.centroid_lon, dObj.centroid_lat], zoom: 8.6 });
    }

    const qs = dObj?.id ? `district_id=${dObj.id}` : `district=${encodeURIComponent(selectedDistrict)}`;
    apiGet<{ taluks: TalukItem[] }>(`/api/geo/taluks?${qs}`)
      .then((t) => setTaluks(t.taluks))
      .catch(() => setTaluks([]));

    apiGet<{ features: GeoFeature[] }>(`/api/geo/boundaries?level=taluk&district=${encodeURIComponent(selectedDistrict)}`)
      .then((b) => setTalukFeatures(b.features))
      .catch(() => setTalukFeatures([]));

    apiGet<{ average_depth_m: number | null; groundwater_records: number }>(
      `/api/groundwater/summary?district=${encodeURIComponent(selectedDistrict)}${selectedTaluk ? `&taluk=${encodeURIComponent(selectedTaluk)}` : ''}`
    )
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [selectedDistrict, selectedTaluk, districts]);

  // Fetch villages on-demand & zoom when taluk changes
  useEffect(() => {
    if (!selectedTaluk) {
      setVillages([]);
      setVillageFeatures([]);
      return;
    }
    const tObj = taluks.find((t) => t.name === selectedTaluk);
    if (tObj?.centroid_lat && tObj?.centroid_lon && mapRef.current) {
      mapRef.current.flyTo({ center: [tObj.centroid_lon, tObj.centroid_lat], zoom: 10.2 });
    }
    apiGet<{ villages: VillageItem[] }>(
      `/api/geo/villages?taluk=${encodeURIComponent(selectedTaluk)}&district=${encodeURIComponent(selectedDistrict)}`
    )
      .then((v) => setVillages(v.villages))
      .catch(() => setVillages([]));

    apiGet<{ features: GeoFeature[] }>(
      `/api/geo/boundaries?level=village&taluk=${encodeURIComponent(selectedTaluk)}&district=${encodeURIComponent(selectedDistrict)}`
    )
      .then((b) => setVillageFeatures(b.features))
      .catch(() => setVillageFeatures([]));
  }, [selectedTaluk, selectedDistrict, taluks]);

  // Zoom to village if selected
  useEffect(() => {
    if (!selectedVillage) return;
    const vObj = villages.find((v) => v.name === selectedVillage);
    if (vObj?.centroid_lat && vObj?.centroid_lon && mapRef.current) {
      mapRef.current.flyTo({ center: [vObj.centroid_lon, vObj.centroid_lat], zoom: 12.2 });
    }
  }, [selectedVillage, villages]);

  // Initialize 2D MapLibre GL
  useEffect(() => {
    if (mode !== '2d' || !mapContainerRef.current) return;
    const tileCfg = BASEMAP_TILES[basemap];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: 'raster',
            tiles: tileCfg.tiles,
            tileSize: 256,
            attribution: tileCfg.attribution,
          },
        },
        layers: [{ id: 'basemap-tiles', type: 'raster', source: 'basemap' }],
      },
      center: [76.2, 14.8],
      zoom: 6.1,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      const activePolys =
        villageFeatures.length > 0
          ? villageFeatures
          : talukFeatures.length > 0
          ? talukFeatures
          : features;

      if (activePolys.length > 0) {
        map.addSource('ka-boundaries', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: activePolys as never },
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
              '#244B35',
              ['<=', ['to-number', ['get', 'avg_depth_m']], 20],
              '#168BC4',
              '#806044',
            ],
            'fill-opacity': 0.36,
          },
        });
        map.addLayer({
          id: 'ka-line',
          type: 'line',
          source: 'ka-boundaries',
          paint: { 'line-color': '#F5F9FC', 'line-width': 1.2 },
        });
      }

      stations.forEach((st) => {
        if (st.latitude != null && st.longitude != null) {
          new maplibregl.Marker({ color: '#168BC4' })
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
        const loc = await apiGet<{
          in_karnataka: boolean;
          district_name: string | null;
          taluk_name: string | null;
          village_name: string | null;
        }>(`/api/geo/locate?lat=${lat}&lon=${lon}`);
        setClickedCoord({
          lat,
          lon,
          district: loc.district_name,
          taluk: loc.taluk_name,
          village: loc.village_name,
        });
        if (loc.district_name) setSelectedDistrict(loc.district_name);
        if (loc.taluk_name) setSelectedTaluk(loc.taluk_name);
        if (loc.village_name) setSelectedVillage(loc.village_name);
      } catch (err) {
        setGeoError(err instanceof Error ? err.message : 'Selected location is outside Karnataka');
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mode, basemap, features, talukFeatures, villageFeatures, stations]);

  const handleResetMap = () => {
    setSelectedDistrict('');
    setSelectedTaluk('');
    setSelectedVillage('');
    setGeoError(null);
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
          <h1 className="font-display text-3xl font-bold text-ice">
            Karnataka Interactive GIS &amp; 3D Map
          </h1>
          <p className="text-xs text-ice/70 mt-1">
            District → Taluk → Village hierarchy • On-demand village loading • OSM / Terrain / Satellite views
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === '2d' && (
            <select
              value={basemap}
              onChange={(e) => setBasemap(e.target.value as BasemapStyle)}
              className="px-2.5 py-1.5 rounded-lg bg-ocean border border-ice/20 text-xs text-ice"
            >
              <option value="osm">Street Map (OSM)</option>
              <option value="terrain">Terrain (Topo)</option>
              <option value="satellite">Satellite (Esri)</option>
            </select>
          )}
          <button
            onClick={() => setMode('2d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              mode === '2d' ? 'bg-aqua text-ice' : 'bg-ice/10 text-ice/75'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> 2D Map
          </button>
          <button
            onClick={() => setMode('3d')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              mode === '3d' ? 'bg-aqua text-ice' : 'bg-ice/10 text-ice/75'
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> 3D Thematic
          </button>
          <button onClick={handleResetMap} className="p-2 rounded-lg bg-ice/10 text-ice hover:bg-ice/15" title="Reset Map">
            <RotateCcw className="w-4 h-4" />
          </button>
          <button onClick={handleFullscreen} className="p-2 rounded-lg bg-ice/10 text-ice hover:bg-ice/15" title="Fullscreen">
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {geoError && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/15 border border-red-400/30 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {geoError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-ice/50 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search district..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice focus:outline-none focus:border-aqua"
            />
          </div>

          <div>
            <label className="block text-xs text-ice/80 mb-1">
              District {loadingGeo ? '(Loading...)' : `(${districts.length})`}
            </label>
            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedTaluk('');
                setSelectedVillage('');
              }}
              className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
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
            <label className="block text-xs text-ice/80 mb-1">
              Taluk {selectedDistrict ? `(${taluks.length})` : ''}
            </label>
            <select
              value={selectedTaluk}
              onChange={(e) => {
                setSelectedTaluk(e.target.value);
                setSelectedVillage('');
              }}
              disabled={!selectedDistrict}
              className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice disabled:opacity-50"
            >
              <option value="">
                {!selectedDistrict
                  ? 'Select a district first'
                  : taluks.length === 0
                  ? 'No taluks imported for district'
                  : 'All Taluks'}
              </option>
              {taluks.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-ice/80 mb-1">
              Village {selectedTaluk ? `(${villages.length})` : ''}
            </label>
            <select
              value={selectedVillage}
              onChange={(e) => setSelectedVillage(e.target.value)}
              disabled={!selectedTaluk || villages.length === 0}
              className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice disabled:opacity-50"
            >
              <option value="">
                {!selectedTaluk
                  ? 'Select a taluk first'
                  : villages.length === 0
                  ? 'No villages imported'
                  : 'Select Village'}
              </option>
              {villages.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          {summary && (
            <div className="p-3 rounded-xl bg-aqua/10 border border-aqua/25 space-y-1 text-xs">
              <div className="font-semibold text-aqua">
                {selectedVillage || selectedTaluk || selectedDistrict}
              </div>
              <div className="text-ice/85">
                Observations: <span className="font-mono">{summary.groundwater_records}</span>
              </div>
              <div className="text-ice/85">
                Avg Depth:{' '}
                <span className="font-mono">
                  {summary.average_depth_m !== null ? `${summary.average_depth_m} m bgl` : 'Insufficient data'}
                </span>
              </div>
            </div>
          )}

          {clickedCoord && (
            <div className="p-3 rounded-xl bg-ice/5 border border-ice/15 text-xs space-y-1.5">
              <div className="font-semibold text-ice flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-aqua" /> Selected GPS
              </div>
              <div className="font-mono text-ice/80">
                {clickedCoord.lat}, {clickedCoord.lon}
              </div>
              <button
                onClick={() => navigate(`/analyse?lat=${clickedCoord.lat}&lon=${clickedCoord.lon}`)}
                className="w-full py-1.5 rounded-lg bg-aqua text-ice font-semibold text-xs hover:bg-aqua/90"
              >
                Analyse This Location
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {mode === '2d' ? (
            <div ref={mapContainerRef} className="w-full h-[580px] rounded-2xl overflow-hidden border border-ice/15" />
          ) : (
            <Karnataka3DView
              features={talukFeatures.length > 0 ? talukFeatures : features}
              stations={stations}
              selectedName={selectedTaluk || selectedDistrict || null}
              onSelectRegion={(name) => setSelectedDistrict(name)}
            />
          )}
        </div>
      </div>
    </div>
  );
};
