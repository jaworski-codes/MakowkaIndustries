import { StyleSheet, Text, View } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import { senderName } from '../../data/trustedKeys';
import { alertText, useT } from '../../i18n';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { formatTime } from '../../utils/time';
import { DrillTag } from '../atoms/DrillTag';
import { VerificationBadge } from '../atoms/VerificationBadge';

type Props = {
  received: ReceivedState;
};

export function RegionAlerts({ received }: Props) {
  const t = useT();
  const { state } = received;
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.meta}>
        <VerificationBadge />
        {state.drill && <DrillTag />}
        <Text style={styles.metaText}>
          {t.messages.validity(formatTime(received.issuedAt), formatTime(received.validUntil))}
        </Text>
      </View>
      {state.alerts.length === 0 ? (
        <Text style={styles.empty}>{t.messages.noAlerts}</Text>
      ) : (
        state.alerts.map((code, index) => (
          <Text key={code} style={[styles.alert, index === 0 && styles.alertFirst]}>
            {alertText(t, code)}
          </Text>
        ))
      )}
      <Text style={styles.sender}>{senderName(received.keyId)}</Text>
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
    marginBottom: spacing.xs,
  },
  metaText: {
    fontSize: fontSizes.caption,
    color: colors.textSecondary,
  },
  alert: {
    fontSize: fontSizes.body,
    lineHeight: 19,
    color: colors.text,
  },
  alertFirst: {
    fontSize: fontSizes.bodyLarge,
    fontWeight: '600',
  },
  empty: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
  },
  sender: {
    marginTop: spacing.xs,
    fontSize: fontSizes.caption,
    color: colors.textSecondary,
  },
});
