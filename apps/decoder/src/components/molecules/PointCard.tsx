import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MapPoint, pointKindLabels } from '../../data/points';
import { colors, fontSizes, pointColors, radii, spacing } from '../../theme/tokens';
import { Button } from '../atoms/Button';

type Props = {
  point: MapPoint;
  distance: string | null;
  onNavigate: () => void;
  onOpenSchedule: () => void;
};

export function PointCard({ point, distance, onNavigate, onOpenSchedule }: Props) {
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.titleRow}>
        <View style={[styles.badge, { backgroundColor: pointColors[point.kind] }]}>
          <View style={styles.badgeCore} />
        </View>
        <View style={styles.titleText}>
          <Text style={styles.kind}>{pointKindLabels[point.kind]}</Text>
          <Text style={styles.title}>
            {point.name}, {point.address}
          </Text>
        </View>
      </View>

      <View style={styles.details}>
        <Row label="Dostępne">
          <Text style={styles.valueStrong}>{point.availability}</Text>
          {point.note && <Text style={styles.valueMuted}> {point.note}</Text>}
        </Row>
        <Row label="Odległość">
          <Text style={distance ? styles.value : styles.valueMuted}>{distance ?? 'brak pozycji GPS'}</Text>
        </Row>
        <Row label="Nadawca">
          <Text style={styles.value}>{point.sender}</Text>
        </Row>
      </View>

      <View style={styles.actions}>
        <Button label="Prowadź" onPress={onNavigate} />
        <Button label="Harmonogram" variant="secondary" onPress={onOpenSchedule} />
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
    alignItems: 'flex-start',
  },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCore: {
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: colors.background,
  },
  titleText: {
    flex: 1,
    gap: 2,
  },
  kind: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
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
