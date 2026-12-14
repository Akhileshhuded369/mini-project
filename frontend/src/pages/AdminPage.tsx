import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, Upload, Cpu, Database } from 'lucide-react';
import { apiGet, apiPost, getAuthHeaders } from '../api/client';
import { useApp } from '../context/AppContext';

interface ImportLog {
  id: number;
  filename: string;
  file_type: string;
  status: string;
  total_rows: number;
  imported_rows: number;
  duplicate_rows: number;
  missing_values_count: number;
  invalid_coords_count: number;
  created_at: string;
}

export const AdminPage: React.FC = () => {
  const { user } = useApp();
  const [imports, setImports] = useState<ImportLog[]>([]);
  const [logs, setLogs] = useState<Array<{ id: number; level: string; module: string; message: string; created_at: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAdminData = () => {
    if (!user || user.role !== 'admin') return;
    apiGet<{ imports: ImportLog[] }>('/api/admin/imports').then((d) => setImports(d.imports)).catch(() => {});
    apiGet<{ logs: typeof logs }>('/api/admin/logs').then((d) => setLogs(d.logs)).catch(() => {});
  };

  useEffect(() => {
    loadAdminData();
  }, [user]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { ...getAuthHeaders() },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      setStatusMsg(`Imported ${file.name} successfully.`);
      loadAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleRetrain = async () => {
    setStatusMsg('Training ML models...');
    try {
      const res = await apiPost<{ status: string; best_model?: string; message?: string }>('/api/ml/train', {});
      setStatusMsg(res.status === 'trained' ? `Retrained! Best model: ${res.best_model}` : res.message || 'Done');
      loadAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Retrain failed');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen pt-24 px-4 max-w-xl mx-auto text-center">
        <div className="glass-panel rounded-2xl p-8 space-y-3">
          <h1 className="font-display text-2xl font-bold text-aqua">Admin Access Required</h1>
          <p className="text-xs text-slate-300">
            Sign in with an Administrator account to upload datasets, validate imports, retrain ML models, and view logs.
          </p>
          <Link to="/auth" className="inline-block px-5 py-2 rounded-xl bg-aqua text-midnight font-semibold text-xs">
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <Settings className="w-7 h-7 text-aqua" /> Admin Dashboard
        </h1>
        <button
          onClick={handleRetrain}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-royal text-white text-xs font-semibold hover:bg-royal/90"
        >
          <Cpu className="w-4 h-4" /> Retrain ML Models
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl glass-panel border border-aqua/30 text-xs text-aqua">
          {statusMsg}
        </div>
      )}

      {/* Upload Box */}
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="font-display font-semibold text-base text-ice mb-2 flex items-center gap-2">
          <Upload className="w-4 h-4 text-aqua" /> Upload Groundwater Dataset or Geographical ZIP
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          Supported: .csv, .xls, .xlsx, .zip, .geojson, .json, .kml, .shp, .gpkg (max 100 MB)
        </p>
        <input
          type="file"
          accept=".csv,.xls,.xlsx,.zip,.geojson,.json,.kml,.shp,.gpkg"
          onChange={handleFileUpload}
          disabled={uploading}
          className="text-xs text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-aqua file:text-midnight file:font-semibold hover:file:bg-aqua/90"
        />
      </div>

      {/* Import Validation Table */}
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="font-display font-semibold text-base text-ice mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald" /> Dataset Import &amp; Validation Logs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2">Filename</th>
                <th className="py-2">Total</th>
                <th className="py-2">Imported</th>
                <th className="py-2">Duplicates</th>
                <th className="py-2">Missing</th>
                <th className="py-2">Invalid Coords</th>
              </tr>
            </thead>
            <tbody>
              {imports.map((imp) => (
                <tr key={imp.id} className="border-b border-white/5">
                  <td className="py-2 text-ice font-medium">{imp.filename}</td>
                  <td className="py-2 font-mono">{imp.total_rows}</td>
                  <td className="py-2 font-mono text-emerald">{imp.imported_rows}</td>
                  <td className="py-2 font-mono">{imp.duplicate_rows}</td>
                  <td className="py-2 font-mono">{imp.missing_values_count}</td>
                  <td className="py-2 font-mono">{imp.invalid_coords_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* App Logs */}
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="font-display font-semibold text-base text-ice mb-3">Application Logs</h2>
        <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs font-mono">
          {logs.map((l) => (
            <div key={l.id} className="text-slate-300">
              <span className="text-aqua">[{l.module}]</span> {l.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

