import { pointKinds } from '@fala/tokens';
import type { RegionPoint } from '../../domain/state';
import type { PointChange } from '../../domain/changes';
import { POINT_STATUSES, formatHours } from '../../domain/forms';
import { Tile } from '../atoms/Tile';

const CHANGE_LABEL: Record<PointChange['kind'], string> = { added: 'Nowy', changed: 'Zmieniony', removed: 'Do usunięcia' };

export function PointRow({ point, change, onSelect }: { point: RegionPoint; change?: PointChange['kind']; onSelect: () => void }) {
  const kind = pointKinds[point.kind];
  return (
    <li>
      <button type="button" className={`point-row ${change ?? ''}`} onClick={onSelect}>
        <Tile icon={kind.icon} color={kind.color} />
        <span className="point-row-body">
          <span className="point-row-kicker">
            {kind.label}
            {change && <span className="change-tag">{CHANGE_LABEL[change]}</span>}
          </span>
          <span className="point-row-title">{point.label || `${point.position.lat.toFixed(4)}, ${point.position.lon.toFixed(4)}`}</span>
          <span className="point-row-meta">
            {POINT_STATUSES[point.status].label}, {formatHours(point.hours)}
          </span>
        </span>
      </button>
    </li>
  );
}
