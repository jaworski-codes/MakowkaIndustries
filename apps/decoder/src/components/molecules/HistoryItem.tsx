import { StyleSheet, Text, View } from 'react-native';
import { alertText } from '../../data/alerts';
import { senderName } from '../../data/trustedKeys';
import type { HistoryEntry } from '../../hooks/useRegionStates';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { formatTime } from '../../utils/time';
import { DrillTag } from '../atoms/DrillTag';

type Props = {
  entry: HistoryEntry;
};

const reasonLabels: Record<HistoryEntry['reason'], string> = {
  replaced: 'zastąpiony nowszym',
  expired: 'wygasł',
};

export function HistoryItem({ entry }: Props) {
  const { received } = entry;
  const pointCount = received.state.points.length;
  return (
    <View style={styles.card}>
      <View style={styles.meta}>
        {received.state.drill && <DrillTag />}
        <Text style={styles.metaText}>
          Stan na {formatTime(received.issuedAt)}, {reasonLabels[entry.reason]} o {formatTime(entry.endedAt)}
        </Text>
      </View>
      {entry.endedAlerts.length === 0 ? (
        <Text style={styles.muted}>Żaden alert się nie zakończył</Text>
      ) : (
        entry.endedAlerts.map((code) => (
          <Text key={code} style={styles.alert}>
            {alertText(code)}
          </Text>
        ))
      )}
      <Text style={styles.muted}>
        Punkty: {pointCount}, {senderName(received.keyId)}
      </Text>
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
