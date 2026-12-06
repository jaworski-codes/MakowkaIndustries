export const colors = {
  bgDeep: '#0C1115',
  bg: '#10161B',
  surface: '#172027',
  surfaceRaised: '#1E2830',
  mapBg: '#182027',
  border: '#25313A',
  inputBorder: '#2E3A44',
  muted: '#2B363F',
  mutedStroke: '#4A5863',
  text: '#E9EEF1',
  textSecondary: '#C6D0D7',
  textMuted: '#94A3AE',
  white: '#FFFFFF',
  focus: '#10BDFF',
} as const;

export const severityColors = {
  danger: '#EA4335',
  warning: '#FF9E67',
  stayHome: '#13B5C7',
  safe: '#4DB546',
} as const;

export const fonts = {
  display: "'Geologica', 'Onest', sans-serif",
  body: "'Onest', sans-serif",
} as const;

export const fontSizes = {
  xs: 12,
  sm: 13,
  md: 14,
  lg: 15,
  xl: 18,
  xxl: 22,
  hero: 40,
} as const;

export const radii = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 14,
  round: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 32,
} as const;

/** SVG path data on a 24×24 grid, stroke-only (stroke-width ≈ 2.3, round caps). */
export const iconPaths = {
  water: ['M12 3.5s-6 6.6-6 10.7a6 6 0 0 0 12 0c0-4.1-6-10.7-6-10.7z'],
  power: ['M13 3 5.5 13.5H11L10 21l7.5-10.5H12z'],
  charging: ['M15 7h1.5A1.5 1.5 0 0 1 18 8.5v7a1.5 1.5 0 0 1-1.5 1.5H14M8 17H5.5A1.5 1.5 0 0 1 4 15.5v-7A1.5 1.5 0 0 1 5.5 7H7', 'm12 7-2.5 5h4L11 17', 'M21 10.5v3'],
  food: ['M5 3v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V3M8 3v18', 'M19 15V3a4 4 0 0 0-4 4v6a2 2 0 0 0 2 2h2zm0 0v6'],
  medical: ['M10 3.5h4v6.5h6.5v4H14v6.5h-4V14H3.5v-4H10z'],
  medicine: ['M7.2 18.9a4 4 0 0 1-.4-5.6l6-7.2a4 4 0 0 1 6.1 5.1l-6 7.2a4 4 0 0 1-5.7.5z', 'm9.3 8.8 5.4 6.4'],
  fuel: ['M5 20V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V20M4 20h11M5 10h9M14 9l3.2 2.2V17a1.5 1.5 0 0 0 3 0V8.5L17.5 6'],
  shelter: ['M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5'],
  assembly: ['M12 3v5M12 16v5M3 12h5M16 12h5M9.5 7 12 9.5 14.5 7M9.5 17 12 14.5l2.5 2.5M7 9.5 9.5 12 7 14.5M17 9.5 14.5 12l2.5 2.5'],
  danger: ['M12 3.5 2.5 20h19z', 'M12 10v4.5M12 17.2v.1'],
  warning: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17z', 'M12 7.5v5.5M12 16.2v.1'],
  stayHome: ['M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5', 'M9.5 14.5h5'],
  safe: ['M12 3 5 6v5.5c0 4.2 3 7.6 7 9.5 4-1.9 7-5.3 7-9.5V6z', 'm8.8 12 2.3 2.3 4.3-4.6'],
  wave: ['M2 12h2l2-5 3 10 3-14 3 14 3-10 2 5h2'],
  close: ['M6 6l12 12M18 6 6 18'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  send: ['M4 12 20 4l-4 16-4.5-6.5z', 'M11.5 13.5 20 4'],
  chevronDown: ['m6 9 6 6 6-6'],
  chevronUp: ['m6 15 6-6 6 6'],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17z', 'M12 7.5V12l3 2'],
  radio: ['M4 9h16v11H4z', 'M8 9 17 4', 'M8 14.5h.1M12 14.5h4'],
  building: ['M5 20V5h9v15M14 9h5v11M3 20h18M8 8.5h3M8 12h3M8 15.5h3'],
  search: ['M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13z', 'm20 20-4.8-4.8'],
  trash: ['M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13'],
} as const;

export type IconName = keyof typeof iconPaths;

// Visual data only: point type codes belong to packages/protocol (CLAUDE.md §7).
export type PointKind = 'water' | 'generator' | 'charging' | 'pharmacy' | 'shelter' | 'fuel' | 'food' | 'medical' | 'assembly';

export const pointKinds: Record<PointKind, { label: string; color: string; icon: IconName }> = {
  water: { label: 'Woda', color: '#4B96F3', icon: 'water' },
  generator: { label: 'Agregat', color: '#10BDFF', icon: 'power' },
  charging: { label: 'Ładowanie telefonów', color: '#E9C46A', icon: 'charging' },
  pharmacy: { label: 'Apteka', color: '#F88181', icon: 'medicine' },
  shelter: { label: 'Schron', color: '#7B9EB0', icon: 'shelter' },
  fuel: { label: 'Paliwo', color: '#909CE1', icon: 'fuel' },
  food: { label: 'Jedzenie', color: '#E59866', icon: 'food' },
  medical: { label: 'Punkt medyczny', color: '#EC6F9A', icon: 'medical' },
  assembly: { label: 'Punkt zbiórki', color: '#4DB546', icon: 'assembly' },
};
