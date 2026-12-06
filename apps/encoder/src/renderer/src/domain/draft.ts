import { MAX_ALERTS } from '@fala/protocol';
import { ALERTS } from './alerts';
import { ALERT_RADII, EMPTY_STATE } from './region';
import { sanitizePoint, type ConsoleDraft, type ConsolePoint } from './points';
import { fitsOnAir } from './airtime';

const KNOWN_CODES = new Set(ALERTS.map((a) => a.code));

// encodeState throws on duplicates, more than MAX_ALERTS and codes outside u16, and the draft is encoded during render.
export function parseDraft(raw: string | null): ConsoleDraft {
  if (!raw) return EMPTY_STATE;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_STATE;
  }
  if (typeof parsed !== 'object' || parsed === null) return EMPTY_STATE;
  const { alerts, drill, alertRadius, points } = parsed as { alerts?: unknown; drill?: unknown; alertRadius?: unknown; points?: unknown };
  const codes = Array.isArray(alerts) ? alerts.filter((c): c is number => KNOWN_CODES.has(c as number)) : [];
  const draft: ConsoleDraft = {
    ...EMPTY_STATE,
    alerts: [...new Set(codes)].slice(0, MAX_ALERTS),
    drill: drill === true,
    alertRadius: ALERT_RADII.some(({ r }) => r === alertRadius) ? (alertRadius as number) : 0,
    points: [],
  };
  const ids = new Set<string>();
  for (const p of Array.isArray(points) ? points.map(sanitizePoint) : []) {
    if (!p || ids.has(p.id)) continue;
    const next: ConsolePoint[] = [...draft.points, p];
    if (!fitsOnAir({ ...draft, points: next })) break;
    ids.add(p.id);
    draft.points = next;
  }
  return draft;
}
