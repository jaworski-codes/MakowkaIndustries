import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Camera, Map, UserLocation, ViewAnnotation } from '@maplibre/maplibre-react-native';
import { MapPoint, mapCenter } from '../../data/points';
import { useMapTilesUrl } from '../../hooks/useMapTilesUrl';
import { useUserPosition } from '../../hooks/useUserPosition';
import { buildMapStyle } from '../../theme/mapStyle';
import { colors, pointColors } from '../../theme/tokens';
import { distanceMeters, formatWalkingDistance } from '../../utils/distance';
import { PointPin } from '../atoms/PointPin';
import { EmptyState } from '../molecules/EmptyState';
import { PointCard } from '../molecules/PointCard';

type Props = {
  points: MapPoint[];
  onOpenSchedule: () => void;
};

export function PointsMap({ points, onOpenSchedule }: Props) {
  const tiles = useMapTilesUrl();
  const position = useUserPosition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapStyle = useMemo(() => (tiles.status === 'ready' ? buildMapStyle(tiles.url) : null), [tiles]);

  const selected = points.find((point) => point.id === selectedId) ?? null;
  const distance =
    selected && position.lngLat ? formatWalkingDistance(distanceMeters(position.lngLat, selected.lngLat)) : null;

  if (tiles.status === 'error') {
    return <EmptyState title="Brak mapy" description="Nie udało się wczytać mapy zapisanej w aplikacji." />;
  }
  if (!mapStyle) {
    return <View style={styles.fill} />;
  }

  const navigate = (point: MapPoint) => {
    const [lng, lat] = point.lngLat;
    Linking.openURL(`http://maps.apple.com/?daddr=${lat},${lng}&dirflg=w`).catch(() => {});
  };

  return (
    <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        logo={false}
        compass={false}
        attribution
        attributionPosition={{ top: 8, right: 8 }}
        tintColor={colors.textSecondary}
        onPress={() => setSelectedId(null)}
      >
        <Camera initialViewState={{ center: mapCenter, zoom: 13.9 }} minZoom={10} maxZoom={17} />
        {points.map((point) => (
          <ViewAnnotation key={point.id} id={point.id} lngLat={point.lngLat} anchor="bottom">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${point.name}, ${point.address}`}
              hitSlop={8}
              onPress={() => setSelectedId(point.id)}
            >
              <PointPin color={pointColors[point.kind]} selected={point.id === selectedId} />
            </Pressable>
          </ViewAnnotation>
        ))}
        {position.granted && <UserLocation />}
      </Map>
      {selected && (
        <View style={styles.sheet}>
          <PointCard
            point={selected}
            distance={distance}
            onNavigate={() => navigate(selected)}
            onOpenSchedule={onOpenSchedule}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
