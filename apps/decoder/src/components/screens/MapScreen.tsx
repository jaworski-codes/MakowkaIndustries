import { mockPoints } from '../../data/points';
import { PointsMap } from '../organisms/PointsMap';

export function MapScreen() {
  return <PointsMap points={mockPoints} />;
}
