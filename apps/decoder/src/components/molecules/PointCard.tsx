import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MapPoint, formatHours } from '../../data/points';
import { useLanguage } from '../../hooks/useLanguage';
import { colors, fontSizes, pointStyles, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';
import { DirectionArrow } from '../atoms/DirectionArrow';
import { Icon } from '../atoms/Icon';

type Props = {
  point: MapPoint;
  distance: string | null;
  direction: number | null;
  onNavigate: () => void;
};

export function PointCard({ point, distance, direction, onNavigate }: Props) {
  const { t } = useLanguage();
  const hours = formatHours(point.hours, t.allDay);
  const { color, icon } = pointStyles[point.kind];
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.titleRow}>
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Icon name={icon} size={26} color={colors.background} />
        </View>
        <View style={styles.titleText}>
          <Text style={styles.title}>{t.pointKinds[point.kind]}</Text>
        </View>
      </View>

      <View style={styles.details}>
        <Row label={t.status}>
          <Text style={styles.valueStrong}>{t.pointStatuses[point.status]}</Text>
          {hours && <Text style={styles.value}>, {hours}</Text>}
        </Row>
        <View style={styles.row}>
          <Text style={styles.label}>{t.distance}</Text>
          <View style={styles.distanceValue}>
            {distance && direction !== null && <DirectionArrow degrees={direction} color={colors.text} />}
            <Text style={[styles.rowValue, distance ? styles.value : styles.valueMuted]}>{distance ?? t.noGps}</Text>
          </View>
        </View>
        <Row label={t.sender}>
          <Text style={styles.value}>{point.sender}</Text>
        </Row>
      </View>

      <View style={styles.actions}>
        <Button label={t.navigate} onPress={onNavigate} />
      </View>
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.rowValue}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.m,
    padding: spacing.l,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.card + 6,
    borderTopRightRadius: radii.card + 6,
  },
  titleRow: {
    flexDirection: 'row',
    gap: spacing.m,
    alignItems: 'center',
  },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: fontSizes.headline,
    lineHeight: 25,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: colors.text,
  },
  details: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.m,
  },
  label: {
    width: 92,
    fontSize: fontSizes.body,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  rowValue: {
    flex: 1,
    fontSize: fontSizes.body,
    lineHeight: 20,
  },
  distanceValue: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
  },
  value: {
    color: colors.text,
  },
  valueStrong: {
    color: colors.text,
    fontWeight: '600',
  },
  valueMuted: {
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.s,
  },
});
