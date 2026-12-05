import type { RegionPoint, RegionState } from './state';

export type PointChange = { kind: 'added' | 'changed' | 'removed'; point: RegionPoint };

export type StateChanges = {
  points: PointChange[];
  alerts: boolean;
  exercise: boolean;
  count: number;
};

function samePoint(a: RegionPoint, b: RegionPoint): boolean {
  return (
    a.kind === b.kind &&
    a.status === b.status &&
    a.position.lat === b.position.lat &&
    a.position.lon === b.position.lon &&
    a.hours?.from === b.hours?.from &&
    a.hours?.to === b.hours?.to
  );
}

/** What the next broadcast changes compared to the message currently on air. Labels are local, so they do not count. */
export function diffState(onAir: RegionState | undefined, draft: RegionState): StateChanges {
  const before = new Map((onAir?.points ?? []).map((p) => [p.id, p]));
  const after = new Map(draft.points.map((p) => [p.id, p]));
  const points: PointChange[] = [];
  for (const p of draft.points) {
    const old = before.get(p.id);
    if (!old) points.push({ kind: 'added', point: p });
    else if (!samePoint(old, p)) points.push({ kind: 'changed', point: p });
  }
  for (const p of before.values()) if (!after.has(p.id)) points.push({ kind: 'removed', point: p });

  const alerts = (onAir?.alerts ?? []).join() !== draft.alerts.join();
  const exercise = (onAir?.exercise ?? false) !== draft.exercise;
  return { points, alerts, exercise, count: points.length + Number(alerts) + Number(exercise) };
}
