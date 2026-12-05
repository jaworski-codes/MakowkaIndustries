import { ConsoleLayout } from '../templates/ConsoleLayout';
import { MapView } from '../organisms/MapView';

export function PointsScreen() {
  return <ConsoleLayout left={null} map={<MapView pins={[]} showInactive showStreetNames />} right={null} />;
}
