import React, { useEffect, useState } from 'react';
import { Cpu, Play, CheckCircle2 } from 'lucide-react';
import { apiGet, apiPost } from '../api/client';
import { useApp } from '../context/AppContext';

interface ModelRun {
  id: number;
  model_name: string;
  is_best: boolean;
  mae: number;
  rmse: number;
  r2_score: number;
  train_rows: number;
  test_rows: number;
}

export const PredictionPage: React.FC = () => {
  const { user } = useApp();
  const [runs, setRuns] = useState<ModelRun[]>([]);
  const [trainMsg, setTrainMsg] = useState<string | null>(null);
  const [training, setTraining] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);

  const [district, setDistrict] = useState('Vijayanagara');
  const [taluk, setTaluk] = useState('Hosapete');
  const [season, setSeason] = useState('Monsoon');
  const [year, setYear] = useState(2025);
  const [month, setMonth] = useState(7);
  const [predResult, setPredResult] = useState<{
    available: boolean;
    predicted_depth_m?: number;
    uncertainty_m?: number;
    confidence_interval_m?: [number, number];
    model_name?: string;
    message?: string;
  } | null>(null);

  const loadEval = () => {
    apiGet<{ available: boolean; runs: ModelRun[] }>('/api/ml/evaluation')
      .then((d) => setRuns(d.runs || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadEval();
  }, []);

  const handleTrain = async () => {
    setTraining(true);
    setTrainMsg(null);
    try {
      const res = await apiPost<{ status: string; message?: string; best_model?: string }>('/api/ml/train', {});
      setTrainMsg(
        res.status === 'trained'
          ? `Training complete! Best model: ${res.best_model}`
          : res.message || 'Training status updated.'
      );
      loadEval();
    } catch (err) {
      setTrainMsg(err instanceof Error ? err.message : 'Training failed');
    } finally {
      setTraining(false);
    }
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setPredicting(true);
    setPredictError(null);
    setPredResult(null);
    try {
      const res = await apiPost<typeof predResult>('/api/ml/predict', {
        district_name: district.trim(),
        taluk_name: taluk.trim(),
        season,
        year,
        month,
      });
      setPredResult(res);
    } catch (err) {
      setPredictError(err instanceof Error ? err.message : 'Prediction failed');
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
            <Cpu className="w-7 h-7 text-aqua" /> Groundwater ML Prediction Engine
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Chronological train-test evaluation comparing Baseline, Linear Regression, Random Forest &amp; Gradient Boosting
          </p>
        </div>
        {user?.role === 'admin' && <button
          onClick={handleTrain}
          disabled={training}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-aqua text-midnight font-semibold text-xs hover:bg-aqua/90 disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" />
          {training ? 'Training Models...' : 'Train / Retrain Models'}
        </button>}
      </div>

      {trainMsg && (
        <div className="p-3 rounded-xl glass-panel border border-aqua/30 text-xs text-aqua">
          {trainMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Predict Form */}
        <form onSubmit={handlePredict} className="glass-panel rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-semibold text-lg text-ice">Run Depth Prediction</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">District</label>
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Taluk</label>
              <input
                value={taluk}
                onChange={(e) => setTaluk(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Season</label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              >
                <option value="Pre-Monsoon">Pre-Monsoon</option>
                <option value="Monsoon">Monsoon</option>
                <option value="Post-Monsoon">Post-Monsoon</option>
                <option value="Winter">Winter</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Year / Month</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={predicting || !district.trim() || !taluk.trim() || month < 1 || month > 12}
            className="w-full py-2.5 rounded-xl bg-royal text-white font-semibold text-xs hover:bg-royal/90 disabled:opacity-50"
          >
            {predicting ? 'Running Prediction...' : 'Predict Groundwater Depth'}
          </button>
          {predictError && <p role="alert" className="text-xs text-red-300">{predictError}</p>}

          {predResult && (
            <div className="p-4 rounded-xl bg-white/5 border border-aqua/25 text-xs space-y-1">
              {predResult.available ? (
                <>
                  <div className="text-aqua font-bold text-lg font-mono">
                    {predResult.predicted_depth_m} m bgl (±{predResult.uncertainty_m} m)
                  </div>
                  <div className="text-slate-300">
                    95% Interval: {predResult.confidence_interval_m?.[0]} – {predResult.confidence_interval_m?.[1]} m bgl
                  </div>
                  <div className="text-slate-400">Model: {predResult.model_name}</div>
                </>
              ) : (
                <div className="text-amber-300">{predResult.message}</div>
              )}
            </div>
          )}
        </form>

        {/* Evaluation Table */}
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="font-display font-semibold text-lg text-ice mb-3">
            Model Evaluation Results
          </h2>
          {runs.length === 0 ? (
            <p className="text-xs text-slate-400">
              No model evaluation runs yet. Import groundwater observations and click Train Models.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2">Model</th>
                    <th className="py-2">MAE (m)</th>
                    <th className="py-2">RMSE (m)</th>
                    <th className="py-2">R²</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => (
                    <tr key={r.id} className="border-b border-white/5">
                      <td className="py-2 font-medium text-ice">{r.model_name}</td>
                      <td className="py-2 font-mono">{r.mae}</td>
                      <td className="py-2 font-mono">{r.rmse}</td>
                      <td className="py-2 font-mono">{r.r2_score}</td>
                      <td className="py-2">
                        {r.is_best && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald/20 text-emerald text-[10px]">
                            <CheckCircle2 className="w-3 h-3" /> Selected
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

