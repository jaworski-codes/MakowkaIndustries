import { StyleSheet, Text, View } from 'react-native';
import { senderName } from '../../data/trustedKeys';
import type { HistoryEntry } from '../../hooks/useRegionStates';
import { alertText, useT } from '../../i18n';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { formatTime } from '../../utils/time';
import { DrillTag } from '../atoms/DrillTag';

type Props = {
  entry: HistoryEntry;
};

export function HistoryItem({ entry }: Props) {
  const t = useT();
  const { received } = entry;
  const pointCount = received.state.points.length;
  return (
    <View style={styles.card}>
      <View style={styles.meta}>
        {received.state.drill && <DrillTag />}
        <Text style={styles.metaText}>
          {t.history.ended(formatTime(received.issuedAt), t.history.reasons[entry.reason], formatTime(entry.endedAt))}
        </Text>
      </View>
      {entry.endedAlerts.length === 0 ? (
        <Text style={styles.muted}>{t.history.noEndedAlerts}</Text>
      ) : (
        entry.endedAlerts.map((code) => (
          <Text key={code} style={styles.alert}>
            {alertText(t, code)}
          </Text>
        ))
      )}
      <Text style={styles.muted}>{t.history.points(pointCount, senderName(received.keyId))}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.m,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s,
  },
  metaText: {
    fontSize: fontSizes.caption,
    color: colors.textSecondary,
  },
  alert: {
    fontSize: fontSizes.body,
    lineHeight: 19,
    color: colors.textMuted,
  },
  muted: {
    fontSize: fontSizes.caption,
    color: colors.textSecondary,
  },
});
