import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import { apiPost } from '../api/client';
import { useApp } from '../context/AppContext';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuth, user, logout } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const res = await apiPost<{
        access_token: string;
        user: { id: number; name: string; email: string; role: string };
      }>(path, body);
      setAuth(res.user, res.access_token);
      navigate('/saved-locations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="min-h-screen pt-24 px-4 max-w-md mx-auto">
        <div className="glass-panel rounded-2xl p-6 space-y-4 text-center">
          <h1 className="font-display text-2xl font-bold text-aqua">Signed In</h1>
          <p className="text-sm text-slate-200">
            {user.name} ({user.email}) — Role: <strong className="uppercase text-emerald">{user.role}</strong>
          </p>
          <button
            onClick={logout}
            className="w-full py-2.5 rounded-xl bg-white/10 text-ice text-sm font-medium hover:bg-white/15"
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 px-4 max-w-md mx-auto">
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex gap-2 p-1 rounded-xl bg-white/5">
          <button
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              mode === 'login' ? 'bg-aqua text-midnight' : 'text-slate-300'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" /> Login
          </button>
          <button
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              mode === 'register' ? 'bg-aqua text-midnight' : 'text-slate-300'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-xs text-slate-300 mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
              />
            </div>
          )}
          <div>
            <label className="block text-xs text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-midnight/80 border border-white/15 text-xs text-ice"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-aqua text-midnight font-bold text-sm hover:bg-aqua/90"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
        <p className="text-[11px] text-slate-400 text-center">
          Note: The first registered account automatically receives Administrator privileges for dataset uploads.
        </p>
      </div>
    </div>
  );
};

