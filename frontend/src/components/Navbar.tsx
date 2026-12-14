import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Sun,
  Moon,
  Sliders,
  ChevronDown,
  MapPin,
  BarChart3,
  Globe2,
  Layers,
  TrendingUp,
  Droplets,
  ShieldCheck,
  Bot,
  FileText,
  Bookmark,
  Info,
  LogIn,
  Settings,
} from 'lucide-react';
import { AquaLogo } from './Logo';
import { useApp, GraphicsQuality } from '../context/AppContext';

const primaryLinks = [
  { to: '/', label: 'Home' },
  { to: '/analyse', label: 'Analyse My Land', icon: MapPin },
  { to: '/karnataka-map', label: 'Karnataka 3D Map', icon: Globe2 },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/subsurface-3d', label: '3D Model', icon: Layers },
  { to: '/assistant', label: 'Aqua Assistant', icon: Bot },
];

const moreLinks = [
  { to: '/prediction', label: 'Groundwater Prediction', icon: TrendingUp },
  { to: '/quality', label: 'Groundwater Quality', icon: Droplets },
  { to: '/historical', label: 'Historical Trends', icon: BarChart3 },
  { to: '/decision-support', label: 'Borewell Decision Support', icon: ShieldCheck },
  { to: '/reports', label: 'My Reports', icon: FileText },
  { to: '/saved-locations', label: 'Saved Locations', icon: Bookmark },
  { to: '/about', label: 'About Project', icon: Info },
  { to: '/admin', label: 'Admin Dashboard', icon: Settings },
];

export const Navbar: React.FC = () => {
  const { pathname } = useLocation();
  const { theme, toggleTheme, quality, setQuality, reducedMotion, setReducedMotion, user, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [gfxOpen, setGfxOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 glass-panel border-b border-aqua/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <AquaLogo size={32} />
          <div className="leading-tight">
            <span className="font-display font-bold text-base tracking-tight text-ice dark:text-ice light:text-midnight">
              AquaPredict <span className="text-aqua">AI</span>
            </span>
            <span className="hidden sm:block text-[10px] uppercase tracking-widest text-aqua/80">
              Karnataka Groundwater
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {primaryLinks.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-aqua/15 text-aqua border border-aqua/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="relative">
            <button
              onClick={() => {
                setMoreOpen((v) => !v);
                setGfxOpen(false);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5"
            >
              Modules <ChevronDown className="w-4 h-4" />
            </button>
            {moreOpen && (
              <div
                onMouseLeave={() => setMoreOpen(false)}
                className="absolute right-0 mt-2 w-60 rounded-xl glass-panel p-2 shadow-2xl border border-aqua/20"
              >
                {moreLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        pathname === item.to
                          ? 'bg-aqua/15 text-aqua'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-aqua/80" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Graphics Quality */}
          <div className="relative">
            <button
              onClick={() => {
                setGfxOpen((v) => !v);
                setMoreOpen(false);
              }}
              title="Graphics Quality & Motion"
              className="p-2 rounded-lg text-slate-300 hover:text-aqua hover:bg-white/5 transition-colors"
            >
              <Sliders className="w-4 h-4" />
            </button>
            {gfxOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl glass-panel p-3 shadow-2xl border border-aqua/20 space-y-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-aqua mb-1.5">
                    3D Graphics Quality
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['auto', 'low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        onClick={() => setQuality(q)}
                        className={`px-2 py-1 rounded text-xs capitalize font-medium ${
                          quality === q
                            ? 'bg-aqua text-midnight'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
                  <span>Reduced Motion</span>
                  <input
                    type="checkbox"
                    checked={reducedMotion}
                    onChange={(e) => setReducedMotion(e.target.checked)}
                    className="accent-aqua"
                  />
                </label>
              </div>
            )}
          </div>

          <button
            onClick={toggleTheme}
            title="Toggle Dark/Light Mode"
            className="p-2 rounded-lg text-slate-300 hover:text-aqua hover:bg-white/5 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs text-aqua font-medium px-2 py-1 rounded-md bg-aqua/10">
                {user.name}
              </span>
              <button
                onClick={logout}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-royal/20 border border-royal/40 text-ice text-xs font-medium hover:bg-royal/30 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </Link>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden glass-panel border-t border-aqua/15 px-4 py-3 space-y-1 max-h-[80vh] overflow-y-auto">
          {[...primaryLinks, ...moreLinks].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                pathname === item.to ? 'bg-aqua/15 text-aqua' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/auth"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm font-medium text-aqua bg-aqua/10"
          >
            {user ? `Signed in as ${user.name}` : 'Login / Register'}
          </Link>
        </div>
      )}
    </header>
  );
};

