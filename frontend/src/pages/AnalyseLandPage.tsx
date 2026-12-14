import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ReactECharts from 'echarts-for-react';
import {
  MapPin,
  Navigation,
  Download,
  Printer,
  FileSpreadsheet,
  Bookmark,
  AlertTriangle,
  CheckCircle2,
  Upload,
  Search,
} from 'lucide-react';
import { apiGet, apiPost, apiDownloadBlob } from '../api/client';
import { useApp } from '../context/AppContext';
import { LandSubsurface3D } from '../components/three/LandSubsurface3D';

interface AnalysisResult {
  land_name: string;
  gps: { latitude: number; longitude: number; accuracy_m?: number | null };
  accuracy_overlap_warning?: string | null;
  district_name: string | null;
  taluk_name: string | null;
  village: string | null;
  nearest_stations: Array<{
    station_code: string;
    station_name: string;
    district_name: string;
    taluk_name: string;
    distance_km: number;
  }>;
  data_coverage: {
    scope: string;
    observation_count: number;
    earliest_year: number | null;
    latest_year: number | null;
    sources?: string[];
  };
  groundwater_summary: {
    latest_depth_m: number | null;
    latest_date: string | null;
    average_depth_m: number | null;
    min_depth_m: number | null;
    max_depth_m: number | null;
    seasonal_averages_m: Record<string, number>;
    historical_trend: Array<{ year: number; avg_depth_m: number; count: number }>;
  };
  prediction: {
    available: boolean;
    predicted_depth_m?: number;
    uncertainty_m?: number;
    confidence_interval_m?: [number, number];
    model_name?: string;
    message?: string;
  };
  water_quality: {
    record_count: number;
    ph: number | null;
    ec: number | null;
    tds: number | null;
    nitrate: number | null;
    fluoride: number | null;
    note: string;
  };
  assessment: {
    category: string;
    factors: string[];
    recommendations: string[];
    scientific_limitation: string;
  };
}

export const AnalyseLandPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user } = useApp();
  const miniMapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);

  const [landName, setLandName] = useState('Agricultural Parcel 1');
  const [districtName, setDistrictName] = useState('Vijayanagara');
  const [talukName, setTalukName] = useState('Hosapete');
  const [village, setVillage] = useState('');
  const [latitude, setLatitude] = useState(searchParams.get('lat') || '15.2689');
  const [longitude, setLongitude] = useState(searchParams.get('lon') || '76.3909');
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [landArea, setLandArea] = useState('2.5');
  const [purpose, setPurpose] = useState('Agricultural');
  const [existingBorewell, setExistingBorewell] = useState('None');
  const [boundaryGeojson, setBoundaryGeojson] = useState<string | null>(null);

  const [districts, setDistricts] = useState<Array<{ id: number; name: string }>>([]);
  const [taluks, setTaluks] = useState<Array<{ id: number; name: string }>>([]);
  const [villages, setVillages] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ districts: Array<{ id: number; name: string }> }>('/api/geo/districts')
      .then((d) => setDistricts(d.districts))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!districtName) {
      setTaluks([]);
      return;
    }
    const dObj = districts.find((d) => d.name === districtName);
    const qs = dObj?.id ? `district_id=${dObj.id}` : `district=${encodeURIComponent(districtName)}`;
    apiGet<{ taluks: Array<{ id: number; name: string }> }>(`/api/geo/taluks?${qs}`)
      .then((t) => setTaluks(t.taluks))
      .catch(() => setTaluks([]));
  }, [districtName, districts]);

  useEffect(() => {
    if (!talukName) {
      setVillages([]);
      return;
    }
    apiGet<{ villages: Array<{ id: number; name: string }> }>(
      `/api/geo/villages?taluk=${encodeURIComponent(talukName)}&district=${encodeURIComponent(districtName)}`
    )
      .then((v) => setVillages(v.villages))
      .catch(() => setVillages([]));
  }, [talukName, districtName]);

  const resolveCoords = async (lat: number, lon: number, acc: number | null) => {
    setLatitude(lat.toFixed(5));
    setLongitude(lon.toFixed(5));
    setAccuracyM(acc);
    try {
      const qs = acc !== null ? `&accuracy_m=${acc}` : '';
      const loc = await apiGet<{
        in_karnataka: boolean;
        district_name: string | null;
        taluk_name: string | null;
        village_name: string | null;
      }>(`/api/geo/locate?lat=${lat}&lon=${lon}${qs}`);
      if (loc.district_name) setDistrictName(loc.district_name);
      if (loc.taluk_name) setTalukName(loc.taluk_name);
      if (loc.village_name) setVillage(loc.village_name);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Coordinates outside Karnataka');
    }
  };

  // Interactive MapLibre Picker with Draggable Marker
  useEffect(() => {
    if (!miniMapRef.current) return;
    const initLat = Number(latitude) || 15.2689;
    const initLon = Number(longitude) || 76.3909;

    const map = new maplibregl.Map({
      container: miniMapRef.current,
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
      center: [initLon, initLat],
      zoom: 10,
    });

    const marker = new maplibregl.Marker({ color: '#168BC4', draggable: true })
      .setLngLat([initLon, initLat])
      .addTo(map);

    marker.on('dragend', () => {
      const lngLat = marker.getLngLat();
      resolveCoords(lngLat.lat, lngLat.lng, null);
    });

    map.on('click', (e) => {
      marker.setLngLat(e.lngLat);
      resolveCoords(e.lngLat.lat, e.lngLat.lng, null);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  const moveMarkerAndZoom = (lat: number, lon: number, zoom = 12) => {
    if (markerRef.current) markerRef.current.setLngLat([lon, lat]);
    if (mapInstanceRef.current) mapInstanceRef.current.flyTo({ center: [lon, lat], zoom });
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy);
        moveMarkerAndZoom(lat, lon, 13);
        resolveCoords(lat, lon, acc);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setError('Location permission denied. Please allow GPS access or click on the map.');
        } else if (err.code === err.TIMEOUT) {
          setError('GPS request timed out. Please try again or enter coordinates manually.');
        } else {
          setError(`GPS error: ${err.message}`);
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handlePlaceSearch = async () => {
    if (!placeQuery.trim()) return;
    setError(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        `${placeQuery}, Karnataka, India`
      )}&limit=1`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (!Array.isArray(data) || data.length === 0) {
        setError('Place not found in Karnataka. Try selecting district/taluk or clicking the map.');
        return;
      }
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      moveMarkerAndZoom(lat, lon, 12);
      resolveCoords(lat, lon, null);
    } catch {
      setError('Address search unavailable offline. Click on the map or enter coordinates manually.');
    }
  };

  const handleBoundaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setBoundaryGeojson(text);
    try {
      const parsed = JSON.parse(text);
      const coords =
        parsed?.features?.[0]?.geometry?.coordinates?.[0]?.[0] ||
        parsed?.geometry?.coordinates?.[0]?.[0];
      if (Array.isArray(coords) && coords.length >= 2) {
        moveMarkerAndZoom(Number(coords[1]), Number(coords[0]), 13);
        resolveCoords(Number(coords[1]), Number(coords[0]), null);
      }
    } catch {
      // KML stored as text
    }
  };

  const payload = {
    land_name: landName,
    latitude: Number(latitude),
    longitude: Number(longitude),
    accuracy_m: accuracyM,
    district_name: districtName || null,
    taluk_name: talukName || null,
    village: village || null,
    land_area_acres: landArea ? Number(landArea) : null,
    purpose,
    existing_borewell: existingBorewell,
    boundary_geojson: boundaryGeojson,
  };

  const handleAnalyse = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await apiPost<AnalysisResult>('/api/land/analyse', payload);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveLocation = async () => {
    if (!user) {
      setError('Please sign in first to save locations.');
      return;
    }
    try {
      await apiPost('/api/user/locations', { ...payload, analysis_json: JSON.stringify(result) });
      setSavedMsg('Location and analysis saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const chartOption = result
    ? {
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis' },
        xAxis: {
          type: 'category',
          data: result.groundwater_summary.historical_trend.map((t) => t.year),
          axisLabel: { color: '#cbd5e1' },
        },
        yAxis: {
          type: 'value',
          name: 'Depth (m bgl)',
          inverse: true,
          axisLabel: { color: '#cbd5e1' },
          nameTextStyle: { color: '#cbd5e1' },
        },
        series: [
          {
            name: 'Measured Avg Depth (m bgl)',
            type: 'line',
            smooth: true,
            data: result.groundwater_summary.historical_trend.map((t) => t.avg_depth_m),
            itemStyle: { color: '#168BC4' },
            areaStyle: { color: 'rgba(22, 139, 196, 0.16)' },
          },
        ],
      }
    : null;

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-ice">
          Analyse My Land
        </h1>
        <p className="text-sm text-ice/70 mt-1">
          High-accuracy GPS, interactive draggable map pin, place search, or administrative selection
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleAnalyse} className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-base text-ice">Location &amp; Parcel</h2>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua text-ice text-xs font-medium hover:bg-aqua/90"
            >
              <Navigation className="w-3.5 h-3.5" /> Use My Current Location
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search place or address in Karnataka..."
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
            />
            <button
              type="button"
              onClick={handlePlaceSearch}
              className="px-3 py-2 rounded-lg bg-ice/10 text-ice text-xs hover:bg-ice/15"
              title="Search Address"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          <div ref={miniMapRef} className="w-full h-44 rounded-xl overflow-hidden border border-ice/15" />

          {accuracyM !== null && (
            <div className="text-[11px] font-mono text-ice/80">
              GPS Accuracy: ±{accuracyM} metres
            </div>
          )}

          <div>
            <label className="block text-xs text-ice/80 mb-1">Land Name</label>
            <input
              value={landName}
              onChange={(e) => setLandName(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ice/80 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-ice/80 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-ice/80 mb-1">District</label>
              <select
                value={districtName}
                onChange={(e) => {
                  setDistrictName(e.target.value);
                  setTalukName('');
                  setVillage('');
                }}
                className="w-full px-2 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
              >
                <option value="">Auto</option>
                {districts.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-ice/80 mb-1">Taluk</label>
              <select
                value={talukName}
                onChange={(e) => {
                  setTalukName(e.target.value);
                  setVillage('');
                }}
                className="w-full px-2 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
              >
                <option value="">Auto</option>
                {taluks.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
                {talukName && !taluks.some((t) => t.name === talukName) && (
                  <option value={talukName}>{talukName}</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-ice/80 mb-1">Village</label>
              <select
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="w-full px-2 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
              >
                <option value="">Optional</option>
                {villages.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ice/80 mb-1">Area (Acres)</label>
              <input
                type="number"
                step="any"
                value={landArea}
                onChange={(e) => setLandArea(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
              />
            </div>
            <div>
              <label className="block text-xs text-ice/80 mb-1">Purpose</label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-ocean border border-ice/15 text-xs text-ice"
              >
                <option value="Agricultural">Agricultural</option>
                <option value="Domestic">Domestic</option>
                <option value="Research">Research</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-ice/5 border border-dashed border-ice/20 text-xs text-ice/80 cursor-pointer">
            <Upload className="w-4 h-4 text-aqua" />
            <span>{boundaryGeojson ? 'Boundary uploaded' : 'Upload KML / GeoJSON boundary'}</span>
            <input type="file" accept=".geojson,.json,.kml" onChange={handleBoundaryUpload} className="hidden" />
          </label>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-aqua text-ice font-semibold text-sm hover:bg-aqua/90 flex items-center justify-center gap-2"
          >
            <MapPin className="w-4 h-4" />
            {loading ? 'Analysing Land...' : 'Analyse My Land'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          {!result ? (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
              <MapPin className="w-10 h-10 text-aqua mx-auto" />
              <h3 className="font-display text-xl font-semibold text-ice">
                Ready for Regional Groundwater Assessment
              </h3>
              <p className="text-sm text-ice/75 max-w-lg mx-auto">
                Click <strong>Use My Current Location</strong>, drag the map pin, or enter
                coordinates to resolve Karnataka administrative boundaries and compute regional
                groundwater metrics.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 glass-panel rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-aqua" />
                  <span className="font-semibold text-ice">
                    {result.district_name || 'Unknown'} / {result.taluk_name || 'Unknown'}
                    {result.village ? ` / ${result.village}` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleSaveLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ice/10 text-xs text-ice"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-aqua" /> Save
                  </button>
                  <button
                    onClick={() => apiDownloadBlob('/api/land/report/pdf', payload, 'AquaPredict_Report.pdf')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua text-xs text-ice"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF Report
                  </button>
                  <button
                    onClick={() => apiDownloadBlob('/api/land/report/csv', payload, 'AquaPredict_Analysis.csv')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ice/10 text-xs text-ice"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ice/10 text-xs text-ice"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                </div>
              </div>

              {result.accuracy_overlap_warning && (
                <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200">
                  {result.accuracy_overlap_warning}
                </div>
              )}
              {savedMsg && (
                <div className="p-3 rounded-lg bg-forest/40 border border-ice/20 text-xs text-ice">
                  {savedMsg}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-ice/60">Measured Latest</div>
                  <div className="text-xl font-bold font-mono text-aqua mt-1">
                    {result.groundwater_summary.latest_depth_m !== null
                      ? `${result.groundwater_summary.latest_depth_m} m`
                      : 'N/A'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-ice/60">Measured Mean</div>
                  <div className="text-xl font-bold font-mono text-ice mt-1">
                    {result.groundwater_summary.average_depth_m !== null
                      ? `${result.groundwater_summary.average_depth_m} m`
                      : 'N/A'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-ice/60">ML Estimate</div>
                  <div className="text-xl font-bold font-mono text-ice mt-1">
                    {result.prediction.available
                      ? `${result.prediction.predicted_depth_m} m (±${result.prediction.uncertainty_m}m)`
                      : 'Unavailable'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-ice/60">Observations</div>
                  <div className="text-xl font-bold font-mono text-ice mt-1">
                    {result.data_coverage.observation_count}
                  </div>
                </div>
              </div>

              <LandSubsurface3D
                waterDepthM={
                  result.prediction.available
                    ? result.prediction.predicted_depth_m ?? result.groundwater_summary.average_depth_m
                    : result.groundwater_summary.average_depth_m
                }
                isPredicted={result.prediction.available}
                landName={result.land_name}
              />

              {result.groundwater_summary.historical_trend.length > 0 && chartOption && (
                <div className="glass-panel rounded-2xl p-5">
                  <h3 className="font-display font-semibold text-sm text-ice mb-2">
                    Historical Regional Groundwater Depth (Measured)
                  </h3>
                  <ReactECharts option={chartOption} style={{ height: 240 }} />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-panel rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-aqua">
                    Stress Indicator: {result.assessment.category}
                  </h3>
                  <ul className="text-xs text-ice/80 space-y-1 list-disc pl-4">
                    {result.assessment.factors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  {result.data_coverage.sources && result.data_coverage.sources.length > 0 && (
                    <div className="text-[11px] text-ice/60 pt-1">
                      Provenance: {result.data_coverage.sources.join(', ')}
                    </div>
                  )}
                </div>

                <div className="glass-panel rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-ice">
                    Nearest Monitoring Stations
                  </h3>
                  {result.nearest_stations.length === 0 ? (
                    <p className="text-xs text-ice/60">No geocoded stations in database yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {result.nearest_stations.map((s) => (
                        <div key={s.station_code} className="flex justify-between text-xs border-b border-ice/10 pb-1.5">
                          <div>
                            <div className="text-ice font-medium">{s.station_name}</div>
                            <div className="text-ice/60 text-[11px]">
                              {s.district_name} / {s.taluk_name}
                            </div>
                          </div>
                          <span className="font-mono text-aqua">{s.distance_km} km</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-earth/20 border border-earth/40 flex items-start gap-3 text-xs text-ice/85">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-ice" />
                <span>{result.assessment.scientific_limitation}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
