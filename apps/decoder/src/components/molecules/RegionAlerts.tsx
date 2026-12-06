import { StyleSheet, Text, View } from 'react-native';
import type { ReceivedState } from '@fala/protocol';
import { alertText, alertTopic } from '../../data/alerts';
import { senderName } from '../../data/trustedKeys';
import { useLanguage } from '../../hooks/useLanguage';
import { colors, fontSizes, radii, spacing } from '../../theme/tokens';
import { formatTime } from '../../utils/time';
import { DrillTag } from '../atoms/DrillTag';
import { VerificationBadge } from '../atoms/VerificationBadge';
import { AlertRow } from './AlertRow';

type Props = {
  received: ReceivedState;
};

export function RegionAlerts({ received }: Props) {
  const { state } = received;
  const { language, t } = useLanguage();
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.meta}>
        <VerificationBadge label={t.verified} accessibilityLabel={t.verifiedA11y} />
        {state.drill && <DrillTag label={t.drill} accessibilityLabel={t.drillA11y} />}
        <Text style={styles.metaText}>
          {t.regionValidity(formatTime(received.issuedAt), formatTime(received.validUntil))}
        </Text>
      </View>
      {state.alerts.length === 0 ? (
        <Text style={styles.empty}>{t.noActiveAlerts}</Text>
      ) : (
        <View style={styles.alerts}>
          {state.alerts.map((code) => {
            const topic = alertTopic(code);
            return (
              <AlertRow
                key={code}
                text={alertText(code, language)}
                topic={topic?.name[language]}
                tone={topic?.tone}
              />
            );
          })}
        </View>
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
  alerts: {
    gap: spacing.s,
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
