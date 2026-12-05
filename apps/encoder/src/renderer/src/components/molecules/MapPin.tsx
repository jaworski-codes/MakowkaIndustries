import { colors, pointKinds, type PointKind } from '@fala/tokens';
import { Icon } from '../atoms/Icon';

export type PinVariant = 'live' | 'draft' | 'inactive' | 'selected';

export function MapPin({ kind, variant = 'live' }: { kind: PointKind; variant?: PinVariant }) {
  const { color, icon, label } = pointKinds[kind];
  const draft = variant === 'draft';
  const size = variant === 'selected' ? 40 : 32;
  return (
    <div className={`pin ${variant}`} role="img" aria-label={label}>
      <div
        className="tile"
        style={{ width: size, height: size, borderRadius: 9, background: color, borderColor: color }}
      >
        <Icon name={icon} size={Math.round(size * 0.56)} color={draft ? color : colors.bg} strokeWidth={draft ? 2.2 : 2.3} />
      </div>
      <div className="pin-stick" style={{ borderColor: color }} />
      <div className="pin-foot" style={{ borderColor: color }} />
    </div>
  );
}
