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
  surface1: '#ffffff',
  page: '#eef0ec',
  textPrimary: '#18241c',
  textSecondary: '#3d4a41',
  muted: '#6b776f',
  gridline: '#e1e4de',
  baseline: '#c9cfc7',
  deltaGood: '#2e7d4f',
  deltaBad: '#b4532f',
  border: '#e1e4de',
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
  accent: '#2e7d4f',
  deemph: '#d5dbd3',
  lost: '#e0704f',
};
