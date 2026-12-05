import { useConsole } from '../../state/ConsoleState';
import { diffState } from '../../domain/changes';
import { PointRow } from '../molecules/PointRow';
import { Badge } from '../atoms/Field';
import { BroadcastPanel } from './BroadcastPanel';

export function PointList({ onSelect }: { onSelect: (id: string) => void }) {
  const { draft, onAir } = useConsole();
  const changes = diffState(onAir?.state, draft);
  const changeOf = new Map(changes.points.map((c) => [c.point.id, c.kind]));
  const removed = changes.points.filter((c) => c.kind === 'removed');

  return (
    <aside className="side right" aria-label="Punkty w rejonie">
      <div className="side-body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 className="section-title">Punkty w rejonie</h2>
          {draft.points.length > 0 && <Badge>{draft.points.length}</Badge>}
        </div>
        {draft.points.length === 0 && removed.length === 0 ? (
          <p className="section-sub">
            Przeciągnij pinezkę na mapę. Telefony dostają zawsze cały stan rejonu: wszystkie punkty i komunikaty naraz.
          </p>
        ) : (
          <ul className="stack" style={{ gap: 6 }}>
            {draft.points.map((p) => (
              <PointRow key={p.id} point={p} change={changeOf.get(p.id)} onSelect={() => onSelect(p.id)} />
            ))}
            {removed.map((c) => (
              <PointRow key={c.point.id} point={c.point} change="removed" onSelect={() => onSelect(c.point.id)} />
            ))}
          </ul>
        )}
        <BroadcastPanel />
      </div>
    </aside>
  );
}
