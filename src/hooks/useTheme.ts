import { useState, useEffect } from 'react';

export function applyStoredTheme() {
  if (localStorage.getItem('theme') === 'minimal') {
    document.documentElement.classList.add('minimal');
  } else {
    document.documentElement.classList.remove('minimal');
  }
}

export function useTheme() {
  const [minimal, setMinimal] = useState(() => localStorage.getItem('theme') === 'minimal');

  useEffect(() => {
    localStorage.setItem('theme', minimal ? 'minimal' : 'pulperia');
    applyStoredTheme();
    window.dispatchEvent(new Event('themechange'));
  }, [minimal]);

  const toggle = () => setMinimal(prev => !prev);

  return { minimal, toggle };
}

// Lee los colores actuales del tema (para librerías como Recharts que no
// entienden variables CSS en atributos SVG).
export function useThemeColors() {
  const read = () => {
    const s = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
    return {
      red: v('--color-pulperia-red', '#C8102E'),
      blue: v('--color-pulperia-blue', '#0033A0'),
      green: v('--color-pulperia-green', '#006400'),
      gold: v('--color-pulperia-gold', '#D4AF37'),
      ink: v('--color-pulperia-ink', '#2C2A29'),
      border: v('--color-pulperia-border', '#E5E0D8'),
      bg: v('--color-pulperia-bg', '#F4F1EA'),
      card: v('--color-pulperia-card', '#FFFFFF'),
    };
  };
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const onChange = () => setColors(read());
    window.addEventListener('themechange', onChange);
    return () => window.removeEventListener('themechange', onChange);
  }, []);
  return colors;
}
