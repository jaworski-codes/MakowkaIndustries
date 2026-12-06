import { ReactNode, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, UserLocation, ViewAnnotation } from '@maplibre/maplibre-react-native';
import { MapPoint, mapCenter } from '../../data/points';
import { useLanguage } from '../../hooks/useLanguage';
import { useMapTilesUrl } from '../../hooks/useMapTilesUrl';
import { useHeading } from '../../hooks/useHeading';
import { useUserPosition } from '../../hooks/useUserPosition';
import { buildMapStyle } from '../../theme/mapStyle';
import { colors, pointStyles } from '../../theme/tokens';
import { bearingDegrees, distanceMeters, formatWalkingDistance } from '../../utils/distance';
import { PointPin } from '../atoms/PointPin';
import { EmptyState } from '../molecules/EmptyState';
import { PointCard } from '../molecules/PointCard';

type Props = {
  points: MapPoint[];
  overlay?: ReactNode;
};

export function PointsMap({ points, overlay }: Props) {
  const { t } = useLanguage();
  const tiles = useMapTilesUrl();
  const position = useUserPosition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const heading = useHeading(position.granted && selectedId !== null);
  // Workaround (MapLibre RN 11.5, iOS): a pin tap also fires Map.onPress, and stopPropagation()
  // on the source does not prevent it (checked on device). Ignore map taps right after a selection.
  const selectedAt = useRef(0);
  const select = (id: string) => {
    selectedAt.current = Date.now();
    setSelectedId(id);
  };
  const clearSelection = () => {
    if (Date.now() - selectedAt.current > 300) setSelectedId(null);
  };
  const mapStyle = useMemo(() => (tiles.status === 'ready' ? buildMapStyle(tiles.url) : null), [tiles]);

  const hitAreas = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: points.map((point) => ({
        type: 'Feature',
        properties: { id: point.id },
        geometry: { type: 'Point', coordinates: point.lngLat },
      })),
    }),
    [points],
  );

  const selected = points.find((point) => point.id === selectedId) ?? null;
  const distance =
    selected && position.lngLat ? formatWalkingDistance(distanceMeters(position.lngLat, selected.lngLat), t) : null;
  const direction =
    selected && position.lngLat && heading !== null ? bearingDegrees(position.lngLat, selected.lngLat) - heading : null;

  if (tiles.status === 'error') {
    return <EmptyState title={t.noMapTitle} description={t.noMapDescription} />;
  }
  if (!mapStyle) {
    return <View style={styles.fill} />;
  }

  const navigate = (point: MapPoint) => {
    const [lng, lat] = point.lngLat;
    Linking.openURL(`https://maps.apple.com/?daddr=${lat},${lng}&dirflg=w`).catch(() => {});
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
        onPress={clearSelection}
      >
        <Camera initialViewState={{ center: mapCenter, zoom: 13.9 }} minZoom={10} maxZoom={17} />
        {points.map((point) => (
          <ViewAnnotation
            key={point.id}
            id={point.id}
            lngLat={point.lngLat}
            anchor="bottom"
            onPress={() => select(point.id)}
          >
            <View pointerEvents="none" accessibilityLabel={t.pointKinds[point.kind]}>
              <PointPin {...pointStyles[point.kind]} selected={point.id === selectedId} />
            </View>
          </ViewAnnotation>
        ))}
        <GeoJSONSource
          id="point-hit-areas"
          data={hitAreas}
          onPress={(event) => {
            event.stopPropagation();
            const id = event.nativeEvent.features[0]?.properties?.id;
            if (typeof id === 'string') select(id);
          }}
        >
          {/* Invisible circles over the pin heads: annotation views don't receive taps, map layers do.
              One circle covers both pin sizes (head centre 28 px above the point, 40 px when selected). */}
          <Layer
            id="point-hit-circles"
            type="circle"
            paint={{
              'circle-radius': 26,
              'circle-opacity': 0.01,
              'circle-color': colors.background,
              'circle-translate': [0, -34],
            }}
          />
        </GeoJSONSource>
        {position.granted && <UserLocation />}
      </Map>
      {overlay}
      {selected && (
        <View style={styles.sheet}>
          <PointCard
            point={selected}
            distance={distance}
            direction={direction}
            onNavigate={() => navigate(selected)}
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
