import type { PointKind } from '@fala/tokens';

export type LatLon = { lat: number; lon: number };

/** Protocol status values 00..11 in this order. */
export type PointStatus = 'open' | 'limited' | 'unavailable' | 'closed';

/** 30-minute slots 0..47; `to` is the closing time, `to < from` means open past midnight. */
export type Hours = { from: number; to: number };

export type RegionPoint = {
  id: string;
  kind: PointKind;
  position: LatLon;
  status: PointStatus;
  /** Undefined = open all day (protocol `od = do = 63`). */
  hours?: Hours;
  /** Operator-only label, never sent. */
  label: string;
};

/** Everything one STAN message carries: the whole current state of the region. */
export type RegionState = {
  exercise: boolean;
  /** Alert codes in display order, most important first. */
  alerts: number[];
  points: RegionPoint[];
};
