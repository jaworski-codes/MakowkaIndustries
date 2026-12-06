import { pointKinds } from '@fala/tokens';
import { POINT_STATUSES, formatHours, kindOf, positionOf, type ConsolePoint } from '../../domain/points';
import { Tile } from '../atoms/Tile';

export function PointRow({ point, onSelect }: { point: ConsolePoint; onSelect: () => void }) {
  const kind = pointKinds[kindOf(point.type)!];
  const at = positionOf(point);
  return (
    <li>
      <button type="button" className="point-row" onClick={onSelect}>
        <Tile icon={kind.icon} color={kind.color} />
        <span className="point-row-body">
          <span className="point-row-kicker">{kind.label}</span>
          <span className="point-row-title">{point.label || `${at.lat.toFixed(4)}, ${at.lon.toFixed(4)}`}</span>
          <span className="point-row-meta">
            {POINT_STATUSES[point.status].label}, {formatHours(point.hours)}
          </span>
        </span>
      </button>
    </li>
  );
}
