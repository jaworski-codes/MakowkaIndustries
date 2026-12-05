import { pointKinds, type PointKind } from '@fala/tokens';
import { Tile } from '../atoms/Tile';

export const PIN_DRAG_TYPE = 'application/x-fala-pin';

type PinCardProps = { kind: PointKind; active: boolean; onPick: (kind: PointKind) => void };

export function PinCard({ kind, active, onPick }: PinCardProps) {
  const { label, color, icon } = pointKinds[kind];
  return (
    <button
      type="button"
      className="pin-card"
      aria-pressed={active}
      draggable
      title="Przeciągnij na mapę albo kliknij i wskaż miejsce"
      onDragStart={(e) => {
        e.dataTransfer.setData(PIN_DRAG_TYPE, kind);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => onPick(kind)}
    >
      <Tile icon={icon} color={color} />
      <span className="pin-card-label">{active ? 'Kliknij na mapie' : label}</span>
    </button>
  );
}

