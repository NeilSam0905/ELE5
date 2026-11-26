export interface Scheme {
  surface1: string;
  page: string;
  textPrimary: string;
  textSecondary: string;
  muted: string;
  gridline: string;
  baseline: string;
  deltaGood: string;
  deltaBad: string;
  border: string;
  series1: string; // blue
  series2: string; // green
  series3: string; // magenta
  series4: string; // yellow
  series5: string; // aqua
  series6: string; // orange
  series7: string; // violet
  series8: string; // red
  good: string;
  warning: string;
  serious: string;
  critical: string;
  accent: string; // brand green: the one mark a KPI chart is about
  deemph: string; // context marks next to the accent
  lost: string; // seedlings that died; validated CVD-safe next to accent
}

export const light: Scheme = {
  surface1: '#fcfcfb',
  page: '#f9f9f7',
  textPrimary: '#0b0b0b',
  textSecondary: '#52514e',
  muted: '#898781',
  gridline: '#e1e0d9',
  baseline: '#c3c2b7',
  deltaGood: '#006300',
  deltaBad: '#b8282a',
  border: 'rgba(11,11,11,0.10)',
  series1: '#2a78d6',
  series2: '#008300',
  series3: '#e87ba4',
  series4: '#eda100',
  series5: '#1baf7a',
  series6: '#eb6834',
  series7: '#4a3aa7',
  series8: '#e34948',
  good: '#0ca30c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b',
  accent: '#2e7d46',
  deemph: '#b9c4bb',
  lost: '#ec835a',
};

export const dark: Scheme = {
  surface1: '#1a1a19',
  page: '#0d0d0d',
  textPrimary: '#ffffff',
  textSecondary: '#c3c2b7',
  muted: '#9a988f',
  gridline: '#2c2c2a',
  baseline: '#383835',
  deltaGood: '#0ca30c',
  deltaBad: '#e66767',
  border: 'rgba(255,255,255,0.10)',
  series1: '#3987e5',
  series2: '#008300',
  series3: '#d55181',
  series4: '#c98500',
  series5: '#199e70',
  series6: '#d95926',
  series7: '#9085e9',
  series8: '#e66767',
  good: '#0ca30c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b',
  accent: '#5cbf7a',
  deemph: '#46524a',
  lost: '#d95926',
};

export function useScheme(isDark: boolean): Scheme {
  return isDark ? dark : light;
}
