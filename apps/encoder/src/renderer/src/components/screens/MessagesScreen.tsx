import type { PointKind } from '@fala/tokens';
import type { LatLon } from '../../domain/state';
import { ConsoleLayout } from '../templates/ConsoleLayout';
import { PinPalette } from '../organisms/PinPalette';
import { MapView } from '../organisms/MapView';
import { AlertList } from '../organisms/AlertList';
import { useMapLayers } from './useMapLayers';

/** Points are edited on the points screen; dragging a pin here hands it over there. */
export function MessagesScreen({ onPointIntent }: { onPointIntent: (kind: PointKind, position?: LatLon) => void }) {
  const { pins, toggles, setToggles } = useMapLayers();

  return (
    <ConsoleLayout
      left={<PinPalette placing={null} onPickKind={(kind) => onPointIntent(kind)} toggles={toggles} onToggles={setToggles} />}
      map={
        <MapView
          pins={pins}
          showInactive={toggles.inactive}
          showStreetNames={toggles.streetNames}
          onDrop={onPointIntent}
        />
      }
      right={<AlertList />}
    />
  );
}
