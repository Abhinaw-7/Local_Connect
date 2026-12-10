import { createContext, useContext, useState, useEffect, useCallback } from 'react';

export const AURA_THEMES = [
  {
    id: 'cyber',
    name: 'Cyber Violet',
    grad: 'linear-gradient(135deg, #7c3aed, #ec4899, #06b6d4)',
    btnGrad: 'linear-gradient(135deg, #7c3aed, #ec4899)',
    wordmarkGrad: 'linear-gradient(90deg, #ffffff 20%, #c4b5fd 65%, #f472b6 100%)',
    showcaseGrad: 'linear-gradient(145deg, #2e1065, #581c87 48%, #9d174d 100%)',
    primary: '#7c3aed',
    primaryLight: '#a78bfa',
    primaryDark: '#5b21b6',
    primaryGlow: 'rgba(124, 58, 237, 0.24)',
    accent: '#ec4899',
    accentLight: '#f472b6',
    borderFocus: 'rgba(167, 139, 250, 0.6)',
    glow1: 'rgba(124, 58, 237, 0.18)',
    glow2: 'rgba(236, 72, 153, 0.14)',
    glow3: 'rgba(34, 211, 238, 0.12)',
    shadowColor: 'rgba(124, 58, 237, 0.36)',
  },
  {
    id: 'acid',
    name: 'Acid Lime',
    grad: 'linear-gradient(135deg, #84cc16, #10b981, #06b6d4)',
    btnGrad: 'linear-gradient(135deg, #65a30d, #10b981)',
    wordmarkGrad: 'linear-gradient(90deg, #ffffff 20%, #bef264 65%, #34d399 100%)',
    showcaseGrad: 'linear-gradient(145deg, #1a2e05, #14532d 50%, #0f766e 100%)',
    primary: '#65a30d',
    primaryLight: '#a3e635',
    primaryDark: '#4d7c0f',
    primaryGlow: 'rgba(132, 204, 22, 0.22)',
    accent: '#10b981',
    accentLight: '#34d399',
    borderFocus: 'rgba(163, 230, 53, 0.6)',
    glow1: 'rgba(132, 204, 22, 0.16)',
    glow2: 'rgba(16, 185, 129, 0.14)',
    glow3: 'rgba(6, 182, 212, 0.12)',
    shadowColor: 'rgba(132, 204, 22, 0.32)',
  },
  {
    id: 'sunset',
    name: 'Sunset Pop',
    grad: 'linear-gradient(135deg, #f97316, #f43f5e, #a855f7)',
    btnGrad: 'linear-gradient(135deg, #f97316, #f43f5e)',
    wordmarkGrad: 'linear-gradient(90deg, #ffffff 20%, #fdba74 65%, #fb7185 100%)',
    showcaseGrad: 'linear-gradient(145deg, #431407, #9f1239 50%, #6b21a8 100%)',
    primary: '#f43f5e',
    primaryLight: '#fb7185',
    primaryDark: '#be123c',
    primaryGlow: 'rgba(244, 63, 94, 0.22)',
    accent: '#f97316',
    accentLight: '#fb923c',
    borderFocus: 'rgba(251, 113, 133, 0.6)',
    glow1: 'rgba(249, 115, 22, 0.18)',
    glow2: 'rgba(244, 63, 94, 0.15)',
    glow3: 'rgba(168, 85, 247, 0.12)',
    shadowColor: 'rgba(244, 63, 94, 0.34)',
  },
  {
    id: 'ocean',
    name: 'Electric Ice',
    grad: 'linear-gradient(135deg, #0ea5e9, #6366f1, #d946ef)',
    btnGrad: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
    wordmarkGrad: 'linear-gradient(90deg, #ffffff 20%, #7dd3fc 65%, #a5b4fc 100%)',
    showcaseGrad: 'linear-gradient(145deg, #082f49, #312e81 52%, #701a75 100%)',
    primary: '#0ea5e9',
    primaryLight: '#38bdf8',
    primaryDark: '#0369a1',
    primaryGlow: 'rgba(14, 165, 233, 0.22)',
    accent: '#6366f1',
    accentLight: '#818cf8',
    borderFocus: 'rgba(56, 189, 248, 0.6)',
    glow1: 'rgba(14, 165, 233, 0.18)',
    glow2: 'rgba(99, 102, 241, 0.15)',
    glow3: 'rgba(217, 70, 239, 0.12)',
    shadowColor: 'rgba(14, 165, 233, 0.34)',
  },
];

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

const applyAuraToRoot = (theme) => {
  const root = document.documentElement;
  root.style.setProperty('--gz-grad', theme.grad);
  root.style.setProperty('--gz-btn-grad', theme.btnGrad);
  root.style.setProperty('--gz-wordmark-grad', theme.wordmarkGrad);
  root.style.setProperty('--gz-showcase-grad', theme.showcaseGrad);
  root.style.setProperty('--gz-accent', theme.primaryLight);
  root.style.setProperty('--primary', theme.primary);
  root.style.setProperty('--primary-light', theme.primaryLight);
  root.style.setProperty('--primary-dark', theme.primaryDark);
  root.style.setProperty('--primary-glow', theme.primaryGlow);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-light', theme.accentLight);
  root.style.setProperty('--border-focus', theme.borderFocus);
  root.style.setProperty('--gz-glow-1', theme.glow1);
  root.style.setProperty('--gz-glow-2', theme.glow2);
  root.style.setProperty('--gz-glow-3', theme.glow3);
  root.style.setProperty('--gz-shadow', theme.shadowColor);
};

export const ThemeProvider = ({ children }) => {
  const [auraTheme, setAuraTheme] = useState(() => {
    const saved = localStorage.getItem('localconnect_profile_aura');
    return AURA_THEMES.find((t) => t.id === saved) || AURA_THEMES[0];
  });

  useEffect(() => {
    applyAuraToRoot(auraTheme);
    try {
      localStorage.setItem('localconnect_profile_aura', auraTheme.id);
    } catch {
      // ignore storage errors
    }
  }, [auraTheme]);

  const cycleAura = useCallback(() => {
    setAuraTheme((current) => {
      const idx = AURA_THEMES.findIndex((t) => t.id === current.id);
      return AURA_THEMES[(idx + 1) % AURA_THEMES.length];
    });
  }, []);

  const selectAura = useCallback((id) => {
    const found = AURA_THEMES.find((t) => t.id === id);
    if (found) setAuraTheme(found);
  }, []);

  return (
    <ThemeContext.Provider value={{ auraTheme, cycleAura, selectAura, themes: AURA_THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};
