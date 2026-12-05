import { mockPoints } from '../../data/points';
import { PointsMap } from '../organisms/PointsMap';

type Props = {
  onOpenSchedule: () => void;
};

export function MapScreen({ onOpenSchedule }: Props) {
  return <PointsMap points={mockPoints} onOpenSchedule={onOpenSchedule} />;
}
