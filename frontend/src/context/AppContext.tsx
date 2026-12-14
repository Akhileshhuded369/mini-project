import React, { createContext, useContext, useState, useEffect } from 'react';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';

interface UserInfo {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface AppContextType {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  quality: GraphicsQuality;
  setQuality: (q: GraphicsQuality) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  webglSupported: boolean;
  dpr: [number, number];
  user: UserInfo | null;
  token: string | null;
  setAuth: (user: UserInfo | null, token: string | null) => void;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('aqua_theme') as 'dark' | 'light') || 'dark';
  });
  const [quality, setQuality] = useState<GraphicsQuality>(() => {
    return (localStorage.getItem('aqua_quality') as GraphicsQuality) || 'auto';
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });
  const [webglSupported] = useState<boolean>(() => detectWebGL());

  const [token, setToken] = useState<string | null>(() => localStorage.getItem('aqua_token'));
  const [user, setUser] = useState<UserInfo | null>(() => {
    const raw = localStorage.getItem('aqua_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    localStorage.setItem('aqua_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('aqua_quality', quality);
  }, [quality]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const dpr: [number, number] =
    quality === 'low' ? [0.75, 1] : quality === 'medium' ? [1, 1.5] : quality === 'high' ? [1, 2] : [1, 1.5];

  const setAuth = (newUser: UserInfo | null, newToken: string | null) => {
    setUser(newUser);
    setToken(newToken);
    if (newToken && newUser) {
      localStorage.setItem('aqua_token', newToken);
      localStorage.setItem('aqua_user', JSON.stringify(newUser));
    } else {
      localStorage.removeItem('aqua_token');
      localStorage.removeItem('aqua_user');
    }
  };

  const logout = () => setAuth(null, null);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        quality,
        setQuality,
        reducedMotion,
        setReducedMotion,
        webglSupported,
        dpr,
        user,
        token,
        setAuth,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

