export type ChartThemeMode = 'dark' | 'light';

export interface ChartThemePalette {
  bg: string;
  textPrimary: string;
  textMuted: string;
  grid: string;
  border: string;
  profit: string;
  profitFillTop: string;
  profitFillBottom: string;
  loss: string;
  lossFillTop: string;
  lossFillBottom: string;
  warning: string;
  info: string;
  prevClose: string;
  crosshairLabelBg: string;
  volumeUp: string;
  volumeDown: string;
}

/**
 * Explicit hex/rgba palettes mirroring `src/app/globals.css`.
 * Required because `lightweight-charts` v5 cannot parse CSS `oklch()` colors.
 */
export const CHART_THEMES: Record<ChartThemeMode, ChartThemePalette> = {
  dark: {
    bg: '#11141b',
    textPrimary: '#edf1f7',
    textMuted: '#828da3',
    grid: '#232936',
    border: '#333c4f',
    profit: '#22c58b',
    profitFillTop: 'rgba(34, 197, 139, 0.24)',
    profitFillBottom: 'rgba(34, 197, 139, 0.0)',
    loss: '#f2636d',
    lossFillTop: 'rgba(242, 99, 109, 0.24)',
    lossFillBottom: 'rgba(242, 99, 109, 0.0)',
    warning: '#f5b041',
    info: '#5eb4ff',
    prevClose: '#5e6b84',
    crosshairLabelBg: '#1e2430',
    volumeUp: 'rgba(34, 197, 139, 0.28)',
    volumeDown: 'rgba(242, 99, 109, 0.28)',
  },
  light: {
    bg: '#ffffff',
    textPrimary: '#111827',
    textMuted: '#5b6678',
    grid: '#e2e7f0',
    border: '#c7d0df',
    profit: '#0a7b55',
    profitFillTop: 'rgba(10, 123, 85, 0.18)',
    profitFillBottom: 'rgba(10, 123, 85, 0.0)',
    loss: '#c42836',
    lossFillTop: 'rgba(196, 40, 54, 0.18)',
    lossFillBottom: 'rgba(196, 40, 54, 0.0)',
    warning: '#9a5b00',
    info: '#0e62ad',
    prevClose: '#78859a',
    crosshairLabelBg: '#e5eaf2',
    volumeUp: 'rgba(10, 123, 85, 0.22)',
    volumeDown: 'rgba(196, 40, 54, 0.22)',
  },
};

export function getChartTheme(mode: ChartThemeMode): ChartThemePalette {
  return CHART_THEMES[mode];
}
