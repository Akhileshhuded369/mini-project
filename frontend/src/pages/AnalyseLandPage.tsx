import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
} from 'lucide-react';
import { apiGet, apiPost, apiDownloadBlob } from '../api/client';
import { useApp } from '../context/AppContext';
import { LandSubsurface3D } from '../components/three/LandSubsurface3D';

interface AnalysisResult {
  land_name: string;
  gps: { latitude: number; longitude: number };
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
  data_coverage: { scope: string; observation_count: number; earliest_year: number | null; latest_year: number | null };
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

  const [landName, setLandName] = useState('Agricultural Parcel 1');
  const [districtName, setDistrictName] = useState('Vijayanagara');
  const [talukName, setTalukName] = useState('Hosapete');
  const [village, setVillage] = useState('');
  const [latitude, setLatitude] = useState(searchParams.get('lat') || '15.2689');
  const [longitude, setLongitude] = useState(searchParams.get('lon') || '76.3909');
  const [landArea, setLandArea] = useState('2.5');
  const [purpose, setPurpose] = useState('Agricultural');
  const [existingBorewell, setExistingBorewell] = useState('None');
  const [boundaryGeojson, setBoundaryGeojson] = useState<string | null>(null);

  const [districts, setDistricts] = useState<string[]>([]);
  const [taluks, setTaluks] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ districts: Array<{ name: string }> }>('/api/geo/districts')
      .then((d) => setDistricts(d.districts.map((x) => x.name)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (districtName) {
      apiGet<{ taluks: Array<{ name: string }> }>(`/api/geo/taluks?district=${encodeURIComponent(districtName)}`)
        .then((t) => setTaluks(t.taluks.map((x) => x.name)))
        .catch(() => setTaluks([]));
    }
  }, [districtName]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    const ok = window.confirm(
      'AquaPredict AI requests your device GPS location solely to analyse regional groundwater conditions. Allow location access?'
    );
    if (!ok) return;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        setError(null);
      },
      (err) => setError(`Location error: ${err.message}`)
    );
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
        setLongitude(String(coords[0]));
        setLatitude(String(coords[1]));
      }
    } catch {
      // KML or non-JSON boundary stored as text
    }
  };

  const payload = {
    land_name: landName,
    latitude: Number(latitude),
    longitude: Number(longitude),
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
      await apiPost('/api/user/locations', {
        ...payload,
        analysis_json: JSON.stringify(result),
      });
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
          axisLabel: { color: '#94a3b8' },
        },
        yAxis: {
          type: 'value',
          name: 'Depth (m bgl)',
          inverse: true,
          axisLabel: { color: '#94a3b8' },
          nameTextStyle: { color: '#94a3b8' },
        },
        series: [
          {
            name: 'Avg Depth (m bgl)',
            type: 'line',
            smooth: true,
            data: result.groundwater_summary.historical_trend.map((t) => t.avg_depth_m),
            itemStyle: { color: '#00D9E8' },
            areaStyle: { color: 'rgba(0, 217, 232, 0.15)' },
          },
        ],
      }
    : null;

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-gradient-aqua">
          Analyse My Land (GPS Groundwater Assessment)
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Enter GPS coordinates or select your Karnataka district &amp; taluk for a transparent regional
          groundwater assessment and interactive 3D subsurface model.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form onSubmit={handleAnalyse} className="glass-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-lg text-ice">Land Parameters</h2>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua/15 border border-aqua/30 text-aqua text-xs font-medium hover:bg-aqua/25"
            >
              <Navigation className="w-3.5 h-3.5" /> Use GPS
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Land Name</label>
            <input
              value={landName}
              onChange={(e) => setLandName(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">District</label>
              <select
                value={districtName}
                onChange={(e) => {
                  setDistrictName(e.target.value);
                  setTalukName('');
                }}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              >
                <option value="">Auto-detect via GPS</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Taluk</label>
              <select
                value={talukName}
                onChange={(e) => setTalukName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              >
                <option value="">Auto-detect / Select</option>
                {taluks.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                {talukName && !taluks.includes(talukName) && (
                  <option value={talukName}>{talukName}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Village / Locality</label>
              <input
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Land Area (Acres)</label>
              <input
                type="number"
                step="any"
                value={landArea}
                onChange={(e) => setLandArea(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Purpose</label>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              >
                <option value="Agricultural">Agricultural</option>
                <option value="Domestic">Domestic</option>
                <option value="Research">Research</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Existing Borewell</label>
              <input
                value={existingBorewell}
                onChange={(e) => setExistingBorewell(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">
              Upload Land Boundary (KML / GeoJSON)
            </label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-dashed border-white/20 text-xs text-slate-300 cursor-pointer hover:border-aqua/40">
              <Upload className="w-4 h-4 text-aqua" />
              <span>{boundaryGeojson ? 'Boundary loaded' : 'Choose .geojson or .kml file'}</span>
              <input type="file" accept=".geojson,.json,.kml" onChange={handleBoundaryUpload} className="hidden" />
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-aqua text-midnight font-bold text-sm hover:bg-aqua/90 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <MapPin className="w-4 h-4" />
            {loading ? 'Analysing Land...' : 'Analyse My Land'}
          </button>
        </form>

        {/* Results & 3D Model */}
        <div className="lg:col-span-2 space-y-6">
          {!result ? (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
              <MapPin className="w-10 h-10 text-aqua mx-auto opacity-80" />
              <h3 className="font-display text-xl font-semibold text-ice">
                Ready for Regional Groundwater Assessment
              </h3>
              <p className="text-sm text-slate-300 max-w-lg mx-auto">
                Click <strong>Analyse My Land</strong> to validate GPS coordinates, locate nearest
                monitoring stations, compute historical &amp; seasonal trends, run ML prediction, and
                inspect the interactive 3D subsurface model.
              </p>
            </div>
          ) : (
            <>
              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 glass-panel rounded-xl px-4 py-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald" />
                  <span className="font-semibold text-sm text-ice">
                    {result.district_name || 'Unknown District'} / {result.taluk_name || 'Unknown Taluk'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleSaveLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-ice hover:bg-white/15"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-aqua" /> Save
                  </button>
                  <button
                    onClick={() => apiDownloadBlob('/api/land/report/pdf', payload, 'AquaPredict_Report.pdf')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aqua/20 border border-aqua/40 text-xs text-aqua hover:bg-aqua/30"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    onClick={() => apiDownloadBlob('/api/land/report/csv', payload, 'AquaPredict_Analysis.csv')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-ice hover:bg-white/15"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald" /> CSV
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs text-ice hover:bg-white/15"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                </div>
              </div>

              {savedMsg && (
                <div className="p-3 rounded-lg bg-emerald/15 border border-emerald/30 text-xs text-emerald">
                  {savedMsg}
                </div>
              )}

              {/* Key Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">Latest Measured</div>
                  <div className="text-xl font-bold font-mono text-aqua mt-1">
                    {result.groundwater_summary.latest_depth_m !== null
                      ? `${result.groundwater_summary.latest_depth_m} m`
                      : 'N/A'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">Regional Average</div>
                  <div className="text-xl font-bold font-mono text-ice mt-1">
                    {result.groundwater_summary.average_depth_m !== null
                      ? `${result.groundwater_summary.average_depth_m} m`
                      : 'N/A'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">ML Prediction</div>
                  <div className="text-xl font-bold font-mono text-emerald mt-1">
                    {result.prediction.available
                      ? `${result.prediction.predicted_depth_m} m`
                      : 'Insufficient'}
                  </div>
                </div>
                <div className="glass-panel rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">Observations</div>
                  <div className="text-xl font-bold font-mono text-ice mt-1">
                    {result.data_coverage.observation_count}
                  </div>
                </div>
              </div>

              {/* Interactive 3D Subsurface Model */}
              <LandSubsurface3D
                waterDepthM={
                  result.prediction.available
                    ? result.prediction.predicted_depth_m ?? result.groundwater_summary.average_depth_m
                    : result.groundwater_summary.average_depth_m
                }
                isPredicted={result.prediction.available}
                landName={result.land_name}
              />

              {/* Historical Trend Chart */}
              {result.groundwater_summary.historical_trend.length > 0 && chartOption && (
                <div className="glass-panel rounded-2xl p-5">
                  <h3 className="font-display font-semibold text-sm text-ice mb-2">
                    Regional Historical Groundwater Depth
                  </h3>
                  <ReactECharts option={chartOption} style={{ height: 240 }} />
                </div>
              )}

              {/* Assessment & Nearest Stations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="glass-panel rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-aqua">
                    Assessment: {result.assessment.category}
                  </h3>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">
                    {result.assessment.factors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  <h4 className="font-semibold text-xs text-ice pt-2">Recommendations</h4>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">
                    {result.assessment.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="glass-panel rounded-2xl p-5 space-y-2">
                  <h3 className="font-display font-semibold text-sm text-ice">
                    Nearest Monitoring Stations
                  </h3>
                  {result.nearest_stations.length === 0 ? (
                    <p className="text-xs text-slate-400">No geocoded stations in database yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {result.nearest_stations.map((s) => (
                        <div key={s.station_code} className="flex justify-between text-xs border-b border-white/10 pb-1.5">
                          <div>
                            <div className="text-ice font-medium">{s.station_name}</div>
                            <div className="text-slate-400 text-[11px]">{s.district_name} / {s.taluk_name}</div>
                          </div>
                          <span className="font-mono text-aqua">{s.distance_km} km</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-start gap-3 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{result.assessment.scientific_limitation}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

