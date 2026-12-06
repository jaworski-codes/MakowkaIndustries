import { useMemo } from 'react';
import { useConsole } from '../../state/ConsoleState';
import { DEFAULT_REPEATS, estimate } from '../../domain/airtime';
import { PointRow } from '../molecules/PointRow';
import { SizeEstimate } from '../molecules/SizeEstimate';
import { Badge } from '../atoms/Field';
import { SigningPanel } from './SigningPanel';

export function PointList({ onSelect }: { onSelect: (id: string) => void }) {
  const { draft } = useConsole();
  const size = useMemo(() => estimate(draft), [draft]);

  return (
    <aside className="side right" aria-label="Punkty w rejonie">
      <div className="side-body">
        <div className="row">
          <h2 className="section-title">Punkty w rejonie</h2>
          {draft.points.length > 0 && <Badge>{draft.points.length}</Badge>}
        </div>
        {draft.points.length === 0 ? (
          <p className="section-sub">Przeciągnij pinezkę na mapę. Telefony dostają zawsze cały stan rejonu: wszystkie punkty i komunikaty naraz.</p>
        ) : (
          <ul className="stack" style={{ gap: 6 }}>
            {draft.points.map((p) => (
              <PointRow key={p.id} point={p} onSelect={() => onSelect(p.id)} />
            ))}
          </ul>
        )}
        <SizeEstimate estimate={size} repeats={DEFAULT_REPEATS} />
        <SigningPanel />
      </div>
    </aside>
  );
}
