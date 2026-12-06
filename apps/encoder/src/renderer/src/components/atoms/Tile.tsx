import type { IconName } from '@fala/tokens';
import { colors } from '@fala/tokens';
import { Icon } from './Icon';

type Props = { icon: IconName; color: string; size?: number; radius?: number };

export function Tile({ icon, color, size = 30, radius = 8 }: Props) {
  return (
    <div className="tile" style={{ width: size, height: size, borderRadius: radius, background: color, borderColor: color }}>
      <Icon name={icon} size={Math.round(size * 0.57)} color={colors.bg} />
    </div>
  );
}
