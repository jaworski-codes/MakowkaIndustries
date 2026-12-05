import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Camera, Map, UserLocation, ViewAnnotation } from '@maplibre/maplibre-react-native';
import { MapPoint, mapCenter } from '../../data/points';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { useMapTilesUrl } from '../../hooks/useMapTilesUrl';
import { buildMapStyle } from '../../theme/mapStyle';
import { colors, pointColors } from '../../theme/tokens';
import { PointPin } from '../atoms/PointPin';
import { EmptyState } from '../molecules/EmptyState';

type Props = {
  points: MapPoint[];
};

export function PointsMap({ points }: Props) {
  const tiles = useMapTilesUrl();
  const locationGranted = useLocationPermission();
  const mapStyle = useMemo(() => (tiles.status === 'ready' ? buildMapStyle(tiles.url) : null), [tiles]);

  if (tiles.status === 'error') {
    return <EmptyState title="Brak mapy" description="Nie udało się wczytać mapy zapisanej w aplikacji." />;
  }
  if (!mapStyle) {
    return <View style={styles.placeholder} />;
  }

  return (
    <Map
      style={styles.map}
      mapStyle={mapStyle}
      logo={false}
      compass={false}
      attribution
      attributionPosition={{ bottom: 8, right: 8 }}
      tintColor={colors.textSecondary}
    >
      <Camera initialViewState={{ center: mapCenter, zoom: 13.9 }} minZoom={10} maxZoom={17} />
      {points.map((point) => (
        <ViewAnnotation key={point.id} id={point.id} lngLat={point.lngLat} anchor="bottom">
          <PointPin color={pointColors[point.kind]} />
        </ViewAnnotation>
      ))}
      {locationGranted && <UserLocation />}
    </Map>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
