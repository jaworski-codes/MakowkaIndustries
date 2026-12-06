import { MAX_ALERTS, type RegionState } from '@fala/protocol';
import { ALERTS } from './alerts';
import { EMPTY_STATE } from './region';

const KNOWN_CODES = new Set(ALERTS.map((a) => a.code));

// encodeState throws on duplicates, more than MAX_ALERTS and codes outside u16, and the draft is encoded during render.
export function parseDraft(raw: string | null): RegionState {
  if (!raw) return EMPTY_STATE;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_STATE;
  }
  if (typeof parsed !== 'object' || parsed === null) return EMPTY_STATE;
  const { alerts, drill } = parsed as { alerts?: unknown; drill?: unknown };
  const codes = Array.isArray(alerts) ? alerts.filter((c): c is number => KNOWN_CODES.has(c as number)) : [];
  return {
    ...EMPTY_STATE,
    alerts: [...new Set(codes)].slice(0, MAX_ALERTS),
    drill: drill === true,
  };
}
