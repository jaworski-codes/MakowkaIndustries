import { iconPaths, pointKinds, type IconName, type PointKind } from '@fala/tokens';

export { iconPaths, type IconName };

export const colors = {
  backdrop: '#0C1115',
  background: '#10161B',
  surface: '#172027',
  surfaceRaised: '#1E2830',
  surfaceMuted: '#252F37',
  border: '#25313A',
  text: '#E9EEF1',
  textSecondary: '#94A3AE',
  textMuted: '#B4C0C8',
  textInverse: '#10161B',
  focus: '#10BDFF',
} as const;

export const pointStyles: Record<PointKind | 'other', { color: string; icon: IconName }> = {
  ...pointKinds,
  other: { color: '#94A3AE', icon: 'warning' },
};

export const severityColors = {
  danger: '#EA4335',
  warning: '#FF9E67',
  stayHome: '#13B5C7',
  safe: '#4DB546',
} as const;

export const mapColors = {
  void: '#10161B',
  land: '#1D262D',
  landAlt: '#1F2930',
  building: '#212C34',
  park: '#17302A',
  water: '#163847',
  waterEdge: '#1B4A5C',
  road: '#2A353E',
  roadMajor: '#36434E',
  boundary: '#5A6B78',
} as const;

export const fontSizes = {
  caption: 12,
  small: 13,
  body: 14,
  bodyLarge: 15,
  title: 17,
  headline: 21,
  logo: 23,
} as const;

export const radii = {
  small: 6,
  button: 9,
  control: 10,
  card: 12,
} as const;

export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
} as const;
