import type { PointKind } from '@fala/tokens';
import { POINT_KINDS } from '../../domain/points';
import { PinCard } from '../molecules/PinCard';

export function PinPalette({ placing, onPickKind }: { placing: PointKind | null; onPickKind: (kind: PointKind) => void }) {
  return (
    <aside className="side left" aria-label="Pinezki">
      <div className="stack">
        <h2 className="section-title">Pinezki</h2>
        <p className="section-sub">Przeciągnij na mapę albo kliknij i wskaż miejsce.</p>
      </div>
      <div className="grid-2">
        {POINT_KINDS.map((k) => (
          <PinCard key={k} kind={k} active={placing === k} onPick={onPickKind} />
        ))}
      </div>
      <p className="footnote">Rejon: Warszawa (przykład), do 20 km od środka. Telefon dostaje położenie z dokładnością do 10 m.</p>
    </aside>
  );
}
